export const SUPPORTED_CURRENCIES = ["USD", "EUR", "GBP", "AED", "IRT"] as const;

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  name: string;
  decimals: 0 | 2;
  minorFactor: 1 | 100;
}

export const CURRENCY_META: Record<CurrencyCode, CurrencyMeta> = {
  USD: {
    code: "USD",
    symbol: "$",
    name: "US Dollar",
    decimals: 2,
    minorFactor: 100,
  },
  EUR: {
    code: "EUR",
    symbol: "€",
    name: "Euro",
    decimals: 2,
    minorFactor: 100,
  },
  GBP: {
    code: "GBP",
    symbol: "£",
    name: "British Pound",
    decimals: 2,
    minorFactor: 100,
  },
  AED: {
    code: "AED",
    symbol: "AED",
    name: "UAE Dirham",
    decimals: 2,
    minorFactor: 100,
  },
  IRT: {
    code: "IRT",
    symbol: "تومان",
    name: "Iranian Toman",
    decimals: 0,
    minorFactor: 1,
  },
};

const LOCALE_BCP47: Record<string, string> = {
  en: "en-US",
  fa: "fa-IR",
  ar: "ar-AE",
  es: "es-ES",
};

export function getCurrencyMeta(currency: string = "USD"): CurrencyMeta {
  const upper = currency.trim().toUpperCase() as CurrencyCode;
  return CURRENCY_META[upper] ?? CURRENCY_META.USD;
}

/**
 * Convert major currency units (e.g. 12.50 USD or 250000 IRT) to integer minor units.
 */
export function toMinor(major: number, currency: string = "USD"): number {
  if (!Number.isFinite(major)) return 0;
  const meta = getCurrencyMeta(currency);
  return Math.round(major * meta.minorFactor);
}

/**
 * Convert integer minor units back to major currency units.
 */
export function fromMinor(minor: number, currency: string = "USD"): number {
  if (!Number.isFinite(minor)) return 0;
  const meta = getCurrencyMeta(currency);
  return minor / meta.minorFactor;
}

/**
 * Format integer minor units into localized human-readable currency text.
 */
export function formatMoney(
  minor: number,
  currency: string = "USD",
  locale: string = "en"
): string {
  const safeMinor = Number.isFinite(minor) ? Math.round(minor) : 0;
  const meta = getCurrencyMeta(currency);
  const bcp47 = LOCALE_BCP47[locale] ?? locale ?? "en-US";
  const major = fromMinor(safeMinor, meta.code);

  if (meta.code === "IRT") {
    const formattedNumber = new Intl.NumberFormat(bcp47, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(major);
    const suffix = locale === "fa" || locale === "ar" ? "تومان" : "IRT";
    return `${formattedNumber} ${suffix}`;
  }

  return new Intl.NumberFormat(bcp47, {
    style: "currency",
    currency: meta.code,
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  }).format(major);
}

export interface LineCalcInput {
  qty: number;
  unitPriceMinor: number;
  unitCostMinor?: number;
  lineDiscountMinor?: number;
  lineDiscountPercent?: number;
  taxRate?: number;
  isCompoundTax?: boolean;
}

export interface CalculatedLine {
  qty: number;
  unitPriceMinor: number;
  unitCostMinor: number;
  grossMinor: number;
  lineDiscountMinor: number;
  allocatedOrderDiscountMinor: number;
  discountMinor: number;
  netMinor: number;
  taxRate: number;
  taxMinor: number;
  lineTotalMinor: number;
  cogsMinor: number;
}

export interface DocumentCalcInput {
  lines: LineCalcInput[];
  documentDiscountMinor?: number;
  documentDiscountPercent?: number;
  compoundTaxRate?: number;
}

export interface CalculatedDocument {
  lines: CalculatedLine[];
  subtotalMinor: number;
  lineDiscountTotalMinor: number;
  orderDiscountMinor: number;
  discountMinor: number;
  taxableSubtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
  totalCogsMinor: number;
}

/**
 * Calculate a single line's gross, discount, tax, total, and COGS in integer minor units.
 */
export function calculateLine(input: LineCalcInput): CalculatedLine {
  const qty = Math.max(0, Number.isFinite(input.qty) ? input.qty : 0);
  const unitPriceMinor = Math.max(0, Math.round(input.unitPriceMinor || 0));
  const unitCostMinor = Math.max(0, Math.round(input.unitCostMinor ?? 0));
  const grossMinor = Math.round(qty * unitPriceMinor);

  let rawDiscount = 0;
  if (typeof input.lineDiscountMinor === "number") {
    rawDiscount = Math.round(input.lineDiscountMinor);
  } else if (typeof input.lineDiscountPercent === "number" && input.lineDiscountPercent > 0) {
    rawDiscount = Math.round(grossMinor * (input.lineDiscountPercent / 100));
  }

  const lineDiscountMinor = Math.min(grossMinor, Math.max(0, rawDiscount));
  const netMinor = grossMinor - lineDiscountMinor;
  const taxRate = Math.max(0, Number.isFinite(input.taxRate) ? (input.taxRate ?? 0) : 0);
  const taxMinor = Math.round(netMinor * (taxRate / 100));
  const lineTotalMinor = netMinor + taxMinor;
  const cogsMinor = Math.round(qty * unitCostMinor);

  return {
    qty,
    unitPriceMinor,
    unitCostMinor,
    grossMinor,
    lineDiscountMinor,
    allocatedOrderDiscountMinor: 0,
    discountMinor: lineDiscountMinor,
    netMinor,
    taxRate,
    taxMinor,
    lineTotalMinor,
    cogsMinor,
  };
}

/**
 * Calculate complete document totals with proportional order-level discount allocation
 * so vertical and horizontal sums match to the exact minor integer unit:
 * subtotalMinor - discountMinor + taxMinor === totalMinor === sum(line.lineTotalMinor)
 */
export function calculateDocument(input: DocumentCalcInput): CalculatedDocument {
  const baseLines = input.lines.map((line) => ({
    raw: line,
    calc: calculateLine(line),
  }));

  const subtotalMinor = baseLines.reduce((acc, l) => acc + l.calc.grossMinor, 0);
  const lineDiscountTotalMinor = baseLines.reduce(
    (acc, l) => acc + l.calc.lineDiscountMinor,
    0
  );
  const afterLineDiscountMinor = subtotalMinor - lineDiscountTotalMinor;

  let rawOrderDiscount = 0;
  if (typeof input.documentDiscountMinor === "number") {
    rawOrderDiscount = Math.round(input.documentDiscountMinor);
  } else if (
    typeof input.documentDiscountPercent === "number" &&
    input.documentDiscountPercent > 0
  ) {
    rawOrderDiscount = Math.round(
      afterLineDiscountMinor * (input.documentDiscountPercent / 100)
    );
  }

  const orderDiscountMinor = Math.min(
    afterLineDiscountMinor,
    Math.max(0, rawOrderDiscount)
  );

  // Allocate order-level discount proportionally across positive net lines
  const allocations = new Array<number>(baseLines.length).fill(0);
  if (orderDiscountMinor > 0 && afterLineDiscountMinor > 0) {
    let allocatedSoFar = 0;
    let largestIdx = -1;
    let largestNet = -1;

    baseLines.forEach((entry, idx) => {
      const preNet = entry.calc.netMinor;
      if (preNet > largestNet) {
        largestNet = preNet;
        largestIdx = idx;
      }
      if (preNet > 0) {
        const share = Math.floor((orderDiscountMinor * preNet) / afterLineDiscountMinor);
        allocations[idx] = Math.min(preNet, share);
        allocatedSoFar += allocations[idx];
      }
    });

    let remainder = orderDiscountMinor - allocatedSoFar;
    if (remainder > 0 && largestIdx >= 0) {
      // Distribute remaining cents across lines with remaining net capacity
      const orderIndices = baseLines
        .map((entry, idx) => ({ idx, cap: entry.calc.netMinor - allocations[idx] }))
        .sort((a, b) => b.cap - a.cap);

      for (const slot of orderIndices) {
        if (remainder <= 0) break;
        const add = Math.min(slot.cap, remainder);
        if (add > 0) {
          allocations[slot.idx] += add;
          remainder -= add;
        }
      }
    }
  }

  const compoundRate = Math.max(0, input.compoundTaxRate ?? 0);

  const lines: CalculatedLine[] = baseLines.map((entry, idx) => {
    const allocatedOrderDiscountMinor = allocations[idx];
    const discountMinor = entry.calc.lineDiscountMinor + allocatedOrderDiscountMinor;
    const netMinor = entry.calc.grossMinor - discountMinor;
    const baseTax = Math.round(netMinor * (entry.calc.taxRate / 100));
    const compoundTax =
      entry.raw.isCompoundTax && compoundRate > 0
        ? Math.round((netMinor + baseTax) * (compoundRate / 100))
        : 0;
    const taxMinor = baseTax + compoundTax;
    const lineTotalMinor = netMinor + taxMinor;

    return {
      ...entry.calc,
      allocatedOrderDiscountMinor,
      discountMinor,
      netMinor,
      taxMinor,
      lineTotalMinor,
    };
  });

  const discountMinor = lineDiscountTotalMinor + orderDiscountMinor;
  const taxableSubtotalMinor = subtotalMinor - discountMinor;
  const taxMinor = lines.reduce((acc, l) => acc + l.taxMinor, 0);
  const totalMinor = taxableSubtotalMinor + taxMinor;
  const totalCogsMinor = lines.reduce((acc, l) => acc + l.cogsMinor, 0);

  return {
    lines,
    subtotalMinor,
    lineDiscountTotalMinor,
    orderDiscountMinor,
    discountMinor,
    taxableSubtotalMinor,
    taxMinor,
    totalMinor,
    totalCogsMinor,
  };
}
