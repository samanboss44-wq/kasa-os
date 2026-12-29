import type { PrismaTx } from "./prisma";
import type { CurrencyCode } from "./money";

export type VerticalPresetId =
  | "SPECIALTY_CAFE"
  | "CREATIVE_AGENCY"
  | "MENA_TRADING"
  | "TECH_REPAIR"
  | "PRINT_STATIONERY";

export interface PresetTaxRuleSpec {
  key: string;
  name: string;
  rate: number;
  isCompound?: boolean;
  isDefault: boolean;
}

export interface PresetCatalogItemSpec {
  type: "PRODUCT" | "SERVICE";
  name: string;
  sku: string;
  barcode?: string | null;
  category: string;
  unit: string;
  costMinor: number;
  priceMinor: number;
  trackStock: boolean;
  stockQty: number;
  lowStockThreshold?: number;
  taxKey: string;
  isFavorite?: boolean;
}

export interface VerticalPresetDefinition {
  id: VerticalPresetId;
  title: string;
  subtitle: string;
  defaultCurrency: CurrencyCode;
  defaultLocale: "en" | "fa" | "ar" | "es";
  taxLabel: string;
  taxRate: number;
  taxRules: PresetTaxRuleSpec[];
  items: PresetCatalogItemSpec[];
}

export interface VerticalPresetSummary {
  id: VerticalPresetId;
  title: string;
  subtitle: string;
  defaultCurrency: CurrencyCode;
  defaultLocale: "en" | "fa" | "ar" | "es";
  taxLabel: string;
  taxRate: number;
  taxRules: Array<{ name: string; rate: number; isDefault: boolean }>;
  itemCount: number;
  sampleItems: string[];
}

export const VERTICAL_PRESETS: readonly VerticalPresetDefinition[] = [
  {
    id: "SPECIALTY_CAFE",
    title: "Specialty Café & Roastery",
    subtitle: "Third-wave espresso bar, single-origin beans & artisanal pastries",
    defaultCurrency: "USD",
    defaultLocale: "en",
    taxLabel: "Sales Tax",
    taxRate: 8.5,
    taxRules: [
      {
        key: "SALES_TAX_8_5",
        name: "Sales Tax 8.5%",
        rate: 8.5,
        isDefault: true,
      },
      {
        key: "GROCERY_BEAN_0",
        name: "Whole Bean Grocery Exempt 0%",
        rate: 0,
        isDefault: false,
      },
    ],
    items: [
      {
        type: "PRODUCT",
        name: "Single-Origin Double Espresso",
        sku: "CAFE-ESP-101",
        barcode: "8902100001018",
        category: "Espresso Bar",
        unit: "cup",
        costMinor: 85,
        priceMinor: 425,
        trackStock: false,
        stockQty: 0,
        taxKey: "SALES_TAX_8_5",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "Oat Milk Cortado",
        sku: "CAFE-CRT-102",
        barcode: "8902100001025",
        category: "Espresso Bar",
        unit: "cup",
        costMinor: 125,
        priceMinor: 525,
        trackStock: false,
        stockQty: 0,
        taxKey: "SALES_TAX_8_5",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "V60 Pour-Over — Ethiopia Yirgacheffe",
        sku: "CAFE-V60-103",
        barcode: "8902100001032",
        category: "Filter Brew",
        unit: "cup",
        costMinor: 155,
        priceMinor: 650,
        trackStock: false,
        stockQty: 0,
        taxKey: "SALES_TAX_8_5",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "Kyoto Slow-Drip Cold Brew (300ml)",
        sku: "CAFE-CLD-104",
        barcode: "8902100001049",
        category: "Cold Bottles",
        unit: "bottle",
        costMinor: 160,
        priceMinor: 575,
        trackStock: true,
        stockQty: 36,
        lowStockThreshold: 8,
        taxKey: "SALES_TAX_8_5",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "House Roast Whole Beans — Colombia Huila (250g)",
        sku: "CAFE-BNS-105",
        barcode: "8902100001056",
        category: "Roastery Retail",
        unit: "bag",
        costMinor: 680,
        priceMinor: 1850,
        trackStock: true,
        stockQty: 42,
        lowStockThreshold: 10,
        taxKey: "GROCERY_BEAN_0",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "Brown-Butter Cardamom Croissant",
        sku: "CAFE-PST-106",
        barcode: "8902100001063",
        category: "Bakery",
        unit: "pcs",
        costMinor: 145,
        priceMinor: 495,
        trackStock: true,
        stockQty: 24,
        lowStockThreshold: 6,
        taxKey: "SALES_TAX_8_5",
        isFavorite: true,
      },
    ],
  },
  {
    id: "CREATIVE_AGENCY",
    title: "Design & Software Studio",
    subtitle: "Product retainers, engineering sprints & B2B UI/UX audits",
    defaultCurrency: "USD",
    defaultLocale: "en",
    taxLabel: "VAT",
    taxRate: 20,
    taxRules: [
      {
        key: "TAX_EXEMPT_0",
        name: "Tax Exempt 0%",
        rate: 0,
        isDefault: true,
      },
      {
        key: "DIGITAL_VAT_20",
        name: "Digital VAT 20%",
        rate: 20,
        isDefault: false,
      },
    ],
    items: [
      {
        type: "SERVICE",
        name: "Monthly Product Design Partner Retainer",
        sku: "AGCY-RET-201",
        category: "Retainers",
        unit: "month",
        costMinor: 0,
        priceMinor: 650000,
        trackStock: false,
        stockQty: 0,
        taxKey: "TAX_EXEMPT_0",
        isFavorite: true,
      },
      {
        type: "SERVICE",
        name: "Full-Stack TypeScript Engineering Sprint",
        sku: "AGCY-SPR-202",
        category: "Engineering",
        unit: "week",
        costMinor: 0,
        priceMinor: 480000,
        trackStock: false,
        stockQty: 0,
        taxKey: "TAX_EXEMPT_0",
        isFavorite: true,
      },
      {
        type: "SERVICE",
        name: "UX Teardown & Checkout Conversion Audit",
        sku: "AGCY-AUD-203",
        category: "Advisory",
        unit: "job",
        costMinor: 0,
        priceMinor: 195000,
        trackStock: false,
        stockQty: 0,
        taxKey: "DIGITAL_VAT_20",
        isFavorite: true,
      },
      {
        type: "SERVICE",
        name: "Design System & Token Architecture Package",
        sku: "AGCY-SYS-204",
        category: "Design Systems",
        unit: "project",
        costMinor: 0,
        priceMinor: 340000,
        trackStock: false,
        stockQty: 0,
        taxKey: "TAX_EXEMPT_0",
        isFavorite: false,
      },
      {
        type: "PRODUCT",
        name: "Enterprise Figma UI Kit Commercial License",
        sku: "AGCY-LIC-205",
        category: "Digital Assets",
        unit: "license",
        costMinor: 0,
        priceMinor: 29000,
        trackStock: false,
        stockQty: 0,
        taxKey: "DIGITAL_VAT_20",
        isFavorite: true,
      },
      {
        type: "SERVICE",
        name: "Fractional Principal Architect Advisory",
        sku: "AGCY-CTO-206",
        category: "Advisory",
        unit: "hour",
        costMinor: 0,
        priceMinor: 32000,
        trackStock: false,
        stockQty: 0,
        taxKey: "TAX_EXEMPT_0",
        isFavorite: false,
      },
    ],
  },
  {
    id: "MENA_TRADING",
    title: "MENA Retail & Wholesale",
    subtitle: "UAE FTA VAT 5% compliant electronics & commercial hardware trading",
    defaultCurrency: "AED",
    defaultLocale: "ar",
    taxLabel: "VAT",
    taxRate: 5,
    taxRules: [
      {
        key: "UAE_FTA_VAT_5",
        name: "UAE FTA VAT 5%",
        rate: 5,
        isDefault: true,
      },
      {
        key: "GCC_EXPORT_0",
        name: "GCC Free-Zone / Export 0%",
        rate: 0,
        isDefault: false,
      },
    ],
    items: [
      {
        type: "PRODUCT",
        name: "GaN Pro 140W Multi-Port Fast Charger",
        sku: "MENA-GAN-301",
        barcode: "6291041503017",
        category: "Power & Charging",
        unit: "pcs",
        costMinor: 11500,
        priceMinor: 24900,
        trackStock: true,
        stockQty: 85,
        lowStockThreshold: 15,
        taxKey: "UAE_FTA_VAT_5",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "Braided Thunderbolt 4 Pro Cable (2m)",
        sku: "MENA-TB4-302",
        barcode: "6291041503024",
        category: "Cables & Docks",
        unit: "pcs",
        costMinor: 5200,
        priceMinor: 13500,
        trackStock: true,
        stockQty: 140,
        lowStockThreshold: 25,
        taxKey: "UAE_FTA_VAT_5",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "Thermal Cloud Receipt Printer (80mm LAN/USB)",
        sku: "MENA-POS-303",
        barcode: "6291041503031",
        category: "POS Hardware",
        unit: "pcs",
        costMinor: 39000,
        priceMinor: 69000,
        trackStock: true,
        stockQty: 22,
        lowStockThreshold: 5,
        taxKey: "UAE_FTA_VAT_5",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "MagSafe Slim Power Bank 10,000mAh (Carton of 10)",
        sku: "MENA-WHL-304",
        barcode: "6291041503048",
        category: "Wholesale Cartons",
        unit: "box",
        costMinor: 78000,
        priceMinor: 129000,
        trackStock: true,
        stockQty: 18,
        lowStockThreshold: 4,
        taxKey: "UAE_FTA_VAT_5",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "Tri-Band Wi-Fi 7 Commercial Access Point",
        sku: "MENA-NET-305",
        barcode: "6291041503055",
        category: "Networking",
        unit: "pcs",
        costMinor: 54000,
        priceMinor: 89000,
        trackStock: true,
        stockQty: 16,
        lowStockThreshold: 4,
        taxKey: "UAE_FTA_VAT_5",
        isFavorite: false,
      },
      {
        type: "SERVICE",
        name: "On-Site Retail POS & Network Commissioning",
        sku: "MENA-SRV-306",
        category: "Field Engineering",
        unit: "visit",
        costMinor: 0,
        priceMinor: 45000,
        trackStock: false,
        stockQty: 0,
        taxKey: "UAE_FTA_VAT_5",
        isFavorite: false,
      },
    ],
  },
  {
    id: "TECH_REPAIR",
    title: "Electronics & Repair Lab",
    subtitle: "Board diagnostics, OLED screen replacements & stocked spare parts",
    defaultCurrency: "EUR",
    defaultLocale: "en",
    taxLabel: "VAT",
    taxRate: 19,
    taxRules: [
      {
        key: "EU_STANDARD_VAT_19",
        name: "EU Standard VAT 19%",
        rate: 19,
        isDefault: true,
      },
    ],
    items: [
      {
        type: "SERVICE",
        name: "Bench Microscope Logic-Board Diagnostic",
        sku: "REPR-DGN-401",
        category: "Diagnostics",
        unit: "job",
        costMinor: 0,
        priceMinor: 3900,
        trackStock: false,
        stockQty: 0,
        taxKey: "EU_STANDARD_VAT_19",
        isFavorite: true,
      },
      {
        type: "SERVICE",
        name: "OLED Display Calibration & Installation Labor",
        sku: "REPR-SCR-402",
        category: "Repair Labor",
        unit: "job",
        costMinor: 0,
        priceMinor: 8900,
        trackStock: false,
        stockQty: 0,
        taxKey: "EU_STANDARD_VAT_19",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "OEM-Grade Pro OLED Display Assembly",
        sku: "REPR-PRT-403",
        barcode: "4006381334037",
        category: "Replacement Parts",
        unit: "pcs",
        costMinor: 7800,
        priceMinor: 14900,
        trackStock: true,
        stockQty: 14,
        lowStockThreshold: 4,
        taxKey: "EU_STANDARD_VAT_19",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "High-Cycle Lithium Polymer Battery Cell",
        sku: "REPR-BAT-404",
        barcode: "4006381334044",
        category: "Replacement Parts",
        unit: "pcs",
        costMinor: 1900,
        priceMinor: 5400,
        trackStock: true,
        stockQty: 32,
        lowStockThreshold: 8,
        taxKey: "EU_STANDARD_VAT_19",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "USB-C PD Charging Port Flex Ribbon",
        sku: "REPR-USB-405",
        barcode: "4006381334051",
        category: "Micro-Components",
        unit: "pcs",
        costMinor: 650,
        priceMinor: 2800,
        trackStock: true,
        stockQty: 45,
        lowStockThreshold: 10,
        taxKey: "EU_STANDARD_VAT_19",
        isFavorite: false,
      },
      {
        type: "SERVICE",
        name: "Ultrasonic Liquid-Damage Board Recovery",
        sku: "REPR-LIQ-406",
        category: "Micro-Soldering",
        unit: "job",
        costMinor: 0,
        priceMinor: 12900,
        trackStock: false,
        stockQty: 0,
        taxKey: "EU_STANDARD_VAT_19",
        isFavorite: true,
      },
    ],
  },
  {
    id: "PRINT_STATIONERY",
    title: "Print & Technical Office",
    subtitle: "دفتر فنی مهندسی، چاپ دیجیتال، پلات نقشه و لوازم‌التحریر تخصصی",
    defaultCurrency: "IRT",
    defaultLocale: "fa",
    taxLabel: "ارزش افزوده",
    taxRate: 10,
    taxRules: [
      {
        key: "IR_VAT_10",
        name: "ارزش افزوده ۱۰٪",
        rate: 10,
        isDefault: true,
      },
      {
        key: "IR_EXEMPT_0",
        name: "معاف از مالیات ۰٪",
        rate: 0,
        isDefault: false,
      },
    ],
    items: [
      {
        type: "SERVICE",
        name: "پلات رنگی نقشه مهندسی و معماری A1",
        sku: "PRNT-PLT-501",
        category: "خدمات چاپ و پلات",
        unit: "sheet",
        costMinor: 25000,
        priceMinor: 85000,
        trackStock: false,
        stockQty: 0,
        taxKey: "IR_VAT_10",
        isFavorite: true,
      },
      {
        type: "SERVICE",
        name: "چاپ دیجیتال گلاسه ۳۰۰ گرم تمام‌رنگی A3",
        sku: "PRNT-DIG-502",
        category: "خدمات چاپ و پلات",
        unit: "sheet",
        costMinor: 11000,
        priceMinor: 34000,
        trackStock: false,
        stockQty: 0,
        taxKey: "IR_VAT_10",
        isFavorite: true,
      },
      {
        type: "SERVICE",
        name: "صحافی فنردوبل فلزی با طلق ضخیم",
        sku: "PRNT-BND-503",
        category: "صحافی و خدمات تکمیلی",
        unit: "pcs",
        costMinor: 16000,
        priceMinor: 52000,
        trackStock: false,
        stockQty: 0,
        taxKey: "IR_VAT_10",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "بسته کاغذ تحریر ۸۰ گرم A4 (۵۰۰ برگ)",
        sku: "PRNT-PPR-504",
        barcode: "6260100505047",
        category: "ملزومات اداری",
        unit: "pack",
        costMinor: 225000,
        priceMinor: 295000,
        trackStock: true,
        stockQty: 60,
        lowStockThreshold: 12,
        taxKey: "IR_VAT_10",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "راپید طراحی فنی و مهندسی ۰.۳ میلی‌متر",
        sku: "PRNT-PEN-505",
        barcode: "6260100505054",
        category: "نوشت‌افزار تخصصی",
        unit: "pcs",
        costMinor: 280000,
        priceMinor: 420000,
        trackStock: true,
        stockQty: 25,
        lowStockThreshold: 5,
        taxKey: "IR_VAT_10",
        isFavorite: true,
      },
      {
        type: "PRODUCT",
        name: "دفتر نقطه‌ای طراحی معماری A5 (کاغذ نخودی)",
        sku: "PRNT-NTB-506",
        barcode: "6260100505061",
        category: "دفتر و کاغذ طراحی",
        unit: "pcs",
        costMinor: 110000,
        priceMinor: 185000,
        trackStock: true,
        stockQty: 35,
        lowStockThreshold: 8,
        taxKey: "IR_EXEMPT_0",
        isFavorite: false,
      },
    ],
  },
] as const;

export function listVerticalPresetSummaries(): VerticalPresetSummary[] {
  return VERTICAL_PRESETS.map((preset) => ({
    id: preset.id,
    title: preset.title,
    subtitle: preset.subtitle,
    defaultCurrency: preset.defaultCurrency,
    defaultLocale: preset.defaultLocale,
    taxLabel: preset.taxLabel,
    taxRate: preset.taxRate,
    taxRules: preset.taxRules.map((tr) => ({
      name: tr.name,
      rate: tr.rate,
      isDefault: tr.isDefault,
    })),
    itemCount: preset.items.length,
    sampleItems: preset.items.map((item) => item.name),
  }));
}

export function getVerticalPresetById(
  presetId: string
): VerticalPresetDefinition | undefined {
  return VERTICAL_PRESETS.find((p) => p.id === presetId);
}

export interface ApplyVerticalPresetOptions {
  workspaceId: string;
  presetId: string;
  replaceCatalog?: boolean;
  applyLocale?: boolean;
}

/**
 * Provision a turnkey industry vertical pack inside a Prisma transaction:
 * - Updates workspace defaultCurrency, taxLabel, and (optionally) defaultLocale
 * - Upserts preset tax rules and aligns default tax rule
 * - Optionally replaces existing catalog items when `replaceCatalog === true`
 * - Upserts starter catalog items by SKU without duplicates
 * - Records `VERTICAL_PRESET_APPLIED` AuditEvent
 */
export async function applyVerticalPreset(
  tx: PrismaTx,
  options: ApplyVerticalPresetOptions
) {
  const preset = getVerticalPresetById(options.presetId);
  if (!preset) {
    throw new Error(`Unknown vertical preset "${options.presetId}".`);
  }

  const workspaceUpdateData: {
    defaultCurrency: string;
    taxLabel: string;
    defaultLocale?: string;
  } = {
    defaultCurrency: preset.defaultCurrency,
    taxLabel: preset.taxLabel,
  };

  if (options.applyLocale !== false) {
    workspaceUpdateData.defaultLocale = preset.defaultLocale;
  }

  await tx.workspace.update({
    where: { id: options.workspaceId },
    data: workspaceUpdateData,
  });

  if (options.replaceCatalog) {
    await tx.item.deleteMany({
      where: { workspaceId: options.workspaceId },
    });
  }

  if (preset.taxRules.some((r) => r.isDefault)) {
    await tx.taxRule.updateMany({
      where: { workspaceId: options.workspaceId },
      data: { isDefault: false },
    });
  }

  const taxRuleIdByKey: Record<string, string> = {};
  for (const ruleSpec of preset.taxRules) {
    const existingRule = await tx.taxRule.findFirst({
      where: {
        workspaceId: options.workspaceId,
        name: ruleSpec.name,
      },
    });

    if (existingRule) {
      const updated = await tx.taxRule.update({
        where: { id: existingRule.id },
        data: {
          rate: ruleSpec.rate,
          isCompound: ruleSpec.isCompound ?? false,
          isDefault: ruleSpec.isDefault,
        },
      });
      taxRuleIdByKey[ruleSpec.key] = updated.id;
    } else {
      const created = await tx.taxRule.create({
        data: {
          workspaceId: options.workspaceId,
          name: ruleSpec.name,
          rate: ruleSpec.rate,
          isCompound: ruleSpec.isCompound ?? false,
          isDefault: ruleSpec.isDefault,
        },
      });
      taxRuleIdByKey[ruleSpec.key] = created.id;
    }
  }

  let addedItems = 0;
  let createdItems = 0;
  let updatedItems = 0;

  for (const itemSpec of preset.items) {
    const taxRuleId = taxRuleIdByKey[itemSpec.taxKey] ?? null;
    const existingItem = await tx.item.findFirst({
      where: {
        workspaceId: options.workspaceId,
        sku: itemSpec.sku,
      },
    });

    if (existingItem) {
      await tx.item.update({
        where: { id: existingItem.id },
        data: {
          type: itemSpec.type,
          name: itemSpec.name,
          barcode: itemSpec.barcode ?? null,
          category: itemSpec.category,
          unit: itemSpec.unit,
          costMinor: itemSpec.costMinor,
          priceMinor: itemSpec.priceMinor,
          trackStock: itemSpec.trackStock,
          stockQty: itemSpec.stockQty,
          lowStockThreshold: itemSpec.lowStockThreshold ?? 5,
          taxRuleId,
          isFavorite: itemSpec.isFavorite ?? false,
          isActive: true,
        },
      });
      updatedItems += 1;
    } else {
      await tx.item.create({
        data: {
          workspaceId: options.workspaceId,
          type: itemSpec.type,
          name: itemSpec.name,
          sku: itemSpec.sku,
          barcode: itemSpec.barcode ?? null,
          category: itemSpec.category,
          unit: itemSpec.unit,
          costMinor: itemSpec.costMinor,
          priceMinor: itemSpec.priceMinor,
          trackStock: itemSpec.trackStock,
          stockQty: itemSpec.stockQty,
          lowStockThreshold: itemSpec.lowStockThreshold ?? 5,
          taxRuleId,
          isFavorite: itemSpec.isFavorite ?? false,
          isActive: true,
        },
      });
      createdItems += 1;
    }
    addedItems += 1;
  }

  await tx.auditEvent.create({
    data: {
      workspaceId: options.workspaceId,
      actor: "Workspace Admin",
      action: "VERTICAL_PRESET_APPLIED",
      severity: "INFO",
      summary: `Applied industry pack "${preset.title}" (${preset.defaultCurrency}, ${preset.taxLabel} ${preset.taxRate}%, ${addedItems} items).`,
      metaJson: JSON.stringify({
        presetId: preset.id,
        replaceCatalog: Boolean(options.replaceCatalog),
        addedItems,
        createdItems,
        updatedItems,
        currency: preset.defaultCurrency,
        locale: preset.defaultLocale,
      }),
    },
  });

  return {
    ok: true,
    presetId: preset.id,
    title: preset.title,
    currency: preset.defaultCurrency,
    locale: preset.defaultLocale,
    addedItems,
    createdItems,
    updatedItems,
  };
}
