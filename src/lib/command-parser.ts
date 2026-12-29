import type { LocaleCode } from "./i18n";

export type OmniIntent =
  | "TRANSACTION"
  | "NAVIGATE"
  | "THEME"
  | "LOCALE"
  | "LENS"
  | "SEARCH"
  | "EMPTY";

export type OmniDocType = "INVOICE" | "QUOTE" | "RECURRING" | "RETURN";

export interface ParsedOmniItem {
  qty: number;
  query: string;
  unitPriceMajor?: number;
}

export interface ParsedOmniCommand {
  intent: OmniIntent;
  raw: string;
  items: ParsedOmniItem[];
  customerQuery: string | null;
  discountPercent: number;
  docType: OmniDocType;
  paymentMethod?: "CARD" | "CASH" | "BANK";
  route?: string;
  theme?: "light" | "dark" | "toggle";
  locale?: LocaleCode;
  lens?: "operator" | "accountant";
  searchQuery?: string;
}

const NAV_ALIASES: Record<string, string> = {
  "/": "/",
  "/dashboard": "/",
  "/overview": "/",
  "/home": "/",
  "go home": "/",
  "go dashboard": "/",
  "/pos": "/pos",
  "/register": "/pos",
  "go pos": "/pos",
  "open pos": "/pos",
  "open register": "/pos",
  "/invoices": "/invoices",
  "/documents": "/invoices",
  "/quotes": "/invoices",
  "go invoices": "/invoices",
  "/inventory": "/inventory",
  "/items": "/inventory",
  "/catalog": "/inventory",
  "/products": "/inventory",
  "go inventory": "/inventory",
  "/contacts": "/contacts",
  "/customers": "/contacts",
  "/vendors": "/contacts",
  "go contacts": "/contacts",
  "go customers": "/contacts",
  "/accounting": "/accounting",
  "/ledger": "/accounting",
  "/reports": "/accounting",
  "/journal": "/accounting",
  "go accounting": "/accounting",
  "go ledger": "/accounting",
  "/shifts": "/shifts",
  "/shift": "/shifts",
  "/close-shift": "/shifts",
  "close shift": "/shifts",
  "/audit": "/audit",
  "/settings": "/settings",
  "go settings": "/settings",
};

const THEME_ALIASES: Record<string, "light" | "dark" | "toggle"> = {
  "/dark": "dark",
  "theme dark": "dark",
  "dark mode": "dark",
  "/light": "light",
  "theme light": "light",
  "light mode": "light",
  "/theme": "toggle",
  "theme toggle": "toggle",
  "toggle theme": "toggle",
};

const LOCALE_ALIASES: Record<string, LocaleCode> = {
  "/en": "en",
  "lang en": "en",
  "locale en": "en",
  english: "en",
  "/fa": "fa",
  "lang fa": "fa",
  "locale fa": "fa",
  persian: "fa",
  farsi: "fa",
  "فارسی": "fa",
  "/ar": "ar",
  "lang ar": "ar",
  "locale ar": "ar",
  arabic: "ar",
  "العربية": "ar",
  "/es": "es",
  "lang es": "es",
  "locale es": "es",
  spanish: "es",
  "español": "es",
  espanol: "es",
};

const LENS_ALIASES: Record<string, "operator" | "accountant"> = {
  "/accountant": "accountant",
  "lens accountant": "accountant",
  "accountant mode": "accountant",
  "/operator": "operator",
  "lens operator": "operator",
  "operator mode": "operator",
};

function parseItemSegment(
  segment: string,
  allowImplicitQtyOne: boolean
): ParsedOmniItem | null {
  let text = segment.trim();
  if (!text) return null;

  // Optional inline price override: e.g. "Custom Frame = 45" or "Custom Frame $45.50"
  let unitPriceMajor: number | undefined;
  const eqPriceMatch = text.match(/^(.*?)\s*(?:=|\$)\s*(\d+(?:\.\d+)?)\s*$/);
  if (eqPriceMatch && eqPriceMatch[1].trim().length > 0) {
    text = eqPriceMatch[1].trim();
    unitPriceMajor = Number.parseFloat(eqPriceMatch[2]);
  }

  // Explicit multiplier: "3x Espresso", "2*Laptop Stand", "1.5 × Fabric"
  const multMatch = text.match(/^(\d+(?:\.\d+)?)\s*[xX*×]\s*(.+)$/);
  if (multMatch) {
    const qty = Number.parseFloat(multMatch[1]);
    const query = multMatch[2].trim();
    if (qty > 0 && query.length > 0) {
      return unitPriceMajor !== undefined
        ? { qty, query, unitPriceMajor }
        : { qty, query };
    }
  }

  if (allowImplicitQtyOne) {
    // Space-separated quantity when inside a transaction: "+ 2 Espresso"
    const spaceQtyMatch = text.match(/^(\d+(?:\.\d+)?)\s+([A-Za-z\u0600-\u06FF].*)$/);
    if (spaceQtyMatch) {
      const qty = Number.parseFloat(spaceQtyMatch[1]);
      const query = spaceQtyMatch[2].trim();
      if (qty > 0 && query.length > 0) {
        return unitPriceMajor !== undefined
          ? { qty, query, unitPriceMajor }
          : { qty, query };
      }
    }

    return unitPriceMajor !== undefined
      ? { qty: 1, query: text, unitPriceMajor }
      : { qty: 1, query: text };
  }

  return null;
}

/**
 * Parse KasaOS's signature OmniBar natural transaction & command syntax.
 *
 * Examples:
 * - `+ 3x Espresso, 2x Flat White @Sarah -10%`
 * - `2*Laptop Stand, 1*USB Hub @Acme #quote`
 * - `/pos`, `theme dark`, `lang fa`
 */
export function parseOmniCommand(rawInput: string): ParsedOmniCommand {
  const raw = rawInput ?? "";
  const trimmed = raw.trim();

  const base: ParsedOmniCommand = {
    intent: "EMPTY",
    raw,
    items: [],
    customerQuery: null,
    discountPercent: 0,
    docType: "INVOICE",
  };

  if (!trimmed) {
    return base;
  }

  const normalized = trimmed.toLowerCase().replace(/\s+/g, " ");

  // 1. Check Theme commands
  if (THEME_ALIASES[normalized]) {
    return {
      ...base,
      intent: "THEME",
      theme: THEME_ALIASES[normalized],
    };
  }

  // 2. Check Locale commands
  if (LOCALE_ALIASES[normalized]) {
    return {
      ...base,
      intent: "LOCALE",
      locale: LOCALE_ALIASES[normalized],
    };
  }

  // 3. Check Lens commands
  if (LENS_ALIASES[normalized]) {
    return {
      ...base,
      intent: "LENS",
      lens: LENS_ALIASES[normalized],
    };
  }

  // 4. Check Navigation commands
  if (NAV_ALIASES[normalized]) {
    return {
      ...base,
      intent: "NAVIGATE",
      route: NAV_ALIASES[normalized],
    };
  }

  // 5. Check Natural Transaction Grammar
  let working = trimmed;
  let hasExplicitPlus = false;
  if (working.startsWith("+")) {
    hasExplicitPlus = true;
    working = working.slice(1).trim();
  }

  // Extract hashtags (#quote, #recurring, #return, #invoice, #cash, #card, #bank)
  let docType: OmniDocType = "INVOICE";
  let hasDocTag = false;
  let paymentMethod: "CARD" | "CASH" | "BANK" | undefined;

  working = working.replace(
    /(?:^|\s)#(quote|invoice|recurring|return|cash|card|bank)\b/gi,
    (_full, tagRaw: string) => {
      const tag = tagRaw.toLowerCase();
      if (tag === "quote") {
        docType = "QUOTE";
        hasDocTag = true;
      } else if (tag === "recurring") {
        docType = "RECURRING";
        hasDocTag = true;
      } else if (tag === "return") {
        docType = "RETURN";
        hasDocTag = true;
      } else if (tag === "invoice") {
        docType = "INVOICE";
        hasDocTag = true;
      } else if (tag === "cash") {
        paymentMethod = "CASH";
        hasDocTag = true;
      } else if (tag === "card") {
        paymentMethod = "CARD";
        hasDocTag = true;
      } else if (tag === "bank") {
        paymentMethod = "BANK";
        hasDocTag = true;
      }
      return " ";
    }
  );

  // Extract discount token (e.g. -10% or -12.5%)
  let discountPercent = 0;
  let hasDiscountToken = false;
  working = working.replace(
    /(?:^|\s)-(\d+(?:\.\d+)?)%(?=\s|$|,)/g,
    (_full, pctStr: string) => {
      const pct = Number.parseFloat(pctStr);
      if (Number.isFinite(pct) && pct > 0) {
        discountPercent = Math.min(100, pct);
        hasDiscountToken = true;
      }
      return " ";
    }
  );

  // Extract customer mention (@"Sarah Jenkins", @'Sarah Jenkins', or @Sarah / @Acme Corp)
  let customerQuery: string | null = null;
  const quotedCustomerMatch = working.match(/(?:^|\s)@["']([^"']+)["']/);
  if (quotedCustomerMatch) {
    customerQuery = quotedCustomerMatch[1].trim();
    working = working.replace(quotedCustomerMatch[0], " ");
  } else {
    const bareCustomerMatch = working.match(
      /(?:^|\s)@([^\s,#@+-]+(?:\s+(?![-#@+])(?!(?:\d+(?:\.\d+)?\s*[xX*×]))[^\s,#@+-]+)*)/
    );
    if (bareCustomerMatch) {
      customerQuery = bareCustomerMatch[1].trim();
      working = working.replace(bareCustomerMatch[0], " ");
    }
  }

  const hasTransactionSignal =
    hasExplicitPlus ||
    hasDocTag ||
    hasDiscountToken ||
    customerQuery !== null;

  const rawSegments = working
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const hasAnyMultiplierSegment = rawSegments.some((seg) =>
    /^\d+(?:\.\d+)?\s*[xX*×]\s*.+/.test(seg)
  );

  const allowImplicitQty = hasTransactionSignal || hasAnyMultiplierSegment;

  const parsedItems: ParsedOmniItem[] = [];
  for (const seg of rawSegments) {
    const item = parseItemSegment(seg, allowImplicitQty);
    if (item) {
      parsedItems.push(item);
    }
  }

  if (parsedItems.length > 0 && (hasTransactionSignal || hasAnyMultiplierSegment)) {
    return {
      intent: "TRANSACTION",
      raw,
      items: parsedItems,
      customerQuery,
      discountPercent,
      docType,
      ...(paymentMethod ? { paymentMethod } : {}),
    };
  }

  // Fallback: Search intent
  return {
    ...base,
    intent: "SEARCH",
    searchQuery: trimmed,
  };
}
