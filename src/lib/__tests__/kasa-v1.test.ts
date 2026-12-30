import { createHmac } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../prisma";
import {
  SYSTEM_ACCOUNTS,
  computeFinancialStatements,
  ensureSystemAccounts,
  postBalancedJournal,
  postInventoryPurchase,
  postOperatingExpense,
  postPartnerDraw,
} from "../ledger";
import { verifyWorkspaceFiscalIntegrity } from "../crypto-seal";
import {
  DEFAULT_LICENSE_SECRET,
  DEMO_INSPECTION_AGENCY_KEY,
  DEMO_INSPECTION_PRO_KEY,
  getLicenseCapabilities,
  issueLicenseKey,
  verifyLicenseKey,
} from "../license";
import {
  DEMO_ROLE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  canAccessFinance,
  canOperatePos,
  canRecordOutflow,
  createSessionToken,
  getActiveUser,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from "../auth";
import {
  DEMO_RESET_INTERVAL_MS,
  checkAndAutoResetDemoIfExpired,
  isDemoMode,
  seedDefaultWorkspaceUsers,
} from "../demo-guard";

describe("KasaOS v1.0 Core Engine — Outflows, Draws, License, Auth & Demo Guard", () => {
  const testSlug = `vitest-kasa-v1-${Date.now()}`;
  const demoGuardSlug = `vitest-demo-guard-${Date.now()}`;

  afterAll(async () => {
    await prisma.workspace.deleteMany({
      where: { slug: { in: [testSlug, demoGuardSlug] } },
    });
  });

  it("registers 14 GAAP system accounts including 2000 Accounts Payable and 3100 Owner Draws", async () => {
    expect(SYSTEM_ACCOUNTS).toHaveLength(14);
    expect(SYSTEM_ACCOUNTS.find((a) => a.code === "2000")).toEqual({
      code: "2000",
      name: "Accounts Payable",
      category: "LIABILITY",
    });
    expect(SYSTEM_ACCOUNTS.find((a) => a.code === "3100")).toEqual({
      code: "3100",
      name: "Owner Draws",
      category: "EQUITY",
    });
  });

  it("posts Inventory Purchases (auto-enabling trackStock + AP split), Commissions/Expenses, and Partner Draws with 100% balanced Trial Balance & SHA-256 Fiscal Seal", async () => {
    const ws = await prisma.workspace.create({
      data: {
        name: "KasaOS v1.0 Outflows Verification Workspace",
        slug: testSlug,
        defaultCurrency: "USD",
      },
    });

    const accounts = await ensureSystemAccounts(prisma, ws.id);
    expect(Object.keys(accounts)).toHaveLength(14);

    // Seed $5,000 cash + $10,000 bank = $15,000 founder equity
    await postBalancedJournal(prisma, {
      workspaceId: ws.id,
      memo: "Founder seed capital",
      sourceType: "MANUAL",
      lines: [
        { accountCode: "1000", debitMinor: 500_000 },
        { accountCode: "1010", debitMinor: 1_000_000 },
        { accountCode: "3000", creditMinor: 1_500_000 },
      ],
    });

    // Create an untracked product (`trackStock: false`, `stockQty: 0`, `costMinor: 0`) + vendor + partner
    const product = await prisma.item.create({
      data: {
        workspaceId: ws.id,
        type: "PRODUCT",
        name: "Precision Espresso Grinder",
        sku: "GRD-001",
        trackStock: false,
        stockQty: 0,
        costMinor: 0,
        priceMinor: 49_000,
      },
    });

    const vendor = await prisma.contact.create({
      data: {
        workspaceId: ws.id,
        type: "VENDOR",
        name: "Milan Roastery Supply",
        balanceMinor: 0,
      },
    });

    const partner = await prisma.partner.create({
      data: {
        workspaceId: ws.id,
        name: "Alex Rivera",
        roleTitle: "Managing Partner",
      },
    });

    // 1. Inventory Purchase: 10 units @ $180.00 ($1,800.00 total), $800.00 paid via BANK, $1,000.00 on AP
    const purchaseResult = await prisma.$transaction((tx) =>
      postInventoryPurchase(tx, {
        workspaceId: ws.id,
        contactId: vendor.id,
        paymentMethod: "BANK",
        paidMinor: 80_000,
        notes: "Initial grinder batch",
        lines: [
          {
            itemId: product.id,
            qty: 10,
            unitCostMinor: 18_000,
          },
        ],
      })
    );

    expect(purchaseResult.outflow.kind).toBe("PURCHASE");
    expect(purchaseResult.outflow.amountMinor).toBe(180_000);
    expect(purchaseResult.outflow.paidMinor).toBe(80_000);
    expect(purchaseResult.outflow.journalEntryId).toBe(
      purchaseResult.journalEntry.id
    );
    expect(purchaseResult.journalEntry.sourceType).toBe("PURCHASE");

    // Confirm item unconditionally turned on trackStock, incremented stockQty to 10, and updated costMinor
    const updatedProduct = await prisma.item.findUniqueOrThrow({
      where: { id: product.id },
    });
    expect(updatedProduct.trackStock).toBe(true);
    expect(updatedProduct.stockQty).toBe(10);
    expect(updatedProduct.costMinor).toBe(18_000);

    // Confirm vendor payable balance incremented by unpaid $1,000.00 (100_000 minor)
    const updatedVendor = await prisma.contact.findUniqueOrThrow({
      where: { id: vendor.id },
    });
    expect(updatedVendor.balanceMinor).toBe(100_000);

    // 2. Full CREDIT purchase of 2 more units @ $190.00 ($380.00 -> 100% AP)
    await prisma.$transaction((tx) =>
      postInventoryPurchase(tx, {
        workspaceId: ws.id,
        contactId: vendor.id,
        paymentMethod: "CREDIT",
        lines: [{ itemId: product.id, qty: 2, unitCostMinor: 19_000 }],
      })
    );

    const afterSecondPurchase = await prisma.item.findUniqueOrThrow({
      where: { id: product.id },
    });
    expect(afterSecondPurchase.stockQty).toBe(12);
    expect(afterSecondPurchase.costMinor).toBe(19_000);

    const vendorAfterSecond = await prisma.contact.findUniqueOrThrow({
      where: { id: vendor.id },
    });
    expect(vendorAfterSecond.balanceMinor).toBe(138_000);

    // 3. Operating Expense (Sales Commission via CASH: $125.00)
    const expenseResult = await prisma.$transaction((tx) =>
      postOperatingExpense(tx, {
        workspaceId: ws.id,
        category: "Commission",
        title: "Affiliate Referral Payout",
        amountMinor: 12_500,
        paymentMethod: "CASH",
      })
    );
    expect(expenseResult.outflow.kind).toBe("EXPENSE");
    expect(expenseResult.outflow.category).toBe("Commission");
    expect(expenseResult.journalEntry.sourceType).toBe("EXPENSE");

    // 4. Partner Draw ($600.00 via BANK)
    const drawResult = await prisma.$transaction((tx) =>
      postPartnerDraw(tx, {
        workspaceId: ws.id,
        partnerId: partner.id,
        amountMinor: 60_000,
        paymentMethod: "BANK",
        notes: "Q1 Partner Distribution",
      })
    );
    expect(drawResult.outflow.kind).toBe("PARTNER_DRAW");
    expect(drawResult.outflow.partnerId).toBe(partner.id);
    expect(drawResult.journalEntry.sourceType).toBe("PARTNER_DRAW");

    // 5. Verify GAAP Statements & Cryptographic Fiscal Seal
    const statements = await computeFinancialStatements(prisma, ws.id);
    expect(statements.trialBalance.isBalanced).toBe(true);
    expect(statements.balanceSheet.isBalanced).toBe(true);

    // Inventory Asset 1300 = 180_000 + 38_000 = 218_000
    expect(statements.operatorCashPulse.inventoryValueMinor).toBe(218_000);
    // Accounts Payable 2000 = 100_000 + 38_000 = 138_000
    const apRow = statements.balanceSheet.liabilities.find(
      (r) => r.code === "2000"
    );
    expect(apRow?.balanceMinor).toBe(138_000);
    // Owner Draws 3100 = -60_000 contra-equity (does not hit P&L)
    const drawRow = statements.balanceSheet.equity.find(
      (r) => r.code === "3100"
    );
    expect(drawRow?.balanceMinor).toBe(-60_000);
    expect(statements.profitAndLoss.operatingExpensesMinor).toBe(12_500);
    expect(statements.profitAndLoss.netIncomeMinor).toBe(-12_500);

    const integrity = await verifyWorkspaceFiscalIntegrity(prisma, ws.id);
    expect(integrity.ok).toBe(true);
    expect(integrity.tamperFree).toBe(true);
    expect(integrity.entryCount).toBe(5);
  });

  it("mints and verifies offline HMAC-SHA256 PRO & AGENCY license keys and CLI generator output", () => {
    const proKey = issueLicenseKey({
      tier: "PRO",
      email: "Buyer@Example.com",
      orgName: "Studio",
      secret: "unit-test-secret-99",
    });
    expect(proKey.startsWith("AUREX-PRO-")).toBe(true);

    // Deterministic output for identical claims
    const proKeyRepeat = issueLicenseKey({
      tier: "PRO",
      email: "buyer@example.com",
      orgName: "Studio",
      secret: "unit-test-secret-99",
    });
    expect(proKeyRepeat).toBe(proKey);

    const verified = verifyLicenseKey(proKey, "unit-test-secret-99");
    expect(verified.valid).toBe(true);
    expect(verified.tier).toBe("PRO");
    expect(verified.email).toBe("buyer@example.com");
    expect(verified.orgName).toBe("Studio");
    expect(verified.capabilities).toEqual({
      tier: "PRO",
      hidePoweredBy: true,
      maxWorkspaces: 3,
      signedFiscalExport: true,
      customBranding: true,
    });

    // Reject wrong secret
    expect(verifyLicenseKey(proKey, "wrong-secret").valid).toBe(false);

    // Reject tier-escalation tampering (swapping AUREX-PRO- to AUREX-AGENCY-)
    const escalated = proKey.replace(/^AUREX-PRO-/, "AUREX-AGENCY-");
    expect(verifyLicenseKey(escalated, "unit-test-secret-99").valid).toBe(false);

    // Backward compatibility: legacy KASA-PRO-* keys remain verifiable
    const legacyPayloadB64 = Buffer.from(
      JSON.stringify({
        v: 1,
        tier: "PRO",
        email: "legacy@example.com",
        org: "Legacy Studio",
      }),
      "utf8"
    ).toString("base64url");
    const legacySig16 = createHmac("sha256", "unit-test-secret-99")
      .update(`KASA-PRO-${legacyPayloadB64}`, "utf8")
      .digest("hex")
      .slice(0, 16)
      .toLowerCase();
    const legacyKasaKey = `KASA-PRO-${legacyPayloadB64}-${legacySig16}`;
    const legacyVerified = verifyLicenseKey(
      legacyKasaKey,
      "unit-test-secret-99"
    );
    expect(legacyVerified.valid).toBe(true);
    expect(legacyVerified.tier).toBe("PRO");
    expect(legacyVerified.email).toBe("legacy@example.com");
    expect(legacyVerified.orgName).toBe("Legacy Studio");
    expect(
      verifyLicenseKey(
        legacyKasaKey.replace(/^KASA-PRO-/, "KASA-AGENCY-"),
        "unit-test-secret-99"
      ).valid
    ).toBe(false);

    // Verify built-in demo inspection keys (AUREX-PRO-* / AUREX-AGENCY-*, minted with DEFAULT_LICENSE_SECRET)
    expect(DEMO_INSPECTION_PRO_KEY.startsWith("AUREX-PRO-")).toBe(true);
    expect(DEMO_INSPECTION_AGENCY_KEY.startsWith("AUREX-AGENCY-")).toBe(true);
    expect(
      verifyLicenseKey(DEMO_INSPECTION_PRO_KEY, DEFAULT_LICENSE_SECRET).valid
    ).toBe(true);
    expect(
      verifyLicenseKey(DEMO_INSPECTION_AGENCY_KEY, DEFAULT_LICENSE_SECRET).tier
    ).toBe("AGENCY");
    expect(getLicenseCapabilities("COMMUNITY")).toEqual({
      tier: "COMMUNITY",
      hidePoweredBy: false,
      maxWorkspaces: 1,
      signedFiscalExport: false,
      customBranding: false,
    });

    // Verify CLI scripts/generate-license.mjs mints a valid verifiable key
    const scriptPath = path.resolve(
      process.cwd(),
      "scripts",
      "generate-license.mjs"
    );
    const cliStdout = execFileSync(
      process.execPath,
      [
        scriptPath,
        "--tier",
        "AGENCY",
        "--email",
        "ops@northstudio.io",
        "--org",
        "North Studio",
        "--json",
      ],
      { encoding: "utf8" }
    );
    const cliParsed = JSON.parse(cliStdout) as { key: string; tier: string };
    expect(cliParsed.tier).toBe("AGENCY");
    const cliVerified = verifyLicenseKey(cliParsed.key);
    expect(cliVerified.valid).toBe(true);
    expect(cliVerified.tier).toBe("AGENCY");
    expect(cliVerified.orgName).toBe("North Studio");
  });

  it("hashes passwords via PBKDF2-SHA256, signs session tokens, enforces RBAC matrix, and supports demo role fallback + strict auth", async () => {
    const hash = hashPassword("kasa1234");
    expect(hash.startsWith("pbkdf2_sha256$100000$")).toBe(true);
    expect(verifyPassword("kasa1234", hash)).toBe(true);
    expect(verifyPassword("wrong-pass", hash)).toBe(false);
    expect(verifyPassword("kasa1234", "malformed$hash")).toBe(false);

    // RBAC capability checks
    expect(canAccessFinance("OWNER")).toBe(true);
    expect(canAccessFinance("ACCOUNTANT")).toBe(true);
    expect(canAccessFinance("CASHIER")).toBe(false);

    expect(canRecordOutflow("OWNER")).toBe(true);
    expect(canRecordOutflow("ACCOUNTANT")).toBe(true);
    expect(canRecordOutflow("CASHIER")).toBe(false);

    expect(canOperatePos("OWNER")).toBe(true);
    expect(canOperatePos("CASHIER")).toBe(true);
    expect(canOperatePos("ACCOUNTANT")).toBe(false);

    // Create isolated workspace + seeded RBAC users to avoid racing parallel API reset tests
    const authWs = await prisma.workspace.create({
      data: {
        name: "Auth & Demo Guard Isolation Workspace",
        slug: demoGuardSlug,
        defaultCurrency: "USD",
      },
    });
    const { cashier: cashierDb } = await seedDefaultWorkspaceUsers(
      prisma,
      authWs.id
    );

    const token = createSessionToken({
      id: cashierDb.id,
      workspaceId: authWs.id,
      email: cashierDb.email,
      name: cashierDb.name,
      role: "CASHIER",
    });

    const verifiedPayload = verifySessionToken(token);
    expect(verifiedPayload?.email).toBe("cashier@kasaos.dev");
    expect(verifiedPayload?.role).toBe("CASHIER");

    // Tampered token rejected
    expect(verifySessionToken(`${token}x`)).toBeNull();

    // getActiveUser with valid kasa_session cookie
    const reqWithSession = new Request("http://localhost:3100/api/pos", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });
    const activeFromSession = await getActiveUser(reqWithSession);
    expect(activeFromSession?.id).toBe(cashierDb.id);
    expect(activeFromSession?.role).toBe("CASHIER");
    expect(activeFromSession?.isDemoFallback).toBe(false);

    // getActiveUser with kasa_demo_role=ACCOUNTANT cookie in frictionless sandbox mode
    const prevDemo = process.env.KASA_DEMO_MODE;
    const prevStrict = process.env.KASA_AUTH_STRICT;
    try {
      process.env.KASA_DEMO_MODE = "true";
      process.env.KASA_AUTH_STRICT = "false";

      const reqDemoCpa = new Request("http://localhost:3100/api/accounting", {
        headers: { cookie: `${DEMO_ROLE_COOKIE_NAME}=ACCOUNTANT` },
      });
      const activeDemoCpa = await getActiveUser(reqDemoCpa);
      expect(activeDemoCpa?.role).toBe("ACCOUNTANT");
      expect(activeDemoCpa?.email).toBe("cpa@kasaos.dev");
      expect(activeDemoCpa?.isDemoFallback).toBe(true);

      // Strict mode requires real kasa_session cookie
      process.env.KASA_AUTH_STRICT = "true";
      const rejectedInStrict = await getActiveUser(reqDemoCpa);
      expect(rejectedInStrict).toBeNull();
      // Valid session still works in strict mode
      expect((await getActiveUser(reqWithSession))?.role).toBe("CASHIER");
    } finally {
      if (prevDemo === undefined) delete process.env.KASA_DEMO_MODE;
      else process.env.KASA_DEMO_MODE = prevDemo;
      if (prevStrict === undefined) delete process.env.KASA_AUTH_STRICT;
      else process.env.KASA_AUTH_STRICT = prevStrict;
    }
  });

  it("auto-resets expired public demo workspace when KASA_DEMO_MODE=true and lastDemoResetAt > 60 min ago", async () => {
    const prevDemo = process.env.KASA_DEMO_MODE;
    try {
      process.env.KASA_DEMO_MODE = "false";
      expect(isDemoMode()).toBe(false);
      const skippedWhenOff = await checkAndAutoResetDemoIfExpired(
        DEMO_RESET_INTERVAL_MS,
        demoGuardSlug
      );
      expect(skippedWhenOff.reset).toBe(false);

      process.env.KASA_DEMO_MODE = "true";
      expect(isDemoMode()).toBe(true);

      const isolatedWs = await prisma.workspace.findUniqueOrThrow({
        where: { slug: demoGuardSlug },
      });

      // Fresh timestamp (<60m) should NOT reset
      await prisma.workspace.update({
        where: { id: isolatedWs.id },
        data: { lastDemoResetAt: new Date() },
      });
      const freshCheck = await checkAndAutoResetDemoIfExpired(
        DEMO_RESET_INTERVAL_MS,
        demoGuardSlug
      );
      expect(freshCheck.reset).toBe(false);

      // Expired timestamp (65 minutes ago) MUST trigger auto-reseed and update lastDemoResetAt
      const expiredDate = new Date(Date.now() - 65 * 60_000);
      await prisma.workspace.update({
        where: { id: isolatedWs.id },
        data: {
          name: "Mutated By Public Visitor",
          lastDemoResetAt: expiredDate,
        },
      });

      const resetCheck = await checkAndAutoResetDemoIfExpired(
        DEMO_RESET_INTERVAL_MS,
        demoGuardSlug
      );
      expect(resetCheck.reset).toBe(true);
      expect(resetCheck.lastDemoResetAt!.getTime()).toBeGreaterThan(
        expiredDate.getTime()
      );

      const restored = await prisma.workspace.findUniqueOrThrow({
        where: { id: isolatedWs.id },
      });
      expect(restored.name).toBe("Studio Kasa — Global Concept Store");

      const integrity = await verifyWorkspaceFiscalIntegrity(
        prisma,
        isolatedWs.id
      );
      expect(integrity.ok).toBe(true);
      expect(integrity.tamperFree).toBe(true);
    } finally {
      if (prevDemo === undefined) delete process.env.KASA_DEMO_MODE;
      else process.env.KASA_DEMO_MODE = prevDemo;
    }
  });
});
