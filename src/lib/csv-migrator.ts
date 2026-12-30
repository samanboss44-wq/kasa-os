import type { PrismaTx } from "./prisma";
import { toMinor } from "./money";

export type CsvImportTarget = "ITEMS" | "CONTACTS";

export type DetectedCsvSource =
  | "SQUARE"
  | "QUICKBOOKS"
  | "ZOHO_BOOKS"
  | "EXCEL_GENERIC";

export interface MappedCsvItemRow {
  name: string;
  sku: string | null;
  barcode: string | null;
  type: "PRODUCT" | "SERVICE";
  category: string | null;
  unit: string;
  priceMajor: number;
  priceMinor: number;
  costMajor: number;
  costMinor: number;
  trackStock: boolean;
  stockQty: number;
}

export interface MappedCsvContactRow {
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  taxNumber: string | null;
  type: "CUSTOMER" | "VENDOR";
  balanceMajor: number;
  balanceMinor: number;
}

export interface CsvParsePreviewResult<TRow> {
  detectedSource: DetectedCsvSource;
  delimiter: "," | ";" | "\t";
  headers: string[];
  mappedCount: number;
  rows: TRow[];
  previewRows: Array<Record<string, unknown>>;
  warnings: string[];
}

function normalizePersianArabicDigits(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - "۰".charCodeAt(0)))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - "٠".charCodeAt(0)));
}

function normalizeHeaderKey(header: string): string {
  return header
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[_\-/\\]+/g, " ")
    .replace(/[^a-z0-9\u0600-\u06FF\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Detect delimiter (`,`, `;`, or `\t`) on the first header line while respecting quotes.
 */
export function detectCsvDelimiter(rawText: string): "," | ";" | "\t" {
  const cleaned = rawText.replace(/^\uFEFF/, "");
  let inQuotes = false;
  let commas = 0;
  let semicolons = 0;
  let tabs = 0;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '"') {
      if (inQuotes && cleaned[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes) {
      if (ch === "\n" || ch === "\r") {
        if (commas > 0 || semicolons > 0 || tabs > 0) break;
        continue;
      }
      if (ch === ",") commas++;
      else if (ch === ";") semicolons++;
      else if (ch === "\t") tabs++;
    }
  }

  if (tabs > commas && tabs >= semicolons) return "\t";
  if (semicolons > commas) return ";";
  return ",";
}

/**
 * RFC-4180 compliant CSV matrix parser supporting UTF-8 BOM, quoted delimiters,
 * escaped double quotes (`""`), multiline cells, and auto-detected `,` / `;` / `\t`.
 */
export function parseCsvMatrix(rawText: string): {
  delimiter: "," | ";" | "\t";
  rows: string[][];
} {
  const cleaned = rawText.replace(/^\uFEFF/, "");
  const delimiter = detectCsvDelimiter(cleaned);
  const rows: string[][] = [];

  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];

    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      continue;
    }

    if (ch === delimiter) {
      currentRow.push(currentField.trim());
      currentField = "";
      continue;
    }

    if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && cleaned[i + 1] === "\n") {
        i++;
      }
      currentRow.push(currentField.trim());
      currentField = "";
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      continue;
    }

    currentField += ch;
  }

  if (inQuotes || currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  return { delimiter, rows };
}

/**
 * Parse currency strings like "$12.50", "12,500", "EUR 19,99", "($45.00)", "۲۵۰,۰۰۰ تومان"
 * into major numeric units, then convert cleanly to integer minor units for the workspace currency.
 */
export function parseCurrencyValue(
  rawValue: string | undefined | null,
  currency: string = "USD"
): { major: number; minor: number } {
  if (!rawValue) return { major: 0, minor: 0 };

  let s = normalizePersianArabicDigits(String(rawValue)).trim();
  if (!s) return { major: 0, minor: 0 };

  // Accounting negative parentheses e.g. "($12.50)"
  let isNegative = false;
  if (/^\(.*\)$/.test(s)) {
    isNegative = true;
    s = s.slice(1, -1);
  } else if (s.startsWith("-")) {
    isNegative = true;
    s = s.slice(1);
  }

  // Strip currency letters, symbols, spaces
  s = s.replace(/[^0-9.,]/g, "");
  if (!s) return { major: 0, minor: 0 };

  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");

  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) {
      // European format: 1.250,50 -> 1250.50
      s = s.replace(/\./g, "").replace(",", ".");
    } else {
      // US/UK format: 1,250.50 -> 1250.50
      s = s.replace(/,/g, "");
    }
  } else if (lastComma >= 0) {
    const afterComma = s.slice(lastComma + 1);
    const commaCount = (s.match(/,/g) ?? []).length;
    if (commaCount === 1 && (afterComma.length === 1 || afterComma.length === 2)) {
      // Decimal comma: "12,50" -> "12.50"
      s = s.replace(",", ".");
    } else {
      // Thousands comma: "12,500" or "1,250,000" -> "12500"
      s = s.replace(/,/g, "");
    }
  }

  const parsed = Number.parseFloat(s);
  if (!Number.isFinite(parsed)) {
    return { major: 0, minor: 0 };
  }

  const signedMajor = isNegative ? -parsed : parsed;
  return {
    major: signedMajor,
    minor: toMinor(signedMajor, currency),
  };
}

export function parseQuantityValue(rawValue: string | undefined | null): {
  hasValue: boolean;
  qty: number;
} {
  if (rawValue === undefined || rawValue === null) {
    return { hasValue: false, qty: 0 };
  }
  const s = normalizePersianArabicDigits(String(rawValue))
    .trim()
    .replace(/,/g, "");
  if (!s || s === "-" || s.toLowerCase() === "n/a") {
    return { hasValue: false, qty: 0 };
  }
  const parsed = Number.parseFloat(s);
  if (!Number.isFinite(parsed)) {
    return { hasValue: false, qty: 0 };
  }
  return { hasValue: true, qty: Math.max(0, parsed) };
}

/**
 * Fingerprint competitor CSV export format from header vocabulary.
 */
export function detectCompetitorSource(headers: string[]): DetectedCsvSource {
  const normalized = headers.map(normalizeHeaderKey);
  const headerSet = new Set(normalized);

  // Square Item Library / Customer Directory signatures
  if (
    headerSet.has("reference handle") ||
    headerSet.has("variation name") ||
    headerSet.has("regular price") ||
    normalized.some((h) => h.startsWith("current quantity")) ||
    headerSet.has("square customer id") ||
    (headerSet.has("token") && headerSet.has("item name"))
  ) {
    return "SQUARE";
  }

  // QuickBooks Online / Desktop signatures
  if (
    headerSet.has("sales price rate") ||
    headerSet.has("income account") ||
    headerSet.has("purchase description") ||
    headerSet.has("purchase cost") ||
    headerSet.has("qty on hand") ||
    headerSet.has("quantity on hand") ||
    headerSet.has("display name as") ||
    (headerSet.has("opening balance") &&
      (headerSet.has("customer") ||
        headerSet.has("customer name") ||
        headerSet.has("display name")))
  ) {
    return "QUICKBOOKS";
  }

  // Zoho Books signatures
  if (
    headerSet.has("item id") ||
    headerSet.has("selling price") ||
    headerSet.has("purchase price") ||
    headerSet.has("stock on hand") ||
    headerSet.has("contact type") ||
    headerSet.has("currency code")
  ) {
    return "ZOHO_BOOKS";
  }

  return "EXCEL_GENERIC";
}

function findColumnIndex(
  normalizedHeaders: string[],
  exactAliases: string[],
  prefixAliases: string[] = []
): number {
  for (const alias of exactAliases) {
    const idx = normalizedHeaders.indexOf(alias);
    if (idx !== -1) return idx;
  }
  for (const prefix of prefixAliases) {
    const idx = normalizedHeaders.findIndex((h) => h.startsWith(prefix));
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Parse and auto-map competitor Item Catalog CSV exports (Square, QuickBooks, Zoho Books, Excel).
 */
export function parseItemsCsv(
  csvText: string,
  currency: string = "USD"
): CsvParsePreviewResult<MappedCsvItemRow> {
  const { delimiter, rows: matrix } = parseCsvMatrix(csvText);
  const warnings: string[] = [];

  if (matrix.length < 2) {
    return {
      detectedSource: "EXCEL_GENERIC",
      delimiter,
      headers: matrix[0] ?? [],
      mappedCount: 0,
      rows: [],
      previewRows: [],
      warnings: ["CSV must contain a header row and at least one data row."],
    };
  }

  const headers = matrix[0];
  const normalizedHeaders = headers.map(normalizeHeaderKey);
  const detectedSource = detectCompetitorSource(headers);

  const nameIdx = findColumnIndex(normalizedHeaders, [
    "item name",
    "product service",
    "product service name",
    "title",
    "product",
    "product name",
    "name",
    "item",
    "sales description",
    "description",
  ]);
  const variationIdx = findColumnIndex(normalizedHeaders, [
    "variation name",
    "variant",
    "option",
  ]);
  const skuIdx = findColumnIndex(normalizedHeaders, [
    "sku",
    "item code",
    "product code",
    "code",
    "reference handle",
    "part number",
  ]);
  const barcodeIdx = findColumnIndex(normalizedHeaders, [
    "barcode",
    "gtin",
    "upc",
    "ean",
  ]);
  const priceIdx = findColumnIndex(
    normalizedHeaders,
    [
      "price",
      "regular price",
      "sales price rate",
      "sales price",
      "selling price",
      "rate",
      "unit price",
      "amount",
    ],
    ["price ", "selling price"]
  );
  const costIdx = findColumnIndex(normalizedHeaders, [
    "cost",
    "unit cost",
    "purchase cost",
    "purchase price",
    "default unit cost",
    "buy price",
    "cogs",
  ]);
  const stockIdx = findColumnIndex(
    normalizedHeaders,
    [
      "stock",
      "quantity",
      "qty",
      "qty on hand",
      "quantity on hand",
      "stock on hand",
      "current quantity",
      "on hand",
      "inventory",
    ],
    ["current quantity", "new quantity"]
  );
  const categoryIdx = findColumnIndex(normalizedHeaders, [
    "category",
    "reporting category",
    "category name",
    "group",
    "department",
  ]);
  const typeIdx = findColumnIndex(normalizedHeaders, [
    "type",
    "item type",
    "product type",
  ]);
  const unitIdx = findColumnIndex(normalizedHeaders, [
    "unit",
    "usage unit",
    "uom",
    "precision",
  ]);

  if (nameIdx === -1) {
    warnings.push(
      "Could not detect an Item Name / Title / Product column. Please verify CSV headers."
    );
    return {
      detectedSource,
      delimiter,
      headers,
      mappedCount: 0,
      rows: [],
      previewRows: [],
      warnings,
    };
  }

  if (priceIdx === -1) {
    warnings.push(
      "No Price / Rate / Regular Price column detected; items will default to 0.00 until priced at checkout."
    );
  }

  const mappedRows: MappedCsvItemRow[] = [];

  for (let r = 1; r < matrix.length; r++) {
    const cells = matrix[r];
    const baseName = (cells[nameIdx] ?? "").trim();
    if (!baseName) {
      warnings.push(`Row ${r + 1} skipped: empty item name.`);
      continue;
    }

    const variation =
      variationIdx !== -1 ? (cells[variationIdx] ?? "").trim() : "";
    const fullName =
      variation &&
      variation.toLowerCase() !== "regular" &&
      variation.toLowerCase() !== "standard" &&
      !baseName.toLowerCase().includes(variation.toLowerCase())
        ? `${baseName} (${variation})`
        : baseName;

    const rawSku = skuIdx !== -1 ? (cells[skuIdx] ?? "").trim() : "";
    const rawBarcode = barcodeIdx !== -1 ? (cells[barcodeIdx] ?? "").trim() : "";
    const rawCategory =
      categoryIdx !== -1 ? (cells[categoryIdx] ?? "").trim() : "";
    const rawType =
      typeIdx !== -1 ? (cells[typeIdx] ?? "").trim().toLowerCase() : "";
    const rawUnit = unitIdx !== -1 ? (cells[unitIdx] ?? "").trim() : "";

    const isService =
      rawType.includes("service") ||
      rawType.includes("non-inventory") ||
      rawType.includes("non inventory") ||
      rawType.includes("labor") ||
      rawType.includes("consulting");

    const parsedPrice =
      priceIdx !== -1
        ? parseCurrencyValue(cells[priceIdx], currency)
        : { major: 0, minor: 0 };
    const parsedCost =
      costIdx !== -1
        ? parseCurrencyValue(cells[costIdx], currency)
        : { major: 0, minor: 0 };
    const parsedStock =
      stockIdx !== -1
        ? parseQuantityValue(cells[stockIdx])
        : { hasValue: false, qty: 0 };

    const trackStock =
      !isService && (parsedStock.hasValue || rawType.includes("inventory"));

    mappedRows.push({
      name: fullName,
      sku: rawSku || null,
      barcode: rawBarcode || null,
      type: isService ? "SERVICE" : "PRODUCT",
      category: rawCategory || null,
      unit: rawUnit && rawUnit.length <= 16 ? rawUnit : "pcs",
      priceMajor: Math.max(0, parsedPrice.major),
      priceMinor: Math.max(0, parsedPrice.minor),
      costMajor: Math.max(0, parsedCost.major),
      costMinor: Math.max(0, parsedCost.minor),
      trackStock,
      stockQty: trackStock ? parsedStock.qty : 0,
    });
  }

  const previewRows = mappedRows.slice(0, 25).map((row) => ({
    name: row.name,
    sku: row.sku ?? "—",
    type: row.type,
    category: row.category ?? "General",
    priceMajor: row.priceMajor,
    priceMinor: row.priceMinor,
    costMajor: row.costMajor,
    costMinor: row.costMinor,
    stockQty: row.stockQty,
    trackStock: row.trackStock,
  }));

  return {
    detectedSource,
    delimiter,
    headers,
    mappedCount: mappedRows.length,
    rows: mappedRows,
    previewRows,
    warnings,
  };
}

/**
 * Parse and auto-map competitor Customer & Vendor CSV exports (QuickBooks, Square, Zoho Books, Excel).
 */
export function parseContactsCsv(
  csvText: string,
  currency: string = "USD"
): CsvParsePreviewResult<MappedCsvContactRow> {
  const { delimiter, rows: matrix } = parseCsvMatrix(csvText);
  const warnings: string[] = [];

  if (matrix.length < 2) {
    return {
      detectedSource: "EXCEL_GENERIC",
      delimiter,
      headers: matrix[0] ?? [],
      mappedCount: 0,
      rows: [],
      previewRows: [],
      warnings: ["CSV must contain a header row and at least one data row."],
    };
  }

  const headers = matrix[0];
  const normalizedHeaders = headers.map(normalizeHeaderKey);
  const detectedSource = detectCompetitorSource(headers);

  const nameIdx = findColumnIndex(normalizedHeaders, [
    "display name",
    "display name as",
    "customer name",
    "contact name",
    "customer",
    "name",
    "full name",
    "client",
    "vendor name",
    "vendor",
  ]);
  const firstNameIdx = findColumnIndex(normalizedHeaders, [
    "first name",
    "given name",
  ]);
  const lastNameIdx = findColumnIndex(normalizedHeaders, [
    "last name",
    "family name",
    "surname",
  ]);
  const companyIdx = findColumnIndex(normalizedHeaders, [
    "company",
    "company name",
    "organization",
    "business name",
  ]);
  const emailIdx = findColumnIndex(normalizedHeaders, [
    "email",
    "email address",
    "primary email",
    "main email",
    "work email",
  ]);
  const phoneIdx = findColumnIndex(normalizedHeaders, [
    "phone",
    "phone number",
    "primary phone",
    "mobile",
    "mobile phone",
    "main phone",
    "work phone",
    "tel",
  ]);
  const balanceIdx = findColumnIndex(normalizedHeaders, [
    "opening balance",
    "balance",
    "open balance",
    "outstanding balance",
    "accounts receivable",
    "receivable",
    "amount due",
  ]);
  const typeIdx = findColumnIndex(normalizedHeaders, [
    "contact type",
    "type",
    "role",
  ]);
  const taxIdx = findColumnIndex(normalizedHeaders, [
    "tax id",
    "tax number",
    "trn",
    "vat number",
    "ein",
    "gstin",
    "tax registration number",
  ]);

  if (nameIdx === -1 && firstNameIdx === -1 && companyIdx === -1) {
    warnings.push(
      "Could not detect a Display Name / Customer Name / Name column in CSV headers."
    );
    return {
      detectedSource,
      delimiter,
      headers,
      mappedCount: 0,
      rows: [],
      previewRows: [],
      warnings,
    };
  }

  const mappedRows: MappedCsvContactRow[] = [];

  for (let r = 1; r < matrix.length; r++) {
    const cells = matrix[r];
    const directName = nameIdx !== -1 ? (cells[nameIdx] ?? "").trim() : "";
    const firstLast = [
      firstNameIdx !== -1 ? (cells[firstNameIdx] ?? "").trim() : "",
      lastNameIdx !== -1 ? (cells[lastNameIdx] ?? "").trim() : "",
    ]
      .filter(Boolean)
      .join(" ")
      .trim();
    const rawCompany =
      companyIdx !== -1 ? (cells[companyIdx] ?? "").trim() : "";

    const resolvedName = directName || firstLast || rawCompany;
    if (!resolvedName) {
      warnings.push(`Row ${r + 1} skipped: empty contact name.`);
      continue;
    }

    const rawEmail = emailIdx !== -1 ? (cells[emailIdx] ?? "").trim() : "";
    const rawPhone = phoneIdx !== -1 ? (cells[phoneIdx] ?? "").trim() : "";
    const rawTax = taxIdx !== -1 ? (cells[taxIdx] ?? "").trim() : "";
    const rawType =
      typeIdx !== -1 ? (cells[typeIdx] ?? "").trim().toLowerCase() : "";

    const isVendor =
      rawType.includes("vendor") || rawType.includes("supplier");

    const parsedBalance =
      balanceIdx !== -1
        ? parseCurrencyValue(cells[balanceIdx], currency)
        : { major: 0, minor: 0 };

    mappedRows.push({
      name: resolvedName,
      company: rawCompany || null,
      email: rawEmail || null,
      phone: rawPhone || null,
      taxNumber: rawTax || null,
      type: isVendor ? "VENDOR" : "CUSTOMER",
      balanceMajor: parsedBalance.major,
      balanceMinor: parsedBalance.minor,
    });
  }

  const previewRows = mappedRows.slice(0, 25).map((row) => ({
    name: row.name,
    company: row.company ?? "—",
    email: row.email ?? "—",
    phone: row.phone ?? "—",
    type: row.type,
    balanceMajor: row.balanceMajor,
    balanceMinor: row.balanceMinor,
  }));

  return {
    detectedSource,
    delimiter,
    headers,
    mappedCount: mappedRows.length,
    rows: mappedRows,
    previewRows,
    warnings,
  };
}

/**
 * Commit parsed CSV rows transactionally into an Aurex workspace (`ITEMS` or `CONTACTS`)
 * and record a verifiable `AuditEvent`.
 */
export async function commitCsvMigration(
  tx: PrismaTx,
  params: {
    workspaceId: string;
    currency: string;
    target: CsvImportTarget;
    csvText: string;
  }
) {
  if (params.target === "ITEMS") {
    const parsed = parseItemsCsv(params.csvText, params.currency);
    const defaultTaxRule = await tx.taxRule.findFirst({
      where: {
        workspaceId: params.workspaceId,
        isDefault: true,
      },
    });

    let importedCount = 0;

    for (const row of parsed.rows) {
      const existing = row.sku
        ? await tx.item.findFirst({
            where: {
              workspaceId: params.workspaceId,
              sku: row.sku,
            },
          })
        : null;

      if (existing) {
        await tx.item.update({
          where: { id: existing.id },
          data: {
            name: row.name,
            type: row.type,
            barcode: row.barcode ?? existing.barcode,
            category: row.category ?? existing.category,
            unit: row.unit,
            priceMinor: row.priceMinor,
            costMinor: row.costMinor,
            trackStock: row.trackStock,
            stockQty: row.stockQty,
            isActive: true,
          },
        });
      } else {
        await tx.item.create({
          data: {
            workspaceId: params.workspaceId,
            name: row.name,
            sku: row.sku,
            barcode: row.barcode,
            type: row.type,
            category: row.category,
            unit: row.unit,
            priceMinor: row.priceMinor,
            costMinor: row.costMinor,
            trackStock: row.trackStock,
            stockQty: row.stockQty,
            taxRuleId: defaultTaxRule?.id ?? null,
            isActive: true,
          },
        });
      }
      importedCount += 1;
    }

    await tx.auditEvent.create({
      data: {
        workspaceId: params.workspaceId,
        actor: "CSV Migrator",
        action: "CSV_ITEMS_IMPORTED",
        severity: "INFO",
        summary: `Imported ${importedCount} catalog items from ${parsed.detectedSource} CSV export.`,
        metaJson: JSON.stringify({
          target: "ITEMS",
          detectedSource: parsed.detectedSource,
          importedCount,
          warningsCount: parsed.warnings.length,
        }),
      },
    });

    return {
      ok: true,
      target: "ITEMS" as const,
      detectedSource: parsed.detectedSource,
      mappedCount: parsed.mappedCount,
      importedCount,
      previewRows: parsed.previewRows,
      warnings: parsed.warnings,
    };
  }

  const parsed = parseContactsCsv(params.csvText, params.currency);
  let importedCount = 0;

  for (const row of parsed.rows) {
    const existing = row.email
      ? await tx.contact.findFirst({
          where: {
            workspaceId: params.workspaceId,
            email: row.email,
          },
        })
      : await tx.contact.findFirst({
          where: {
            workspaceId: params.workspaceId,
            name: row.name,
          },
        });

    if (existing) {
      await tx.contact.update({
        where: { id: existing.id },
        data: {
          name: row.name,
          type: row.type,
          company: row.company ?? existing.company,
          email: row.email ?? existing.email,
          phone: row.phone ?? existing.phone,
          taxNumber: row.taxNumber ?? existing.taxNumber,
          balanceMinor: row.balanceMinor,
        },
      });
    } else {
      await tx.contact.create({
        data: {
          workspaceId: params.workspaceId,
          name: row.name,
          type: row.type,
          company: row.company,
          email: row.email,
          phone: row.phone,
          taxNumber: row.taxNumber,
          balanceMinor: row.balanceMinor,
        },
      });
    }
    importedCount += 1;
  }

  await tx.auditEvent.create({
    data: {
      workspaceId: params.workspaceId,
      actor: "CSV Migrator",
      action: "CSV_CONTACTS_IMPORTED",
      severity: "INFO",
      summary: `Imported ${importedCount} contacts from ${parsed.detectedSource} CSV export.`,
      metaJson: JSON.stringify({
        target: "CONTACTS",
        detectedSource: parsed.detectedSource,
        importedCount,
        warningsCount: parsed.warnings.length,
      }),
    },
  });

  return {
    ok: true,
    target: "CONTACTS" as const,
    detectedSource: parsed.detectedSource,
    mappedCount: parsed.mappedCount,
    importedCount,
    previewRows: parsed.previewRows,
    warnings: parsed.warnings,
  };
}
