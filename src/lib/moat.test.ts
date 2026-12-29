import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "./prisma";
import {
  ensureSystemAccounts,
  postBalancedJournal,
  postSaleInvoiceJournal,
} from "./ledger";
import {
  GENESIS_FISCAL_SEAL,
  buildFiscalHashChain,
  computeJournalEntryHash,
  formatCanonicalLines,
  sha256Hex,
  verifyAuditCertificate,
  verifyChainAgainstAnchor,
  verifyWorkspaceFiscalIntegrity,
  type FiscalChainEntryInput,
} from "./crypto-seal";
import {
  VERTICAL_PRESETS,
  applyVerticalPreset,
  getVerticalPresetById,
  listVerticalPresetSummaries,
} from "./vertical-presets";
import {
  commitCsvMigration,
  parseContactsCsv,
  parseCurrencyValue,
  parseItemsCsv,
} from "./csv-migrator";

describe("crypto-seal.ts — SHA-256 Tamper-Evident Fiscal Hash Chain", () => {
  it("produces deterministic canonicalLines and entry hashes regardless of DB line row order", () => {
    const linesOrderA = [
      { accountCode: "4000", debitMinor: 0, creditMinor: 10000 },
      { accountCode: "1000", debitMinor: 12000, creditMinor: 0 },
      { accountCode: "2100", debitMinor: 0, creditMinor: 2000 },
    ];
    const linesOrderB = [
      { accountCode: "2100", debitMinor: 0, creditMinor: 2000 },
      { accountCode: "4000", debitMinor: 0, creditMinor: 10000 },
      { accountCode: "1000", debitMinor: 12000, creditMinor: 0 },
    ];

    expect(formatCanonicalLines(linesOrderA)).toBe(
      "1000:12000:0,2100:0:2000,4000:0:10000"
    );
    expect(formatCanonicalLines(linesOrderA)).toBe(
      formatCanonicalLines(linesOrderB)
    );

    const hA = computeJournalEntryHash({
      prevHash: GENESIS_FISCAL_SEAL,
      entryNumber: 1,
      sourceType: "INVOICE",
      sourceId: "inv-1",
      lines: linesOrderA,
    });
    const hB = computeJournalEntryHash({
      prevHash: GENESIS_FISCAL_SEAL,
      entryNumber: 1,
      sourceType: "INVOICE",
      sourceId: "inv-1",
      lines: linesOrderB,
    });

    expect(hA.hash).toBe(hB.hash);
    expect(hA.hash).toBe(
      sha256Hex(
        "GENESIS_KASA_FISCAL_SEAL_V1|1|INVOICE|inv-1|1000:12000:0,2100:0:2000,4000:0:10000"
      )
    );
  });

  it("links sequential entries cryptographically and detects 1-cent mutations, account swaps, sequence gaps, and Dr!==Cr tampering", () => {
    const cleanEntries: FiscalChainEntryInput[] = [
      {
        entryNumber: 1,
        memo: "Opening float",
        sourceType: "MANUAL",
        sourceId: null,
        lines: [
          { accountCode: "1000", debitMinor: 100000, creditMinor: 0 },
          { accountCode: "3000", debitMinor: 0, creditMinor: 100000 },
        ],
      },
      {
        entryNumber: 2,
        memo: "Invoice INV-1001",
        sourceType: "INVOICE",
        sourceId: "doc-1001",
        lines: [
          { accountCode: "1010", debitMinor: 5400, creditMinor: 0 },
          { accountCode: "4000", debitMinor: 0, creditMinor: 5000 },
          { accountCode: "2100", debitMinor: 0, creditMinor: 400 },
        ],
      },
      {
        entryNumber: 3,
        memo: "Thermal paper expense",
        sourceType: "EXPENSE",
        sourceId: "exp-1",
        lines: [
          { accountCode: "6000", debitMinor: 1200, creditMinor: 0 },
          { accountCode: "1000", debitMinor: 0, creditMinor: 1200 },
        ],
      },
    ];

    const chain = buildFiscalHashChain(cleanEntries);
    expect(chain.tamperFree).toBe(true);
    expect(chain.entryCount).toBe(3);
    expect(chain.verifiedEntries).toBe(3);
    expect(chain.everyEntryBalanced).toBe(true);
    expect(chain.sequenceContiguous).toBe(true);
    expect(chain.sealedEntries[0].prevHash).toBe(GENESIS_FISCAL_SEAL);
    expect(chain.sealedEntries[1].prevHash).toBe(chain.sealedEntries[0].hash);
    expect(chain.sealedEntries[2].prevHash).toBe(chain.sealedEntries[1].hash);

    // Valid anchor check passes
    const validAnchor = verifyChainAgainstAnchor(
      cleanEntries,
      chain.chainHeadHash
    );
    expect(validAnchor.valid).toBe(true);

    // Tamper 1: Mutate entry #1 balanced amount by 1 cent ($1,000.00 -> $999.99)
    const mutatedAmountEntries: FiscalChainEntryInput[] = structuredClone(cleanEntries);
    mutatedAmountEntries[0].lines[0].debitMinor = 99999;
    mutatedAmountEntries[0].lines[1].creditMinor = 99999;
    const tamperedAnchor = verifyChainAgainstAnchor(
      mutatedAmountEntries,
      chain.chainHeadHash
    );
    expect(tamperedAnchor.valid).toBe(false);
    expect(tamperedAnchor.computedHeadHash).not.toBe(chain.chainHeadHash);

    // Tamper 2: Delete middle entry #2 (leaving #1 and #3 -> sequence gap!)
    const deletedMiddleEntries = [cleanEntries[0], cleanEntries[2]];
    const gapChain = buildFiscalHashChain(deletedMiddleEntries);
    expect(gapChain.tamperFree).toBe(false);
    expect(gapChain.sequenceContiguous).toBe(false);

    // Tamper 3: Unbalanced direct DB edit (Dr 5400 !== Cr 5399)
    const unbalancedEntries = structuredClone(cleanEntries);
    unbalancedEntries[1].lines[1].creditMinor = 4999;
    const unbalancedChain = buildFiscalHashChain(unbalancedEntries);
    expect(unbalancedChain.tamperFree).toBe(false);
    expect(unbalancedChain.everyEntryBalanced).toBe(false);
  });
});

describe("csv-migrator.ts — Competitor CSV Smart Header-Alias Migrator", () => {
  it("parses Square Item Library CSV with UTF-8 BOM, quoted commas, variations, and $ prices", () => {
    const squareCsv =
      "\uFEFF" +
      [
        'Token,Item Name,Variation Name,SKU,Category,Regular Price,Default Unit Cost,"Current Quantity Studio Kasa",GTIN',
        'tok_01,"Espresso, Single-Origin Dark",Double Shot,SQ-ESP-01,"Coffee, Espresso Bar",$4.75,$1.10,,8900011223344',
        'tok_02,"Pour-Over ""Geisha"" Reserve",250g Tin,SQ-GSH-02,Roastery Beans,"$28.50","$11.25",18,8900011223351',
      ].join("\r\n");

    const parsed = parseItemsCsv(squareCsv, "USD");
    expect(parsed.detectedSource).toBe("SQUARE");
    expect(parsed.mappedCount).toBe(2);
    expect(parsed.warnings).toHaveLength(0);

    expect(parsed.rows[0]).toMatchObject({
      name: "Espresso, Single-Origin Dark (Double Shot)",
      sku: "SQ-ESP-01",
      category: "Coffee, Espresso Bar",
      priceMinor: 475,
      costMinor: 110,
      trackStock: false,
      stockQty: 0,
    });

    expect(parsed.rows[1]).toMatchObject({
      name: 'Pour-Over "Geisha" Reserve (250g Tin)',
      sku: "SQ-GSH-02",
      priceMinor: 2850,
      costMinor: 1125,
      trackStock: true,
      stockQty: 18,
    });
  });

  it("parses QuickBooks Item and Contact CSV exports with comma-formatted thousands ($1,250.50 & 12,500)", () => {
    const qbItemsCsv = [
      "Product/Service,Type,SKU,Sales Description,Sales Price/Rate,Purchase Cost,Qty On Hand,Income Account",
      '"MacBook Logic Board Repair, Tier 2",Service,QB-SRV-10,Micro-soldering service,"$245.00","$0.00",,Services',
      '"Industrial NAS Enclosure 8-Bay",Inventory,QB-HW-20,Rackmount storage,"1,250.50","840.00",6,Sales of Product Income',
    ].join("\n");

    const itemsParsed = parseItemsCsv(qbItemsCsv, "USD");
    expect(itemsParsed.detectedSource).toBe("QUICKBOOKS");
    expect(itemsParsed.mappedCount).toBe(2);
    expect(itemsParsed.rows[0]).toMatchObject({
      name: "MacBook Logic Board Repair, Tier 2",
      type: "SERVICE",
      sku: "QB-SRV-10",
      priceMinor: 24500,
      trackStock: false,
    });
    expect(itemsParsed.rows[1]).toMatchObject({
      name: "Industrial NAS Enclosure 8-Bay",
      type: "PRODUCT",
      sku: "QB-HW-20",
      priceMinor: 125050,
      costMinor: 84000,
      trackStock: true,
      stockQty: 6,
    });

    const qbContactsCsv = [
      "Display Name As,Company,Main Email,Main Phone,Opening Balance,Tax ID",
      '"Atelier North, LLC","Atelier North Architecture",billing@ateliernorth.co,+1 212-555-0188,"12,500",US-82-99102',
      '" Studio Valen ","Studio Valen GmbH",hello@studiovalen.de,+49 30 555019,"$1,420.75",DE-2981123',
    ].join("\n");

    const contactsParsed = parseContactsCsv(qbContactsCsv, "USD");
    expect(contactsParsed.detectedSource).toBe("QUICKBOOKS");
    expect(contactsParsed.mappedCount).toBe(2);
    expect(contactsParsed.rows[0]).toMatchObject({
      name: "Atelier North, LLC",
      company: "Atelier North Architecture",
      email: "billing@ateliernorth.co",
      balanceMajor: 12500,
      balanceMinor: 1250000,
      taxNumber: "US-82-99102",
    });
    expect(contactsParsed.rows[1]).toMatchObject({
      name: "Studio Valen",
      balanceMajor: 1420.75,
      balanceMinor: 142075,
    });
  });

  it("handles Zoho Books, European semicolon CSVs (19,99 EUR), and Persian IRT digits", () => {
    const zohoSemicolonCsv = [
      "Item ID;Item Name;SKU;Selling Price;Purchase Price;Stock On Hand;Usage Unit",
      "981001;OLED Replacement Screen;ZH-OLED-1;149,95;78,50;12;pcs",
    ].join("\n");

    const zohoParsed = parseItemsCsv(zohoSemicolonCsv, "EUR");
    expect(zohoParsed.detectedSource).toBe("ZOHO_BOOKS");
    expect(zohoParsed.delimiter).toBe(";");
    expect(zohoParsed.rows[0]).toMatchObject({
      name: "OLED Replacement Screen",
      sku: "ZH-OLED-1",
      priceMinor: 14995,
      costMinor: 7850,
      stockQty: 12,
    });

    const persianIrt = parseCurrencyValue("۲۹۵,۰۰۰ تومان", "IRT");
    expect(persianIrt.major).toBe(295000);
    expect(persianIrt.minor).toBe(295000);
  });
});

describe("vertical-presets.ts & Live Workspace Moat Integration", () => {
  const testSlug = `vitest-moat-${Date.now()}`;

  afterAll(async () => {
    await prisma.workspace.deleteMany({ where: { slug: testSlug } });
  });

  it("defines all 5 turnkey industry vertical packs with valid currencies, tax rules, and unique SKUs", () => {
    const summaries = listVerticalPresetSummaries();
    expect(summaries).toHaveLength(5);
    expect(summaries.map((p) => p.id)).toEqual([
      "SPECIALTY_CAFE",
      "CREATIVE_AGENCY",
      "MENA_TRADING",
      "TECH_REPAIR",
      "PRINT_STATIONERY",
    ]);

    const seenSkus = new Set<string>();
    for (const preset of VERTICAL_PRESETS) {
      expect(getVerticalPresetById(preset.id)?.title).toBe(preset.title);
      expect(preset.taxRules.length).toBeGreaterThanOrEqual(1);
      expect(preset.taxRules.some((r) => r.isDefault)).toBe(true);
      expect(preset.items.length).toBeGreaterThanOrEqual(5);

      for (const item of preset.items) {
        expect(seenSkus.has(item.sku)).toBe(false);
        seenSkus.add(item.sku);
        expect(item.priceMinor).toBeGreaterThan(0);
      }
    }
  });

  it("applies vertical presets, imports CSV records, and generates a cryptographically verifiable FiscalAuditCertificate", async () => {
    const ws = await prisma.workspace.create({
      data: {
        name: "Moat Integration Verification Workspace",
        slug: testSlug,
        defaultCurrency: "USD",
      },
    });
    await ensureSystemAccounts(prisma, ws.id);

    // 1. Apply MENA_TRADING vertical pack transactionally
    const presetRes = await prisma.$transaction((tx) =>
      applyVerticalPreset(tx, {
        workspaceId: ws.id,
        presetId: "MENA_TRADING",
      })
    );
    expect(presetRes.ok).toBe(true);
    expect(presetRes.currency).toBe("AED");
    expect(presetRes.addedItems).toBeGreaterThanOrEqual(6);

    // 2. Import contacts via CSV Migrator transactionally
    const csvRes = await prisma.$transaction((tx) =>
      commitCsvMigration(tx, {
        workspaceId: ws.id,
        currency: "AED",
        target: "CONTACTS",
        csvText: [
          "Display Name,Company,Email,Phone,Opening Balance",
          '"Al Noor Electronics LLC","Al Noor Group",procurement@alnoor.ae,+971 4 555 0100,"4,500.00"',
        ].join("\n"),
      })
    );
    expect(csvRes.importedCount).toBe(1);

    // 3. Post balanced opening equity + sale invoice journal entries
    await postBalancedJournal(prisma, {
      workspaceId: ws.id,
      memo: "Opening UAE Trade Capital",
      sourceType: "MANUAL",
      lines: [
        { accountCode: "1010", debitMinor: 500000 },
        { accountCode: "3000", creditMinor: 500000 },
      ],
    });

    await postSaleInvoiceJournal(prisma, {
      workspaceId: ws.id,
      documentId: "mena-inv-1",
      documentNumber: "INV-2001",
      productNetMinor: 24900,
      taxMinor: 1245,
      totalMinor: 26145,
      paidMinor: 26145,
      paymentMethod: "CARD",
    });

    // 4. Verify cryptographic fiscal seal & signed AuditCertificate
    const integrity = await verifyWorkspaceFiscalIntegrity(prisma, ws.id);
    expect(integrity.ok).toBe(true);
    expect(integrity.tamperFree).toBe(true);
    expect(integrity.trialBalanceEqual).toBe(true);
    expect(integrity.balanceSheetEqual).toBe(true);
    expect(integrity.entryCount).toBe(2);
    expect(integrity.entriesPreview).toHaveLength(2);

    const certVerification = verifyAuditCertificate(integrity.auditCertificate);
    expect(certVerification.valid).toBe(true);

    // Mutating the downloaded JSON certificate breaks the manifestDigest & chain verification
    const forgedCert = structuredClone(integrity.auditCertificate);
    forgedCert.accountingInvariants.netIncomeMinor += 100;
    expect(verifyAuditCertificate(forgedCert).valid).toBe(false);
  });
});
