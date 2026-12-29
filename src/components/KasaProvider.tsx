"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import {
  formatDate,
  getLocaleDirection,
  normalizeLocale,
  SUPPORTED_LOCALES,
  t,
  type LocaleCode,
} from "@/lib/i18n";
import {
  formatMoney,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
} from "@/lib/money";

export type { LocaleCode, CurrencyCode };

export type RoleCode = "OWNER" | "CASHIER" | "ACCOUNTANT";
export type LicenseTier = "COMMUNITY" | "PRO" | "AGENCY";

export interface KasaAuthUser {
  id: string;
  workspaceId: string;
  email: string;
  name: string;
  role: RoleCode;
  pinCode?: string | null;
  isDemoFallback?: boolean;
}

export interface KasaLicenseCapabilities {
  tier: LicenseTier;
  hidePoweredBy: boolean;
  maxWorkspaces: number;
  signedFiscalExport: boolean;
  customBranding: boolean;
}

export interface KasaContextValue {
  locale: LocaleCode;
  setLocale: (l: LocaleCode) => void;
  dir: "ltr" | "rtl";
  theme: "light" | "dark";
  setTheme: (t: "light" | "dark") => void;
  toggleTheme: () => void;
  lens: "OPERATOR" | "ACCOUNTANT";
  setLens: (lens: "OPERATOR" | "ACCOUNTANT") => void;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  omniOpen: boolean;
  setOmniOpen: (open: boolean) => void;
  tr: (key: string, vars?: Record<string, string | number>) => string;
  fmtMoney: (minor: number, currencyOverride?: CurrencyCode) => string;
  fmtDate: (date: Date | string) => string;
  workspaceName: string;
  refreshWorkspace: () => Promise<void>;
  user: KasaAuthUser | null;
  demoMode: boolean;
  strictAuth: boolean;
  licenseTier: LicenseTier;
  licensedTo: string | null;
  capabilities: KasaLicenseCapabilities;
  refreshAuth: () => Promise<void>;
  switchDemoRole: (role: RoleCode) => Promise<void>;
  logout: () => Promise<void>;
}

const DEFAULT_CAPABILITIES: KasaLicenseCapabilities = {
  tier: "COMMUNITY",
  hidePoweredBy: false,
  maxWorkspaces: 1,
  signedFiscalExport: false,
  customBranding: false,
};

export const KASA_STORAGE_KEYS = {
  locale: "kasa_locale_v1",
  theme: "kasa_theme_v1",
  lens: "kasa_lens_v1",
  currency: "kasa_currency_v1",
} as const;

const SHELL_TRANSLATIONS: Record<LocaleCode, Record<string, string>> = {
  en: {
    "shell.group.commerce": "Commerce & Operations",
    "shell.group.finance": "Finance & System",
    "shell.nav.overview": "Overview",
    "shell.nav.pos": "Flow Register",
    "shell.nav.documents": "Invoices & Quotes",
    "shell.nav.catalog": "Catalog & Stock",
    "shell.nav.contacts": "Contacts CRM",
    "shell.nav.accounting": "Ledger & Reports",
    "shell.nav.outflows": "Outflows",
    "shell.nav.settings": "Settings",
    "shell.omnibar.trigger": "Search or + 2x Latte @Sarah...",
    "shell.lens.operatorShort": "Operator Lens",
    "shell.lens.accountantShort": "Accountant Lens",
    "shell.ledger.engine": "Double-Entry Engine",
    "shell.ledger.verified": "Dr === Cr · Balanced",
    "shell.portal.standalone": "Verified Document Portal",
    "shell.mobile.menu": "Navigation Menu",
    "shell.currency.label": "Active Currency",
    "shell.language.label": "Interface Language",
    "omni.title": "KasaOS OmniBar",
    "omni.placeholder": "Search or type + 3x Espresso, 1x Pour Over @Sarah -10%...",
    "omni.tx.badge": "Live Natural Transaction",
    "omni.tx.customer": "Customer",
    "omni.tx.walkIn": "Walk-in / Guest",
    "omni.tx.newCustomer": "Ad-hoc Customer",
    "omni.tx.catalogMatch": "Catalog",
    "omni.tx.adHoc": "Ad-hoc Item",
    "omni.tx.autoPrice": "Auto-prices on issue",
    "omni.tx.setPrice": "Price",
    "omni.tx.issueNow": "Issue Paid Invoice Now",
    "omni.tx.issueQuoteNow": "Issue Quote Now",
    "omni.tx.issueRecurringNow": "Create Recurring Invoice",
    "omni.tx.stagePos": "Stage in Flow Register (/pos)",
    "omni.tx.issuing": "Posting to Double-Entry Ledger...",
    "omni.tx.ledgerPreview": "Auto-Journal: Dr Cash/Card · Cr Revenue · Cr Tax Payable",
    "omni.section.recipes": "Instant Natural Transaction Recipes",
    "omni.section.navigation": "Quick Navigation & System Commands",
    "omni.section.items": "Matching Catalog Items",
    "omni.section.contacts": "Matching Contacts",
    "omni.cmd.exec": "Execute Command",
    "omni.cmd.openPos": "Open Flow Register (POS)",
    "omni.cmd.openDocs": "Browse Invoices, Quotes & Recurring",
    "omni.cmd.openCatalog": "Manage Catalog & Bulk Pricing",
    "omni.cmd.openContacts": "Contacts CRM & Balances",
    "omni.cmd.openAccounting": "Double-Entry Ledger, Z-Report & Audit",
    "omni.cmd.openSettings": "Workspace & Tax Settings",
    "omni.cmd.switchOperator": "Switch to Operator Cash Pulse Lens",
    "omni.cmd.switchAccountant": "Switch to Accountant Double-Entry Lens",
    "omni.cmd.toggleTheme": "Toggle Light / Dark Surface Theme",
    "omni.footer.navigate": "Navigate",
    "omni.footer.execute": "Execute / Issue",
    "omni.footer.stage": "Stage in POS",
    "omni.footer.close": "Close",
    "omni.emptySearch": "No matching items, contacts, or commands. Tip: prefix with + to build an instant transaction!",
  },
  fa: {
    "shell.group.commerce": "فروش و عملیات روزانه",
    "shell.group.finance": "مالی، دفتر کل و سیستم",
    "shell.nav.overview": "نمای کلی",
    "shell.nav.pos": "صندوق فروش سریع",
    "shell.nav.documents": "فاکتورها و پیش‌فاکتورها",
    "shell.nav.catalog": "کالاها و موجودی",
    "shell.nav.contacts": "مشتریان و طرف‌حساب‌ها",
    "shell.nav.accounting": "دفتر کل و گزارش مالی",
    "shell.nav.outflows": "هزینه‌ها",
    "shell.nav.settings": "تنظیمات سیستم",
    "shell.omnibar.trigger": "جستجو یا + 2x Latte @Sarah...",
    "shell.lens.operatorShort": "نمای مدیر",
    "shell.lens.accountantShort": "نمای حسابدار",
    "shell.ledger.engine": "موتور حسابداری دوطرفه",
    "shell.ledger.verified": "بدهکار === بستانکار · تراز",
    "shell.portal.standalone": "درگاه رسمی سند مشتری",
    "shell.mobile.menu": "منوی ناوبری",
    "shell.currency.label": "ارز فعال",
    "shell.language.label": "زبان رابط کاربری",
    "omni.title": "نوار فرمان هوشمند کاسا",
    "omni.placeholder": "جستجو یا دستور تراکنش: + 3x Espresso, 1x Pour Over @Sarah -10%...",
    "omni.tx.badge": "پیش‌نمایش زنده تراکنش هوشمند",
    "omni.tx.customer": "مشتری",
    "omni.tx.walkIn": "مشتری حضوری / آزاد",
    "omni.tx.newCustomer": "مشتری جدید",
    "omni.tx.catalogMatch": "کالای کاتالوگ",
    "omni.tx.adHoc": "آیتم آزاد",
    "omni.tx.autoPrice": "ذخیره خودکار قیمت در اولین فروش",
    "omni.tx.setPrice": "قیمت واحد",
    "omni.tx.issueNow": "صدور فوری فاکتور تسویه‌شده",
    "omni.tx.issueQuoteNow": "صدور فوری پیش‌فاکتور",
    "omni.tx.issueRecurringNow": "ثبت فاکتور دوره‌ای",
    "omni.tx.stagePos": "انتقال به صندوق فروش (/pos)",
    "omni.tx.issuing": "در حال ثبت در دفتر کل دوطرفه...",
    "omni.tx.ledgerPreview": "سند خودکار: بدهکار نقد/کارت · بستانکار فروش · بستانکار مالیات",
    "omni.section.recipes": "نمونه دستورات ثبت سریع تراکنش",
    "omni.section.navigation": "ناوبری سریع و فرمان‌های سیستم",
    "omni.section.items": "کالاها و خدمات مرتبط",
    "omni.section.contacts": "مشتریان و مخاطبین مرتبط",
    "omni.cmd.exec": "اجرای فرمان",
    "omni.cmd.openPos": "باز کردن صندوق فروش (POS)",
    "omni.cmd.openDocs": "مشاهده فاکتورها و پیش‌فاکتورها",
    "omni.cmd.openCatalog": "مدیریت کالاها و تغییر قیمت گروهی",
    "omni.cmd.openContacts": "باشگاه مشتریان و تسویه حساب",
    "omni.cmd.openAccounting": "دفتر روزنامه، بستن شیفت و حسابرسی",
    "omni.cmd.openSettings": "تنظیمات فروشگاه و مالیات",
    "omni.cmd.switchOperator": "تغییر به نمای نبض نقدینگی مدیر",
    "omni.cmd.switchAccountant": "تغییر به نمای تخصصی حسابدار دوطرفه",
    "omni.cmd.toggleTheme": "تغییر حالت روشن / تیره",
    "omni.footer.navigate": "حرکت",
    "omni.footer.execute": "اجرا / صدور فوری",
    "omni.footer.stage": "ارسال به صندوق",
    "omni.footer.close": "بستن",
    "omni.emptySearch": "موردی یافت نشد. نکته: با علامت + در ابتدای متن، فاکتور فوری بسازید!",
  },
  ar: {
    "shell.group.commerce": "المبيعات والعمليات",
    "shell.group.finance": "المالية ودفتر الأستاذ",
    "shell.nav.overview": "نظرة عامة",
    "shell.nav.pos": "نقطة البيع السريعة",
    "shell.nav.documents": "الفواتير وعروض الأسعار",
    "shell.nav.catalog": "الكتالوج والمخزون",
    "shell.nav.contacts": "العملاء والموردون",
    "shell.nav.accounting": "دفتر الأستاذ والتقارير",
    "shell.nav.outflows": "المصروفات",
    "shell.nav.settings": "الإعدادات",
    "shell.omnibar.trigger": "ابحث أو + 2x Latte @Sarah...",
    "shell.lens.operatorShort": "عدسة التاجر",
    "shell.lens.accountantShort": "عدسة المحاسب",
    "shell.ledger.engine": "محرك القيد المزدوج",
    "shell.ledger.verified": "مدين === دائن · متوازن",
    "shell.portal.standalone": "بوابة المستند الموثقة",
    "shell.mobile.menu": "قائمة التنقل",
    "shell.currency.label": "العملة النشطة",
    "shell.language.label": "لغة الواجهة",
    "omni.title": "شريط أوامر KasaOS",
    "omni.placeholder": "ابحث أو اكتب + 3x Espresso, 1x Pour Over @Sarah -10%...",
    "omni.tx.badge": "معاينة فورية للمعاملة",
    "omni.tx.customer": "العميل",
    "omni.tx.walkIn": "عميل مباشر / زائر",
    "omni.tx.newCustomer": "عميل مخصص",
    "omni.tx.catalogMatch": "من الكتالوج",
    "omni.tx.adHoc": "عنصر مخصص",
    "omni.tx.autoPrice": "تسعير تلقائي عند الإصدار",
    "omni.tx.setPrice": "السعر",
    "omni.tx.issueNow": "إصدار فاتورة مدفوعة فوراً",
    "omni.tx.issueQuoteNow": "إصدار عرض سعر فوراً",
    "omni.tx.issueRecurringNow": "إنشاء فاتورة متكررة",
    "omni.tx.stagePos": "تحويل إلى نقطة البيع (/pos)",
    "omni.tx.issuing": "جارٍ الترحيل إلى دفتر القيد المزدوج...",
    "omni.tx.ledgerPreview": "قيد تلقائي: مدين نقد/بطاقة · دائن إيرادات · دائن ضريبة",
    "omni.section.recipes": "أوامر معاملات فورية جاهزة",
    "omni.section.navigation": "التنقل السريع وأوامر النظام",
    "omni.section.items": "عناصر الكتالوج المطابقة",
    "omni.section.contacts": "جهات الاتصال المطابقة",
    "omni.cmd.exec": "تنفيذ الأمر",
    "omni.cmd.openPos": "فتح نقطة البيع السريعة (POS)",
    "omni.cmd.openDocs": "استعراض الفواتير وعروض الأسعار",
    "omni.cmd.openCatalog": "إدارة المنتجات والتسعير الجماعي",
    "omni.cmd.openContacts": "إدارة العملاء وتحصيل الأرصدة",
    "omni.cmd.openAccounting": "دفتر الأستاذ، إغلاق الوردية والتدقيق",
    "omni.cmd.openSettings": "إعدادات مساحة العمل والضرائب",
    "omni.cmd.switchOperator": "التبديل إلى عدسة التاجر",
    "omni.cmd.switchAccountant": "التبديل إلى عدسة المحاسب",
    "omni.cmd.toggleTheme": "تبديل الوضع الفاتح / الداكن",
    "omni.footer.navigate": "تنقل",
    "omni.footer.execute": "تنفيذ / إصدار",
    "omni.footer.stage": "تحويل للكاشير",
    "omni.footer.close": "إغلاق",
    "omni.emptySearch": "لا توجد نتائج مطابقة. نصيحة: ابدأ بـ + لإنشاء معاملة فورية!",
  },
  es: {
    "shell.group.commerce": "Comercio y Operaciones",
    "shell.group.finance": "Finanzas y Contabilidad",
    "shell.nav.overview": "Resumen",
    "shell.nav.pos": "Caja Rápida TPV",
    "shell.nav.documents": "Facturas y Presupuestos",
    "shell.nav.catalog": "Catálogo y Stock",
    "shell.nav.contacts": "Contactos CRM",
    "shell.nav.accounting": "Libro Mayor e Informes",
    "shell.nav.outflows": "Gastos",
    "shell.nav.settings": "Ajustes",
    "shell.omnibar.trigger": "Buscar o + 2x Latte @Sarah...",
    "shell.lens.operatorShort": "Lente Operador",
    "shell.lens.accountantShort": "Lente Contable",
    "shell.ledger.engine": "Motor de Partida Doble",
    "shell.ledger.verified": "Debe === Haber · Cuadrado",
    "shell.portal.standalone": "Portal Verificado de Documento",
    "shell.mobile.menu": "Menú de Navegación",
    "shell.currency.label": "Moneda Activa",
    "shell.language.label": "Idioma",
    "omni.title": "Barra de Comandos KasaOS",
    "omni.placeholder": "Busca o escribe + 3x Espresso, 1x Pour Over @Sarah -10%...",
    "omni.tx.badge": "Transacción Natural en Vivo",
    "omni.tx.customer": "Cliente",
    "omni.tx.walkIn": "Cliente de Mostrador",
    "omni.tx.newCustomer": "Cliente Nuevo",
    "omni.tx.catalogMatch": "Catálogo",
    "omni.tx.adHoc": "Artículo Libre",
    "omni.tx.autoPrice": "Guarda precio en 1ª venta",
    "omni.tx.setPrice": "Precio",
    "omni.tx.issueNow": "Emitir Factura Pagada Ahora",
    "omni.tx.issueQuoteNow": "Emitir Presupuesto Ahora",
    "omni.tx.issueRecurringNow": "Crear Factura Recurrente",
    "omni.tx.stagePos": "Cargar en Caja TPV (/pos)",
    "omni.tx.issuing": "Contabilizando en Libro Mayor...",
    "omni.tx.ledgerPreview": "Asiento Auto: Debe Caja/Tarjeta · Haber Ventas · Haber IVA",
    "omni.section.recipes": "Recetas Instantáneas de Transacción",
    "omni.section.navigation": "Navegación Rápida y Comandos",
    "omni.section.items": "Artículos del Catálogo",
    "omni.section.contacts": "Contactos Coincidentes",
    "omni.cmd.exec": "Ejecutar Comando",
    "omni.cmd.openPos": "Abrir Caja Rápida (TPV)",
    "omni.cmd.openDocs": "Ver Facturas, Presupuestos y Recurrentes",
    "omni.cmd.openCatalog": "Gestionar Catálogo y Precios Masivos",
    "omni.cmd.openContacts": "CRM de Clientes y Saldos",
    "omni.cmd.openAccounting": "Libro Mayor, Cierre Z y Auditoría",
    "omni.cmd.openSettings": "Ajustes del Espacio e Impuestos",
    "omni.cmd.switchOperator": "Cambiar a Lente de Operador",
    "omni.cmd.switchAccountant": "Cambiar a Lente Contable (Partida Doble)",
    "omni.cmd.toggleTheme": "Alternar Tema Claro / Oscuro",
    "omni.footer.navigate": "Navegar",
    "omni.footer.execute": "Ejecutar / Emitir",
    "omni.footer.stage": "Enviar al TPV",
    "omni.footer.close": "Cerrar",
    "omni.emptySearch": "Sin resultados. Consejo: escribe + al inicio para crear una venta rápida.",
  },
};

function isValidLocale(val: string | null | undefined): val is LocaleCode {
  if (!val) return false;
  return (SUPPORTED_LOCALES as readonly string[]).includes(val);
}

function isValidCurrency(val: string | null | undefined): val is CurrencyCode {
  if (!val) return false;
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(val.toUpperCase());
}

function normalizeTier(val: unknown): LicenseTier {
  return val === "PRO" || val === "AGENCY" ? val : "COMMUNITY";
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const KasaContext = createContext<KasaContextValue | null>(null);

export function KasaProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>("en");
  const [theme, setThemeState] = useState<"light" | "dark">("light");
  const [lens, setLensState] = useState<"OPERATOR" | "ACCOUNTANT">("OPERATOR");
  const [currency, setCurrencyState] = useState<CurrencyCode>("USD");
  const [omniOpen, setOmniOpen] = useState<boolean>(false);
  const [workspaceName, setWorkspaceName] = useState<string>("Studio Kasa");
  const [hydrated, setHydrated] = useState<boolean>(false);

  // Auth & License State
  const [user, setUser] = useState<KasaAuthUser | null>(null);
  const [demoMode, setDemoMode] = useState<boolean>(false);
  const [strictAuth, setStrictAuth] = useState<boolean>(false);
  const [licenseTier, setLicenseTier] = useState<LicenseTier>("COMMUNITY");
  const [licensedTo, setLicensedTo] = useState<string | null>(null);
  const [capabilities, setCapabilities] =
    useState<KasaLicenseCapabilities>(DEFAULT_CAPABILITIES);

  // Synchronously hydrate saved preferences before paint on client
  useIsomorphicLayoutEffect(() => {
    try {
      const savedLocale = localStorage.getItem(KASA_STORAGE_KEYS.locale);
      if (isValidLocale(savedLocale)) {
        setLocaleState(savedLocale);
      }

      const savedTheme = localStorage.getItem(KASA_STORAGE_KEYS.theme);
      if (savedTheme === "dark" || savedTheme === "light") {
        setThemeState(savedTheme);
      } else if (
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
      ) {
        setThemeState("dark");
      }

      const savedLens = localStorage.getItem(KASA_STORAGE_KEYS.lens);
      if (savedLens === "OPERATOR" || savedLens === "ACCOUNTANT") {
        setLensState(savedLens);
      }

      const savedCurrency = localStorage.getItem(KASA_STORAGE_KEYS.currency);
      if (isValidCurrency(savedCurrency)) {
        setCurrencyState(savedCurrency.toUpperCase() as CurrencyCode);
      }
    } catch {
      // Ignore storage access errors in restricted privacy contexts
    } finally {
      setHydrated(true);
    }
  }, []);

  // Keep <html> dir, lang, and .dark class strictly synchronized with zero flicker
  useIsomorphicLayoutEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    const nextDir = getLocaleDirection(locale);
    root.dir = nextDir;
    root.lang = locale;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
  }, [locale, theme]);

  const setLocale = useCallback((next: LocaleCode) => {
    const clean = normalizeLocale(next);
    setLocaleState(clean);
    try {
      localStorage.setItem(KASA_STORAGE_KEYS.locale, clean);
    } catch {
      // no-op
    }
  }, []);

  const setTheme = useCallback((next: "light" | "dark") => {
    setThemeState(next);
    try {
      localStorage.setItem(KASA_STORAGE_KEYS.theme, next);
    } catch {
      // no-op
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(KASA_STORAGE_KEYS.theme, next);
      } catch {
        // no-op
      }
      return next;
    });
  }, []);

  const setLens = useCallback((next: "OPERATOR" | "ACCOUNTANT") => {
    setLensState(next);
    try {
      localStorage.setItem(KASA_STORAGE_KEYS.lens, next);
    } catch {
      // no-op
    }
  }, []);

  const setCurrency = useCallback((next: CurrencyCode) => {
    const upper = next.toUpperCase() as CurrencyCode;
    if (!isValidCurrency(upper)) return;
    setCurrencyState(upper);
    try {
      localStorage.setItem(KASA_STORAGE_KEYS.currency, upper);
    } catch {
      // no-op
    }
  }, []);

  const refreshWorkspace = useCallback(async () => {
    try {
      const res = await fetch("/api/workspace", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const ws = data?.workspace;
      if (!ws) return;

      if (typeof ws.name === "string" && ws.name.trim().length > 0) {
        setWorkspaceName(ws.name.trim());
      }

      if (ws.licenseTier) {
        setLicenseTier(normalizeTier(ws.licenseTier));
      }

      // Sync defaults from workspace only if user hasn't explicitly chosen a local preference yet
      try {
        const hasLocalLocale = localStorage.getItem(KASA_STORAGE_KEYS.locale);
        if (!hasLocalLocale && typeof ws.defaultLocale === "string") {
          const wsLocale = normalizeLocale(ws.defaultLocale);
          setLocaleState(wsLocale);
        }

        const hasLocalCurrency = localStorage.getItem(KASA_STORAGE_KEYS.currency);
        if (!hasLocalCurrency && isValidCurrency(ws.defaultCurrency)) {
          setCurrencyState(ws.defaultCurrency.toUpperCase() as CurrencyCode);
        }
      } catch {
        // no-op
      }
    } catch {
      // API may still be warming up; safe fallback defaults remain active
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();

      setUser(data?.user ?? null);
      setDemoMode(Boolean(data?.demoMode));
      setStrictAuth(Boolean(data?.strictAuth));

      const tier = normalizeTier(data?.licenseTier);
      setLicenseTier(tier);
      setLicensedTo(typeof data?.licensedTo === "string" ? data.licensedTo : null);

      if (data?.capabilities && typeof data.capabilities === "object") {
        setCapabilities({
          tier,
          hidePoweredBy: Boolean(data.capabilities.hidePoweredBy),
          maxWorkspaces:
            typeof data.capabilities.maxWorkspaces === "number"
              ? data.capabilities.maxWorkspaces
              : 1,
          signedFiscalExport: Boolean(data.capabilities.signedFiscalExport),
          customBranding: Boolean(data.capabilities.customBranding),
        });
      }
    } catch {
      // Graceful fallback while backend warms up
    }
  }, []);

  const switchDemoRole = useCallback(
    async (role: RoleCode) => {
      try {
        const res = await fetch("/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "SWITCH_DEMO_ROLE", role }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.user) {
            setUser(data.user);
          } else {
            await refreshAuth();
          }
          setLens(role === "ACCOUNTANT" ? "ACCOUNTANT" : "OPERATOR");
        }
      } catch {
        // no-op
      }
    },
    [refreshAuth, setLens]
  );

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "LOGOUT" }),
      });
    } catch {
      // no-op
    } finally {
      await refreshAuth();
    }
  }, [refreshAuth]);

  useEffect(() => {
    if (!hydrated) return;
    void refreshWorkspace();
    void refreshAuth();
  }, [hydrated, refreshWorkspace, refreshAuth]);

  // Global Ctrl+K / Cmd+K shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOmniOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const dir = useMemo<"ltr" | "rtl">(() => getLocaleDirection(locale), [locale]);

  const tr = useCallback(
    (key: string, vars?: Record<string, string | number>): string => {
      const shellOverride =
        SHELL_TRANSLATIONS[locale]?.[key] ?? SHELL_TRANSLATIONS.en[key];
      if (shellOverride) {
        if (!vars) return shellOverride;
        let out = shellOverride;
        for (const [k, v] of Object.entries(vars)) {
          out = out.replaceAll(`{${k}}`, String(v));
        }
        return out;
      }
      return t(locale, key, vars);
    },
    [locale]
  );

  const fmtMoney = useCallback(
    (minor: number, currencyOverride?: CurrencyCode): string => {
      return formatMoney(minor, currencyOverride ?? currency, locale);
    },
    [currency, locale]
  );

  const fmtDate = useCallback(
    (date: Date | string): string => {
      return formatDate(date, locale);
    },
    [locale]
  );

  const contextValue = useMemo<KasaContextValue>(
    () => ({
      locale,
      setLocale,
      dir,
      theme,
      setTheme,
      toggleTheme,
      lens,
      setLens,
      currency,
      setCurrency,
      omniOpen,
      setOmniOpen,
      tr,
      fmtMoney,
      fmtDate,
      workspaceName,
      refreshWorkspace,
      user,
      demoMode,
      strictAuth,
      licenseTier,
      licensedTo,
      capabilities,
      refreshAuth,
      switchDemoRole,
      logout,
    }),
    [
      locale,
      setLocale,
      dir,
      theme,
      setTheme,
      toggleTheme,
      lens,
      setLens,
      currency,
      setCurrency,
      omniOpen,
      tr,
      fmtMoney,
      fmtDate,
      workspaceName,
      refreshWorkspace,
      user,
      demoMode,
      strictAuth,
      licenseTier,
      licensedTo,
      capabilities,
      refreshAuth,
      switchDemoRole,
      logout,
    ]
  );

  return (
    <KasaContext.Provider value={contextValue}>{children}</KasaContext.Provider>
  );
}

export function useKasa(): KasaContextValue {
  const ctx = useContext(KasaContext);
  if (!ctx) {
    throw new Error("useKasa() must be used within <KasaProvider>");
  }
  return ctx;
}
