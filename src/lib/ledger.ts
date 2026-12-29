import type { LedgerAccount, PrismaClient } from "@prisma/client";
import type { PrismaTx } from "./prisma";

export type AccountCategory =
  | "ASSET"
  | "LIABILITY"
  | "EQUITY"
  | "REVENUE"
  | "EXPENSE";

export type JournalSourceType =
  | "INVOICE"
  | "PAYMENT"
  | "RETURN"
  | "EXPENSE"
  | "PURCHASE"
  | "PARTNER_DRAW"
  | "MANUAL";

export interface SystemAccountSpec {
  code: string;
  name: string;
  category: AccountCategory;
}

export const SYSTEM_ACCOUNTS: readonly SystemAccountSpec[] = [
  { code: "1000", name: "Cash on Hand", category: "ASSET" },
  { code: "1010", name: "Card & Bank Clearing", category: "ASSET" },
  { code: "1200", name: "Accounts Receivable", category: "ASSET" },
  { code: "1300", name: "Inventory Asset", category: "ASSET" },
  { code: "2000", name: "Accounts Payable", category: "LIABILITY" },
  { code: "2100", name: "Sales Tax Payable", category: "LIABILITY" },
  { code: "2200", name: "Customer Credits", category: "LIABILITY" },
  { code: "3000", name: "Owner Equity", category: "EQUITY" },
  { code: "3100", name: "Owner Draws", category: "EQUITY" },
  { code: "4000", name: "Sales Revenue", category: "REVENUE" },
  { code: "4100", name: "Service Revenue", category: "REVENUE" },
  { code: "4900", name: "Sales Returns & Allowances", category: "REVENUE" },
  { code: "5000", name: "Cost of Goods Sold", category: "EXPENSE" },
  { code: "6000", name: "Operating Expenses", category: "EXPENSE" },
] as const;

export class LedgerBalanceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LedgerBalanceError";
  }
}

export interface JournalLineDraft {
  accountId?: string;
  accountCode?: string;
  debitMinor?: number;
  creditMinor?: number;
  note?: string;
}

export interface ValidatedJournalLineDraft {
  accountId?: string;
  accountCode?: string;
  debitMinor: number;
  creditMinor: number;
  note?: string;
}

/**
 * Pure validator enforcing KasaOS's core double-entry invariant:
 * - Every line has non-negative integer minor units
 * - No single line has both debit > 0 and credit > 0
 * - Total debits === Total credits > 0
 */
export function validateBalancedLines(
  lines: JournalLineDraft[]
): {
  cleanedLines: ValidatedJournalLineDraft[];
  totalDebitMinor: number;
  totalCreditMinor: number;
} {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new LedgerBalanceError("Journal entry requires at least two lines.");
  }

  const cleanedLines: ValidatedJournalLineDraft[] = [];
  let totalDebitMinor = 0;
  let totalCreditMinor = 0;

  for (const line of lines) {
    const debit = line.debitMinor ?? 0;
    const credit = line.creditMinor ?? 0;

    if (!Number.isInteger(debit) || !Number.isInteger(credit)) {
      throw new LedgerBalanceError(
        `Journal line amounts must be integer minor units (got debit=${debit}, credit=${credit}).`
      );
    }
    if (debit < 0 || credit < 0) {
      throw new LedgerBalanceError(
        `Journal line amounts cannot be negative (got debit=${debit}, credit=${credit}).`
      );
    }
    if (debit > 0 && credit > 0) {
      throw new LedgerBalanceError(
        "A single journal line cannot carry both a positive debit and positive credit."
      );
    }
    if (!line.accountId && !line.accountCode) {
      throw new LedgerBalanceError(
        "Each journal line must specify either accountId or accountCode."
      );
    }

    if (debit === 0 && credit === 0) {
      continue;
    }

    cleanedLines.push({
      accountId: line.accountId,
      accountCode: line.accountCode,
      debitMinor: debit,
      creditMinor: credit,
      note: line.note,
    });
    totalDebitMinor += debit;
    totalCreditMinor += credit;
  }

  if (cleanedLines.length < 2) {
    throw new LedgerBalanceError(
      "A balanced journal entry must contain at least two non-zero lines."
    );
  }

  if (totalDebitMinor <= 0 || totalCreditMinor <= 0) {
    throw new LedgerBalanceError(
      "Journal entry totals must be strictly greater than zero."
    );
  }

  if (totalDebitMinor !== totalCreditMinor) {
    throw new LedgerBalanceError(
      `Unbalanced journal entry rejected: sum(debitMinor)=${totalDebitMinor} !== sum(creditMinor)=${totalCreditMinor}.`
    );
  }

  return { cleanedLines, totalDebitMinor, totalCreditMinor };
}

/**
 * Ensure all 14 system Chart of Accounts records exist for a workspace.
 * Returns a dictionary keyed by account code (e.g. "1000" -> LedgerAccount).
 */
export async function ensureSystemAccounts(
  tx: PrismaTx,
  workspaceId: string
): Promise<Record<string, LedgerAccount>> {
  const existing = await tx.ledgerAccount.findMany({
    where: { workspaceId },
  });

  const byCode: Record<string, LedgerAccount> = {};
  for (const acc of existing) {
    byCode[acc.code] = acc;
  }

  for (const spec of SYSTEM_ACCOUNTS) {
    if (!byCode[spec.code]) {
      const created = await tx.ledgerAccount.upsert({
        where: {
          workspaceId_code: {
            workspaceId,
            code: spec.code,
          },
        },
        update: {},
        create: {
          workspaceId,
          code: spec.code,
          name: spec.name,
          category: spec.category,
          isSystem: true,
        },
      });
      byCode[spec.code] = created;
    }
  }

  return byCode;
}

export interface PostJournalInput {
  workspaceId: string;
  memo: string;
  sourceType: JournalSourceType;
  sourceId?: string | null;
  date?: Date;
  lines: JournalLineDraft[];
}

/**
 * Post a balanced double-entry journal entry into SQLite.
 * Enforces sum(debitMinor) === sum(creditMinor) > 0 before persisting.
 */
export async function postBalancedJournal(tx: PrismaTx, input: PostJournalInput) {
  const { cleanedLines } = validateBalancedLines(input.lines);
  const accountsByCode = await ensureSystemAccounts(tx, input.workspaceId);

  const resolvedLines = cleanedLines.map((line) => {
    let accountId = line.accountId;
    if (!accountId && line.accountCode) {
      const matched = accountsByCode[line.accountCode];
      if (!matched) {
        throw new LedgerBalanceError(
          `Ledger account code "${line.accountCode}" does not exist in workspace "${input.workspaceId}".`
        );
      }
      accountId = matched.id;
    }
    return {
      accountId: accountId!,
      debitMinor: line.debitMinor,
      creditMinor: line.creditMinor,
      note: line.note ?? null,
    };
  });

  const lastEntry = await tx.journalEntry.findFirst({
    where: { workspaceId: input.workspaceId },
    orderBy: { entryNumber: "desc" },
    select: { entryNumber: true },
  });

  const nextEntryNumber = (lastEntry?.entryNumber ?? 0) + 1;

  return tx.journalEntry.create({
    data: {
      workspaceId: input.workspaceId,
      entryNumber: nextEntryNumber,
      date: input.date ?? new Date(),
      memo: input.memo,
      sourceType: input.sourceType,
      sourceId: input.sourceId ?? null,
      lines: {
        create: resolvedLines,
      },
    },
    include: {
      lines: {
        include: {
          account: true,
        },
      },
    },
  });
}

export function resolveAssetSettlementAccountCode(
  method?: string | null
): "1000" | "1010" {
  return method === "CASH" ? "1000" : "1010";
}

export interface PostSaleInvoiceJournalParams {
  workspaceId: string;
  documentId: string;
  documentNumber: string;
  productNetMinor: number;
  serviceNetMinor?: number;
  taxMinor: number;
  totalMinor: number;
  paidMinor: number;
  paymentMethod?: "CARD" | "CASH" | "BANK" | "ONLINE_PORTAL";
  cogsMinor?: number;
  date?: Date;
}

/**
 * Post balanced journal entry for a Sale Invoice (with immediate payment, AR, or mixed + perpetual COGS).
 */
export async function postSaleInvoiceJournal(
  tx: PrismaTx,
  params: PostSaleInvoiceJournalParams
) {
  const productNet = Math.round(params.productNetMinor);
  const serviceNet = Math.round(params.serviceNetMinor ?? 0);
  const tax = Math.round(params.taxMinor);
  const total = Math.round(params.totalMinor);
  const paid = Math.max(0, Math.round(params.paidMinor));
  const cogs = Math.max(0, Math.round(params.cogsMinor ?? 0));

  if (productNet + serviceNet + tax !== total) {
    throw new LedgerBalanceError(
      `Sale invoice components do not equal total: productNet(${productNet}) + serviceNet(${serviceNet}) + tax(${tax}) !== total(${total}).`
    );
  }

  const lines: JournalLineDraft[] = [];
  const cashOrBankCode = resolveAssetSettlementAccountCode(params.paymentMethod);

  if (paid > 0) {
    lines.push({
      accountCode: cashOrBankCode,
      debitMinor: paid,
      note: `Settlement received (${params.paymentMethod ?? "CARD"}) for ${params.documentNumber}`,
    });
  }

  if (paid < total) {
    lines.push({
      accountCode: "1200",
      debitMinor: total - paid,
      note: `Accounts Receivable for ${params.documentNumber}`,
    });
  } else if (paid > total) {
    lines.push({
      accountCode: "2200",
      creditMinor: paid - total,
      note: `Overpayment customer credit on ${params.documentNumber}`,
    });
  }

  if (productNet > 0) {
    lines.push({
      accountCode: "4000",
      creditMinor: productNet,
      note: `Product sales revenue (${params.documentNumber})`,
    });
  }

  if (serviceNet > 0) {
    lines.push({
      accountCode: "4100",
      creditMinor: serviceNet,
      note: `Service revenue (${params.documentNumber})`,
    });
  }

  if (tax > 0) {
    lines.push({
      accountCode: "2100",
      creditMinor: tax,
      note: `Output tax collected (${params.documentNumber})`,
    });
  }

  if (cogs > 0) {
    lines.push({
      accountCode: "5000",
      debitMinor: cogs,
      note: `Cost of goods sold (${params.documentNumber})`,
    });
    lines.push({
      accountCode: "1300",
      creditMinor: cogs,
      note: `Inventory depletion (${params.documentNumber})`,
    });
  }

  return postBalancedJournal(tx, {
    workspaceId: params.workspaceId,
    memo: `Invoice ${params.documentNumber}`,
    sourceType: "INVOICE",
    sourceId: params.documentId,
    date: params.date,
    lines,
  });
}

export interface PostPaymentJournalParams {
  workspaceId: string;
  paymentId: string;
  documentNumber?: string;
  amountMinor: number;
  method: "CARD" | "CASH" | "BANK" | "ONLINE_PORTAL";
  customerCreditPortionMinor?: number;
  date?: Date;
  memo?: string;
}

/**
 * Post balanced journal entry when collecting payment against Accounts Receivable (or customer advance credit).
 */
export async function postPaymentJournal(
  tx: PrismaTx,
  params: PostPaymentJournalParams
) {
  const amount = Math.round(params.amountMinor);
  const creditPortion = Math.max(
    0,
    Math.min(amount, Math.round(params.customerCreditPortionMinor ?? 0))
  );
  const arPortion = amount - creditPortion;
  const assetCode = resolveAssetSettlementAccountCode(params.method);

  const lines: JournalLineDraft[] = [
    {
      accountCode: assetCode,
      debitMinor: amount,
      note: `Payment received via ${params.method}`,
    },
  ];

  if (arPortion > 0) {
    lines.push({
      accountCode: "1200",
      creditMinor: arPortion,
      note: params.documentNumber
        ? `Receivable settled for ${params.documentNumber}`
        : "Accounts receivable settled",
    });
  }

  if (creditPortion > 0) {
    lines.push({
      accountCode: "2200",
      creditMinor: creditPortion,
      note: "Customer credit balance added",
    });
  }

  return postBalancedJournal(tx, {
    workspaceId: params.workspaceId,
    memo:
      params.memo ??
      (params.documentNumber
        ? `Payment for ${params.documentNumber} (${params.method})`
        : `Customer Payment (${params.method})`),
    sourceType: "PAYMENT",
    sourceId: params.paymentId,
    date: params.date,
    lines,
  });
}

export interface PostPartialReturnJournalParams {
  workspaceId: string;
  returnDocumentId: string;
  returnNumber: string;
  originalDocumentNumber?: string;
  refundNetMinor: number;
  refundTaxMinor: number;
  refundMethod: "CASH" | "CARD" | "BANK" | "AR_REDUCTION" | "STORE_CREDIT";
  restockCogsMinor?: number;
  date?: Date;
}

/**
 * Post balanced journal entry for a full or partial Sales Return, reversing tax and optionally restocking COGS.
 */
export async function postPartialReturnJournal(
  tx: PrismaTx,
  params: PostPartialReturnJournalParams
) {
  const refundNet = Math.round(params.refundNetMinor);
  const refundTax = Math.round(params.refundTaxMinor);
  const refundTotal = refundNet + refundTax;
  const restockCogs = Math.max(0, Math.round(params.restockCogsMinor ?? 0));

  const creditAccountCode =
    params.refundMethod === "CASH"
      ? "1000"
      : params.refundMethod === "CARD" || params.refundMethod === "BANK"
        ? "1010"
        : params.refundMethod === "AR_REDUCTION"
          ? "1200"
          : "2200";

  const lines: JournalLineDraft[] = [
    {
      accountCode: "4900",
      debitMinor: refundNet,
      note: `Sales return ${params.returnNumber}`,
    },
  ];

  if (refundTax > 0) {
    lines.push({
      accountCode: "2100",
      debitMinor: refundTax,
      note: `Tax reversal on ${params.returnNumber}`,
    });
  }

  lines.push({
    accountCode: creditAccountCode,
    creditMinor: refundTotal,
    note: `Refund settlement (${params.refundMethod})`,
  });

  if (restockCogs > 0) {
    lines.push({
      accountCode: "1300",
      debitMinor: restockCogs,
      note: `Inventory restocked (${params.returnNumber})`,
    });
    lines.push({
      accountCode: "5000",
      creditMinor: restockCogs,
      note: `COGS reversal (${params.returnNumber})`,
    });
  }

  const refSuffix = params.originalDocumentNumber
    ? ` (against ${params.originalDocumentNumber})`
    : "";

  return postBalancedJournal(tx, {
    workspaceId: params.workspaceId,
    memo: `Sales Return ${params.returnNumber}${refSuffix}`,
    sourceType: "RETURN",
    sourceId: params.returnDocumentId,
    date: params.date,
    lines,
  });
}

export interface PostOperatingExpenseJournalParams {
  workspaceId: string;
  memo: string;
  expenseNetMinor: number;
  inputTaxMinor?: number;
  paymentMethod: "CASH" | "CARD" | "BANK";
  sourceId?: string;
  date?: Date;
}

/**
 * Post balanced journal entry for an operating expense (rent, utilities, software, supplies).
 */
export async function postOperatingExpenseJournal(
  tx: PrismaTx,
  params: PostOperatingExpenseJournalParams
) {
  const net = Math.round(params.expenseNetMinor);
  const tax = Math.max(0, Math.round(params.inputTaxMinor ?? 0));
  const total = net + tax;
  const assetCode = resolveAssetSettlementAccountCode(params.paymentMethod);

  const lines: JournalLineDraft[] = [
    {
      accountCode: "6000",
      debitMinor: net,
      note: params.memo,
    },
  ];

  if (tax > 0) {
    lines.push({
      accountCode: "2100",
      debitMinor: tax,
      note: `Input tax credit — ${params.memo}`,
    });
  }

  lines.push({
    accountCode: assetCode,
    creditMinor: total,
    note: `Paid via ${params.paymentMethod}`,
  });

  return postBalancedJournal(tx, {
    workspaceId: params.workspaceId,
    memo: params.memo,
    sourceType: "EXPENSE",
    sourceId: params.sourceId ?? null,
    date: params.date,
    lines,
  });
}

async function resolveWorkspaceCurrency(
  tx: PrismaTx,
  workspaceId: string,
  currency?: string
): Promise<string> {
  if (currency && currency.trim()) {
    return currency.trim().toUpperCase();
  }
  const ws = await tx.workspace.findUnique({
    where: { id: workspaceId },
    select: { defaultCurrency: true },
  });
  return ws?.defaultCurrency ?? "USD";
}

export interface PostPartnerDrawParams {
  workspaceId: string;
  partnerId: string;
  amountMinor: number;
  paymentMethod: "CASH" | "BANK";
  title?: string;
  occurredAt?: Date;
  notes?: string;
  currency?: string;
}

/**
 * Atomically create a Partner/Owner Draw Outflow record and post its balanced
 * double-entry JournalEntry (`Dr 3100 Owner Draws` / `Cr 1000` or `1010`).
 */
export async function postPartnerDraw(
  tx: PrismaTx,
  params: PostPartnerDrawParams
) {
  const amount = Math.round(params.amountMinor);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new LedgerBalanceError(
      `Partner draw amountMinor must be a positive integer (got ${params.amountMinor}).`
    );
  }

  const partner = await tx.partner.findFirst({
    where: {
      id: params.partnerId,
      workspaceId: params.workspaceId,
    },
  });

  if (!partner) {
    throw new LedgerBalanceError(
      `Partner "${params.partnerId}" does not exist in workspace "${params.workspaceId}".`
    );
  }

  const occurredAt = params.occurredAt ?? new Date();
  const currency = await resolveWorkspaceCurrency(
    tx,
    params.workspaceId,
    params.currency
  );
  const title =
    params.title && params.title.trim()
      ? params.title.trim()
      : `Partner Draw — ${partner.name}`;
  const assetCode = resolveAssetSettlementAccountCode(params.paymentMethod);

  const createdOutflow = await tx.outflow.create({
    data: {
      workspaceId: params.workspaceId,
      kind: "PARTNER_DRAW",
      category: "Partner Draw",
      title,
      amountMinor: amount,
      paidMinor: amount,
      currency,
      paymentMethod: params.paymentMethod,
      partnerId: partner.id,
      occurredAt,
      notes: params.notes?.trim() || null,
    },
  });

  const journalEntry = await postBalancedJournal(tx, {
    workspaceId: params.workspaceId,
    memo: title,
    sourceType: "PARTNER_DRAW",
    sourceId: createdOutflow.id,
    date: occurredAt,
    lines: [
      {
        accountCode: "3100",
        debitMinor: amount,
        note: `Owner/partner draw — ${partner.name}`,
      },
      {
        accountCode: assetCode,
        creditMinor: amount,
        note: `Paid via ${params.paymentMethod}`,
      },
    ],
  });

  const outflow = await tx.outflow.update({
    where: { id: createdOutflow.id },
    data: { journalEntryId: journalEntry.id },
    include: { partner: true, contact: true },
  });

  return { outflow, journalEntry };
}

export interface PostOperatingExpenseParams {
  workspaceId: string;
  category?: string;
  title: string;
  amountMinor: number;
  paymentMethod: "CASH" | "BANK";
  contactId?: string;
  occurredAt?: Date;
  notes?: string;
  currency?: string;
}

/**
 * Atomically create an Operating Expense / Commission Outflow record and post
 * its balanced double-entry JournalEntry (`Dr 6000 Operating Expenses` / `Cr 1000` or `1010`).
 */
export async function postOperatingExpense(
  tx: PrismaTx,
  params: PostOperatingExpenseParams
) {
  const amount = Math.round(params.amountMinor);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new LedgerBalanceError(
      `Operating expense amountMinor must be a positive integer (got ${params.amountMinor}).`
    );
  }

  const title = params.title?.trim();
  if (!title) {
    throw new LedgerBalanceError("Operating expense title is required.");
  }

  const category = params.category?.trim() || "General";
  const occurredAt = params.occurredAt ?? new Date();
  const currency = await resolveWorkspaceCurrency(
    tx,
    params.workspaceId,
    params.currency
  );
  const assetCode = resolveAssetSettlementAccountCode(params.paymentMethod);

  if (params.contactId) {
    const vendor = await tx.contact.findFirst({
      where: { id: params.contactId, workspaceId: params.workspaceId },
      select: { id: true },
    });
    if (!vendor) {
      throw new LedgerBalanceError(
        `Contact "${params.contactId}" does not exist in workspace "${params.workspaceId}".`
      );
    }
  }

  const createdOutflow = await tx.outflow.create({
    data: {
      workspaceId: params.workspaceId,
      kind: "EXPENSE",
      category,
      title,
      amountMinor: amount,
      paidMinor: amount,
      currency,
      paymentMethod: params.paymentMethod,
      contactId: params.contactId ?? null,
      occurredAt,
      notes: params.notes?.trim() || null,
    },
  });

  const memo = `${category}: ${title}`;
  const journalEntry = await postBalancedJournal(tx, {
    workspaceId: params.workspaceId,
    memo,
    sourceType: "EXPENSE",
    sourceId: createdOutflow.id,
    date: occurredAt,
    lines: [
      {
        accountCode: "6000",
        debitMinor: amount,
        note: memo,
      },
      {
        accountCode: assetCode,
        creditMinor: amount,
        note: `Paid via ${params.paymentMethod}`,
      },
    ],
  });

  const outflow = await tx.outflow.update({
    where: { id: createdOutflow.id },
    data: { journalEntryId: journalEntry.id },
    include: { partner: true, contact: true },
  });

  return { outflow, journalEntry };
}

export interface InventoryPurchaseLineInput {
  itemId: string;
  qty: number;
  unitCostMinor: number;
  title?: string;
}

export interface StoredInventoryPurchaseLine {
  itemId: string;
  title: string;
  qty: number;
  unitCostMinor: number;
}

export interface PostInventoryPurchaseParams {
  workspaceId: string;
  lines: InventoryPurchaseLineInput[];
  paidMinor?: number;
  paymentMethod: "CASH" | "BANK" | "CREDIT";
  contactId?: string;
  title?: string;
  occurredAt?: Date;
  notes?: string;
  currency?: string;
}

/**
 * Atomically record an Inventory Purchase:
 * - Unconditionally activates `trackStock: true`, increments `stockQty` by `qty`,
 *   and updates `costMinor` (when `unitCostMinor > 0`) for every purchased `PRODUCT` item.
 * - Posts balanced double-entry JournalEntry (`sourceType: "PURCHASE"`):
 *   `Dr 1300 Inventory Asset` = `totalMinor`,
 *   `Cr 1000/1010` = `paidMinor` (if > 0),
 *   `Cr 2000 Accounts Payable` = `totalMinor - paidMinor` (if > 0, plus increments vendor `Contact.balanceMinor`).
 * - Persists `Outflow` (`kind: "PURCHASE"`, `linesJson`) and returns `{ outflow, journalEntry }`.
 */
export async function postInventoryPurchase(
  tx: PrismaTx,
  params: PostInventoryPurchaseParams
) {
  if (!Array.isArray(params.lines) || params.lines.length === 0) {
    throw new LedgerBalanceError(
      "Inventory purchase requires at least one item line."
    );
  }

  let totalMinor = 0;
  const storedLines: StoredInventoryPurchaseLine[] = [];

  for (const rawLine of params.lines) {
    if (!Number.isFinite(rawLine.qty) || rawLine.qty <= 0) {
      throw new LedgerBalanceError(
        `Purchase line qty must be greater than zero (got ${rawLine.qty}).`
      );
    }
    const unitCostMinor = Math.round(rawLine.unitCostMinor);
    if (!Number.isFinite(unitCostMinor) || unitCostMinor < 0) {
      throw new LedgerBalanceError(
        `Purchase line unitCostMinor must be non-negative (got ${rawLine.unitCostMinor}).`
      );
    }

    const item = await tx.item.findFirst({
      where: {
        id: rawLine.itemId,
        workspaceId: params.workspaceId,
      },
    });

    if (!item) {
      throw new LedgerBalanceError(
        `Item "${rawLine.itemId}" does not exist in workspace "${params.workspaceId}".`
      );
    }

    const lineTotalMinor = Math.round(rawLine.qty * unitCostMinor);
    totalMinor += lineTotalMinor;

    if (item.type === "PRODUCT") {
      await tx.item.update({
        where: { id: item.id },
        data: {
          trackStock: true,
          stockQty: { increment: rawLine.qty },
          ...(unitCostMinor > 0 ? { costMinor: unitCostMinor } : {}),
        },
      });
    }

    storedLines.push({
      itemId: item.id,
      title: rawLine.title?.trim() || item.name,
      qty: rawLine.qty,
      unitCostMinor,
    });
  }

  if (totalMinor <= 0) {
    throw new LedgerBalanceError(
      "Inventory purchase totalMinor must be strictly greater than zero."
    );
  }

  const defaultPaidMinor =
    params.paymentMethod === "CREDIT" ? 0 : totalMinor;
  const paidMinor =
    params.paidMinor !== undefined
      ? Math.round(params.paidMinor)
      : defaultPaidMinor;

  if (!Number.isFinite(paidMinor) || paidMinor < 0 || paidMinor > totalMinor) {
    throw new LedgerBalanceError(
      `Inventory purchase paidMinor (${paidMinor}) must be between 0 and totalMinor (${totalMinor}).`
    );
  }

  const apMinor = totalMinor - paidMinor;

  if (params.contactId) {
    const vendor = await tx.contact.findFirst({
      where: { id: params.contactId, workspaceId: params.workspaceId },
      select: { id: true },
    });
    if (!vendor) {
      throw new LedgerBalanceError(
        `Vendor contact "${params.contactId}" does not exist in workspace "${params.workspaceId}".`
      );
    }
    if (apMinor > 0) {
      await tx.contact.update({
        where: { id: vendor.id },
        data: {
          balanceMinor: { increment: apMinor },
        },
      });
    }
  }

  const occurredAt = params.occurredAt ?? new Date();
  const currency = await resolveWorkspaceCurrency(
    tx,
    params.workspaceId,
    params.currency
  );
  const title =
    params.title && params.title.trim()
      ? params.title.trim()
      : storedLines.length === 1
        ? `Stock Purchase — ${storedLines[0].title}`
        : `Stock Purchase (${storedLines.length} items)`;

  const createdOutflow = await tx.outflow.create({
    data: {
      workspaceId: params.workspaceId,
      kind: "PURCHASE",
      category: "Inventory",
      title,
      amountMinor: totalMinor,
      paidMinor,
      currency,
      paymentMethod: params.paymentMethod,
      contactId: params.contactId ?? null,
      occurredAt,
      notes: params.notes?.trim() || null,
      linesJson: JSON.stringify(storedLines),
    },
  });

  const journalLines: JournalLineDraft[] = [
    {
      accountCode: "1300",
      debitMinor: totalMinor,
      note: title,
    },
  ];

  if (paidMinor > 0) {
    const assetCode = resolveAssetSettlementAccountCode(params.paymentMethod);
    journalLines.push({
      accountCode: assetCode,
      creditMinor: paidMinor,
      note: `Purchase settlement via ${params.paymentMethod}`,
    });
  }

  if (apMinor > 0) {
    journalLines.push({
      accountCode: "2000",
      creditMinor: apMinor,
      note: `Accounts payable on ${title}`,
    });
  }

  const journalEntry = await postBalancedJournal(tx, {
    workspaceId: params.workspaceId,
    memo: title,
    sourceType: "PURCHASE",
    sourceId: createdOutflow.id,
    date: occurredAt,
    lines: journalLines,
  });

  const outflow = await tx.outflow.update({
    where: { id: createdOutflow.id },
    data: { journalEntryId: journalEntry.id },
    include: { partner: true, contact: true },
  });

  return { outflow, journalEntry };
}

export interface AccountBalanceRow {
  accountId: string;
  code: string;
  name: string;
  category: AccountCategory;
  debitMinor: number;
  creditMinor: number;
  balanceMinor: number; // Natural signed balance for category (ASSET/EXPENSE: Dr-Cr, LIABILITY/EQUITY/REVENUE: Cr-Dr)
}

export interface FinancialStatements {
  trialBalance: {
    rows: AccountBalanceRow[];
    totalDebitMinor: number;
    totalCreditMinor: number;
    isBalanced: boolean;
  };
  profitAndLoss: {
    revenueAccounts: AccountBalanceRow[];
    expenseAccounts: AccountBalanceRow[];
    grossRevenueMinor: number;
    returnsAndAllowancesMinor: number;
    netRevenueMinor: number;
    cogsMinor: number;
    grossProfitMinor: number;
    grossMarginPercent: number;
    operatingExpensesMinor: number;
    netIncomeMinor: number;
  };
  balanceSheet: {
    assets: AccountBalanceRow[];
    liabilities: AccountBalanceRow[];
    equity: AccountBalanceRow[];
    retainedEarningsMinor: number;
    totalAssetsMinor: number;
    totalLiabilitiesMinor: number;
    totalEquityMinor: number;
    totalLiabilitiesAndEquityMinor: number;
    isBalanced: boolean;
  };
  operatorCashPulse: {
    cashOnHandMinor: number;
    bankClearingMinor: number;
    liquidCashMinor: number;
    receivablesMinor: number;
    inventoryValueMinor: number;
    taxSetAsideMinor: number;
    customerCreditsMinor: number;
    spendableCashMinor: number;
    netProfitMinor: number;
    grossMarginPercent: number;
    headline: string;
    insights: string[];
  };
}

/**
 * Compute full GAAP/IFRS-aligned Trial Balance, Profit & Loss, Balance Sheet,
 * AND plain-language Operator Cash Pulse from the workspace's double-entry ledger.
 */
export async function computeFinancialStatements(
  db: PrismaClient | PrismaTx,
  workspaceId: string
): Promise<FinancialStatements> {
  await ensureSystemAccounts(db, workspaceId);

  const accounts = await db.ledgerAccount.findMany({
    where: { workspaceId },
    orderBy: { code: "asc" },
    include: {
      journalLines: {
        select: {
          debitMinor: true,
          creditMinor: true,
        },
      },
    },
  });

  let totalDebitMinor = 0;
  let totalCreditMinor = 0;

  const rows: AccountBalanceRow[] = accounts.map((acc) => {
    const debitMinor = acc.journalLines.reduce((s, l) => s + l.debitMinor, 0);
    const creditMinor = acc.journalLines.reduce((s, l) => s + l.creditMinor, 0);
    totalDebitMinor += debitMinor;
    totalCreditMinor += creditMinor;

    const category = acc.category as AccountCategory;
    const isDebitNormal = category === "ASSET" || category === "EXPENSE";
    const balanceMinor = isDebitNormal
      ? debitMinor - creditMinor
      : creditMinor - debitMinor;

    return {
      accountId: acc.id,
      code: acc.code,
      name: acc.name,
      category,
      debitMinor,
      creditMinor,
      balanceMinor,
    };
  });

  const byCode: Record<string, AccountBalanceRow | undefined> = {};
  for (const r of rows) {
    byCode[r.code] = r;
  }

  // Profit & Loss
  const revenueAccounts = rows.filter((r) => r.category === "REVENUE");
  const expenseAccounts = rows.filter((r) => r.category === "EXPENSE");

  const grossRevenueMinor = revenueAccounts
    .filter((r) => r.code !== "4900")
    .reduce((s, r) => s + r.balanceMinor, 0);

  // Account 4900 is contra-revenue (debited on returns -> balanceMinor = Cr - Dr <= 0)
  const returnsRow = byCode["4900"];
  const returnsAndAllowancesMinor = returnsRow
    ? Math.max(0, returnsRow.debitMinor - returnsRow.creditMinor)
    : 0;

  const netRevenueMinor = revenueAccounts.reduce(
    (s, r) => s + r.balanceMinor,
    0
  );

  const cogsMinor = expenseAccounts
    .filter((r) => r.code === "5000")
    .reduce((s, r) => s + r.balanceMinor, 0);

  const operatingExpensesMinor = expenseAccounts
    .filter((r) => r.code !== "5000")
    .reduce((s, r) => s + r.balanceMinor, 0);

  const grossProfitMinor = netRevenueMinor - cogsMinor;
  const grossMarginPercent =
    netRevenueMinor > 0
      ? Math.round((grossProfitMinor / netRevenueMinor) * 1000) / 10
      : 0;
  const netIncomeMinor = grossProfitMinor - operatingExpensesMinor;

  // Balance Sheet (Assets = Liabilities + Equity + Current Period Retained Earnings)
  const assets = rows.filter((r) => r.category === "ASSET");
  const liabilities = rows.filter((r) => r.category === "LIABILITY");
  const equity = rows.filter((r) => r.category === "EQUITY");

  const totalAssetsMinor = assets.reduce((s, r) => s + r.balanceMinor, 0);
  const totalLiabilitiesMinor = liabilities.reduce(
    (s, r) => s + r.balanceMinor,
    0
  );
  const baseEquityMinor = equity.reduce((s, r) => s + r.balanceMinor, 0);
  const retainedEarningsMinor = netIncomeMinor;
  const totalEquityMinor = baseEquityMinor + retainedEarningsMinor;
  const totalLiabilitiesAndEquityMinor =
    totalLiabilitiesMinor + totalEquityMinor;

  // Plain-language Operator Cash Pulse
  const cashOnHandMinor = byCode["1000"]?.balanceMinor ?? 0;
  const bankClearingMinor = byCode["1010"]?.balanceMinor ?? 0;
  const liquidCashMinor = cashOnHandMinor + bankClearingMinor;
  const receivablesMinor = byCode["1200"]?.balanceMinor ?? 0;
  const inventoryValueMinor = byCode["1300"]?.balanceMinor ?? 0;
  const taxSetAsideMinor = Math.max(0, byCode["2100"]?.balanceMinor ?? 0);
  const customerCreditsMinor = Math.max(0, byCode["2200"]?.balanceMinor ?? 0);
  const spendableCashMinor = Math.max(
    0,
    liquidCashMinor - taxSetAsideMinor - customerCreditsMinor
  );

  const insights: string[] = [];
  if (taxSetAsideMinor > 0) {
    insights.push(
      "Tax reserve is automatically carved out from liquid cash so tax obligations stay protected."
    );
  }
  if (receivablesMinor > 0) {
    insights.push(
      "Open customer invoices are waiting to be collected into liquid cash."
    );
  }
  if (grossMarginPercent > 0) {
    insights.push(`Operating at a ${grossMarginPercent}% gross margin on net sales.`);
  }

  const headline =
    spendableCashMinor > 0
      ? "Healthy liquid cash reserve after tax set-aside."
      : "Tight free cash — review open receivables and upcoming tax obligations.";

  return {
    trialBalance: {
      rows,
      totalDebitMinor,
      totalCreditMinor,
      isBalanced: totalDebitMinor === totalCreditMinor,
    },
    profitAndLoss: {
      revenueAccounts,
      expenseAccounts,
      grossRevenueMinor,
      returnsAndAllowancesMinor,
      netRevenueMinor,
      cogsMinor,
      grossProfitMinor,
      grossMarginPercent,
      operatingExpensesMinor,
      netIncomeMinor,
    },
    balanceSheet: {
      assets,
      liabilities,
      equity,
      retainedEarningsMinor,
      totalAssetsMinor,
      totalLiabilitiesMinor,
      totalEquityMinor,
      totalLiabilitiesAndEquityMinor,
      isBalanced: totalAssetsMinor === totalLiabilitiesAndEquityMinor,
    },
    operatorCashPulse: {
      cashOnHandMinor,
      bankClearingMinor,
      liquidCashMinor,
      receivablesMinor,
      inventoryValueMinor,
      taxSetAsideMinor,
      customerCreditsMinor,
      spendableCashMinor,
      netProfitMinor: netIncomeMinor,
      grossMarginPercent,
      headline,
      insights,
    },
  };
}
