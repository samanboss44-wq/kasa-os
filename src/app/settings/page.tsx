"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Crown,
  Database,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  Lock,
  Percent,
  Plus,
  Printer,
  RefreshCw,
  Rocket,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  useKasa,
  type KasaLicenseCapabilities,
  type LicenseTier,
} from "@/components/KasaProvider";
import { LOCALE_META, SUPPORTED_LOCALES, type LocaleCode } from "@/lib/i18n";
import { CURRENCY_META, SUPPORTED_CURRENCIES, type CurrencyCode } from "@/lib/money";
import { cn } from "@/lib/utils";

interface TaxRuleRecord {
  id: string;
  name: string;
  rate: number;
  isCompound: boolean;
  isDefault: boolean;
}

interface WorkspaceRecord {
  id: string;
  name: string;
  slug: string;
  defaultCurrency: string;
  defaultLocale: string;
  taxLabel: string;
  taxId: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  invoiceTheme: string;
  loyaltyRate: number;
}

interface LicenseApiState {
  licenseTier: LicenseTier;
  licensedTo: string | null;
  licenseKeyMasked: string | null;
  capabilities: KasaLicenseCapabilities;
  demoInspectionProKey: string | null;
}

const SETTINGS_COPY = {
  en: {
    title: "Workspace Settings, License, Tax Rules & Open-Core Data",
    subtitle:
      "Configure brand identity, Pro white-label licensing, multi-currency & LTR/RTL defaults, invoice print themes, tax rates, and sandbox resets.",
    licenseCardTitle: "Open-Core & Pro White-Label License",
    licenseCardSub:
      "Offline HMAC-SHA256 cryptographic license verification — zero external call-home required.",
    tierCommunity: "COMMUNITY — Free Open-Core",
    tierPro: "PRO — Lifetime White-Label",
    tierAgency: "AGENCY — Multi-Workspace",
    licensedToLabel: "Licensed To",
    capWhiteLabel: "White-Label Client Portal",
    capFiscalCert: "Signed SHA-256 Fiscal Certificate",
    capMaxWorkspaces: "Max Workspaces",
    capActive: "Active",
    capCommunity: "Powered-by Badge",
    capProOnly: "Pro / Agency",
    licensePlaceholder: "Paste KASA-PRO-... or KASA-AGENCY-... key",
    activateBtn: "Activate License",
    activatingBtn: "Verifying...",
    deactivateBtn: "Deactivate / Revert to Community",
    fillSampleProBtn: "Fill Sample Pro Key (Sandbox Test)",
    previewPortalBtn: "Preview Client Portal (/p/kasa-pub-inv-1002)",
    upgradeHeadline: "Upgrade to Lifetime White-Label & Signed Fiscal Certificates",
    upgradeSub:
      "One-time cryptographic license — removes Powered-by badge, unlocks SHA-256 fiscal exports, and verifies 100% offline.",
    buyProCta: "Buy Pro Lifetime ($199)",
    buyAgencyCta: "Buy Agency ($599)",
    licenseActivatedBanner: "License verified and white-label capabilities unlocked.",
    licenseRevertedBanner: "Workspace reverted to Community Open-Core tier.",
    licenseInvalidError: "Invalid cryptographic license key.",
    profileCard: "Workspace Identity & Regional Defaults",
    fieldName: "Studio / Business Name",
    fieldEmail: "Billing Email",
    fieldPhone: "Phone Number",
    fieldAddress: "Registered Street Address",
    fieldTaxLabel: "Tax Label (VAT, Sales Tax, GST)",
    fieldTaxId: "Tax Registration ID",
    fieldLoyalty: "Loyalty Points per 100 Major Units",
    fieldCurrency: "Default Workspace Currency",
    fieldLanguage: "Default Interface Language",
    fieldInvoiceTheme: "Default Printable Document Theme",
    themeEditorial: "Editorial (Stripe / Studio Card)",
    themeMinimal: "Minimal (Swiss Typography Grid)",
    themeThermal: "Thermal (80mm POS Receipt)",
    saveProfileBtn: "Save Workspace Settings",
    savedBanner: "Workspace settings saved and applied across KasaOS.",
    taxCardTitle: "Tax Rules Manager",
    taxCardSub:
      "Define standard, reduced, or tax-exempt rates selectable on catalog items and invoices.",
    taxNamePlaceholder: "e.g. Hospitality VAT 10%",
    taxRatePlaceholder: "Rate (%)",
    addTaxBtn: "Add Tax Rate",
    taxAddedBanner: "New tax rate created and ready in Catalog & POS.",
    defaultBadge: "Default",
    exportCardTitle: "Open-Core Data Portability (JSON Snapshot)",
    exportCardSub:
      "Zero lock-in: export your entire workspace configuration, catalog, contacts, documents, and double-entry ledger as portable JSON.",
    exportBtn: "Export Full Workspace JSON",
    exportDone: "JSON workspace snapshot downloaded.",
    resetCardTitle: "Sandbox & Clean Workspace Controls",
    resetCardSub:
      "Re-seed Studio Kasa's balanced demo dataset or wipe demo records to start a clean live merchant ledger (retains 14 system accounts).",
    resetDemoBtn: "Reset Realistic Demo Data",
    resetEmptyBtn: "Clean Empty Workspace",
    confirmDemoBtn: "Confirm Re-Seed Demo Data",
    confirmEmptyBtn: "Confirm Wipe to Empty Workspace",
    cancel: "Cancel",
    resetDemoSuccess: "Demo workspace re-seeded with balanced double-entry sample data.",
    resetEmptySuccess: "Workspace cleaned to zero transactions with 14 system accounts ready.",
  },
  fa: {
    title: "تنظیمات محیط کاری، لایسنس سفیدبرچسب، مالیات و داده‌ها",
    subtitle:
      "پیکربندی مشخصات فروشگاه، فعال‌سازی لایسنس Pro، ارز و زبان پیش‌فرض، قالب چاپ فاکتور، قوانین مالیاتی و بازنشانی داده‌ها.",
    licenseCardTitle: "لایسنس Open-Core و نسخه سفیدبرچسب Pro",
    licenseCardSub:
      "اعتبارسنجی آفلاین رمزنگاری HMAC-SHA256 بدون نیاز به اتصال سرور خارجی.",
    tierCommunity: "COMMUNITY — هسته متن‌باز رایگان",
    tierPro: "PRO — سفیدبرچسب دائمی (White-Label)",
    tierAgency: "AGENCY — چندفروشگاهی نامحدود",
    licensedToLabel: "ثبت‌شده به نام",
    capWhiteLabel: "درگاه مشتری بدون نشان KasaOS",
    capFiscalCert: "گواهی رسمی مالی امضاشده SHA-256",
    capMaxWorkspaces: "سقف محیط‌های کاری",
    capActive: "فعال",
    capCommunity: "نمایش نشان KasaOS",
    capProOnly: "ویژه Pro / Agency",
    licensePlaceholder: "کلید KASA-PRO-... یا KASA-AGENCY-... را وارد کنید",
    activateBtn: "فعال‌سازی لایسنس",
    activatingBtn: "در حال بررسی...",
    deactivateBtn: "غیرفعال‌سازی / بازگشت به Community",
    fillSampleProBtn: "درج کلید نمونه Pro (تست محیط آزمایشی)",
    previewPortalBtn: "مشاهده درگاه مشتری (/p/kasa-pub-inv-1002)",
    upgradeHeadline: "ارتقا به لایسنس دائمی White-Label و گواهی رسمی مالی",
    upgradeSub:
      "پرداخت یک‌باره مادام‌العمر — حذف نشان KasaOS، صدور گواهی حسابرسی SHA-256 و اعتبارسنجی کاملاً آفلاین.",
    buyProCta: "Buy Pro Lifetime ($199) · خرید Pro",
    buyAgencyCta: "Buy Agency ($599) · خرید Agency",
    licenseActivatedBanner: "لایسنس تایید شد و قابلیت‌های White-Label فعال گردید.",
    licenseRevertedBanner: "محیط کاری به نسخه رایگان Community بازگردانده شد.",
    licenseInvalidError: "کلید لایسنس نامعتبر است.",
    profileCard: "مشخصات کسب‌وکار و تنظیمات منطقه‌ای",
    fieldName: "نام فروشگاه / مجموعه",
    fieldEmail: "ایمیل رسمی",
    fieldPhone: "شماره تماس",
    fieldAddress: "نشانی پستی",
    fieldTaxLabel: "عنوان مالیات (VAT / مالیات بر ارزش افزوده)",
    fieldTaxId: "شناسه اقتصادی / مالیاتی",
    fieldLoyalty: "نرخ امتیاز وفاداری (به ازای هر ۱۰۰ واحد ارز)",
    fieldCurrency: "ارز پیش‌فرض سیستم",
    fieldLanguage: "زبان پیش‌فرض رابط کاربری",
    fieldInvoiceTheme: "قالب پیش‌فرض چاپ فاکتور",
    themeEditorial: "Editorial (مدرن استودیویی)",
    themeMinimal: "Minimal (مینیمال سوئیسی A4)",
    themeThermal: "Thermal (رسید حرارتی ۸۰ میلی‌متری)",
    saveProfileBtn: "ذخیره تنظیمات محیط کاری",
    savedBanner: "تنظیمات محیط کاری ذخیره و در سراسر سیستم اعمال شد.",
    taxCardTitle: "مدیریت نرخ‌ها و قوانین مالیاتی",
    taxCardSub:
      "نرخ‌های مالیات بر ارزش افزوده یا معافیت مالیاتی قابل انتخاب برای کالاها را تعریف کنید.",
    taxNamePlaceholder: "مثلاً مالیات ارزش افزوده ۱۰٪",
    taxRatePlaceholder: "نرخ (%)",
    addTaxBtn: "افزودن نرخ مالیات",
    taxAddedBanner: "نرخ مالیاتی جدید با موفقیت اضافه شد.",
    defaultBadge: "پیش‌فرض",
    exportCardTitle: "مالکیت داده و خروجی کامل JSON (متن‌باز)",
    exportCardSub:
      "تمامی اطلاعات کالاها، مشتریان، فاکتورها و اسناد حسابداری دوطرفه خود را در یک فایل JSON استاندارد دریافت کنید.",
    exportBtn: "دانلود پشتیبان کامل JSON",
    exportDone: "فایل پشتیبان JSON با موفقیت دانلود شد.",
    resetCardTitle: "بازنشانی داده‌های آزمایشی یا شروع محیط خام",
    resetCardSub:
      "بازگردانی داده‌های نمونه متوازن فروشگاه یا پاک‌سازی کامل تراکنش‌ها جهت شروع کار واقعی (با حفظ ۱۴ حساب استاندارد).",
    resetDemoBtn: "بازگردانی داده‌های نمونه (Demo)",
    resetEmptyBtn: "پاک‌سازی کامل برای شروع واقعی",
    confirmDemoBtn: "تأیید بازنشانی داده‌های نمونه",
    confirmEmptyBtn: "تأیید پاک‌سازی کامل محیط کاری",
    cancel: "انصراف",
    resetDemoSuccess: "داده‌های نمونه متوازن با موفقیت بازنشانی شدند.",
    resetEmptySuccess: "محیط کاری پاک‌سازی شد و ۱۴ حساب استاندارد آماده ثبت واقعی هستند.",
  },
  ar: {
    title: "إعدادات مساحة العمل والترخيص والضرائب والبيانات",
    subtitle:
      "إعداد هوية المتجر، ترخيص Pro للعلامة البيضاء، العملة واللغة الافتراضية، قوالب الفواتير، معدلات الضرائب، وإعادة ضبط البيانات.",
    licenseCardTitle: "ترخيص Open-Core والعلامة البيضاء Pro",
    licenseCardSub:
      "تحقق مشفر دون اتصال عبر HMAC-SHA256 — لا يتطلب اتصالاً بخوادم خارجية.",
    tierCommunity: "COMMUNITY — مفتوح النواة مجاني",
    tierPro: "PRO — علامة بيضاء مدى الحياة",
    tierAgency: "AGENCY — متعدد مساحات العمل",
    licensedToLabel: "مرخص لـ",
    capWhiteLabel: "بوابة عملاء بعلامة بيضاء",
    capFiscalCert: "شهادة مالية موقعة SHA-256",
    capMaxWorkspaces: "الحد الأقصى لمساحات العمل",
    capActive: "مفعّل",
    capCommunity: "شارة KasaOS مفعّلة",
    capProOnly: "Pro / Agency",
    licensePlaceholder: "ألصق مفتاح KASA-PRO-... أو KASA-AGENCY-...",
    activateBtn: "تفعيل الترخيص",
    activatingBtn: "جارٍ التحقق...",
    deactivateBtn: "إلغاء التفعيل / العودة إلى Community",
    fillSampleProBtn: "تعبئة مفتاح Pro تجريبي (اختبار فوري)",
    previewPortalBtn: "معاينة بوابة العميل (/p/kasa-pub-inv-1002)",
    upgradeHeadline: "الترقية إلى العلامة البيضاء مدى الحياة والشهادات المالية الموقعة",
    upgradeSub:
      "ترخيص مشفر لمرة واحدة — يزيل شارة KasaOS ويفعّل شهادات التدقيق SHA-256 دون اتصال خارجي.",
    buyProCta: "Buy Pro Lifetime ($199) · شراء Pro",
    buyAgencyCta: "Buy Agency ($599) · شراء Agency",
    licenseActivatedBanner: "تم تفعيل الترخيص وإتاحة مزايا العلامة البيضاء.",
    licenseRevertedBanner: "تمت إعادة مساحة العمل إلى الإصدار المجاني Community.",
    licenseInvalidError: "مفتاح الترخيص غير صالح.",
    profileCard: "هوية المنشأة والإعدادات الإقليمية",
    fieldName: "اسم المتجر / الشركة",
    fieldEmail: "البريد الإلكتروني",
    fieldPhone: "رقم الهاتف",
    fieldAddress: "العنوان الرسمي",
    fieldTaxLabel: "مسمى الضريبة (VAT / GST)",
    fieldTaxId: "الرقم الضريبي",
    fieldLoyalty: "معدل نقاط الولاء لكل 100 وحدة",
    fieldCurrency: "العملة الافتراضية",
    fieldLanguage: "اللغة الافتراضية",
    fieldInvoiceTheme: "قالب طباعة الفاتورة الافتراضي",
    themeEditorial: "Editorial (تحريري عصري)",
    themeMinimal: "Minimal (شبكة سويسرية بسيطة)",
    themeThermal: "Thermal (إيصال حراري 80مم)",
    saveProfileBtn: "حفظ إعدادات مساحة العمل",
    savedBanner: "تم حفظ الإعدادات وتطبيقها بنجاح.",
    taxCardTitle: "إدارة قواعد ومعدلات الضرائب",
    taxCardSub: "أضف معدلات الضريبة القياسية أو المخفضة أو المعفاة.",
    taxNamePlaceholder: "مثال: ضريبة القيمة المضافة 15%",
    taxRatePlaceholder: "النسبة (%)",
    addTaxBtn: "إضافة ضريبة",
    taxAddedBanner: "تمت إضافة معدل الضريبة الجديد.",
    defaultBadge: "افتراضي",
    exportCardTitle: "تصدير البيانات الكامل (JSON)",
    exportCardSub:
      "حرية كاملة للبيانات: صدّر إعدادات المتجر والمنتجات والعملاء وقيود اليومية المزدوجة بملف JSON.",
    exportBtn: "تصدير نسخة JSON الكاملة",
    exportDone: "تم تنزيل نسخة JSON الاحتياطية.",
    resetCardTitle: "إعادة ضبط البيانات التجريبية أو تهيئة متجر فارغ",
    resetCardSub:
      "أعد تحميل بيانات العرض المتوازنة أو امسح السجلات التجريبية للبدء الفعلي مع الاحتفاظ بدليل الحسابات.",
    resetDemoBtn: "إعادة تحميل البيانات التجريبية",
    resetEmptyBtn: "تهيئة مساحة عمل فارغة",
    confirmDemoBtn: "تأكيد إعادة البيانات التجريبية",
    confirmEmptyBtn: "تأكيد مسح البيانات للبدء الفارغ",
    cancel: "إلغاء",
    resetDemoSuccess: "تمت استعادة البيانات التجريبية المتوازنة بنجاح.",
    resetEmptySuccess: "تمت تهيئة مساحة العمل الفارغة بنجاح.",
  },
  es: {
    title: "Ajustes del Espacio, Licencia, Impuestos y Portabilidad",
    subtitle:
      "Configura identidad comercial, licencia marca blanca Pro, moneda e idioma por defecto, diseño de impresión, tasas fiscales y reinicio.",
    licenseCardTitle: "Licencia Open-Core y Marca Blanca Pro",
    licenseCardSub:
      "Verificación criptográfica offline HMAC-SHA256 sin llamadas externas.",
    tierCommunity: "COMMUNITY — Open-Core Gratuito",
    tierPro: "PRO — Marca Blanca Vitalicia",
    tierAgency: "AGENCY — Multi-Espacio",
    licensedToLabel: "Licenciado a",
    capWhiteLabel: "Portal de Cliente Marca Blanca",
    capFiscalCert: "Certificado Fiscal Firmado SHA-256",
    capMaxWorkspaces: "Máx. Espacios",
    capActive: "Activo",
    capCommunity: "Insignia KasaOS",
    capProOnly: "Pro / Agency",
    licensePlaceholder: "Pega tu clave KASA-PRO-... o KASA-AGENCY-...",
    activateBtn: "Activar Licencia",
    activatingBtn: "Verificando...",
    deactivateBtn: "Desactivar / Volver a Community",
    fillSampleProBtn: "Rellenar Clave Pro de Prueba (Sandbox)",
    previewPortalBtn: "Ver Portal de Cliente (/p/kasa-pub-inv-1002)",
    upgradeHeadline: "Actualiza a Marca Blanca Vitalicia y Certificados Fiscales Firmados",
    upgradeSub:
      "Licencia criptográfica de pago único — elimina la insignia KasaOS y activa certificados SHA-256 100% offline.",
    buyProCta: "Comprar Pro Vitalicio ($199)",
    buyAgencyCta: "Comprar Agency ($599)",
    licenseActivatedBanner: "Licencia verificada y funciones de marca blanca activadas.",
    licenseRevertedBanner: "Espacio revertido a la edición gratuita Community.",
    licenseInvalidError: "Clave de licencia criptográfica no válida.",
    profileCard: "Identidad del Negocio y Valores Regionales",
    fieldName: "Nombre del Estudio / Tienda",
    fieldEmail: "Email de Facturación",
    fieldPhone: "Teléfono",
    fieldAddress: "Dirección Fiscal",
    fieldTaxLabel: "Etiqueta Fiscal (IVA, VAT, Sales Tax)",
    fieldTaxId: "NIF / CIF / Tax ID",
    fieldLoyalty: "Puntos de Fidelidad por cada 100 unidades",
    fieldCurrency: "Moneda Predeterminada",
    fieldLanguage: "Idioma Predeterminado",
    fieldInvoiceTheme: "Diseño de Factura Imprimible",
    themeEditorial: "Editorial (Estilo Stripe / Estudio)",
    themeMinimal: "Minimal (Cuadrícula Suiza A4)",
    themeThermal: "Thermal (Ticket Térmico 80mm)",
    saveProfileBtn: "Guardar Ajustes del Espacio",
    savedBanner: "Ajustes guardados y aplicados en todo KasaOS.",
    taxCardTitle: "Gestor de Reglas de Impuestos",
    taxCardSub:
      "Define tasas estándar, reducidas o exentas seleccionables en el catálogo y TPV.",
    taxNamePlaceholder: "ej. IVA General 21%",
    taxRatePlaceholder: "Tasa (%)",
    addTaxBtn: "Añadir Impuesto",
    taxAddedBanner: "Nueva tasa fiscal creada correctamente.",
    defaultBadge: "Por defecto",
    exportCardTitle: "Portabilidad de Datos Open-Core (JSON)",
    exportCardSub:
      "Cero bloqueo: exporta configuración, catálogo, contactos, facturas y libro mayor de partida doble en JSON.",
    exportBtn: "Exportar Snapshot JSON Completo",
    exportDone: "Copia JSON descargada correctamente.",
    resetCardTitle: "Entorno Demo y Reinicio Limpio",
    resetCardSub:
      "Restaura los datos de demostración cuadrados o limpia el espacio para operar desde cero (conserva las 14 cuentas contables).",
    resetDemoBtn: "Restaurar Datos Demo",
    resetEmptyBtn: "Limpiar Espacio Vacío",
    confirmDemoBtn: "Confirmar Restauración Demo",
    confirmEmptyBtn: "Confirmar Limpieza Total",
    cancel: "Cancelar",
    resetDemoSuccess: "Datos de demostración restaurados con balance cuadrado.",
    resetEmptySuccess: "Espacio limpio listo para operar con las 14 cuentas base.",
  },
} as const;

const PLACEHOLDER_CHECKOUT_TOKENS = [
  "polar_cl_kasaos_",
  "polar_cl_xxxxx",
  "polar_cl_yyyyy",
  "polar_cl_zzzzz",
  "example.com",
] as const;

function isRealCheckoutUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return !PLACEHOLDER_CHECKOUT_TOKENS.some((token) => lower.includes(token));
}

export default function SettingsPage() {
  const { locale, setLocale, setCurrency, refreshWorkspace, refreshAuth } =
    useKasa();
  const copy = SETTINGS_COPY[locale] ?? SETTINGS_COPY.en;

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [taxRules, setTaxRules] = useState<TaxRuleRecord[]>([]);
  const [banner, setBanner] = useState<string | null>(null);

  // License state
  const [licenseState, setLicenseState] = useState<LicenseApiState>({
    licenseTier: "COMMUNITY",
    licensedTo: null,
    licenseKeyMasked: null,
    capabilities: {
      tier: "COMMUNITY",
      hidePoweredBy: false,
      maxWorkspaces: 1,
      signedFiscalExport: false,
      customBranding: false,
    },
    demoInspectionProKey: null,
  });
  const [licenseInput, setLicenseInput] = useState("");
  const [updatingLicense, setUpdatingLicense] = useState(false);
  const [licenseError, setLicenseError] = useState<string | null>(null);

  // Profile fields
  const [name, setName] = useState("");
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>("USD");
  const [defaultLocale, setDefaultLocale] = useState<LocaleCode>("en");
  const [invoiceTheme, setInvoiceTheme] = useState<
    "EDITORIAL" | "MINIMAL" | "THERMAL"
  >("EDITORIAL");
  const [taxLabel, setTaxLabel] = useState("VAT");
  const [taxId, setTaxId] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [loyaltyRate, setLoyaltyRate] = useState("5");

  // Add tax rule fields
  const [newTaxName, setNewTaxName] = useState("");
  const [newTaxRate, setNewTaxRate] = useState("");
  const [addingTax, setAddingTax] = useState(false);

  // Export & Reset states
  const [exporting, setExporting] = useState(false);
  const [confirmMode, setConfirmMode] = useState<"DEMO" | "EMPTY" | null>(null);
  const [resetting, setResetting] = useState(false);

  const loadLicense = useCallback(async () => {
    try {
      const res = await fetch("/api/license", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      const tier: LicenseTier =
        json.licenseTier === "PRO" || json.licenseTier === "AGENCY"
          ? json.licenseTier
          : "COMMUNITY";
      setLicenseState({
        licenseTier: tier,
        licensedTo:
          typeof json.licensedTo === "string" ? json.licensedTo : null,
        licenseKeyMasked:
          typeof json.licenseKeyMasked === "string"
            ? json.licenseKeyMasked
            : null,
        capabilities: {
          tier,
          hidePoweredBy: Boolean(json.capabilities?.hidePoweredBy),
          maxWorkspaces:
            typeof json.capabilities?.maxWorkspaces === "number"
              ? json.capabilities.maxWorkspaces
              : tier === "AGENCY"
              ? 999
              : tier === "PRO"
              ? 3
              : 1,
          signedFiscalExport: Boolean(json.capabilities?.signedFiscalExport),
          customBranding: Boolean(json.capabilities?.customBranding),
        },
        demoInspectionProKey:
          typeof json.demoInspectionProKey === "string"
            ? json.demoInspectionProKey
            : null,
      });
    } catch {
      // ignore while warming up
    }
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const [res] = await Promise.all([
        fetch("/api/workspace", { cache: "no-store" }),
        loadLicense(),
      ]);
      if (res.ok) {
        const json = await res.json();
        const ws: WorkspaceRecord | undefined = json.workspace;
        if (ws) {
          setName(ws.name ?? "");
          setDefaultCurrency((ws.defaultCurrency as CurrencyCode) || "USD");
          setDefaultLocale((ws.defaultLocale as LocaleCode) || "en");
          setInvoiceTheme(
            (ws.invoiceTheme as "EDITORIAL" | "MINIMAL" | "THERMAL") ||
              "EDITORIAL"
          );
          setTaxLabel(ws.taxLabel || "VAT");
          setTaxId(ws.taxId ?? "");
          setEmail(ws.email ?? "");
          setPhone(ws.phone ?? "");
          setAddress(ws.address ?? "");
          setLoyaltyRate(String(ws.loyaltyRate ?? 5));
        }
        setTaxRules(Array.isArray(json.taxRules) ? json.taxRules : []);
      }
    } catch (err) {
      console.error("Failed to fetch workspace settings:", err);
    } finally {
      setLoading(false);
    }
  }, [loadLicense]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleActivateLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!licenseInput.trim() || updatingLicense) return;
    setUpdatingLicense(true);
    setLicenseError(null);
    try {
      const res = await fetch("/api/license", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ licenseKey: licenseInput.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLicenseError(json.error || copy.licenseInvalidError);
        return;
      }
      setLicenseInput("");
      await Promise.all([loadLicense(), refreshAuth(), refreshWorkspace()]);
      setBanner(copy.licenseActivatedBanner);
    } finally {
      setUpdatingLicense(false);
    }
  };

  const handleDeactivateLicense = async () => {
    if (updatingLicense) return;
    setUpdatingLicense(true);
    setLicenseError(null);
    try {
      const res = await fetch("/api/license", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "DEACTIVATE" }),
      });
      if (res.ok) {
        await Promise.all([loadLicense(), refreshAuth(), refreshWorkspace()]);
        setBanner(copy.licenseRevertedBanner);
      }
    } finally {
      setUpdatingLicense(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingProfile(true);
    try {
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          defaultCurrency,
          defaultLocale,
          invoiceTheme,
          taxLabel: taxLabel.trim() || "VAT",
          taxId: taxId.trim() || null,
          email: email.trim() || null,
          phone: phone.trim() || null,
          address: address.trim() || null,
          loyaltyRate: Math.max(0, Number.parseInt(loyaltyRate, 10) || 0),
        }),
      });
      if (res.ok) {
        setCurrency(defaultCurrency);
        setLocale(defaultLocale);
        await refreshWorkspace();
        setBanner(copy.savedBanner);
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddTaxRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const rateNum = Number.parseFloat(newTaxRate);
    if (!newTaxName.trim() || !Number.isFinite(rateNum) || rateNum < 0) return;
    setAddingTax(true);
    try {
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newTaxRule: {
            name: newTaxName.trim(),
            rate: rateNum,
          },
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.taxRules)) {
          setTaxRules(json.taxRules);
        } else {
          await loadWorkspace();
        }
        setNewTaxName("");
        setNewTaxRate("");
        setBanner(copy.taxAddedBanner);
      }
    } finally {
      setAddingTax(false);
    }
  };

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const [wsRes, itemsRes, contactsRes, docsRes, accRes] = await Promise.all([
        fetch("/api/workspace", { cache: "no-store" }),
        fetch("/api/items", { cache: "no-store" }),
        fetch("/api/contacts", { cache: "no-store" }),
        fetch("/api/documents", { cache: "no-store" }),
        fetch("/api/accounting", { cache: "no-store" }),
      ]);

      const snapshot = {
        exportedAt: new Date().toISOString(),
        platform: "KasaOS Open-Core",
        workspace: wsRes.ok ? await wsRes.json() : null,
        catalog: itemsRes.ok ? await itemsRes.json() : null,
        contacts: contactsRes.ok ? await contactsRes.json() : null,
        documents: docsRes.ok ? await docsRes.json() : null,
        accounting: accRes.ok ? await accRes.json() : null,
      };

      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const day = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `kasaos-workspace-${day}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setBanner(copy.exportDone);
    } finally {
      setExporting(false);
    }
  };

  const handleExecuteReset = async (mode: "DEMO" | "EMPTY") => {
    setResetting(true);
    try {
      const res = await fetch("/api/workspace/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      if (res.ok) {
        setConfirmMode(null);
        await Promise.all([loadWorkspace(), refreshWorkspace(), refreshAuth()]);
        setBanner(
          mode === "DEMO" ? copy.resetDemoSuccess : copy.resetEmptySuccess
        );
      }
    } finally {
      setResetting(false);
    }
  };

  const isPaidLicense =
    licenseState.licenseTier === "PRO" || licenseState.licenseTier === "AGENCY";

  const rawProCheckoutUrl = (
    process.env.NEXT_PUBLIC_CHECKOUT_PRO_URL || ""
  ).trim();
  const rawAgencyCheckoutUrl = (
    process.env.NEXT_PUBLIC_CHECKOUT_AGENCY_URL || ""
  ).trim();
  const hasRealProCheckout = isRealCheckoutUrl(rawProCheckoutUrl);
  const hasRealAgencyCheckout = isRealCheckoutUrl(rawAgencyCheckoutUrl);

  const tierBadgeLabel =
    licenseState.licenseTier === "AGENCY"
      ? copy.tierAgency
      : licenseState.licenseTier === "PRO"
      ? copy.tierPro
      : copy.tierCommunity;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 text-start">
          <h1 className="text-2xl font-semibold tracking-tight text-kasa-fg">
            {copy.title}
          </h1>
          <p className="text-sm text-kasa-muted">{copy.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => void loadWorkspace()}
          className="rounded-lg border border-kasa-border bg-kasa-surface p-2 text-kasa-muted transition hover:bg-kasa-panel hover:text-kasa-fg"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {banner && (
        <div className="flex items-center justify-between rounded-xl border border-kasa-accent/35 bg-kasa-accent/10 px-4 py-3 text-xs font-medium text-kasa-accent">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            <span>{banner}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="rounded p-1 hover:bg-kasa-accent/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 0. Open-Core & Pro White-Label License Card */}
      <section
        id="license"
        className={cn(
          "kasa-card scroll-mt-20 p-6 space-y-5 text-xs",
          isPaidLicense && "border-kasa-accent/45"
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-kasa-border pb-4">
          <div className="space-y-1 text-start">
            <div className="flex items-center gap-2 text-sm font-semibold text-kasa-fg">
              <Crown
                className={cn(
                  "h-4 w-4",
                  isPaidLicense ? "text-amber-500" : "text-kasa-accent"
                )}
              />
              <span>{copy.licenseCardTitle}</span>
            </div>
            <p className="text-xs text-kasa-muted">{copy.licenseCardSub}</p>
          </div>

          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold tracking-wide",
              licenseState.licenseTier === "AGENCY"
                ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300"
                : licenseState.licenseTier === "PRO"
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "border-kasa-border bg-kasa-panel text-kasa-fg"
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{tierBadgeLabel}</span>
          </span>
        </div>

        {/* Licensed To Metadata (when PRO / AGENCY) */}
        {isPaidLicense && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
            <div className="text-start space-y-0.5">
              <div className="text-[11px] font-medium text-kasa-muted">
                {copy.licensedToLabel}
              </div>
              <div className="text-sm font-bold text-kasa-fg">
                {licenseState.licensedTo || "Verified Organization"}
              </div>
              {licenseState.licenseKeyMasked && (
                <div
                  dir="ltr"
                  className="font-mono text-[11px] text-kasa-subtle"
                >
                  {licenseState.licenseKeyMasked}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/p/kasa-pub-inv-1002"
                className="inline-flex items-center gap-1.5 rounded-lg border border-kasa-accent/40 bg-kasa-surface px-3 py-1.5 text-xs font-semibold text-kasa-accent transition hover:bg-kasa-accent hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{copy.previewPortalBtn}</span>
              </Link>

              <button
                type="button"
                disabled={updatingLicense}
                onClick={() => void handleDeactivateLicense()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-kasa-border bg-kasa-surface px-3 py-1.5 text-xs font-semibold text-kasa-muted transition hover:border-kasa-danger/40 hover:text-kasa-danger disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.deactivateBtn}</span>
              </button>
            </div>
          </div>
        )}

        {/* Active Capabilities Matrix */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-xl border border-kasa-border bg-kasa-panel/60 px-3.5 py-3">
            <span className="font-medium text-kasa-fg">
              {copy.capWhiteLabel}
            </span>
            {licenseState.capabilities.hidePoweredBy ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3 w-3" />
                <span>{copy.capActive}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-kasa-surface px-2 py-0.5 text-[11px] font-semibold text-kasa-subtle border border-kasa-border">
                <Lock className="h-3 w-3" />
                <span>{copy.capCommunity}</span>
              </span>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-kasa-border bg-kasa-panel/60 px-3.5 py-3">
            <span className="font-medium text-kasa-fg">
              {copy.capFiscalCert}
            </span>
            {licenseState.capabilities.signedFiscalExport ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3 w-3" />
                <span>{copy.capActive}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-kasa-surface px-2 py-0.5 text-[11px] font-semibold text-kasa-subtle border border-kasa-border">
                <Lock className="h-3 w-3" />
                <span>{copy.capProOnly}</span>
              </span>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-kasa-border bg-kasa-panel/60 px-3.5 py-3">
            <span className="font-medium text-kasa-fg">
              {copy.capMaxWorkspaces}
            </span>
            <span className="rounded-md border border-kasa-border bg-kasa-surface px-2.5 py-0.5 font-mono text-xs font-bold text-kasa-fg tabular-nums">
              {licenseState.capabilities.maxWorkspaces >= 999
                ? "∞"
                : licenseState.capabilities.maxWorkspaces}
            </span>
          </div>
        </div>

        {/* Commercial Upgrade CTA Row (Community Tier Only) */}
        {!isPaidLicense && (
          <div className="flex flex-col gap-3 rounded-xl border border-kasa-accent/35 bg-kasa-accent-soft/40 ps-4 pe-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5 text-start">
              <div className="text-xs font-bold text-kasa-fg">
                {copy.upgradeHeadline}
              </div>
              <p className="text-[11px] text-kasa-muted">{copy.upgradeSub}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:ms-3 sm:shrink-0">
              {hasRealProCheckout ? (
                <a
                  href={rawProCheckoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-lg bg-kasa-accent ps-3.5 pe-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover"
                >
                  <Rocket className="me-1.5 h-3.5 w-3.5 shrink-0" />
                  <span>{copy.buyProCta}</span>
                  <ExternalLink className="ms-1.5 h-3 w-3 shrink-0" />
                </a>
              ) : (
                <Link
                  href="/launch#pricing"
                  className="inline-flex items-center justify-center rounded-lg bg-kasa-accent ps-3.5 pe-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover"
                >
                  <Rocket className="me-1.5 h-3.5 w-3.5 shrink-0" />
                  <span>{copy.buyProCta}</span>
                  <ArrowRight className="ms-1.5 h-3.5 w-3.5 shrink-0 rtl:rotate-180" />
                </Link>
              )}

              {hasRealAgencyCheckout ? (
                <a
                  href={rawAgencyCheckoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-lg border border-amber-500/45 bg-amber-500/15 ps-3.5 pe-3.5 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 transition hover:bg-amber-500 hover:text-zinc-950"
                >
                  <Crown className="me-1.5 h-3.5 w-3.5 shrink-0" />
                  <span>{copy.buyAgencyCta}</span>
                  <ExternalLink className="ms-1.5 h-3 w-3 shrink-0" />
                </a>
              ) : (
                <Link
                  href="/launch#pricing"
                  className="inline-flex items-center justify-center rounded-lg border border-amber-500/45 bg-amber-500/15 ps-3.5 pe-3.5 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 transition hover:bg-amber-500 hover:text-zinc-950"
                >
                  <Crown className="me-1.5 h-3.5 w-3.5 shrink-0" />
                  <span>{copy.buyAgencyCta}</span>
                  <ArrowRight className="ms-1.5 h-3.5 w-3.5 shrink-0 rtl:rotate-180" />
                </Link>
              )}
            </div>
          </div>
        )}

        {/* License Activation Form + 1-Click Sandbox Key Helper */}
        <form onSubmit={handleActivateLicense} className="space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <KeyRound className="pointer-events-none absolute start-3 top-2.5 h-4 w-4 text-kasa-subtle" />
              <input
                type="text"
                dir="ltr"
                value={licenseInput}
                onChange={(e) => {
                  setLicenseInput(e.target.value);
                  setLicenseError(null);
                }}
                placeholder={copy.licensePlaceholder}
                className="w-full rounded-lg border border-kasa-border bg-kasa-surface ps-9 pe-3 py-2 font-mono text-xs text-kasa-fg placeholder:text-kasa-subtle focus:border-kasa-accent focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={updatingLicense || !licenseInput.trim()}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-kasa-accent px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>
                {updatingLicense ? copy.activatingBtn : copy.activateBtn}
              </span>
            </button>
          </div>

          {licenseError && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400">
              {licenseError}
            </div>
          )}

          {licenseState.demoInspectionProKey && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setLicenseError(null);
                  setLicenseInput(licenseState.demoInspectionProKey ?? "");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 transition hover:bg-amber-500/20"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.fillSampleProBtn}</span>
              </button>

              {!isPaidLicense && (
                <Link
                  href="/p/kasa-pub-inv-1002"
                  className="inline-flex items-center gap-1 text-xs font-medium text-kasa-muted hover:text-kasa-accent"
                >
                  <span>{copy.previewPortalBtn}</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
              )}
            </div>
          )}
        </form>
      </section>

      {/* 1. Workspace Identity & Defaults */}
      <form onSubmit={handleSaveProfile} className="kasa-card p-6 space-y-5 text-xs">
        <div className="flex items-center gap-2 border-b border-kasa-border pb-3 text-sm font-semibold text-kasa-fg">
          <Building2 className="h-4 w-4 text-kasa-accent" />
          <span>{copy.profileCard}</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="text-start">
            <label className="mb-1 block font-medium text-kasa-muted">
              {copy.fieldName} *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
            />
          </div>

          <div className="text-start">
            <label className="mb-1 block font-medium text-kasa-muted">
              {copy.fieldEmail}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
            />
          </div>

          <div className="text-start">
            <label className="mb-1 block font-medium text-kasa-muted">
              {copy.fieldPhone}
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
            />
          </div>

          <div className="text-start">
            <label className="mb-1 block font-medium text-kasa-muted">
              {copy.fieldAddress}
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="text-start">
              <label className="mb-1 block font-medium text-kasa-muted">
                {copy.fieldTaxLabel}
              </label>
              <input
                type="text"
                value={taxLabel}
                onChange={(e) => setTaxLabel(e.target.value)}
                className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
              />
            </div>

            <div className="text-start">
              <label className="mb-1 block font-medium text-kasa-muted">
                {copy.fieldLoyalty}
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={loyaltyRate}
                onChange={(e) => setLoyaltyRate(e.target.value)}
                className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg tabular-nums"
              />
            </div>
          </div>

          <div className="text-start">
            <label className="mb-1 block font-medium text-kasa-muted">
              {copy.fieldTaxId}
            </label>
            <input
              type="text"
              value={taxId}
              onChange={(e) => setTaxId(e.target.value)}
              className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 font-mono text-kasa-fg"
            />
          </div>
        </div>

        {/* Currency, Language, and Invoice Print Theme Selectors */}
        <div className="grid grid-cols-1 gap-4 border-t border-kasa-border pt-4 sm:grid-cols-3">
          <div className="text-start">
            <label className="mb-1 flex items-center gap-1.5 font-medium text-kasa-muted">
              <Globe className="h-3.5 w-3.5 text-kasa-accent" />
              {copy.fieldCurrency}
            </label>
            <select
              value={defaultCurrency}
              onChange={(e) =>
                setDefaultCurrency(e.target.value as CurrencyCode)
              }
              className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 font-semibold text-kasa-fg"
            >
              {SUPPORTED_CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code} — {CURRENCY_META[code].name} ({CURRENCY_META[code].symbol})
                </option>
              ))}
            </select>
          </div>

          <div className="text-start">
            <label className="mb-1 flex items-center gap-1.5 font-medium text-kasa-muted">
              <Globe className="h-3.5 w-3.5 text-kasa-ledger" />
              {copy.fieldLanguage}
            </label>
            <select
              value={defaultLocale}
              onChange={(e) => setDefaultLocale(e.target.value as LocaleCode)}
              className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 font-semibold text-kasa-fg"
            >
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc} value={loc}>
                  {loc.toUpperCase()} — {LOCALE_META[loc].nativeLabel} (
                  {LOCALE_META[loc].dir.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          <div className="text-start">
            <label className="mb-1 flex items-center gap-1.5 font-medium text-kasa-muted">
              <Printer className="h-3.5 w-3.5 text-kasa-accent" />
              {copy.fieldInvoiceTheme}
            </label>
            <select
              value={invoiceTheme}
              onChange={(e) =>
                setInvoiceTheme(
                  e.target.value as "EDITORIAL" | "MINIMAL" | "THERMAL"
                )
              }
              className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 font-semibold text-kasa-fg"
            >
              <option value="EDITORIAL">{copy.themeEditorial}</option>
              <option value="MINIMAL">{copy.themeMinimal}</option>
              <option value="THERMAL">{copy.themeThermal}</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-1.5 rounded-lg bg-kasa-accent px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{copy.saveProfileBtn}</span>
          </button>
        </div>
      </form>

      {/* 2. Tax Rules Manager */}
      <div className="kasa-card p-6 space-y-4 text-xs">
        <div className="text-start border-b border-kasa-border pb-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-kasa-fg">
            <Percent className="h-4 w-4 text-kasa-accent" />
            <span>{copy.taxCardTitle}</span>
          </div>
          <p className="mt-0.5 text-xs text-kasa-muted">{copy.taxCardSub}</p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {taxRules.map((tr) => (
            <div
              key={tr.id}
              className="flex items-center justify-between rounded-xl border border-kasa-border bg-kasa-panel/60 px-4 py-3"
            >
              <div className="text-start">
                <div className="font-semibold text-kasa-fg">{tr.name}</div>
                {tr.isDefault && (
                  <span className="text-[10px] font-semibold text-kasa-accent">
                    {copy.defaultBadge}
                  </span>
                )}
              </div>
              <span className="rounded-lg bg-kasa-surface px-2.5 py-1 font-mono text-xs font-bold text-kasa-fg border border-kasa-border tabular-nums">
                {tr.rate}%
              </span>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddTaxRule}
          className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:items-center"
        >
          <input
            type="text"
            required
            value={newTaxName}
            onChange={(e) => setNewTaxName(e.target.value)}
            placeholder={copy.taxNamePlaceholder}
            className="flex-1 rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
          />
          <input
            type="number"
            required
            min="0"
            max="100"
            step="0.1"
            value={newTaxRate}
            onChange={(e) => setNewTaxRate(e.target.value)}
            placeholder={copy.taxRatePlaceholder}
            className="w-full sm:w-32 rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg tabular-nums"
          />
          <button
            type="submit"
            disabled={addingTax}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-kasa-accent bg-kasa-accent/10 px-4 py-2 font-semibold text-kasa-accent transition hover:bg-kasa-accent hover:text-white disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{copy.addTaxBtn}</span>
          </button>
        </form>
      </div>

      {/* 3. JSON Data Export & 4. Reset Demo / Clean Empty Workspace */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* JSON Export */}
        <div className="kasa-card flex flex-col justify-between p-6 text-xs">
          <div className="space-y-1.5 text-start">
            <div className="flex items-center gap-2 text-sm font-semibold text-kasa-fg">
              <Database className="h-4 w-4 text-kasa-info" />
              <span>{copy.exportCardTitle}</span>
            </div>
            <p className="text-kasa-muted">{copy.exportCardSub}</p>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={() => void handleExportJson()}
              disabled={exporting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-kasa-border bg-kasa-surface px-4 py-2.5 font-semibold text-kasa-fg shadow-kasa-card transition hover:border-kasa-accent hover:bg-kasa-panel disabled:opacity-50"
            >
              <Download className="h-4 w-4 text-kasa-accent" />
              <span>{copy.exportBtn}</span>
            </button>
          </div>
        </div>

        {/* Reset Demo / Clean Empty Workspace */}
        <div className="kasa-card flex flex-col justify-between p-6 text-xs">
          <div className="space-y-1.5 text-start">
            <div className="flex items-center gap-2 text-sm font-semibold text-kasa-fg">
              <AlertTriangle className="h-4 w-4 text-kasa-warning" />
              <span>{copy.resetCardTitle}</span>
            </div>
            <p className="text-kasa-muted">{copy.resetCardSub}</p>
          </div>

          <div className="mt-5 space-y-2">
            {confirmMode === null ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setConfirmMode("DEMO")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-kasa-border bg-kasa-panel px-3 py-2.5 font-semibold text-kasa-fg transition hover:border-kasa-accent"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-kasa-accent" />
                  <span>{copy.resetDemoBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmMode("EMPTY")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-kasa-danger/40 bg-kasa-danger/10 px-3 py-2.5 font-semibold text-kasa-danger transition hover:bg-kasa-danger hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{copy.resetEmptyBtn}</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-kasa-warning/40 bg-kasa-warning/10 p-2.5">
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => void handleExecuteReset(confirmMode)}
                  className={`flex-1 rounded-lg px-3 py-2 font-semibold text-white transition disabled:opacity-50 ${
                    confirmMode === "EMPTY"
                      ? "bg-kasa-danger hover:opacity-90"
                      : "bg-kasa-accent hover:bg-kasa-accent-hover"
                  }`}
                >
                  {confirmMode === "DEMO"
                    ? copy.confirmDemoBtn
                    : copy.confirmEmptyBtn}
                </button>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => setConfirmMode(null)}
                  className="rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 font-medium text-kasa-muted hover:text-kasa-fg"
                >
                  {copy.cancel}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
