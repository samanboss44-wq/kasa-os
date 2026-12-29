import { prisma, type PrismaTx } from "./prisma";
import { calculateDocument } from "./money";
import { hashPassword } from "./auth";
import {
  ensureSystemAccounts,
  postBalancedJournal,
  postInventoryPurchase,
  postOperatingExpense,
  postPartnerDraw,
  postPaymentJournal,
  postSaleInvoiceJournal,
} from "./ledger";

export const DEMO_RESET_INTERVAL_MS = 60 * 60 * 1000; // 60 minutes

export function isDemoMode(): boolean {
  return process.env.KASA_DEMO_MODE === "true";
}

export async function ensureDefaultWorkspaceUsers(
  tx: PrismaTx,
  workspaceId: string
) {
  const existingCount = await tx.user.count({ where: { workspaceId } });
  if (existingCount > 0) return;

  await seedDefaultWorkspaceUsers(tx, workspaceId);
}

export async function seedDefaultWorkspaceUsers(
  tx: PrismaTx,
  workspaceId: string
) {
  await tx.user.deleteMany({ where: { workspaceId } });

  const ownerHash = hashPassword("kasa1234");
  const cashierHash = hashPassword("kasa1234");
  const cpaHash = hashPassword("kasa1234");

  const owner = await tx.user.create({
    data: {
      workspaceId,
      email: "owner@kasaos.dev",
      name: "Elena Vance",
      role: "OWNER",
      passwordHash: ownerHash,
      pinCode: "1111",
      isActive: true,
    },
  });

  const cashier = await tx.user.create({
    data: {
      workspaceId,
      email: "cashier@kasaos.dev",
      name: "Marco Rossi",
      role: "CASHIER",
      passwordHash: cashierHash,
      pinCode: "2222",
      isActive: true,
    },
  });

  const accountant = await tx.user.create({
    data: {
      workspaceId,
      email: "cpa@kasaos.dev",
      name: "Claire Moreau, CPA",
      role: "ACCOUNTANT",
      passwordHash: cpaHash,
      pinCode: "3333",
      isActive: true,
    },
  });

  return { owner, cashier, accountant };
}

/**
 * Populate a clean workspace with Studio Kasa's balanced demo dataset:
 * - 14 GAAP system accounts
 * - 3 RBAC demo users (`owner@kasaos.dev`, `cashier@kasaos.dev`, `cpa@kasaos.dev`)
 * - 2 partners (`Alex Rivera`, `Sara Lindqvist`)
 * - 3 tax rules, 14 catalog items (including 2 unpriced items for first-sale auto-pricing)
 * - 4 contacts (3 international customers + 1 vendor)
 * - 4 invoices + 1 quote + payments
 * - 1 inventory purchase (with bank + AP split), 2 operating expenses (including commission), 1 partner draw
 * - Shift Z-report & audit trail
 */
export async function seedStudioKasaDemoData(
  tx: PrismaTx,
  workspaceId: string
) {
  const now = new Date();

  const updatedWorkspace = await tx.workspace.update({
    where: { id: workspaceId },
    data: {
      name: "Studio Kasa — Global Concept Store",
      defaultCurrency: "USD",
      taxLabel: "VAT",
      taxId: "GB-948-2201-77",
      address: "42 Mercer Street, SoHo, New York, NY 10013",
      phone: "+1 (212) 555-0194",
      email: "hello@studiokasa.io",
      loyaltyRate: 5,
      nextDocNumber: 1005,
      lastDemoResetAt: now,
    },
  });
  const tokenPrefix =
    updatedWorkspace.slug === "studio-kasa"
      ? "kasa-pub"
      : `${updatedWorkspace.slug}-pub`;

  // 1. Ensure 14 System Accounts + 3 RBAC Users + 2 Partners
  await ensureSystemAccounts(tx, workspaceId);
  await seedDefaultWorkspaceUsers(tx, workspaceId);

  const alexPartner = await tx.partner.create({
    data: {
      workspaceId,
      name: "Alex Rivera",
      roleTitle: "Co-Founder & Creative Director",
      isActive: true,
    },
  });

  await tx.partner.create({
    data: {
      workspaceId,
      name: "Sara Lindqvist",
      roleTitle: "Managing Partner & Operations",
      isActive: true,
    },
  });

  // 2. Three Realistic Tax Rules
  const taxStandard = await tx.taxRule.create({
    data: {
      workspaceId,
      name: "Standard VAT 20%",
      rate: 20,
      isDefault: true,
    },
  });

  const taxReduced = await tx.taxRule.create({
    data: {
      workspaceId,
      name: "Reduced Hospitality 5%",
      rate: 5,
      isDefault: false,
    },
  });

  const taxExempt = await tx.taxRule.create({
    data: {
      workspaceId,
      name: "Tax Exempt 0%",
      rate: 0,
      isDefault: false,
    },
  });

  // 3. Fourteen Realistic Products & Services (12 priced + 2 unpriced)
  const catalogSpecs: Array<{
    type: "PRODUCT" | "SERVICE";
    name: string;
    sku: string;
    barcode: string | null;
    category: string;
    unit: string;
    costMinor: number;
    priceMinor: number;
    trackStock: boolean;
    stockQty: number;
    lowStockThreshold?: number;
    taxRuleId: string;
    isFavorite: boolean;
  }> = [
    {
      type: "PRODUCT",
      name: "Single-Origin Espresso",
      sku: "CAF-ESP-01",
      barcode: "8901000000011",
      category: "Coffee Bar",
      unit: "cup",
      costMinor: 95,
      priceMinor: 450,
      trackStock: false,
      stockQty: 0,
      taxRuleId: taxReduced.id,
      isFavorite: true,
    },
    {
      type: "PRODUCT",
      name: "Oat Milk Flat White",
      sku: "CAF-FLW-02",
      barcode: "8901000000028",
      category: "Coffee Bar",
      unit: "cup",
      costMinor: 135,
      priceMinor: 575,
      trackStock: false,
      stockQty: 0,
      taxRuleId: taxReduced.id,
      isFavorite: true,
    },
    {
      type: "PRODUCT",
      name: "Ceremonial Matcha Tin (80g)",
      sku: "TEA-MAT-03",
      barcode: "8901000000035",
      category: "Pantry",
      unit: "tin",
      costMinor: 1600,
      priceMinor: 3800,
      trackStock: true,
      stockQty: 28,
      lowStockThreshold: 6,
      taxRuleId: taxReduced.id,
      isFavorite: true,
    },
    {
      type: "PRODUCT",
      name: "Anodized Aluminum Laptop Stand",
      sku: "DSK-STD-04",
      barcode: "8901000000042",
      category: "Workspace Gear",
      unit: "pcs",
      costMinor: 3200,
      priceMinor: 8900,
      trackStock: true,
      stockQty: 19,
      lowStockThreshold: 5,
      taxRuleId: taxStandard.id,
      isFavorite: true,
    },
    {
      type: "PRODUCT",
      name: "Thunderbolt 4 USB-C Hub",
      sku: "DSK-HUB-05",
      barcode: "8901000000059",
      category: "Workspace Gear",
      unit: "pcs",
      costMinor: 4500,
      priceMinor: 11900,
      trackStock: true,
      stockQty: 14,
      lowStockThreshold: 4,
      taxRuleId: taxStandard.id,
      isFavorite: true,
    },
    {
      type: "PRODUCT",
      name: "Mechanical Low-Profile Keyboard",
      sku: "DSK-KBD-06",
      barcode: "8901000000066",
      category: "Workspace Gear",
      unit: "pcs",
      costMinor: 7800,
      priceMinor: 18500,
      trackStock: true,
      stockQty: 4,
      lowStockThreshold: 5,
      taxRuleId: taxStandard.id,
      isFavorite: true,
    },
    {
      type: "PRODUCT",
      name: "Hasami Porcelain Pour-Over Dripper",
      sku: "HOM-DRP-07",
      barcode: "8901000000073",
      category: "Homeware",
      unit: "pcs",
      costMinor: 2100,
      priceMinor: 5400,
      trackStock: true,
      stockQty: 16, // +6 purchased below -> 22 on shelf
      lowStockThreshold: 5,
      taxRuleId: taxStandard.id,
      isFavorite: false,
    },
    {
      type: "PRODUCT",
      name: "Japanese Brass Fountain Pen",
      sku: "STA-PEN-08",
      barcode: "8901000000080",
      category: "Stationery",
      unit: "pcs",
      costMinor: 2900,
      priceMinor: 7200,
      trackStock: true,
      stockQty: 16,
      lowStockThreshold: 5,
      taxRuleId: taxStandard.id,
      isFavorite: false,
    },
    {
      type: "PRODUCT",
      name: "Dot-Grid Architect Notebook (A5)",
      sku: "STA-NTB-09",
      barcode: "8901000000097",
      category: "Stationery",
      unit: "pcs",
      costMinor: 750,
      priceMinor: 2400,
      trackStock: true,
      stockQty: 45,
      lowStockThreshold: 10,
      taxRuleId: taxExempt.id,
      isFavorite: false,
    },
    {
      type: "PRODUCT",
      name: "Hinoki Cedar Studio Candle",
      sku: "HOM-CND-10",
      barcode: "8901000000103",
      category: "Homeware",
      unit: "pcs",
      costMinor: 1400,
      priceMinor: 4200,
      trackStock: true,
      stockQty: 3,
      lowStockThreshold: 6,
      taxRuleId: taxStandard.id,
      isFavorite: false,
    },
    {
      type: "SERVICE",
      name: "Workspace Ergonomics Consultation",
      sku: "SRV-ERG-11",
      barcode: null,
      category: "Studio Services",
      unit: "hour",
      costMinor: 0,
      priceMinor: 15000,
      trackStock: false,
      stockQty: 0,
      taxRuleId: taxStandard.id,
      isFavorite: true,
    },
    {
      type: "SERVICE",
      name: "Brand Identity & Packaging Sprint",
      sku: "SRV-BRD-12",
      barcode: null,
      category: "Studio Services",
      unit: "day",
      costMinor: 0,
      priceMinor: 65000,
      trackStock: false,
      stockQty: 0,
      taxRuleId: taxExempt.id,
      isFavorite: false,
    },
    {
      type: "PRODUCT",
      name: "Bespoke Ceramic Edition Vessel (Unpriced)",
      sku: "ART-VSL-13",
      barcode: "8901000000134",
      category: "Limited Editions",
      unit: "pcs",
      costMinor: 3500,
      priceMinor: 0,
      trackStock: true,
      stockQty: 8,
      lowStockThreshold: 2,
      taxRuleId: taxStandard.id,
      isFavorite: true,
    },
    {
      type: "SERVICE",
      name: "Custom Bespoke Framing Service (Unpriced)",
      sku: "SRV-FRM-14",
      barcode: null,
      category: "Studio Services",
      unit: "job",
      costMinor: 0,
      priceMinor: 0,
      trackStock: false,
      stockQty: 0,
      taxRuleId: taxStandard.id,
      isFavorite: false,
    },
  ];

  const itemsBySku: Record<string, Awaited<ReturnType<typeof tx.item.create>>> = {};
  let totalOpeningInventoryMinor = 0;

  for (const spec of catalogSpecs) {
    const created = await tx.item.create({
      data: {
        workspaceId,
        type: spec.type,
        name: spec.name,
        sku: spec.sku,
        barcode: spec.barcode,
        category: spec.category,
        unit: spec.unit,
        costMinor: spec.costMinor,
        priceMinor: spec.priceMinor,
        trackStock: spec.trackStock,
        stockQty: spec.stockQty,
        lowStockThreshold: spec.lowStockThreshold ?? 5,
        taxRuleId: spec.taxRuleId,
        isFavorite: spec.isFavorite,
        isActive: true,
      },
    });
    itemsBySku[spec.sku] = created;
    if (spec.trackStock && spec.stockQty > 0 && spec.costMinor > 0) {
      totalOpeningInventoryMinor += Math.round(spec.stockQty * spec.costMinor);
    }
  }

  // Opening Capital & Inventory Journal Entry
  const openingCashMinor = 150000; // $1,500.00 register float
  const openingBankMinor = 850000; // $8,500.00 operating bank account
  const openingEquityMinor =
    openingCashMinor + openingBankMinor + totalOpeningInventoryMinor;

  await postBalancedJournal(tx, {
    workspaceId,
    memo: "Opening Studio Capital, Register Float & Seed Inventory",
    sourceType: "MANUAL",
    date: new Date(now.getTime() - 7 * 86400_000),
    lines: [
      { accountCode: "1000", debitMinor: openingCashMinor, note: "Register opening cash float" },
      { accountCode: "1010", debitMinor: openingBankMinor, note: "Operating bank balance" },
      { accountCode: "1300", debitMinor: totalOpeningInventoryMinor, note: "Initial stocked merchandise at cost" },
      { accountCode: "3000", creditMinor: openingEquityMinor, note: "Founder capital contribution" },
    ],
  });

  // 4. Four International Contacts (3 Customers + 1 Vendor)
  const sarah = await tx.contact.create({
    data: {
      workspaceId,
      type: "CUSTOMER",
      name: "Sarah Jenkins",
      company: "Atelier North Architecture",
      email: "sarah@ateliernorth.co",
      phone: "+1 (917) 555-0148",
      taxNumber: "US-EIN-82-4910221",
      loyaltyPoints: 42,
      notes: "VIP architecture studio client — prefers editorial invoices.",
    },
  });

  const acme = await tx.contact.create({
    data: {
      workspaceId,
      type: "CUSTOMER",
      name: "Mateo Alvarez",
      company: "Acme Digital Labs SL",
      email: "finance@acmelabs.es",
      phone: "+34 91 555 0192",
      taxNumber: "ES-B84920114",
      loyaltyPoints: 85,
      notes: "Monthly workspace hardware & consulting retainer.",
    },
  });

  const layla = await tx.contact.create({
    data: {
      workspaceId,
      type: "CUSTOMER",
      name: "Layla Al-Mansoor",
      company: "Qafilah Design House",
      email: "layla@qafilah.ae",
      phone: "+971 4 555 0173",
      taxNumber: "AE-TRN-100492817200003",
      loyaltyPoints: 18,
      notes: "International hospitality & concept store buyer.",
    },
  });

  const kyotoVendor = await tx.contact.create({
    data: {
      workspaceId,
      type: "VENDOR",
      name: "Kyoto Roasters & Craft Co.",
      company: "Kyoto Craft Exports Ltd",
      email: "wholesale@kyotocraft.jp",
      phone: "+81 75 555 0110",
      taxNumber: "JP-T4010001098211",
      notes: "Primary supplier for ceremonial matcha, brass pens, and porcelain.",
    },
  });

  // 5. Four Balanced Sample Invoices & Real Double-Entry Journal Postings

  // INV-1001 — Paid POS Walk-in Coffee & Matcha Sale (CASH)
  const inv1Calc = calculateDocument({
    lines: [
      {
        qty: 2,
        unitPriceMinor: itemsBySku["CAF-ESP-01"].priceMinor,
        unitCostMinor: itemsBySku["CAF-ESP-01"].costMinor,
        taxRate: 5,
      },
      {
        qty: 1,
        unitPriceMinor: itemsBySku["TEA-MAT-03"].priceMinor,
        unitCostMinor: itemsBySku["TEA-MAT-03"].costMinor,
        taxRate: 5,
      },
    ],
  });

  const inv1 = await tx.document.create({
    data: {
      workspaceId,
      number: "INV-1001",
      docType: "INVOICE",
      status: "PAID",
      currency: "USD",
      contactId: sarah.id,
      customerName: sarah.name,
      subtotalMinor: inv1Calc.subtotalMinor,
      discountMinor: inv1Calc.discountMinor,
      taxMinor: inv1Calc.taxMinor,
      totalMinor: inv1Calc.totalMinor,
      paidMinor: inv1Calc.totalMinor,
      publicToken: `${tokenPrefix}-inv-1001`,
      notes: "Counter POS sale — thank you for visiting Studio Kasa!",
      issuedAt: new Date(now.getTime() - 4 * 86400_000),
      lines: {
        create: [
          {
            itemId: itemsBySku["CAF-ESP-01"].id,
            title: itemsBySku["CAF-ESP-01"].name,
            unit: "cup",
            qty: 2,
            unitPriceMinor: inv1Calc.lines[0].unitPriceMinor,
            unitCostMinor: inv1Calc.lines[0].unitCostMinor,
            discountMinor: inv1Calc.lines[0].discountMinor,
            taxRate: 5,
            taxMinor: inv1Calc.lines[0].taxMinor,
            lineTotalMinor: inv1Calc.lines[0].lineTotalMinor,
          },
          {
            itemId: itemsBySku["TEA-MAT-03"].id,
            title: itemsBySku["TEA-MAT-03"].name,
            unit: "tin",
            qty: 1,
            unitPriceMinor: inv1Calc.lines[1].unitPriceMinor,
            unitCostMinor: inv1Calc.lines[1].unitCostMinor,
            discountMinor: inv1Calc.lines[1].discountMinor,
            taxRate: 5,
            taxMinor: inv1Calc.lines[1].taxMinor,
            lineTotalMinor: inv1Calc.lines[1].lineTotalMinor,
          },
        ],
      },
    },
  });

  await tx.payment.create({
    data: {
      workspaceId,
      documentId: inv1.id,
      contactId: sarah.id,
      method: "CASH",
      amountMinor: inv1.totalMinor,
      currency: "USD",
      reference: "POS-CASH-1001",
      createdAt: new Date(now.getTime() - 4 * 86400_000),
    },
  });

  await postSaleInvoiceJournal(tx, {
    workspaceId,
    documentId: inv1.id,
    documentNumber: inv1.number,
    productNetMinor: inv1Calc.taxableSubtotalMinor,
    serviceNetMinor: 0,
    taxMinor: inv1Calc.taxMinor,
    totalMinor: inv1Calc.totalMinor,
    paidMinor: inv1Calc.totalMinor,
    paymentMethod: "CASH",
    cogsMinor: 1600,
    date: new Date(now.getTime() - 4 * 86400_000),
  });

  // INV-1002 — Paid B2B Hardware + Ergonomics Service Invoice (CARD, 10% discount)
  const inv2Calc = calculateDocument({
    lines: [
      {
        qty: 2,
        unitPriceMinor: itemsBySku["DSK-STD-04"].priceMinor,
        unitCostMinor: itemsBySku["DSK-STD-04"].costMinor,
        taxRate: 20,
      },
      {
        qty: 2,
        unitPriceMinor: itemsBySku["DSK-HUB-05"].priceMinor,
        unitCostMinor: itemsBySku["DSK-HUB-05"].costMinor,
        taxRate: 20,
      },
      {
        qty: 2,
        unitPriceMinor: itemsBySku["SRV-ERG-11"].priceMinor,
        unitCostMinor: 0,
        taxRate: 20,
      },
    ],
    documentDiscountPercent: 10,
  });

  const inv2 = await tx.document.create({
    data: {
      workspaceId,
      number: "INV-1002",
      docType: "INVOICE",
      status: "PAID",
      currency: "USD",
      contactId: acme.id,
      customerName: `${acme.name} (${acme.company})`,
      subtotalMinor: inv2Calc.subtotalMinor,
      discountMinor: inv2Calc.discountMinor,
      taxMinor: inv2Calc.taxMinor,
      totalMinor: inv2Calc.totalMinor,
      paidMinor: inv2Calc.totalMinor,
      publicToken: `${tokenPrefix}-inv-1002`,
      notes: "10% studio partner discount applied.",
      issuedAt: new Date(now.getTime() - 3 * 86400_000),
      dueAt: new Date(now.getTime() + 11 * 86400_000),
      lines: {
        create: [
          {
            itemId: itemsBySku["DSK-STD-04"].id,
            title: itemsBySku["DSK-STD-04"].name,
            unit: "pcs",
            qty: 2,
            unitPriceMinor: inv2Calc.lines[0].unitPriceMinor,
            unitCostMinor: inv2Calc.lines[0].unitCostMinor,
            discountMinor: inv2Calc.lines[0].discountMinor,
            taxRate: 20,
            taxMinor: inv2Calc.lines[0].taxMinor,
            lineTotalMinor: inv2Calc.lines[0].lineTotalMinor,
          },
          {
            itemId: itemsBySku["DSK-HUB-05"].id,
            title: itemsBySku["DSK-HUB-05"].name,
            unit: "pcs",
            qty: 2,
            unitPriceMinor: inv2Calc.lines[1].unitPriceMinor,
            unitCostMinor: inv2Calc.lines[1].unitCostMinor,
            discountMinor: inv2Calc.lines[1].discountMinor,
            taxRate: 20,
            taxMinor: inv2Calc.lines[1].taxMinor,
            lineTotalMinor: inv2Calc.lines[1].lineTotalMinor,
          },
          {
            itemId: itemsBySku["SRV-ERG-11"].id,
            title: itemsBySku["SRV-ERG-11"].name,
            unit: "hour",
            qty: 2,
            unitPriceMinor: inv2Calc.lines[2].unitPriceMinor,
            unitCostMinor: 0,
            discountMinor: inv2Calc.lines[2].discountMinor,
            taxRate: 20,
            taxMinor: inv2Calc.lines[2].taxMinor,
            lineTotalMinor: inv2Calc.lines[2].lineTotalMinor,
          },
        ],
      },
    },
  });

  await tx.payment.create({
    data: {
      workspaceId,
      documentId: inv2.id,
      contactId: acme.id,
      method: "CARD",
      amountMinor: inv2.totalMinor,
      currency: "USD",
      reference: "STRIPE-CH-8921",
      createdAt: new Date(now.getTime() - 3 * 86400_000),
    },
  });

  await postSaleInvoiceJournal(tx, {
    workspaceId,
    documentId: inv2.id,
    documentNumber: inv2.number,
    productNetMinor: inv2Calc.lines[0].netMinor + inv2Calc.lines[1].netMinor,
    serviceNetMinor: inv2Calc.lines[2].netMinor,
    taxMinor: inv2Calc.taxMinor,
    totalMinor: inv2Calc.totalMinor,
    paidMinor: inv2Calc.totalMinor,
    paymentMethod: "CARD",
    cogsMinor: inv2Calc.lines[0].cogsMinor + inv2Calc.lines[1].cogsMinor,
    date: new Date(now.getTime() - 3 * 86400_000),
  });

  // INV-1003 — Partially Paid B2B Invoice
  const inv3Calc = calculateDocument({
    lines: [
      {
        qty: 1,
        unitPriceMinor: itemsBySku["SRV-BRD-12"].priceMinor,
        unitCostMinor: 0,
        taxRate: 0,
      },
      {
        qty: 2,
        unitPriceMinor: itemsBySku["DSK-KBD-06"].priceMinor,
        unitCostMinor: itemsBySku["DSK-KBD-06"].costMinor,
        taxRate: 20,
      },
    ],
  });

  const inv3DepositMinor = 50000;
  const inv3RemainingArMinor = inv3Calc.totalMinor - inv3DepositMinor;

  const inv3 = await tx.document.create({
    data: {
      workspaceId,
      number: "INV-1003",
      docType: "INVOICE",
      status: "PARTIAL",
      currency: "USD",
      contactId: layla.id,
      customerName: `${layla.name} (${layla.company})`,
      subtotalMinor: inv3Calc.subtotalMinor,
      discountMinor: inv3Calc.discountMinor,
      taxMinor: inv3Calc.taxMinor,
      totalMinor: inv3Calc.totalMinor,
      paidMinor: inv3DepositMinor,
      publicToken: `${tokenPrefix}-inv-1003`,
      notes: "50% studio milestone deposit received; balance payable via KasaOS Client Portal.",
      issuedAt: new Date(now.getTime() - 2 * 86400_000),
      dueAt: new Date(now.getTime() + 12 * 86400_000),
      lines: {
        create: [
          {
            itemId: itemsBySku["SRV-BRD-12"].id,
            title: itemsBySku["SRV-BRD-12"].name,
            unit: "day",
            qty: 1,
            unitPriceMinor: inv3Calc.lines[0].unitPriceMinor,
            unitCostMinor: 0,
            discountMinor: 0,
            taxRate: 0,
            taxMinor: 0,
            lineTotalMinor: inv3Calc.lines[0].lineTotalMinor,
          },
          {
            itemId: itemsBySku["DSK-KBD-06"].id,
            title: itemsBySku["DSK-KBD-06"].name,
            unit: "pcs",
            qty: 2,
            unitPriceMinor: inv3Calc.lines[1].unitPriceMinor,
            unitCostMinor: inv3Calc.lines[1].unitCostMinor,
            discountMinor: 0,
            taxRate: 20,
            taxMinor: inv3Calc.lines[1].taxMinor,
            lineTotalMinor: inv3Calc.lines[1].lineTotalMinor,
          },
        ],
      },
    },
  });

  await postSaleInvoiceJournal(tx, {
    workspaceId,
    documentId: inv3.id,
    documentNumber: inv3.number,
    productNetMinor: inv3Calc.lines[1].netMinor,
    serviceNetMinor: inv3Calc.lines[0].netMinor,
    taxMinor: inv3Calc.taxMinor,
    totalMinor: inv3Calc.totalMinor,
    paidMinor: 0,
    cogsMinor: inv3Calc.lines[1].cogsMinor,
    date: new Date(now.getTime() - 2 * 86400_000),
  });

  const inv3Payment = await tx.payment.create({
    data: {
      workspaceId,
      documentId: inv3.id,
      contactId: layla.id,
      method: "BANK",
      amountMinor: inv3DepositMinor,
      currency: "USD",
      reference: "WIRE-AE-4401",
      createdAt: new Date(now.getTime() - 1 * 86400_000),
    },
  });

  await postPaymentJournal(tx, {
    workspaceId,
    paymentId: inv3Payment.id,
    documentNumber: inv3.number,
    amountMinor: inv3DepositMinor,
    method: "BANK",
    date: new Date(now.getTime() - 1 * 86400_000),
  });

  await tx.contact.update({
    where: { id: layla.id },
    data: { balanceMinor: inv3RemainingArMinor },
  });

  // INV-1004 — Open Invoice
  const inv4Calc = calculateDocument({
    lines: [
      {
        qty: 3,
        unitPriceMinor: itemsBySku["STA-PEN-08"].priceMinor,
        unitCostMinor: itemsBySku["STA-PEN-08"].costMinor,
        taxRate: 20,
      },
      {
        qty: 5,
        unitPriceMinor: itemsBySku["STA-NTB-09"].priceMinor,
        unitCostMinor: itemsBySku["STA-NTB-09"].costMinor,
        taxRate: 0,
      },
    ],
  });

  const inv4 = await tx.document.create({
    data: {
      workspaceId,
      number: "INV-1004",
      docType: "INVOICE",
      status: "OPEN",
      currency: "USD",
      contactId: sarah.id,
      customerName: `${sarah.name} (${sarah.company})`,
      subtotalMinor: inv4Calc.subtotalMinor,
      discountMinor: 0,
      taxMinor: inv4Calc.taxMinor,
      totalMinor: inv4Calc.totalMinor,
      paidMinor: 0,
      publicToken: `${tokenPrefix}-inv-1004`,
      notes: "Net 14 studio stationery order — pay anytime via public invoice link.",
      issuedAt: new Date(now.getTime() - 12 * 3600_000),
      dueAt: new Date(now.getTime() + 14 * 86400_000),
      lines: {
        create: [
          {
            itemId: itemsBySku["STA-PEN-08"].id,
            title: itemsBySku["STA-PEN-08"].name,
            unit: "pcs",
            qty: 3,
            unitPriceMinor: inv4Calc.lines[0].unitPriceMinor,
            unitCostMinor: inv4Calc.lines[0].unitCostMinor,
            discountMinor: 0,
            taxRate: 20,
            taxMinor: inv4Calc.lines[0].taxMinor,
            lineTotalMinor: inv4Calc.lines[0].lineTotalMinor,
          },
          {
            itemId: itemsBySku["STA-NTB-09"].id,
            title: itemsBySku["STA-NTB-09"].name,
            unit: "pcs",
            qty: 5,
            unitPriceMinor: inv4Calc.lines[1].unitPriceMinor,
            unitCostMinor: inv4Calc.lines[1].unitCostMinor,
            discountMinor: 0,
            taxRate: 0,
            taxMinor: 0,
            lineTotalMinor: inv4Calc.lines[1].lineTotalMinor,
          },
        ],
      },
    },
  });

  await postSaleInvoiceJournal(tx, {
    workspaceId,
    documentId: inv4.id,
    documentNumber: inv4.number,
    productNetMinor: inv4Calc.taxableSubtotalMinor,
    serviceNetMinor: 0,
    taxMinor: inv4Calc.taxMinor,
    totalMinor: inv4Calc.totalMinor,
    paidMinor: 0,
    cogsMinor: inv4Calc.totalCogsMinor,
    date: new Date(now.getTime() - 12 * 3600_000),
  });

  await tx.contact.update({
    where: { id: sarah.id },
    data: { balanceMinor: inv4.totalMinor },
  });

  // QUO-1001 — Sample Open Quote
  const quoteCalc = calculateDocument({
    lines: [
      {
        qty: 4,
        unitPriceMinor: itemsBySku["HOM-DRP-07"].priceMinor,
        unitCostMinor: itemsBySku["HOM-DRP-07"].costMinor,
        taxRate: 20,
      },
    ],
  });

  await tx.document.create({
    data: {
      workspaceId,
      number: "QUO-1001",
      docType: "QUOTE",
      status: "OPEN",
      currency: "USD",
      contactId: acme.id,
      customerName: `${acme.name} (${acme.company})`,
      subtotalMinor: quoteCalc.subtotalMinor,
      discountMinor: 0,
      taxMinor: quoteCalc.taxMinor,
      totalMinor: quoteCalc.totalMinor,
      paidMinor: 0,
      publicToken: `${tokenPrefix}-quo-1001`,
      notes: "Hospitality pour-over bar proposal — click Convert to Invoice when approved.",
      issuedAt: new Date(now.getTime() - 6 * 3600_000),
      dueAt: new Date(now.getTime() + 7 * 86400_000),
      lines: {
        create: [
          {
            itemId: itemsBySku["HOM-DRP-07"].id,
            title: itemsBySku["HOM-DRP-07"].name,
            unit: "pcs",
            qty: 4,
            unitPriceMinor: quoteCalc.lines[0].unitPriceMinor,
            unitCostMinor: quoteCalc.lines[0].unitCostMinor,
            discountMinor: 0,
            taxRate: 20,
            taxMinor: quoteCalc.lines[0].taxMinor,
            lineTotalMinor: quoteCalc.lines[0].lineTotalMinor,
          },
        ],
      },
    },
  });

  // 6. Unified Outflows & Double-Entry Postings:
  // (a) Sample Inventory Purchase (restocks +6 Hasami Drippers -> 22 total, partial bank wire + $50.00 AP)
  await postInventoryPurchase(tx, {
    workspaceId,
    contactId: kyotoVendor.id,
    paymentMethod: "BANK",
    paidMinor: 7600,
    occurredAt: new Date(now.getTime() - 36 * 3600_000),
    notes: "Wholesale restock from Kyoto Roasters ($76.00 wire paid, $50.00 Net 30 AP)",
    lines: [
      {
        itemId: itemsBySku["HOM-DRP-07"].id,
        qty: 6,
        unitCostMinor: 2100,
      },
    ],
  });

  // (b) Operating Expenses (Utilities + Sample Commission Expense)
  await postOperatingExpense(tx, {
    workspaceId,
    category: "Utilities",
    title: "SoHo Studio Fiber Internet & Cloud Infrastructure",
    amountMinor: 14500,
    paymentMethod: "BANK",
    occurredAt: new Date(now.getTime() - 2 * 86400_000),
    notes: "Monthly fiber & cloud POS hosting",
  });

  await postOperatingExpense(tx, {
    workspaceId,
    category: "Commission",
    title: "B2B Interior Referral Commission — Atelier North",
    amountMinor: 9500,
    paymentMethod: "BANK",
    occurredAt: new Date(now.getTime() - 20 * 3600_000),
    notes: "5% trade referral commission on studio hardware order",
  });

  // (c) Sample Partner Draw (Alex Rivera)
  await postPartnerDraw(tx, {
    workspaceId,
    partnerId: alexPartner.id,
    amountMinor: 45000,
    paymentMethod: "BANK",
    occurredAt: new Date(now.getTime() - 8 * 3600_000),
    notes: "Monthly founder draw distribution",
  });

  // 7. Shift Close Session & Audit Trail
  await tx.shiftSession.create({
    data: {
      workspaceId,
      operatorName: "Elena Vance (Lead Barista & Manager)",
      closedAt: new Date(now.getTime() - 1 * 86400_000),
      expectedCashMinor: openingCashMinor + inv1.totalMinor,
      countedCashMinor: openingCashMinor + inv1.totalMinor,
      varianceMinor: 0,
      expectedCardMinor: inv2.totalMinor,
      countedCardMinor: inv2.totalMinor,
      cardVarianceMinor: 0,
      notes: "Evening Z-Report — drawer balanced to the exact cent.",
    },
  });

  await tx.auditEvent.createMany({
    data: [
      {
        workspaceId,
        actor: "System Architect",
        action: "WORKSPACE_INITIALIZED",
        severity: "INFO",
        summary: "Initialized Studio Kasa 14-account double-entry chart of accounts and multi-currency tax engine.",
      },
      {
        workspaceId,
        actor: "Elena Vance",
        action: "INVOICE_ISSUED",
        severity: "INFO",
        summary: `Issued ${inv2.number} to Acme Digital Labs SL with 10% partner discount.`,
      },
      {
        workspaceId,
        actor: "Elena Vance",
        action: "SHIFT_CLOSED",
        severity: "INFO",
        summary: "Closed daily register shift with $0.00 cash/card variance.",
      },
    ],
  });
}

/**
 * Programmatic workspace reset (`DEMO` or `EMPTY`) keeping 14 system accounts
 * and default RBAC users intact.
 */
export async function resetStudioKasaWorkspace(
  tx: PrismaTx,
  workspaceId: string,
  mode: "DEMO" | "EMPTY" = "DEMO"
) {
  await tx.outflow.deleteMany({ where: { workspaceId } });
  await tx.partner.deleteMany({ where: { workspaceId } });
  await tx.payment.deleteMany({ where: { workspaceId } });
  await tx.documentLine.deleteMany({
    where: { document: { workspaceId } },
  });
  await tx.document.deleteMany({ where: { workspaceId } });
  await tx.journalLine.deleteMany({
    where: { journalEntry: { workspaceId } },
  });
  await tx.journalEntry.deleteMany({ where: { workspaceId } });
  await tx.shiftSession.deleteMany({ where: { workspaceId } });
  await tx.auditEvent.deleteMany({ where: { workspaceId } });
  await tx.item.deleteMany({ where: { workspaceId } });
  await tx.contact.deleteMany({ where: { workspaceId } });

  await ensureSystemAccounts(tx, workspaceId);

  if (mode === "EMPTY") {
    await ensureDefaultWorkspaceUsers(tx, workspaceId);

    const existingTaxes = await tx.taxRule.count({ where: { workspaceId } });
    if (existingTaxes === 0) {
      await tx.taxRule.create({
        data: {
          workspaceId,
          name: "Tax Exempt 0%",
          rate: 0,
          isDefault: true,
        },
      });
    }

    await tx.workspace.update({
      where: { id: workspaceId },
      data: {
        nextDocNumber: 1001,
        lastDemoResetAt: new Date(),
      },
    });

    await tx.auditEvent.create({
      data: {
        workspaceId,
        actor: "Workspace Admin",
        action: "WORKSPACE_RESET",
        severity: "INFO",
        summary: "Workspace reset to clean empty state with verified 14-account ledger.",
      },
    });
    return;
  }

  await tx.taxRule.deleteMany({ where: { workspaceId } });
  await seedStudioKasaDemoData(tx, workspaceId);
}

export interface DemoAutoResetResult {
  demoMode: boolean;
  reset: boolean;
  workspaceId: string | null;
  lastDemoResetAt: Date | null;
  nextResetAt: Date | null;
}

let inFlightDemoReset: Promise<DemoAutoResetResult> | null = null;

/**
 * Self-resetting public sandbox guard:
 * When `KASA_DEMO_MODE === "true"` and `workspace.lastDemoResetAt` is >60 minutes ago,
 * atomically re-seeds the Studio Kasa demo workspace and updates `lastDemoResetAt`.
 */
export async function checkAndAutoResetDemoIfExpired(
  maxAgeMs: number = DEMO_RESET_INTERVAL_MS,
  workspaceSlug: string = "studio-kasa"
): Promise<DemoAutoResetResult> {
  if (!isDemoMode()) {
    return {
      demoMode: false,
      reset: false,
      workspaceId: null,
      lastDemoResetAt: null,
      nextResetAt: null,
    };
  }

  if (inFlightDemoReset && workspaceSlug === "studio-kasa") {
    return inFlightDemoReset;
  }

  const runCheck = (async (): Promise<DemoAutoResetResult> => {
    const workspace =
      (await prisma.workspace.findUnique({ where: { slug: workspaceSlug } })) ??
      (workspaceSlug === "studio-kasa"
        ? await prisma.workspace.findFirst({ orderBy: { createdAt: "asc" } })
        : null);

    if (!workspace) {
      return {
        demoMode: true,
        reset: false,
        workspaceId: null,
        lastDemoResetAt: null,
        nextResetAt: null,
      };
    }

    const nowMs = Date.now();
    const referenceDate = workspace.lastDemoResetAt ?? workspace.createdAt;
    const ageMs = nowMs - referenceDate.getTime();

    if (workspace.lastDemoResetAt === null && ageMs <= maxAgeMs) {
      const initializedAt = new Date(nowMs);
      await prisma.workspace.update({
        where: { id: workspace.id },
        data: { lastDemoResetAt: initializedAt },
      });
      return {
        demoMode: true,
        reset: false,
        workspaceId: workspace.id,
        lastDemoResetAt: initializedAt,
        nextResetAt: new Date(nowMs + maxAgeMs),
      };
    }

    if (ageMs <= maxAgeMs) {
      return {
        demoMode: true,
        reset: false,
        workspaceId: workspace.id,
        lastDemoResetAt: referenceDate,
        nextResetAt: new Date(referenceDate.getTime() + maxAgeMs),
      };
    }

    await prisma.$transaction(async (tx) => {
      await resetStudioKasaWorkspace(tx, workspace.id, "DEMO");
    });

    const refreshed = await prisma.workspace.findUniqueOrThrow({
      where: { id: workspace.id },
      select: { id: true, lastDemoResetAt: true },
    });
    const resetAt = refreshed.lastDemoResetAt ?? new Date();

    return {
      demoMode: true,
      reset: true,
      workspaceId: refreshed.id,
      lastDemoResetAt: resetAt,
      nextResetAt: new Date(resetAt.getTime() + maxAgeMs),
    };
  })();

  if (workspaceSlug === "studio-kasa") {
    inFlightDemoReset = runCheck;
  }

  try {
    return await runCheck;
  } finally {
    if (workspaceSlug === "studio-kasa") {
      inFlightDemoReset = null;
    }
  }
}
