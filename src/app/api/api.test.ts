import { createHmac } from "node:crypto";
import { describe, expect, it, afterAll } from "vitest";
import { DEMO_ROLE_COOKIE_NAME, SESSION_COOKIE_NAME } from "@/lib/auth";
import { DEMO_INSPECTION_PRO_KEY } from "@/lib/license";
import { GET as getWorkspace, PATCH as patchWorkspace } from "./workspace/route";
import { POST as resetWorkspace } from "./workspace/reset/route";
import { GET as getItems, POST as createItem } from "./items/route";
import { PATCH as patchItem } from "./items/[id]/route";
import { POST as bulkPriceItems } from "./items/bulk-price/route";
import { GET as getContacts, POST as createContact } from "./contacts/route";
import { POST as settleContact } from "./contacts/[id]/settle/route";
import { GET as getDocuments, POST as createDocument } from "./documents/route";
import { GET as getDocumentById } from "./documents/[id]/route";
import { POST as returnDocument } from "./documents/[id]/return/route";
import { GET as getPublicDoc } from "./public/[token]/route";
import { GET as getPublicDocumentAlias } from "./public/documents/[token]/route";
import { POST as payPublicDoc } from "./public/[token]/pay/route";
import { GET as getAccounting } from "./accounting/route";
import { POST as createExpense } from "./accounting/expenses/route";
import { GET as getShifts, POST as createShift } from "./shifts/route";
import { GET as getHealth } from "./health/route";
import { GET as getAuth, POST as postAuth } from "./auth/route";
import { GET as getOutflows, POST as postOutflows } from "./outflows/route";
import { GET as getLicense, POST as postLicense } from "./license/route";
import { POST as postLicenseWebhook } from "./webhooks/license/route";

function jsonReq(url: string, method: string, body?: unknown): Request {
  return new Request(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("KasaOS Backend REST API & Double-Entry Accounting Integration", () => {
  afterAll(async () => {
    // Always leave kasa.db in a pristine, balanced DEMO + COMMUNITY seed state
    await postLicense(
      jsonReq("http://localhost:3100/api/license", "POST", {
        action: "DEACTIVATE",
      })
    );
    await resetWorkspace(
      jsonReq("http://localhost:3100/api/workspace/reset", "POST", {
        mode: "DEMO",
      })
    );
  });

  it("serves and updates workspace + taxRules cleanly", async () => {
    const res = await getWorkspace();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.workspace.slug).toBe("studio-kasa");
    expect(Array.isArray(data.taxRules)).toBe(true);
    expect(data.taxRules.length).toBeGreaterThanOrEqual(3);

    const patchRes = await patchWorkspace(
      jsonReq("http://localhost:3100/api/workspace", "PATCH", {
        loyaltyRate: 6,
        newTaxRule: { name: "Luxury Duty 12%", rate: 12 },
      })
    );
    expect(patchRes.status).toBe(200);
    const patched = await patchRes.json();
    expect(patched.workspace.loyaltyRate).toBe(6);
    expect(
      patched.taxRules.some((r: { name: string }) => r.name === "Luxury Duty 12%")
    ).toBe(true);
  });

  it("auto-prices unpriced items on first sale, tracks stock, flags >=15% discounts, and keeps ledger balanced", async () => {
    // Reset to pristine DEMO first
    const resetRes = await resetWorkspace(
      jsonReq("http://localhost:3100/api/workspace/reset", "POST", {
        mode: "DEMO",
      })
    );
    expect(resetRes.status).toBe(200);

    // Fetch catalog and locate unpriced item ART-VSL-13 (priceMinor === 0, trackStock === true, stockQty === 8)
    const itemsRes = await getItems(
      new Request("http://localhost:3100/api/items")
    );
    const { items } = await itemsRes.json();
    const unpricedVessel = items.find(
      (it: { sku: string }) => it.sku === "ART-VSL-13"
    );
    expect(unpricedVessel).toBeDefined();
    expect(unpricedVessel.priceMinor).toBe(0);
    expect(unpricedVessel.stockQty).toBe(8);

    // Fetch contacts
    const contactsRes = await getContacts();
    const { contacts } = await contactsRes.json();
    const sarah = contacts.find((c: { name: string }) =>
      c.name.includes("Sarah")
    );
    expect(sarah).toBeDefined();

    // Issue INVOICE with 2x unpriced vessel at $120.00 (12000 minor) and 20% order discount (triggers WARN audit)
    // Partial payment of $100.00 CARD, remaining on AR
    const docRes = await createDocument(
      jsonReq("http://localhost:3100/api/documents", "POST", {
        docType: "INVOICE",
        contactId: sarah.id,
        lines: [
          {
            itemId: unpricedVessel.id,
            title: unpricedVessel.name,
            qty: 2,
            unitPriceMinor: 12000,
            taxRate: 20,
          },
        ],
        orderDiscountMinor: 4800, // 20% of 24000 -> net 19200 + 3840 VAT = 23040 total
        payments: [{ method: "CARD", amountMinor: 10000 }],
      })
    );

    expect(docRes.status).toBe(201);
    const { document, autoPricedCount } = await docRes.json();
    expect(autoPricedCount).toBe(1);
    expect(document.number).toBe("INV-1005");
    expect(document.totalMinor).toBe(23040);
    expect(document.paidMinor).toBe(10000);
    expect(document.status).toBe("PARTIAL");

    // Verify item catalog auto-saved priceMinor = 12000 and decremented stockQty 8 -> 6
    const afterItemsRes = await getItems(
      new Request("http://localhost:3100/api/items")
    );
    const afterItems = (await afterItemsRes.json()).items;
    const updatedVessel = afterItems.find(
      (it: { id: string }) => it.id === unpricedVessel.id
    );
    expect(updatedVessel.priceMinor).toBe(12000);
    expect(updatedVessel.stockQty).toBe(6);

    // Pay remaining balance via Public Client Portal!
    const portalGetRes = await getPublicDoc(
      new Request(`http://localhost:3100/api/public/${document.publicToken}`),
      { params: Promise.resolve({ token: document.publicToken }) }
    );
    expect(portalGetRes.status).toBe(200);

    const portalPayRes = await payPublicDoc(
      jsonReq(
        `http://localhost:3100/api/public/${document.publicToken}/pay`,
        "POST",
        { payerNote: "Paid via Apple Pay" }
      ),
      { params: Promise.resolve({ token: document.publicToken }) }
    );
    expect(portalPayRes.status).toBe(200);
    const paidDoc = (await portalPayRes.json()).document;
    expect(paidDoc.status).toBe("PAID");
    expect(paidDoc.paidMinor).toBe(23040);

    // Process a Partial Return of 1 unit via CASH
    const retRes = await returnDocument(
      jsonReq(
        `http://localhost:3100/api/documents/${document.id}/return`,
        "POST",
        {
          lines: [{ lineId: document.lines[0].id, returnQty: 1 }],
          refundMethod: "CASH",
          reason: "Client swapped size",
        }
      ),
      { params: Promise.resolve({ id: document.id }) }
    );
    expect(retRes.status).toBe(200);
    const returnedDoc = (await retRes.json()).document;
    expect(returnedDoc.lines[0].returnedQty).toBe(1);
    expect(returnedDoc.totalMinor).toBe(11520);

    // Confirm Document Detail GET
    const detailRes = await getDocumentById(
      new Request(`http://localhost:3100/api/documents/${document.id}`),
      { params: Promise.resolve({ id: document.id }) }
    );
    expect(detailRes.status).toBe(200);

    // Confirm Documents list filter
    const listRes = await getDocuments(
      new Request("http://localhost:3100/api/documents?docType=INVOICE&q=1005")
    );
    expect((await listRes.json()).documents.length).toBe(1);

    // Create + patch item + bulk price + create contact + settle contact + record expense + close shift
    const createdItemRes = await createItem(
      jsonReq("http://localhost:3100/api/items", "POST", {
        name: "Handcrafted Walnut Tray",
        priceMinor: 5000,
        costMinor: 2000,
        category: "Homeware",
      })
    );
    expect(createdItemRes.status).toBe(201);
    const newItem = (await createdItemRes.json()).item;

    const patchedItemRes = await patchItem(
      jsonReq(`http://localhost:3100/api/items/${newItem.id}`, "PATCH", {
        isFavorite: true,
      }),
      { params: Promise.resolve({ id: newItem.id }) }
    );
    expect(patchedItemRes.status).toBe(200);

    const bulkRes = await bulkPriceItems(
      jsonReq("http://localhost:3100/api/items/bulk-price", "POST", {
        percent: 5,
        category: "Homeware",
        roundTo: 50,
      })
    );
    expect(bulkRes.status).toBe(200);
    expect((await bulkRes.json()).updatedCount).toBeGreaterThan(0);

    const newContactRes = await createContact(
      jsonReq("http://localhost:3100/api/contacts", "POST", {
        name: "Darius Kaviani",
        company: "Tehran Design Lab",
      })
    );
    expect(newContactRes.status).toBe(201);

    // Settle $100 on Layla's open receivable balance
    const layla = contacts.find((c: { name: string }) =>
      c.name.includes("Layla")
    );
    const settleRes = await settleContact(
      jsonReq(
        `http://localhost:3100/api/contacts/${layla.id}/settle`,
        "POST",
        {
          amountMinor: 10000,
          method: "BANK",
          note: "Wire installment",
        }
      ),
      { params: Promise.resolve({ id: layla.id }) }
    );
    expect(settleRes.status).toBe(200);

    // Post operating expense
    const expRes = await createExpense(
      jsonReq("http://localhost:3100/api/accounting/expenses", "POST", {
        memo: "Espresso machine calibration",
        amountMinor: 8500,
        paymentMethod: "CASH",
      })
    );
    expect(expRes.status).toBe(201);

    // Check & close Shift Z-Report
    const shiftGetRes = await getShifts();
    expect(shiftGetRes.status).toBe(200);
    const shiftInfo = await shiftGetRes.json();

    const shiftCloseRes = await createShift(
      jsonReq("http://localhost:3100/api/shifts", "POST", {
        operatorName: "Marco Rossi",
        countedCashMinor: shiftInfo.expectedCashMinor,
        countedCardMinor: shiftInfo.expectedCardMinor,
        notes: "Balanced EOD drawer",
      })
    );
    expect(shiftCloseRes.status).toBe(201);

    // Verify GAAP Double-Entry Trial Balance & Balance Sheet stay 100% balanced after every mutation!
    const accRes = await getAccounting();
    expect(accRes.status).toBe(200);
    const acc = await accRes.json();
    expect(acc.statements.trialBalance.isBalanced).toBe(true);
    expect(acc.statements.trialBalance.totalDebitMinor).toBe(
      acc.statements.trialBalance.totalCreditMinor
    );
    expect(acc.statements.balanceSheet.isBalanced).toBe(true);
    expect(acc.statements.balanceSheet.totalAssetsMinor).toBe(
      acc.statements.balanceSheet.totalLiabilitiesAndEquityMinor
    );
    expect(acc.audits.some((a: { severity: string }) => a.severity === "WARN")).toBe(
      true
    );

    // Verify EMPTY reset also leaves balanced 0===0 ledger with all 14 system accounts intact
    const emptyRes = await resetWorkspace(
      jsonReq("http://localhost:3100/api/workspace/reset", "POST", {
        mode: "EMPTY",
      })
    );
    expect(emptyRes.status).toBe(200);

    const emptyAcc = await (await getAccounting()).json();
    expect(emptyAcc.accounts.length).toBe(14);
    expect(emptyAcc.statements.trialBalance.isBalanced).toBe(true);
    expect(emptyAcc.statements.balanceSheet.isBalanced).toBe(true);
  });

  it("verifies Phase 2 v1.0 routes: /api/health, /api/auth (LOGIN/PIN/DEMO/LOGOUT), /api/outflows (RBAC + aggregations + postings), /api/license, /api/webhooks/license, and white-label public portal gate", async () => {
    // Re-seed DEMO workspace first
    const resetRes = await resetWorkspace(
      jsonReq("http://localhost:3100/api/workspace/reset", "POST", {
        mode: "DEMO",
      })
    );
    expect(resetRes.status).toBe(200);
    await postLicense(
      jsonReq("http://localhost:3100/api/license", "POST", {
        action: "DEACTIVATE",
      })
    );

    // 1. /api/health
    const healthRes = await getHealth();
    expect(healthRes.status).toBe(200);
    const health = await healthRes.json();
    expect(health.ok).toBe(true);
    expect(health.version).toBe("1.0.0");
    expect(health.licenseTier).toBe("COMMUNITY");

    // 2. /api/auth (GET + LOGIN email/password + LOGIN PIN + SWITCH_DEMO_ROLE + LOGOUT)
    const authInitial = await (
      await getAuth(new Request("http://localhost:3100/api/auth"))
    ).json();
    expect(authInitial.user.role).toBe("OWNER");
    expect(authInitial.licenseTier).toBe("COMMUNITY");

    const badLogin = await postAuth(
      jsonReq("http://localhost:3100/api/auth", "POST", {
        action: "LOGIN",
        email: "owner@kasaos.dev",
        password: "wrong-password",
      })
    );
    expect(badLogin.status).toBe(401);

    const emailLogin = await postAuth(
      jsonReq("http://localhost:3100/api/auth", "POST", {
        action: "LOGIN",
        email: "owner@kasaos.dev",
        password: "kasa1234",
      })
    );
    expect(emailLogin.status).toBe(200);
    expect(emailLogin.headers.get("set-cookie")).toContain(SESSION_COOKIE_NAME);
    expect((await emailLogin.json()).user.role).toBe("OWNER");

    const pinLogin = await postAuth(
      jsonReq("http://localhost:3100/api/auth", "POST", {
        action: "LOGIN",
        pinCode: "2222",
      })
    );
    expect(pinLogin.status).toBe(200);
    const pinData = await pinLogin.json();
    expect(pinData.user.role).toBe("CASHIER");

    const prevDemo = process.env.KASA_DEMO_MODE;
    try {
      process.env.KASA_DEMO_MODE = "true";
      const switchRes = await postAuth(
        jsonReq("http://localhost:3100/api/auth", "POST", {
          action: "SWITCH_DEMO_ROLE",
          role: "ACCOUNTANT",
        })
      );
      expect(switchRes.status).toBe(200);
      expect(switchRes.headers.get("set-cookie")).toContain(
        `${DEMO_ROLE_COOKIE_NAME}=ACCOUNTANT`
      );
      expect((await switchRes.json()).user.role).toBe("ACCOUNTANT");
    } finally {
      if (prevDemo === undefined) delete process.env.KASA_DEMO_MODE;
      else process.env.KASA_DEMO_MODE = prevDemo;
    }

    const logoutRes = await postAuth(
      jsonReq("http://localhost:3100/api/auth", "POST", { action: "LOGOUT" })
    );
    expect(logoutRes.status).toBe(200);

    // 3. /api/outflows RBAC enforcement (CASHIER must get 403 on GET and POST)
    const cashierGetOutflows = await getOutflows(
      new Request("http://localhost:3100/api/outflows", {
        headers: { cookie: `${DEMO_ROLE_COOKIE_NAME}=CASHIER` },
      })
    );
    expect(cashierGetOutflows.status).toBe(403);

    const cashierPostOutflows = await postOutflows(
      new Request("http://localhost:3100/api/outflows", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${DEMO_ROLE_COOKIE_NAME}=CASHIER`,
        },
        body: JSON.stringify({
          action: "CREATE_EXPENSE",
          category: "Supplies",
          title: "Blocked cashier expense",
          amountMinor: 1000,
          paymentMethod: "CASH",
        }),
      })
    );
    expect(cashierPostOutflows.status).toBe(403);

    // Owner / Accountant GET /api/outflows
    const outflowsGetRes = await getOutflows(
      new Request("http://localhost:3100/api/outflows")
    );
    expect(outflowsGetRes.status).toBe(200);
    const outflowsInitial = await outflowsGetRes.json();
    expect(outflowsInitial.outflows.length).toBe(4);
    expect(outflowsInitial.partners.length).toBe(2);
    expect(outflowsInitial.categories).toEqual(
      expect.arrayContaining(["Commission", "Rent", "Supplies", "Utilities"])
    );
    // Active partner Sara Lindqvist has 0 draws in initial seed -> MUST still appear in partnerStats
    const saraStat = outflowsInitial.partnerStats.find(
      (p: { name: string }) => p.name === "Sara Lindqvist"
    );
    expect(saraStat).toBeDefined();
    expect(saraStat.totalDrawnMinor).toBe(0);
    expect(saraStat.drawCount).toBe(0);
    expect(outflowsInitial.itemStats.length).toBe(1);
    expect(outflowsInitial.totals.purchasedUnits).toBe(6);

    // POST /api/outflows: CREATE_PARTNER, CREATE_PURCHASE, CREATE_EXPENSE, CREATE_DRAW
    const newPartnerRes = await postOutflows(
      jsonReq("http://localhost:3100/api/outflows", "POST", {
        action: "CREATE_PARTNER",
        name: "Mina Rostami",
        roleTitle: "Design Partner",
      })
    );
    expect(newPartnerRes.status).toBe(201);
    const { partner: mina } = await newPartnerRes.json();
    expect(mina.name).toBe("Mina Rostami");

    const itemsList = (
      await (
        await getItems(new Request("http://localhost:3100/api/items"))
      ).json()
    ).items;
    const dripper = itemsList.find(
      (it: { sku: string }) => it.sku === "HOM-DRP-07"
    );
    const contactsList = (await (await getContacts()).json()).contacts;
    const kyotoVendor = contactsList.find(
      (c: { type: string }) => c.type === "VENDOR"
    );

    const purchaseRes = await postOutflows(
      jsonReq("http://localhost:3100/api/outflows", "POST", {
        action: "CREATE_PURCHASE",
        contactId: kyotoVendor.id,
        paymentMethod: "BANK",
        paidMinor: 4000,
        lines: [{ itemId: dripper.id, qty: 4, unitCostMinor: 2100 }],
        notes: "Additional pour-over restock",
      })
    );
    expect(purchaseRes.status).toBe(201);
    const purchasePayload = await purchaseRes.json();
    expect(purchasePayload.outflow.amountMinor).toBe(8400);
    expect(purchasePayload.outflow.paidMinor).toBe(4000);

    const expenseOutflowRes = await postOutflows(
      jsonReq("http://localhost:3100/api/outflows", "POST", {
        action: "CREATE_EXPENSE",
        category: "Marketing",
        title: "Launch Film Color Grading",
        amountMinor: 12000,
        paymentMethod: "BANK",
      })
    );
    expect(expenseOutflowRes.status).toBe(201);

    const drawOutflowRes = await postOutflows(
      jsonReq("http://localhost:3100/api/outflows", "POST", {
        action: "CREATE_DRAW",
        partnerId: mina.id,
        amountMinor: 25000,
        paymentMethod: "CASH",
        notes: "Partner distribution",
      })
    );
    expect(drawOutflowRes.status).toBe(201);

    const afterOutflows = await (
      await getOutflows(
        new Request("http://localhost:3100/api/outflows?kind=PARTNER_DRAW")
      )
    ).json();
    expect(afterOutflows.outflows.length).toBe(2);
    expect(afterOutflows.categories).toContain("Marketing");
    const minaStat = afterOutflows.partnerStats.find(
      (p: { partnerId: string }) => p.partnerId === mina.id
    );
    expect(minaStat.totalDrawnMinor).toBe(25000);
    expect(minaStat.drawCount).toBe(1);

    // Double-entry ledger remains strictly balanced after all outflows
    const accAfterOutflows = await (await getAccounting()).json();
    expect(accAfterOutflows.statements.trialBalance.isBalanced).toBe(true);
    expect(accAfterOutflows.statements.balanceSheet.isBalanced).toBe(true);

    // 4. /api/webhooks/license, /api/license, and /api/public/documents/[token] white-label gate
    const portalCommunity = await (
      await getPublicDocumentAlias(
        new Request(
          "http://localhost:3100/api/public/documents/kasa-pub-inv-1001"
        ),
        { params: Promise.resolve({ token: "kasa-pub-inv-1001" }) }
      )
    ).json();
    expect(portalCommunity.workspace.licenseTier).toBe("COMMUNITY");
    expect(portalCommunity.workspace.hidePoweredBy).toBe(false);

    // Test webhook with HMAC protection
    const prevPolarSecret = process.env.POLAR_WEBHOOK_SECRET;
    let mintedProKey = "";
    try {
      process.env.POLAR_WEBHOOK_SECRET = "polar-test-webhook-secret";
      const webhookPayloadStr = JSON.stringify({
        type: "order.created",
        data: {
          customer: {
            email: "founder@ateliernorth.co",
            name: "Atelier North",
          },
          product: {
            name: "KasaOS Pro Lifetime",
            metadata: { tier: "PRO" },
          },
        },
      });

      const unauthWebhook = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-polar-signature": "bad-sig",
          },
          body: webhookPayloadStr,
        })
      );
      expect(unauthWebhook.status).toBe(401);

      const validHmac = createHmac("sha256", "polar-test-webhook-secret")
        .update(webhookPayloadStr, "utf8")
        .digest("hex");

      const okWebhook = await postLicenseWebhook(
        new Request("http://localhost:3100/api/webhooks/license", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-polar-signature": validHmac,
          },
          body: webhookPayloadStr,
        })
      );
      expect(okWebhook.status).toBe(200);
      const webhookJson = await okWebhook.json();
      expect(webhookJson.ok).toBe(true);
      expect(webhookJson.tier).toBe("PRO");
      expect(webhookJson.email).toBe("founder@ateliernorth.co");
      expect(webhookJson.licenseKey).toMatch(/^AUREX-PRO-/);
      mintedProKey = webhookJson.licenseKey;
    } finally {
      if (prevPolarSecret === undefined) delete process.env.POLAR_WEBHOOK_SECRET;
      else process.env.POLAR_WEBHOOK_SECRET = prevPolarSecret;
    }

    // Activate PRO license via /api/license
    const badLicenseRes = await postLicense(
      jsonReq("http://localhost:3100/api/license", "POST", {
        licenseKey: "AUREX-PRO-invalid-0000000000000000",
      })
    );
    expect(badLicenseRes.status).toBe(400);

    const activateRes = await postLicense(
      jsonReq("http://localhost:3100/api/license", "POST", {
        licenseKey: mintedProKey || DEMO_INSPECTION_PRO_KEY,
      })
    );
    expect(activateRes.status).toBe(200);
    const activatedJson = await activateRes.json();
    expect(activatedJson.licenseTier).toBe("PRO");
    expect(activatedJson.capabilities.hidePoweredBy).toBe(true);

    const getLicAfter = await (await getLicense()).json();
    expect(getLicAfter.licenseTier).toBe("PRO");
    expect(getLicAfter.licenseKeyMasked).toContain("••••••••");

    // Public portal now hides Powered by KasaOS badge!
    const portalPro = await (
      await getPublicDocumentAlias(
        new Request(
          "http://localhost:3100/api/public/documents/kasa-pub-inv-1001"
        ),
        { params: Promise.resolve({ token: "kasa-pub-inv-1001" }) }
      )
    ).json();
    expect(portalPro.workspace.licenseTier).toBe("PRO");
    expect(portalPro.workspace.hidePoweredBy).toBe(true);

    // Deactivate back to COMMUNITY
    const deactivateRes = await postLicense(
      jsonReq("http://localhost:3100/api/license", "POST", {
        action: "DEACTIVATE",
      })
    );
    expect(deactivateRes.status).toBe(200);
    expect((await deactivateRes.json()).licenseTier).toBe("COMMUNITY");
  });
});
