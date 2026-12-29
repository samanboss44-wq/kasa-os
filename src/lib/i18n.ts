export const SUPPORTED_LOCALES = ["en", "fa", "ar", "es"] as const;

export type LocaleCode = (typeof SUPPORTED_LOCALES)[number];

export interface LocaleMeta {
  code: LocaleCode;
  label: string;
  nativeLabel: string;
  dir: "ltr" | "rtl";
  dateLocale: string;
}

export const LOCALE_META: Record<LocaleCode, LocaleMeta> = {
  en: {
    code: "en",
    label: "English",
    nativeLabel: "English",
    dir: "ltr",
    dateLocale: "en-US",
  },
  fa: {
    code: "fa",
    label: "Persian",
    nativeLabel: "فارسی",
    dir: "rtl",
    dateLocale: "fa-IR-u-ca-persian",
  },
  ar: {
    code: "ar",
    label: "Arabic",
    nativeLabel: "العربية",
    dir: "rtl",
    dateLocale: "ar",
  },
  es: {
    code: "es",
    label: "Spanish",
    nativeLabel: "Español",
    dir: "ltr",
    dateLocale: "es-ES",
  },
};

export function normalizeLocale(locale?: string | null): LocaleCode {
  const clean = (locale ?? "en").trim().toLowerCase();
  if (clean === "fa" || clean.startsWith("fa-")) return "fa";
  if (clean === "ar" || clean.startsWith("ar-")) return "ar";
  if (clean === "es" || clean.startsWith("es-")) return "es";
  return "en";
}

export function isRtlLocale(locale: string): boolean {
  const code = normalizeLocale(locale);
  return code === "fa" || code === "ar";
}

export function getLocaleDirection(locale: string): "rtl" | "ltr" {
  return isRtlLocale(locale) ? "rtl" : "ltr";
}

/**
 * Format dates cleanly across calendars:
 * - "fa" -> Jalali / Solar Hijri calendar ("fa-IR-u-ca-persian")
 * - "ar" -> Arabic ("ar")
 * - "es" -> Spanish ("es-ES")
 * - "en" -> English ("en-US")
 */
export function formatDate(
  date: Date | string | number,
  locale: string = "en",
  options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
  }
): string {
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";
  const code = normalizeLocale(locale);
  const bcp47 = LOCALE_META[code].dateLocale;
  return new Intl.DateTimeFormat(bcp47, options).format(parsed);
}

export type TranslationKey = keyof (typeof DICTIONARY)["en"];

export const DICTIONARY = {
  en: {
    "app.name": "KasaOS",
    "app.tagline": "POS, Invoicing & Double-Entry Accounting",
    "nav.dashboard": "Overview",
    "nav.pos": "POS Register",
    "nav.invoices": "Invoices & Quotes",
    "nav.inventory": "Catalog & Stock",
    "nav.contacts": "Contacts",
    "nav.accounting": "Ledger & Reports",
    "nav.shifts": "Shift Close",
    "nav.audit": "Audit Trail",
    "nav.settings": "Workspace Settings",
    "omnibar.placeholder": "Type + 3x Espresso @Sarah -10%, search, or /pos...",
    "omnibar.hint": "Natural transaction & command bar",
    "lens.operator": "Operator Cash Pulse",
    "lens.accountant": "Accountant Double-Entry Lens",
    "pulse.spendableCash": "Safe-to-Spend Cash",
    "pulse.liquidCash": "Total Cash & Bank",
    "pulse.taxSetAside": "Tax Set-Aside Reserve",
    "pulse.receivables": "Owed to You (AR)",
    "pulse.netProfit": "Net Profit",
    "pos.charge": "Complete Sale",
    "pos.quote": "Save Quote",
    "pos.emptyCart": "Add items or type a quick order in OmniBar",
    "pos.firstSalePricePrompt": "Set unit price (auto-saves for future sales)",
    "doc.invoice": "Invoice",
    "doc.quote": "Quote",
    "doc.recurring": "Recurring Invoice",
    "doc.return": "Sales Return",
    "doc.status.draft": "Draft",
    "doc.status.open": "Open",
    "doc.status.paid": "Paid",
    "doc.status.partial": "Partially Paid",
    "doc.status.void": "Void",
    "doc.subtotal": "Subtotal",
    "doc.discount": "Discount",
    "doc.tax": "Tax",
    "doc.total": "Total",
    "doc.amountDue": "Amount Due",
    "doc.payNow": "Pay Online Now",
    "doc.print": "Print Document",
    "ledger.trialBalance": "Trial Balance",
    "ledger.profitAndLoss": "Profit & Loss",
    "ledger.balanceSheet": "Balance Sheet",
    "ledger.journalEntries": "Journal Entries",
    "ledger.debit": "Debit",
    "ledger.credit": "Credit",
    "ledger.balanced": "Balanced",
    "shift.closeTitle": "Close Register Shift",
    "shift.expected": "Expected",
    "shift.counted": "Counted",
    "shift.variance": "Variance",
    "common.save": "Save",
    "common.cancel": "Cancel",
    "common.search": "Search",
    "common.new": "New",
    "common.darkMode": "Dark Mode",
    "common.lightMode": "Light Mode",
  },
  fa: {
    "app.name": "کاسا او‌اس",
    "app.tagline": "صندوق فروش، صدور فاکتور و حسابداری دوطرفه",
    "nav.dashboard": "نمای کلی",
    "nav.pos": "صندوق فروش (POS)",
    "nav.invoices": "فاکتورها و پیش‌فاکتورها",
    "nav.inventory": "کالاها و موجودی",
    "nav.contacts": "مشتریان و طرف‌حساب‌ها",
    "nav.accounting": "دفتر روزنامه و گزارش مالی",
    "nav.shifts": "بستن شیفت صندوق",
    "nav.audit": "گزارش رویدادها",
    "nav.settings": "تنظیمات محیط کاری",
    "omnibar.placeholder": "مثلاً + 3x Espresso @Sarah -10% یا جستجو...",
    "omnibar.hint": "نوار فرمان هوشمند و ثبت سریع تراکنش",
    "lens.operator": "نبض نقدینگی مدیر فروشگاه",
    "lens.accountant": "نمای تخصصی حسابداری دوطرفه",
    "pulse.spendableCash": "نقدینگی آزاد قابل خرج",
    "pulse.liquidCash": "مجموع نقد و بانک",
    "pulse.taxSetAside": "ذخیره مالیات تکلیفی",
    "pulse.receivables": "مطالبات از مشتریان",
    "pulse.netProfit": "سود خالص",
    "pos.charge": "ثبت نهایی فروش",
    "pos.quote": "ذخیره پیش‌فاکتور",
    "pos.emptyCart": "کالا را انتخاب کنید یا در نوار فرمان تایپ کنید",
    "pos.firstSalePricePrompt": "تعیین قیمت واحد (ذخیره خودکار برای فروش‌های بعدی)",
    "doc.invoice": "فاکتور فروش",
    "doc.quote": "پیش‌فاکتور",
    "doc.recurring": "فاکتور دوره‌ای",
    "doc.return": "مرجوعی فروش",
    "doc.status.draft": "پیش‌نویس",
    "doc.status.open": "باز",
    "doc.status.paid": "تسویه شده",
    "doc.status.partial": "پرداخت جزئی",
    "doc.status.void": "باطل شده",
    "doc.subtotal": "جمع اقلام",
    "doc.discount": "تخفیف",
    "doc.tax": "مالیات",
    "doc.total": "مبلغ قابل پرداخت",
    "doc.amountDue": "مانده بدهی",
    "doc.payNow": "پرداخت آنلاین",
    "doc.print": "چاپ سند",
    "ledger.trialBalance": "تراز آزمایشی",
    "ledger.profitAndLoss": "صورت سود و زیان",
    "ledger.balanceSheet": "ترازنامه",
    "ledger.journalEntries": "اسناد حسابداری",
    "ledger.debit": "بدهکار",
    "ledger.credit": "بستانکار",
    "ledger.balanced": "تراز",
    "shift.closeTitle": "بستن شیفت صندوق",
    "shift.expected": "مورد انتظار سیستم",
    "shift.counted": "شمارش واقعی",
    "shift.variance": "اختلاف تراز",
    "common.save": "ذخیره",
    "common.cancel": "انصراف",
    "common.search": "جستجو",
    "common.new": "جدید",
    "common.darkMode": "حالت تیره",
    "common.lightMode": "حالت روشن",
  },
  ar: {
    "app.name": "كاسا أو إس",
    "app.tagline": "نقاط البيع، الفوترة والمحاسبة مزدوجة القيد",
    "nav.dashboard": "نظرة عامة",
    "nav.pos": "نقطة البيع (POS)",
    "nav.invoices": "الفواتير وعروض الأسعار",
    "nav.inventory": "المنتجات والمخزون",
    "nav.contacts": "العملاء والموردون",
    "nav.accounting": "دفتر الأستاذ والتقارير",
    "nav.shifts": "إغلاق الوردية",
    "nav.audit": "سجل التدقيق",
    "nav.settings": "إعدادات مساحة العمل",
    "omnibar.placeholder": "اكتب + 3x Espresso @Sarah -10% أو ابحث...",
    "omnibar.hint": "شريط الأوامر والمعاملات الفورية",
    "lens.operator": "نبض السيولة للتاجر",
    "lens.accountant": "عدسة المحاسب مزدوجة القيد",
    "pulse.spendableCash": "النقد المتاح للإنفاق",
    "pulse.liquidCash": "إجمالي النقد والبنك",
    "pulse.taxSetAside": "احتياطي الضريبة المستحقة",
    "pulse.receivables": "مستحقات لدى العملاء",
    "pulse.netProfit": "صافي الربح",
    "pos.charge": "إتمام البيع",
    "pos.quote": "حفظ عرض السعر",
    "pos.emptyCart": "أضف عناصر أو اكتب طلباً سريعاً في شريط الأوامر",
    "pos.firstSalePricePrompt": "حدد سعر الوحدة (يُحفظ تلقائياً للمبيعات القادمة)",
    "doc.invoice": "فاتورة",
    "doc.quote": "عرض سعر",
    "doc.recurring": "فاتورة متكررة",
    "doc.return": "مرتجع مبيعات",
    "doc.status.draft": "مسودة",
    "doc.status.open": "مفتوحة",
    "doc.status.paid": "مدفوعة",
    "doc.status.partial": "مدفوعة جزئياً",
    "doc.status.void": "ملغاة",
    "doc.subtotal": "المجموع الفرعي",
    "doc.discount": "الخصم",
    "doc.tax": "الضريبة",
    "doc.total": "الإجمالي",
    "doc.amountDue": "المبلغ المستحق",
    "doc.payNow": "ادفع الآن عبر الإنترنت",
    "doc.print": "طباعة المستند",
    "ledger.trialBalance": "ميزان المراجعة",
    "ledger.profitAndLoss": "الأرباح والخسائر",
    "ledger.balanceSheet": "الميزانية العمومية",
    "ledger.journalEntries": "قيود اليومية",
    "ledger.debit": "مدين",
    "ledger.credit": "دائن",
    "ledger.balanced": "متوازن",
    "shift.closeTitle": "إغلاق وردية الصندوق",
    "shift.expected": "المتوقع",
    "shift.counted": "المعدود فعلياً",
    "shift.variance": "الفرق",
    "common.save": "حفظ",
    "common.cancel": "إلغاء",
    "common.search": "بحث",
    "common.new": "جديد",
    "common.darkMode": "الوضع الداكن",
    "common.lightMode": "الوضع الفاتح",
  },
  es: {
    "app.name": "KasaOS",
    "app.tagline": "TPV, Facturación y Contabilidad de Partida Doble",
    "nav.dashboard": "Resumen",
    "nav.pos": "Caja TPV",
    "nav.invoices": "Facturas y Presupuestos",
    "nav.inventory": "Catálogo y Stock",
    "nav.contacts": "Contactos",
    "nav.accounting": "Libro Mayor e Informes",
    "nav.shifts": "Cierre de Turno",
    "nav.audit": "Auditoría",
    "nav.settings": "Ajustes del Espacio",
    "omnibar.placeholder": "Escribe + 3x Espresso @Sarah -10%, busca o /pos...",
    "omnibar.hint": "Barra de transacciones y comandos naturales",
    "lens.operator": "Pulso de Caja (Operador)",
    "lens.accountant": "Lente Contable (Partida Doble)",
    "pulse.spendableCash": "Efectivo Disponible Libre",
    "pulse.liquidCash": "Efectivo y Banco Total",
    "pulse.taxSetAside": "Reserva para Impuestos",
    "pulse.receivables": "Por Cobrar (Clientes)",
    "pulse.netProfit": "Beneficio Neto",
    "pos.charge": "Completar Venta",
    "pos.quote": "Guardar Presupuesto",
    "pos.emptyCart": "Añade artículos o escribe un pedido rápido en OmniBar",
    "pos.firstSalePricePrompt": "Fijar precio unitario (se guarda automáticamente)",
    "doc.invoice": "Factura",
    "doc.quote": "Presupuesto",
    "doc.recurring": "Factura Recurrente",
    "doc.return": "Devolución de Venta",
    "doc.status.draft": "Borrador",
    "doc.status.open": "Abierta",
    "doc.status.paid": "Pagada",
    "doc.status.partial": "Pago Parcial",
    "doc.status.void": "Anulada",
    "doc.subtotal": "Subtotal",
    "doc.discount": "Descuento",
    "doc.tax": "Impuestos",
    "doc.total": "Total",
    "doc.amountDue": "Importe Pendiente",
    "doc.payNow": "Pagar en Línea",
    "doc.print": "Imprimir Documento",
    "ledger.trialBalance": "Balance de Comprobación",
    "ledger.profitAndLoss": "Pérdidas y Ganancias",
    "ledger.balanceSheet": "Balance General",
    "ledger.journalEntries": "Asientos Contables",
    "ledger.debit": "Debe",
    "ledger.credit": "Haber",
    "ledger.balanced": "Cuadrado",
    "shift.closeTitle": "Cerrar Turno de Caja",
    "shift.expected": "Esperado",
    "shift.counted": "Contado",
    "shift.variance": "Diferencia",
    "common.save": "Guardar",
    "common.cancel": "Cancelar",
    "common.search": "Buscar",
    "common.new": "Nuevo",
    "common.darkMode": "Modo Oscuro",
    "common.lightMode": "Modo Claro",
  },
} as const;

export function t(
  locale: string,
  key: TranslationKey | string,
  vars?: Record<string, string | number>
): string {
  const code = normalizeLocale(locale);
  const dict = DICTIONARY[code] as Record<string, string>;
  const fallback = DICTIONARY.en as Record<string, string>;
  let template = dict[key] ?? fallback[key] ?? key;

  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      template = template.replaceAll(`{${k}}`, String(v));
    }
  }
  return template;
}
