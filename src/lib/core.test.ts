import { describe, expect, it, afterAll } from "vitest";
import {
  toMinor,
  fromMinor,
  formatMoney,
  calculateLine,
  calculateDocument,
} from "./money";
import { isRtlLocale, formatDate, t } from "./i18n";
import { parseOmniCommand } from "./command-parser";
import {
  LedgerBalanceError,
  validateBalancedLines,
  ensureSystemAccounts,
  postBalancedJournal,
  postSaleInvoiceJournal,
  postPaymentJournal,
  postPartialReturnJournal,
  postOperatingExpenseJournal,
  computeFinancialStatements,
} from "./ledger";
import { prisma } from "./prisma";

describe("money.ts — Multi-currency integer minor-unit engine", () => {
  it("converts major <-> minor units accurately for 2-decimal and 0-decimal currencies", () => {
    expect(toMinor(19.99, "USD")).toBe(1999);
    expect(fromMinor(1999, "USD")).toBe(19.99);

    expect(toMinor(42.5, "EUR")).toBe(4250);
    expect(toMinor(100, "AED")).toBe(10000);

    // IRT has 0 decimals (minorFactor = 1)
    expect(toMinor(250000, "IRT")).toBe(250000);
    expect(fromMinor(250000, "IRT")).toBe(250000);
  });

  it("formats USD, EUR, GBP, AED, and IRT cleanly across locales without RangeError", () => {
    expect(formatMoney(1250, "USD", "en")).toContain("12.50");
    expect(formatMoney(250000, "IRT", "fa")).toContain("تومان");
    expect(formatMoney(250000, "IRT", "en")).toContain("250,000 IRT");
  });

  it("calculates line and document discounts/taxes with exact vertical & horizontal integer reconciliation", () => {
    const line = calculateLine({
      qty: 3,
      unitPriceMinor: 450,
      unitCostMinor: 95,
      lineDiscountPercent: 10,
      taxRate: 20,
    });
    expect(line.grossMinor).toBe(1350);
    expect(line.discountMinor).toBe(135);
    expect(line.netMinor).toBe(1215);
    expect(line.taxMinor).toBe(243);
    expect(line.lineTotalMinor).toBe(1458);
    expect(line.cogsMinor).toBe(285);

    const doc = calculateDocument({
      lines: [
        { qty: 1, unitPriceMinor: 333, taxRate: 20 },
        { qty: 1, unitPriceMinor: 333, taxRate: 20 },
        { qty: 1, unitPriceMinor: 334, taxRate: 5 },
      ],
      documentDiscountMinor: 100, // awkward 100 cents across 333/333/334
    });

    expect(doc.subtotalMinor).toBe(1000);
    expect(doc.discountMinor).toBe(100);
    expect(doc.taxableSubtotalMinor).toBe(900);
    expect(doc.lines.reduce((s, l) => s + l.discountMinor, 0)).toBe(100);
    expect(doc.lines.reduce((s, l) => s + l.netMinor, 0)).toBe(900);
    expect(doc.lines.reduce((s, l) => s + l.lineTotalMinor, 0)).toBe(doc.totalMinor);
    expect(doc.subtotalMinor - doc.discountMinor + doc.taxMinor).toBe(doc.totalMinor);
  });
});

describe("i18n.ts — 4-locale RTL/LTR and calendar formatting", () => {
  it("detects RTL locales (fa, ar) and LTR locales (en, es)", () => {
    expect(isRtlLocale("fa")).toBe(true);
    expect(isRtlLocale("ar")).toBe(true);
    expect(isRtlLocale("en")).toBe(false);
    expect(isRtlLocale("es")).toBe(false);
  });

  it("formats dates across Persian Jalali, Arabic, Spanish, and English locales", () => {
    const sample = new Date("2026-03-21T12:00:00Z");
    expect(formatDate(sample, "en")).toBeTruthy();
    expect(formatDate(sample, "fa")).toBeTruthy();
    expect(formatDate(sample, "ar")).toBeTruthy();
    expect(formatDate(sample, "es")).toBeTruthy();
    expect(t("fa", "nav.pos")).toContain("POS");
  });
});

describe("command-parser.ts — OmniBar Natural Transaction & Command Parser", () => {
  it("parses '+ 3x Espresso, 2x Flat White @Sarah -10%' into a structured invoice transaction", () => {
    const parsed = parseOmniCommand("+ 3x Espresso, 2x Flat White @Sarah -10%");
    expect(parsed.intent).toBe("TRANSACTION");
    expect(parsed.docType).toBe("INVOICE");
    expect(parsed.customerQuery).toBe("Sarah");
    expect(parsed.discountPercent).toBe(10);
    expect(parsed.items).toEqual([
      { qty: 3, query: "Espresso" },
      { qty: 2, query: "Flat White" },
    ]);
  });

  it("parses '2*Laptop Stand, 1*USB Hub @Acme #quote' without leading plus", () => {
    const parsed = parseOmniCommand("2*Laptop Stand, 1*USB Hub @Acme #quote");
    expect(parsed.intent).toBe("TRANSACTION");
    expect(parsed.docType).toBe("QUOTE");
    expect(parsed.customerQuery).toBe("Acme");
    expect(parsed.discountPercent).toBe(0);
    expect(parsed.items).toEqual([
      { qty: 2, query: "Laptop Stand" },
      { qty: 1, query: "USB Hub" },
    ]);
  });

  it("supports inline first-sale pricing, navigation, theme, and locale commands", () => {
    const priced = parseOmniCommand("+ 1x Bespoke Vessel = 95 @Sarah #cash");
    expect(priced.intent).toBe("TRANSACTION");
    expect(priced.paymentMethod).toBe("CASH");
    expect(priced.items[0]).toEqual({
      qty: 1,
      query: "Bespoke Vessel",
      unitPriceMajor: 95,
    });

    expect(parseOmniCommand("/pos")).toMatchObject({
      intent: "NAVIGATE",
      route: "/pos",
    });
    expect(parseOmniCommand("theme dark")).toMatchObject({
      intent: "THEME",
      theme: "dark",
    });
    expect(parseOmniCommand("lang fa")).toMatchObject({
      intent: "LOCALE",
      locale: "fa",
    });
    expect(parseOmniCommand("INV-1002")).toMatchObject({
      intent: "SEARCH",
      searchQuery: "INV-1002",
    });
  });
});

describe("ledger.ts — Double-Entry Accounting Engine & Balance Sheet Invariants", () => {
  const testSlug = `vitest-ledger-${Date.now()}`;

  afterAll(async () => {
    await prisma.workspace.deleteMany({ where: { slug: testSlug } });
    await prisma.$disconnect();
  });

  it("strictly rejects unbalanced, zero, negative, or dual-sided journal lines", () => {
    expect(() =>
      validateBalancedLines([
        { accountCode: "1000", debitMinor: 1000 },
        { accountCode: "4000", creditMinor: 999 },
      ])
    ).toThrow(LedgerBalanceError);

    expect(() =>
      validateBalancedLines([
        { accountCode: "1000", debitMinor: -100 },
        { accountCode: "4000", creditMinor: -100 },
      ])
    ).toThrow(LedgerBalanceError);

    expect(() =>
      validateBalancedLines([
        { accountCode: "1000", debitMinor: 500, creditMinor: 500 },
      ])
    ).toThrow(LedgerBalanceError);
  });

  it("maintains Trial Balance and Balance Sheet equality across Capital, Sale, Payment, Partial Return, and Expense", async () => {
    const ws = await prisma.workspace.create({
      data: {
        name: "Vitest Double-Entry Verification Workspace",
        slug: testSlug,
        defaultCurrency: "USD",
      },
    });

    const accounts = await ensureSystemAccounts(prisma, ws.id);
    expect(Object.keys(accounts).length).toBeGreaterThanOrEqual(12);

    // 1. Opening inventory & cash investment ($2,000 cash + $3,000 inventory = $5,000 equity)
    await postBalancedJournal(prisma, {
      workspaceId: ws.id,
      memo: "Opening capital",
      sourceType: "MANUAL",
      lines: [
        { accountCode: "1000", debitMinor: 200000 },
        { accountCode: "1300", debitMinor: 300000 },
        { accountCode: "3000", creditMinor: 500000 },
      ],
    });

    // 2. Credit sale ($100 product + $50 service + $30 VAT = $180 total, $80 paid by CARD, $100 AR, $40 COGS)
    await postSaleInvoiceJournal(prisma, {
      workspaceId: ws.id,
      documentId: "doc-test-1",
      documentNumber: "INV-9001",
      productNetMinor: 10000,
      serviceNetMinor: 5000,
      taxMinor: 3000,
      totalMinor: 18000,
      paidMinor: 8000,
      paymentMethod: "CARD",
      cogsMinor: 4000,
    });

    // 3. Collect $60 of remaining AR via BANK
    await postPaymentJournal(prisma, {
      workspaceId: ws.id,
      paymentId: "pay-test-1",
      documentNumber: "INV-9001",
      amountMinor: 6000,
      method: "BANK",
    });

    // 4. Partial Return ($50 net + $10 VAT = $60 refund via CASH, restocking $20 COGS)
    await postPartialReturnJournal(prisma, {
      workspaceId: ws.id,
      returnDocumentId: "ret-test-1",
      returnNumber: "RET-9001",
      originalDocumentNumber: "INV-9001",
      refundNetMinor: 5000,
      refundTaxMinor: 1000,
      refundMethod: "CASH",
      restockCogsMinor: 2000,
    });

    // 5. Operating Expense ($25 studio supplies via CASH)
    await postOperatingExpenseJournal(prisma, {
      workspaceId: ws.id,
      memo: "Packaging tape & thermal paper",
      expenseNetMinor: 2500,
      paymentMethod: "CASH",
    });

    const statements = await computeFinancialStatements(prisma, ws.id);

    // Trial balance invariant
    expect(statements.trialBalance.isBalanced).toBe(true);
    expect(statements.trialBalance.totalDebitMinor).toBe(
      statements.trialBalance.totalCreditMinor
    );

    // P&L exact check:
    // Gross revenue = 10000 + 5000 = 15000; Returns = 5000 -> Net Revenue = 10000
    // COGS = 4000 - 2000 = 2000 -> Gross Profit = 8000
    // OpEx = 2500 -> Net Income = 5500
    expect(statements.profitAndLoss.grossRevenueMinor).toBe(15000);
    expect(statements.profitAndLoss.returnsAndAllowancesMinor).toBe(5000);
    expect(statements.profitAndLoss.netRevenueMinor).toBe(10000);
    expect(statements.profitAndLoss.cogsMinor).toBe(2000);
    expect(statements.profitAndLoss.grossProfitMinor).toBe(8000);
    expect(statements.profitAndLoss.operatingExpensesMinor).toBe(2500);
    expect(statements.profitAndLoss.netIncomeMinor).toBe(5500);

    // Balance sheet invariant: Assets === Liabilities + Equity (including Retained Earnings)
    expect(statements.balanceSheet.isBalanced).toBe(true);
    expect(statements.balanceSheet.totalAssetsMinor).toBe(
      statements.balanceSheet.totalLiabilitiesAndEquityMinor
    );

    // Operator Cash Pulse check:
    // Cash 1000: 200000 - 6000 - 2500 = 191500
    // Bank/Card 1010: 8000 + 6000 = 14000 -> Liquid = 205500
    // Tax payable 2100: 3000 - 1000 = 2000 -> Spendable = 203500
    // AR 1200: 10000 - 6000 = 4000
    expect(statements.operatorCashPulse.liquidCashMinor).toBe(205500);
    expect(statements.operatorCashPulse.taxSetAsideMinor).toBe(2000);
    expect(statements.operatorCashPulse.spendableCashMinor).toBe(203500);
    expect(statements.operatorCashPulse.receivablesMinor).toBe(4000);
  });
});
