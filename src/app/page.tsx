"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  FileText,
  Layers,
  Package,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
  Store,
  Terminal,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { useKasa } from "@/components/KasaProvider";
import type { FinancialStatements } from "@/lib/ledger";
import type { CurrencyCode } from "@/lib/money";

interface RecentDoc {
  id: string;
  number: string;
  docType: string;
  status: string;
  currency: string;
  customerName: string | null;
  totalMinor: number;
  paidMinor: number;
  publicToken: string;
  issuedAt: string;
  contact?: {
    id: string;
    name: string;
    company?: string | null;
  } | null;
}

interface JournalLineItem {
  id: string;
  debitMinor: number;
  creditMinor: number;
  note: string | null;
  account: {
    id: string;
    code: string;
    name: string;
    category: string;
  };
}

interface JournalEntryRecord {
  id: string;
  entryNumber: number;
  date: string;
  memo: string;
  sourceType: string;
  sourceId: string | null;
  lines: JournalLineItem[];
}

interface AccountingPayload {
  statements: FinancialStatements;
  journals: JournalEntryRecord[];
  recentDocuments: RecentDoc[];
}

interface ContactSummary {
  id: string;
  type: string;
  name: string;
  company: string | null;
  email: string | null;
  balanceMinor: number;
  loyaltyPoints: number;
}

interface CatalogItemSummary {
  id: string;
  name: string;
  sku: string | null;
  type: string;
  priceMinor: number;
  trackStock: boolean;
  stockQty: number;
  lowStockThreshold: number;
}

const UI_COPY = {
  en: {
    livePulse: "Live Financial & Commerce Pulse",
    subtitleOperator:
      "Plain-language cash safety, margin health, OmniBar velocity, and smart client follow-ups.",
    subtitleAccountant:
      "Real-time GAAP/IFRS double-entry verification, balance sheet equilibrium, and immutable journal stream.",
    openPos: "Open Flow Register",
    openOmni: "OmniBar",
    refresh: "Sync",
    operatorLensBtn: "Operator Lens",
    accountantLensBtn: "Accountant Lens",
    safeToSpendTitle: "Safe-to-Spend Cash",
    safeToSpendFormula: "Available Liquid Cash minus Protected Tax & Credit Reserves",
    liquidCash: "Available Cash & Bank",
    cashOnHand: "Register Cash (1000)",
    bankClearing: "Card & Bank (1010)",
    taxReserve: "Tax Reserve Set-Aside (2100)",
    customerCredits: "Customer Credits (2200)",
    safeRatio: "of liquid cash is free to spend",
    grossMargin: "Gross Margin",
    netSales: "Net Revenue",
    uncollectedAr: "Uncollected Receivables",
    awaitingCollection: "open client balances",
    netProfit: "Net Operating Profit",
    inventoryAtCost: "Inventory Value (Cost)",
    omnibarTitle: "OmniBar Natural Transaction Launchpad",
    omnibarDesc:
      "Click any natural command below to copy it and launch Ctrl+K OmniBar for 1-keystroke invoicing or POS staging.",
    copiedToast: "Copied! Paste in OmniBar (Ctrl+V)",
    tryInOmni: "Launch in OmniBar",
    smartFollowUp: "Smart Follow-Up & Stock Alerts",
    receivablesTab: "Open Receivables",
    stockAlertsTab: "Inventory & Pricing Alerts",
    noReceivables: "All customer invoices are settled. Zero overdue receivables.",
    settleLink: "Collect / Settle",
    lowStockBadge: "Low Stock",
    unpricedBadge: "First-Sale Auto-Price",
    manageCatalog: "Manage Catalog",
    noStockAlerts: "All tracked stock levels are healthy.",
    recentTx: "Recent Transactions & Client Portals",
    viewAllDocs: "All Documents",
    colDoc: "Document",
    colClient: "Client",
    colDate: "Issued",
    colStatus: "Status",
    colTotal: "Total",
    colActions: "Portal & Print",
    clientPortal: "Client Portal",
    viewInvoice: "Open",
    walkIn: "Walk-in Guest",
    integrityVerified: "Trial Balance Verified: Dr === Cr ✓",
    integritySub:
      "Every POS sale, online portal payment, return, and expense posts strictly balanced double-entry journal lines.",
    totalDebits: "Total Debits (Dr)",
    totalCredits: "Total Credits (Cr)",
    bsVerified: "Assets === Liabilities + Equity ✓",
    assetsVsLE: "Assets vs Liabilities + Equity",
    totalAssets: "Total Assets",
    liabilities: "Liabilities",
    equityAndRetained: "Equity + Retained",
    taxPayableTitle: "Tax Payable Reserve (2100)",
    taxPayableSub: "Output tax collected net of input credits",
    cogsAndIncome: "COGS & Net Operating Income",
    cogsLabel: "Cost of Goods Sold (5000)",
    opexLabel: "Operating Expenses (6000)",
    liveJournalStream: "Live Double-Entry Journal Stream",
    fullLedgerHub: "Open Full Accounting Hub",
    balancedTag: "Dr === Cr ✓",
    loadingPulse: "Synchronizing live double-entry ledger...",
    noJournals: "No journal entries recorded yet.",
    noDocs: "No transactions issued yet. Try an OmniBar command above!",
  },
  fa: {
    livePulse: "نبض زنده مالی و فروش",
    subtitleOperator:
      "نقدینگی آزاد قابل خرج به زبان ساده، حاشیه سود، نوار فرمان سریع و پیگیری هوشمند مشتریان.",
    subtitleAccountant:
      "تراز آزمایشی لحظه‌ای حسابداری دوطرفه، تعادل ترازنامه و جریان زنده اسناد روزنامه.",
    openPos: "ورود به صندوق فروش",
    openOmni: "نوار فرمان",
    refresh: "بروزرسانی",
    operatorLensBtn: "نمای مدیر فروشگاه",
    accountantLensBtn: "نمای حسابدار",
    safeToSpendTitle: "نقدینگی آزاد قابل خرج",
    safeToSpendFormula: "مجموع نقد و بانک منهای ذخیره مالیات و بستانکاری مشتریان",
    liquidCash: "موجودی نقد و بانک",
    cashOnHand: "موجودی نقد صندوق (1000)",
    bankClearing: "کارت‌خوان و بانک (1010)",
    taxReserve: "ذخیره مالیات تکلیفی (2100)",
    customerCredits: "بستانکاری مشتریان (2200)",
    safeRatio: "از نقدینگی کاملاً آزاد و قابل استفاده است",
    grossMargin: "حاشیه سود ناخالص",
    netSales: "فروش خالص",
    uncollectedAr: "مطالبات وصول‌نشده",
    awaitingCollection: "حساب باز مشتریان",
    netProfit: "سود خالص عملیاتی",
    inventoryAtCost: "ارزش موجودی کالا (بهای تمام‌شده)",
    omnibarTitle: "سکوی پرتاب نوار فرمان هوشمند (OmniBar)",
    omnibarDesc:
      "روی هر دستور طبیعی کلیک کنید تا کپی شود و نوار فرمان Ctrl+K برای صدور فوری فاکتور باز شود.",
    copiedToast: "کپی شد! در نوار فرمان جای‌گذاری کنید",
    tryInOmni: "اجرا در نوار فرمان",
    smartFollowUp: "پیگیری هوشمند مطالبات و هشدار موجودی",
    receivablesTab: "مطالبات باز",
    stockAlertsTab: "هشدار کالا و قیمت",
    noReceivables: "تمامی فاکتورهای مشتریان تسویه شده است.",
    settleLink: "تسویه حساب",
    lowStockBadge: "موجودی کم",
    unpricedBadge: "قیمت‌گذاری در اولین فروش",
    manageCatalog: "مدیریت کالاها",
    noStockAlerts: "موجودی تمامی کالاهای انبار در وضعیت مطلوب است.",
    recentTx: "تراکنش‌های اخیر و لینک پرتال مشتری",
    viewAllDocs: "همه اسناد",
    colDoc: "شماره سند",
    colClient: "مشتری",
    colDate: "تاریخ",
    colStatus: "وضعیت",
    colTotal: "مبلغ کل",
    colActions: "پرتال و چاپ",
    clientPortal: "پرتال مشتری",
    viewInvoice: "نمایش",
    walkIn: "مشتری حضوری",
    integrityVerified: "تأیید یکپارچگی تراز آزمایشی: بدهکار === بستانکار ✓",
    integritySub:
      "تمامی فروش‌ها، پرداخت‌های آنلاین، مرجوعی‌ها و هزینه‌ها به صورت سند دوطرفه کاملاً تراز ثبت می‌شوند.",
    totalDebits: "جمع بدهکار (Dr)",
    totalCredits: "جمع بستانکار (Cr)",
    bsVerified: "دارایی‌ها === بدهی‌ها + حقوق صاحبان سهام ✓",
    assetsVsLE: "دارایی‌ها در برابر بدهی و سرمایه",
    totalAssets: "جمع کل دارایی‌ها",
    liabilities: "بدهی‌ها",
    equityAndRetained: "سرمایه و سود انباشته",
    taxPayableTitle: "ذخیره مالیات پرداختنی (2100)",
    taxPayableSub: "مالیات بر ارزش افزوده دریافتی پس از کسر اعتبار مالیاتی",
    cogsAndIncome: "بهای تمام‌شده و سود خالص عملیاتی",
    cogsLabel: "بهای تمام‌شده کالای فروش‌رفته (5000)",
    opexLabel: "هزینه‌های عملیاتی (6000)",
    liveJournalStream: "جریان زنده اسناد حسابداری دوطرفه",
    fullLedgerHub: "مشاهده مرکز جامع حسابداری",
    balancedTag: "تراز Dr === Cr ✓",
    loadingPulse: "در حال همگام‌سازی دفتر روزنامه و نبض مالی...",
    noJournals: "هنوز سند حسابداری ثبت نشده است.",
    noDocs: "هنوز تراکنشی ثبت نشده است.",
  },
  ar: {
    livePulse: "النبض المالي والتجاري المباشر",
    subtitleOperator:
      "السيولة الآمنة للإنفاق بلغة واضحة، هامش الربح، شريط الأوامر السريع، ومتابعة العملاء الذكية.",
    subtitleAccountant:
      "تحقق فوري من توازن القيد المزدوج، معادلة الميزانية العمومية، وسجل قيود اليومية المباشر.",
    openPos: "فتح نقطة البيع",
    openOmni: "شريط الأوامر",
    refresh: "تحديث",
    operatorLensBtn: "عدسة التاجر",
    accountantLensBtn: "عدسة المحاسب",
    safeToSpendTitle: "النقد الآمن للإنفاق",
    safeToSpendFormula: "السيولة المتاحة ناقص احتياطي الضرائب وأرصدة العملاء",
    liquidCash: "النقد والبنك المتاح",
    cashOnHand: "نقد الصندوق (1000)",
    bankClearing: "البطاقات والبنك (1010)",
    taxReserve: "احتياطي الضريبة المستحقة (2100)",
    customerCredits: "أرصدة العملاء الدائنة (2200)",
    safeRatio: "من السيولة متاح للإنفاق بأمان",
    grossMargin: "هامش الربح الإجمالي",
    netSales: "صافي المبيعات",
    uncollectedAr: "مستحقات غير محصلة",
    awaitingCollection: "أرصدة عملاء مفتوحة",
    netProfit: "صافي الربح التشغيلي",
    inventoryAtCost: "قيمة المخزون (بالتكلفة)",
    omnibarTitle: "منصة أوامر المعاملات الفورية (OmniBar)",
    omnibarDesc:
      "انقر على أي أمر طبيعي أدناه لنسخه وفتح شريط Ctrl+K لإصدار فاتورة فورية أو تجهيز السلة.",
    copiedToast: "تم النسخ! الصقه في شريط الأوامر",
    tryInOmni: "تشغيل في OmniBar",
    smartFollowUp: "المتابعة الذكية وتنبيهات المخزون",
    receivablesTab: "ذمم مدينة مفتوحة",
    stockAlertsTab: "تنبيهات المخزون والتسعير",
    noReceivables: "جميع فواتير العملاء مسددة بالكامل.",
    settleLink: "تحصيل / تسوية",
    lowStockBadge: "مخزون منخفض",
    unpricedBadge: "تسعير تلقائي عند أول بيع",
    manageCatalog: "إدارة الكتالوج",
    noStockAlerts: "جميع مستويات المخزون المتتبعة ممتازة.",
    recentTx: "أحدث المعاملات وبوابات العملاء",
    viewAllDocs: "كل المستندات",
    colDoc: "المستند",
    colClient: "العميل",
    colDate: "التاريخ",
    colStatus: "الحالة",
    colTotal: "الإجمالي",
    colActions: "البوابة والطباعة",
    clientPortal: "بوابة العميل",
    viewInvoice: "عرض",
    walkIn: "عميل مباشر",
    integrityVerified: "تم التحقق من ميزان المراجعة: المدين === الدائن ✓",
    integritySub:
      "كل عملية بيع أو دفع عبر البوابة أو مرتجع أو مصروف تُسجل كقيد مزدوج متوازن بدقة.",
    totalDebits: "إجمالي المدين (Dr)",
    totalCredits: "إجمالي الدائن (Cr)",
    bsVerified: "الأصول === الالتزامات + حقوق الملكية ✓",
    assetsVsLE: "الأصول مقابل الالتزامات وحقوق الملكية",
    totalAssets: "إجمالي الأصول",
    liabilities: "الالتزامات",
    equityAndRetained: "الملكية والأرباح المحتجزة",
    taxPayableTitle: "احتياطي الضريبة المستحقة (2100)",
    taxPayableSub: "ضريبة المخرجات المحصلة صافية من الضريبة المدفوعة",
    cogsAndIncome: "تكلفة البضاعة وصافي الدخل التشغيلي",
    cogsLabel: "تكلفة البضاعة المباعة (5000)",
    opexLabel: "المصاريف التشغيلية (6000)",
    liveJournalStream: "سجل قيود اليومية المزدوجة المباشر",
    fullLedgerHub: "فتح مركز المحاسبة الكامل",
    balancedTag: "متوازن Dr === Cr ✓",
    loadingPulse: "جاري مزامنة دفتر الأستاذ المزدوج...",
    noJournals: "لا توجد قيود يومية مسجلة بعد.",
    noDocs: "لا توجد معاملات بعد.",
  },
  es: {
    livePulse: "Pulso Financiero y Comercial en Vivo",
    subtitleOperator:
      "Efectivo libre para gastar en lenguaje claro, margen bruto, velocidad OmniBar y seguimiento CRM.",
    subtitleAccountant:
      "Verificación contable de partida doble en tiempo real, equilibrio de balance y flujo de asientos.",
    openPos: "Abrir Caja TPV",
    openOmni: "OmniBar",
    refresh: "Sincronizar",
    operatorLensBtn: "Lente Operador",
    accountantLensBtn: "Lente Contable",
    safeToSpendTitle: "Efectivo Libre para Gastar",
    safeToSpendFormula: "Efectivo Líquido menos Reserva Protegida de Impuestos y Créditos",
    liquidCash: "Efectivo y Banco Disponible",
    cashOnHand: "Efectivo en Caja (1000)",
    bankClearing: "Tarjetas y Banco (1010)",
    taxReserve: "Reserva de Impuestos (2100)",
    customerCredits: "Créditos de Clientes (2200)",
    safeRatio: "del efectivo líquido está libre de impuestos",
    grossMargin: "Margen Bruto",
    netSales: "Ventas Netas",
    uncollectedAr: "Cuentas por Cobrar",
    awaitingCollection: "saldos abiertos de clientes",
    netProfit: "Beneficio Operativo Neto",
    inventoryAtCost: "Valor de Inventario (Costo)",
    omnibarTitle: "Lanzadera de Comandos Naturales OmniBar",
    omnibarDesc:
      "Haz clic en cualquier comando para copiarlo y abrir Ctrl+K OmniBar para facturar en 1 tecla.",
    copiedToast: "¡Copiado! Pégalo en OmniBar (Ctrl+V)",
    tryInOmni: "Abrir en OmniBar",
    smartFollowUp: "Seguimiento Inteligente y Alertas de Stock",
    receivablesTab: "Por Cobrar",
    stockAlertsTab: "Alertas de Stock y Precio",
    noReceivables: "Todas las facturas de clientes están saldadas.",
    settleLink: "Cobrar / Liquidar",
    lowStockBadge: "Stock Bajo",
    unpricedBadge: "Auto-Precio en 1ª Venta",
    manageCatalog: "Ir al Catálogo",
    noStockAlerts: "Todos los niveles de stock están saludables.",
    recentTx: "Transacciones Recientes y Portal del Cliente",
    viewAllDocs: "Ver Documentos",
    colDoc: "Documento",
    colClient: "Cliente",
    colDate: "Fecha",
    colStatus: "Estado",
    colTotal: "Total",
    colActions: "Portal e Impresión",
    clientPortal: "Portal Cliente",
    viewInvoice: "Abrir",
    walkIn: "Cliente Mostrador",
    integrityVerified: "Balance de Comprobación Verificado: Debe === Haber ✓",
    integritySub:
      "Cada venta TPV, pago online, devolución y gasto genera asientos de partida doble estrictamente cuadrados.",
    totalDebits: "Total Debe (Dr)",
    totalCredits: "Total Haber (Cr)",
    bsVerified: "Activos === Pasivos + Patrimonio ✓",
    assetsVsLE: "Activos vs Pasivos + Patrimonio",
    totalAssets: "Total Activos",
    liabilities: "Pasivos",
    equityAndRetained: "Patrimonio + Resultado",
    taxPayableTitle: "Reserva de Impuestos por Pagar (2100)",
    taxPayableSub: "IVA/Impuesto repercutido neto de créditos",
    cogsAndIncome: "Costo de Ventas e Ingreso Neto",
    cogsLabel: "Costo de Ventas / COGS (5000)",
    opexLabel: "Gastos Operativos (6000)",
    liveJournalStream: "Flujo en Vivo de Asientos Contables",
    fullLedgerHub: "Abrir Centro Contable Completo",
    balancedTag: "Dr === Cr ✓",
    loadingPulse: "Sincronizando libro mayor de partida doble...",
    noJournals: "Aún no hay asientos contables.",
    noDocs: "Aún no hay transacciones registradas.",
  },
} as const;

const OMNIBAR_EXAMPLES = [
  {
    cmd: "+ 2x Pour Over, 1x Notebook @Elena",
    tag: "POS + Ad-Hoc Client",
  },
  {
    cmd: "+ 3x Espresso, 2x Flat White @Sarah -10% #card",
    tag: "-10% Card",
  },
  {
    cmd: "2*Laptop Stand, 1*USB Hub @Mateo #quote",
    tag: "B2B Quote",
  },
  {
    cmd: "+ 1x Ceramic Vessel = 145 @Layla #cash",
    tag: "Auto-Price",
  },
];

export default function LivePulseDashboardPage() {
  const {
    locale,
    lens,
    setLens,
    setOmniOpen,
    fmtMoney,
    fmtDate,
    workspaceName,
  } = useKasa();

  const copy = UI_COPY[locale] ?? UI_COPY.en;

  const [accounting, setAccounting] = useState<AccountingPayload | null>(null);
  const [contacts, setContacts] = useState<ContactSummary[]>([]);
  const [items, setItems] = useState<CatalogItemSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [followTab, setFollowTab] = useState<"AR" | "STOCK">("AR");

  const loadPulse = useCallback(async () => {
    setLoading(true);
    try {
      const [accRes, conRes, itemRes] = await Promise.all([
        fetch("/api/accounting", { cache: "no-store" }),
        fetch("/api/contacts", { cache: "no-store" }),
        fetch("/api/items", { cache: "no-store" }),
      ]);

      if (accRes.ok) {
        const accJson = await accRes.json();
        setAccounting(accJson);
      }
      if (conRes.ok) {
        const conJson = await conRes.json();
        setContacts(Array.isArray(conJson.contacts) ? conJson.contacts : []);
      }
      if (itemRes.ok) {
        const itemJson = await itemRes.json();
        setItems(Array.isArray(itemJson.items) ? itemJson.items : []);
      }
    } catch (err) {
      console.error("Failed to fetch KasaOS Pulse data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPulse();
  }, [loadPulse]);

  const pulse = accounting?.statements?.operatorCashPulse;
  const tb = accounting?.statements?.trialBalance;
  const pnl = accounting?.statements?.profitAndLoss;
  const bs = accounting?.statements?.balanceSheet;

  const availableCashMinor = pulse?.liquidCashMinor ?? 0;
  const taxReserveMinor = pulse?.taxSetAsideMinor ?? 0;
  const customerCreditsMinor = pulse?.customerCreditsMinor ?? 0;
  const safeToSpendMinor =
    pulse?.spendableCashMinor ??
    Math.max(0, availableCashMinor - taxReserveMinor - customerCreditsMinor);

  const safePercent =
    availableCashMinor > 0
      ? Math.min(100, Math.max(0, Math.round((safeToSpendMinor / availableCashMinor) * 100)))
      : 0;
  const taxPercent =
    availableCashMinor > 0
      ? Math.min(100 - safePercent, Math.max(0, Math.round((taxReserveMinor / availableCashMinor) * 100)))
      : 0;

  const receivableContacts = useMemo(
    () =>
      contacts
        .filter((c) => c.balanceMinor > 0)
        .sort((a, b) => b.balanceMinor - a.balanceMinor),
    [contacts]
  );

  const alertItems = useMemo(
    () =>
      items.filter(
        (it) =>
          it.priceMinor === 0 ||
          (it.trackStock && it.stockQty <= (it.lowStockThreshold ?? 5))
      ),
    [items]
  );

  const handleLaunchExample = async (cmd: string) => {
    try {
      if (navigator?.clipboard) {
        await navigator.clipboard.writeText(cmd);
      }
    } catch {
      // ignore clipboard permissions
    }
    try {
      sessionStorage.setItem("kasa_omnibar_prefill", cmd);
    } catch {
      // ignore storage errors
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("kasa:omnibar", { detail: { query: cmd } })
      );
    }
    setCopiedCmd(cmd);
    setTimeout(() => setCopiedCmd(null), 2400);
    setOmniOpen(true);
  };

  const renderStatusPill = (status: string, docType: string) => {
    if (docType === "QUOTE") {
      return (
        <span className="inline-flex items-center rounded-full bg-kasa-info/10 px-2.5 py-0.5 text-xs font-medium text-kasa-info">
          QUOTE
        </span>
      );
    }
    switch (status) {
      case "PAID":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-kasa-accent/15 px-2.5 py-0.5 text-xs font-medium text-kasa-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-kasa-accent" />
            PAID
          </span>
        );
      case "PARTIAL":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-kasa-warning/15 px-2.5 py-0.5 text-xs font-medium text-kasa-warning">
            PARTIAL
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-kasa-panel px-2.5 py-0.5 text-xs font-medium text-kasa-muted border border-kasa-border">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1 text-start">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-kasa-accent">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-kasa-accent opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-kasa-accent" />
            </span>
            <span>{workspaceName || "Studio Kasa"}</span>
            <span className="text-kasa-subtle">•</span>
            <span>{copy.livePulse}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-kasa-fg sm:text-3xl">
            {lens === "OPERATOR" ? copy.operatorLensBtn : copy.accountantLensBtn}
          </h1>
          <p className="text-sm text-kasa-muted">
            {lens === "OPERATOR" ? copy.subtitleOperator : copy.subtitleAccountant}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Quick Dual-Lens Switcher */}
          <div className="inline-flex rounded-lg border border-kasa-border bg-kasa-panel p-0.5">
            <button
              type="button"
              onClick={() => setLens("OPERATOR")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                lens === "OPERATOR"
                  ? "bg-kasa-accent text-white shadow-sm"
                  : "text-kasa-muted hover:text-kasa-fg"
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              {copy.operatorLensBtn}
            </button>
            <button
              type="button"
              onClick={() => setLens("ACCOUNTANT")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                lens === "ACCOUNTANT"
                  ? "bg-kasa-ledger text-white shadow-sm"
                  : "text-kasa-muted hover:text-kasa-fg"
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              {copy.accountantLensBtn}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setOmniOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-kasa-border bg-kasa-surface px-3 py-1.5 text-xs font-medium text-kasa-fg shadow-kasa-card transition hover:bg-kasa-panel"
          >
            <Terminal className="h-3.5 w-3.5 text-kasa-accent" />
            <span>{copy.openOmni}</span>
            <kbd className="kasa-kbd">Ctrl K</kbd>
          </button>

          <Link
            href="/pos"
            className="inline-flex items-center gap-1.5 rounded-lg bg-kasa-accent px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover"
          >
            <Store className="h-3.5 w-3.5" />
            <span>{copy.openPos}</span>
          </Link>

          <button
            type="button"
            onClick={() => void loadPulse()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-kasa-border bg-kasa-surface px-2.5 py-2 text-xs font-medium text-kasa-muted transition hover:bg-kasa-panel hover:text-kasa-fg disabled:opacity-50"
            title={copy.refresh}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {loading && !accounting ? (
        <div className="kasa-card flex items-center justify-center gap-3 p-12 text-sm text-kasa-muted">
          <RefreshCw className="h-4 w-4 animate-spin text-kasa-accent" />
          <span>{copy.loadingPulse}</span>
        </div>
      ) : lens === "OPERATOR" ? (
        /* ============================================================================
           OPERATOR LENS: Plain-Human-Language Safe-to-Spend, OmniBar & CRM Follow-Ups
           ============================================================================ */
        <>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Safe-to-Spend Cash Pulse Hero Card */}
            <div className="kasa-card relative overflow-hidden p-6 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 text-start">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-kasa-accent/10 px-2.5 py-0.5 text-xs font-semibold text-kasa-accent">
                    <Wallet className="h-3.5 w-3.5" />
                    {copy.safeToSpendTitle}
                  </span>
                  <div className="pt-1 text-3xl font-bold tracking-tight text-kasa-fg tabular-nums sm:text-4xl">
                    {fmtMoney(safeToSpendMinor)}
                  </div>
                  <p className="text-xs text-kasa-muted">{copy.safeToSpendFormula}</p>
                </div>

                <div className="rounded-xl border border-kasa-border bg-kasa-panel px-3.5 py-2.5 text-end">
                  <div className="text-[11px] font-medium text-kasa-muted">
                    {copy.liquidCash}
                  </div>
                  <div className="text-lg font-semibold text-kasa-fg tabular-nums">
                    {fmtMoney(availableCashMinor)}
                  </div>
                  <div className="text-[11px] font-medium text-kasa-accent tabular-nums">
                    {safePercent}% {copy.safeRatio}
                  </div>
                </div>
              </div>

              {/* Visual Progress Bar: Safe-to-Spend vs Protected Tax Set-Aside */}
              <div className="mt-5 space-y-2">
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-kasa-panel border border-kasa-border">
                  <div
                    className="bg-kasa-accent transition-all duration-500"
                    style={{ width: `${safePercent}%` }}
                    title={`${copy.safeToSpendTitle}: ${fmtMoney(safeToSpendMinor)}`}
                  />
                  <div
                    className="bg-kasa-warning transition-all duration-500"
                    style={{ width: `${taxPercent}%` }}
                    title={`${copy.taxReserve}: ${fmtMoney(taxReserveMinor)}`}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
                  <div className="rounded-lg border border-kasa-border bg-kasa-panel/60 p-2.5 text-start">
                    <div className="flex items-center gap-1.5 text-[11px] text-kasa-muted">
                      <span className="h-2 w-2 rounded-full bg-kasa-accent" />
                      {copy.cashOnHand}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-kasa-fg tabular-nums">
                      {fmtMoney(pulse?.cashOnHandMinor ?? 0)}
                    </div>
                  </div>

                  <div className="rounded-lg border border-kasa-border bg-kasa-panel/60 p-2.5 text-start">
                    <div className="flex items-center gap-1.5 text-[11px] text-kasa-muted">
                      <CreditCard className="h-3 w-3 text-kasa-info" />
                      {copy.bankClearing}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-kasa-fg tabular-nums">
                      {fmtMoney(pulse?.bankClearingMinor ?? 0)}
                    </div>
                  </div>

                  <div className="col-span-2 rounded-lg border border-kasa-warning/30 bg-kasa-warning/5 p-2.5 text-start sm:col-span-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-kasa-warning">
                      <span className="h-2 w-2 rounded-full bg-kasa-warning" />
                      {copy.taxReserve}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-kasa-fg tabular-nums">
                      − {fmtMoney(taxReserveMinor)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Secondary Operator KPIs (2x2 Grid) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5">
              <div className="kasa-card flex flex-col justify-between p-5 text-start">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-kasa-muted">
                    {copy.grossMargin}
                  </span>
                  <TrendingUp className="h-4 w-4 text-kasa-accent" />
                </div>
                <div className="my-2 text-2xl font-bold text-kasa-fg tabular-nums">
                  {pnl?.grossMarginPercent ?? 0}%
                </div>
                <div className="text-xs text-kasa-muted tabular-nums">
                  {copy.netSales}:{" "}
                  <span className="font-medium text-kasa-fg">
                    {fmtMoney(pnl?.netRevenueMinor ?? 0)}
                  </span>
                </div>
              </div>

              <div className="kasa-card flex flex-col justify-between p-5 text-start">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-kasa-muted">
                    {copy.uncollectedAr}
                  </span>
                  <Users className="h-4 w-4 text-kasa-warning" />
                </div>
                <div className="my-2 text-2xl font-bold text-kasa-fg tabular-nums">
                  {fmtMoney(pulse?.receivablesMinor ?? 0)}
                </div>
                <Link
                  href="/contacts"
                  className="inline-flex items-center gap-1 text-xs font-medium text-kasa-accent hover:underline"
                >
                  <span>
                    {receivableContacts.length} {copy.awaitingCollection}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="kasa-card flex flex-col justify-between p-5 text-start">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-kasa-muted">
                    {copy.netProfit}
                  </span>
                  <Sparkles className="h-4 w-4 text-kasa-accent" />
                </div>
                <div className="my-2 text-2xl font-bold text-kasa-fg tabular-nums">
                  {fmtMoney(pnl?.netIncomeMinor ?? 0)}
                </div>
                <Link
                  href="/accounting"
                  className="inline-flex items-center gap-1 text-xs text-kasa-muted hover:text-kasa-fg"
                >
                  <span>P&amp;L &amp; Ledger</span>
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>

              <div className="kasa-card flex flex-col justify-between p-5 text-start">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-kasa-muted">
                    {copy.inventoryAtCost}
                  </span>
                  <Package className="h-4 w-4 text-kasa-info" />
                </div>
                <div className="my-2 text-2xl font-bold text-kasa-fg tabular-nums">
                  {fmtMoney(pulse?.inventoryValueMinor ?? 0)}
                </div>
                <Link
                  href="/catalog"
                  className="inline-flex items-center gap-1 text-xs text-kasa-muted hover:text-kasa-fg"
                >
                  <span>{copy.manageCatalog}</span>
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </div>

          {/* Middle Row: OmniBar Launchpad + Smart Follow-Up / Stock Alerts */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* OmniBar Launchpad Card */}
            <div className="kasa-card flex flex-col justify-between p-6 lg:col-span-7">
              <div className="space-y-1.5 text-start">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-kasa-fg">
                    <Terminal className="h-4 w-4 text-kasa-accent" />
                    <span>{copy.omnibarTitle}</span>
                  </div>
                  <kbd className="kasa-kbd">Ctrl K</kbd>
                </div>
                <p className="text-xs text-kasa-muted">{copy.omnibarDesc}</p>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {OMNIBAR_EXAMPLES.map((item) => {
                  const isCopied = copiedCmd === item.cmd;
                  return (
                    <button
                      key={item.cmd}
                      type="button"
                      onClick={() => void handleLaunchExample(item.cmd)}
                      className="group flex flex-col justify-between rounded-xl border border-kasa-border bg-kasa-panel/70 p-3 text-start transition hover:border-kasa-accent hover:bg-kasa-surface"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-kasa-accent/10 px-2 py-0.5 text-[10px] font-semibold text-kasa-accent">
                          {item.tag}
                        </span>
                        {isCopied ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-kasa-accent">
                            <Check className="h-3 w-3" />
                            {copy.copiedToast}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-kasa-subtle group-hover:text-kasa-accent">
                            <Copy className="h-3 w-3" />
                            {copy.tryInOmni}
                          </span>
                        )}
                      </div>
                      <code
                        dir="ltr"
                        className="mt-2 block truncate font-mono text-xs font-medium text-kasa-fg"
                      >
                        {item.cmd}
                      </code>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Smart Follow-Up / CRM & Low-Stock Alerts */}
            <div className="kasa-card flex flex-col p-6 lg:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-kasa-fg">
                  {copy.smartFollowUp}
                </h2>
                <div className="inline-flex rounded-lg border border-kasa-border bg-kasa-panel p-0.5">
                  <button
                    type="button"
                    onClick={() => setFollowTab("AR")}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      followTab === "AR"
                        ? "bg-kasa-surface text-kasa-fg shadow-sm"
                        : "text-kasa-muted hover:text-kasa-fg"
                    }`}
                  >
                    {copy.receivablesTab} ({receivableContacts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFollowTab("STOCK")}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      followTab === "STOCK"
                        ? "bg-kasa-surface text-kasa-fg shadow-sm"
                        : "text-kasa-muted hover:text-kasa-fg"
                    }`}
                  >
                    {copy.stockAlertsTab} ({alertItems.length})
                  </button>
                </div>
              </div>

              <div className="mt-4 flex-1 space-y-2.5">
                {followTab === "AR" ? (
                  receivableContacts.length === 0 ? (
                    <div className="flex items-center gap-2 rounded-xl border border-kasa-border bg-kasa-panel/50 p-4 text-xs text-kasa-muted">
                      <CheckCircle2 className="h-4 w-4 text-kasa-accent" />
                      <span>{copy.noReceivables}</span>
                    </div>
                  ) : (
                    receivableContacts.slice(0, 4).map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-kasa-border bg-kasa-panel/50 px-3.5 py-2.5"
                      >
                        <div className="min-w-0 text-start">
                          <div className="truncate text-xs font-semibold text-kasa-fg">
                            {c.name}
                          </div>
                          <div className="truncate text-[11px] text-kasa-muted">
                            {c.company || c.email || "Customer"}
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-bold text-kasa-warning tabular-nums">
                            {fmtMoney(c.balanceMinor)}
                          </span>
                          <Link
                            href="/contacts"
                            className="rounded-lg border border-kasa-border bg-kasa-surface px-2.5 py-1 text-[11px] font-semibold text-kasa-fg transition hover:border-kasa-accent hover:text-kasa-accent"
                          >
                            {copy.settleLink}
                          </Link>
                        </div>
                      </div>
                    ))
                  )
                ) : alertItems.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-xl border border-kasa-border bg-kasa-panel/50 p-4 text-xs text-kasa-muted">
                    <CheckCircle2 className="h-4 w-4 text-kasa-accent" />
                    <span>{copy.noStockAlerts}</span>
                  </div>
                ) : (
                  alertItems.slice(0, 4).map((it) => {
                    const isUnpriced = it.priceMinor === 0;
                    return (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-kasa-border bg-kasa-panel/50 px-3.5 py-2.5"
                      >
                        <div className="min-w-0 text-start">
                          <div className="truncate text-xs font-semibold text-kasa-fg">
                            {it.name}
                          </div>
                          <div className="text-[11px] text-kasa-muted font-mono">
                            {it.sku || it.type}
                          </div>
                        </div>
                        <Link
                          href="/catalog"
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isUnpriced
                              ? "bg-kasa-info/15 text-kasa-info"
                              : "bg-kasa-danger/15 text-kasa-danger"
                          }`}
                        >
                          {isUnpriced
                            ? copy.unpricedBadge
                            : `${copy.lowStockBadge}: ${it.stockQty}`}
                        </Link>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </>
      ) : (
        /* ============================================================================
           ACCOUNTANT LENS: Double-Entry Integrity Banner, GAAP Summary & Live Journals
           ============================================================================ */
        <>
          {/* Double-Entry Integrity Banner */}
          <div className="rounded-xl border border-kasa-ledger/35 bg-kasa-ledger-soft p-5 shadow-kasa-card">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-3.5 text-start">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-kasa-ledger text-white shadow-sm">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-kasa-fg">
                      {copy.integrityVerified}
                    </h2>
                    {bs?.isBalanced && (
                      <span className="rounded-full bg-kasa-accent/15 px-2.5 py-0.5 text-xs font-semibold text-kasa-accent">
                        {copy.bsVerified}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-kasa-muted">
                    {copy.integritySub}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="rounded-lg border border-kasa-border bg-kasa-surface px-3.5 py-2 text-start">
                  <div className="text-[11px] text-kasa-muted">{copy.totalDebits}</div>
                  <div className="text-sm font-bold text-kasa-fg tabular-nums">
                    {fmtMoney(tb?.totalDebitMinor ?? 0)}
                  </div>
                </div>
                <div className="rounded-lg border border-kasa-border bg-kasa-surface px-3.5 py-2 text-start">
                  <div className="text-[11px] text-kasa-muted">{copy.totalCredits}</div>
                  <div className="text-sm font-bold text-kasa-fg tabular-nums">
                    {fmtMoney(tb?.totalCreditMinor ?? 0)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Accountant Executive Summary Grid */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Assets vs Liabilities + Equity */}
            <div className="kasa-card p-5 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-kasa-ledger">
                  {copy.assetsVsLE}
                </span>
                <Layers className="h-4 w-4 text-kasa-ledger" />
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-xs text-kasa-muted">{copy.totalAssets}</span>
                <span className="text-xl font-bold text-kasa-fg tabular-nums">
                  {fmtMoney(bs?.totalAssetsMinor ?? 0)}
                </span>
              </div>
              <div className="mt-3 space-y-1.5 border-t border-kasa-border pt-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-kasa-muted">{copy.liabilities}</span>
                  <span className="font-semibold text-kasa-fg tabular-nums">
                    {fmtMoney(bs?.totalLiabilitiesMinor ?? 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-kasa-muted">{copy.equityAndRetained}</span>
                  <span className="font-semibold text-kasa-fg tabular-nums">
                    {fmtMoney(bs?.totalEquityMinor ?? 0)}
                  </span>
                </div>
              </div>
            </div>

            {/* Tax Payable Reserve (Account 2100) */}
            <div className="kasa-card p-5 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-kasa-warning">
                  {copy.taxPayableTitle}
                </span>
                <AlertTriangle className="h-4 w-4 text-kasa-warning" />
              </div>
              <div className="mt-3 text-2xl font-bold text-kasa-fg tabular-nums">
                {fmtMoney(taxReserveMinor)}
              </div>
              <p className="mt-1 text-xs text-kasa-muted">{copy.taxPayableSub}</p>
              <div className="mt-3 border-t border-kasa-border pt-2.5 text-xs text-kasa-muted flex items-center justify-between">
                <span>1200 Accounts Receivable</span>
                <span className="font-semibold text-kasa-fg tabular-nums">
                  {fmtMoney(pulse?.receivablesMinor ?? 0)}
                </span>
              </div>
            </div>

            {/* COGS & Net Operating Income */}
            <div className="kasa-card p-5 text-start">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-kasa-accent">
                  {copy.cogsAndIncome}
                </span>
                <TrendingUp className="h-4 w-4 text-kasa-accent" />
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-xs text-kasa-muted">{copy.netProfit}</span>
                <span className="text-xl font-bold text-kasa-accent tabular-nums">
                  {fmtMoney(pnl?.netIncomeMinor ?? 0)}
                </span>
              </div>
              <div className="mt-3 space-y-1.5 border-t border-kasa-border pt-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-kasa-muted">{copy.cogsLabel}</span>
                  <span className="font-semibold text-kasa-fg tabular-nums">
                    {fmtMoney(pnl?.cogsMinor ?? 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-kasa-muted">{copy.opexLabel}</span>
                  <span className="font-semibold text-kasa-fg tabular-nums">
                    {fmtMoney(pnl?.operatingExpensesMinor ?? 0)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Live Journal Entry Stream */}
          <div className="kasa-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-kasa-border px-6 py-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-kasa-fg">
                <BookOpen className="h-4 w-4 text-kasa-ledger" />
                <span>{copy.liveJournalStream}</span>
              </div>
              <Link
                href="/accounting"
                className="inline-flex items-center gap-1 text-xs font-semibold text-kasa-ledger hover:underline"
              >
                <span>{copy.fullLedgerHub}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-kasa-border">
              {(accounting?.journals ?? []).length === 0 ? (
                <div className="p-6 text-center text-xs text-kasa-muted">
                  {copy.noJournals}
                </div>
              ) : (
                (accounting?.journals ?? []).slice(0, 6).map((je) => {
                  const drSum = je.lines.reduce((s, l) => s + l.debitMinor, 0);
                  const crSum = je.lines.reduce((s, l) => s + l.creditMinor, 0);
                  return (
                    <div key={je.id} className="px-6 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-start">
                          <span className="rounded-md bg-kasa-ledger/15 px-2 py-0.5 font-mono text-xs font-bold text-kasa-ledger">
                            JE-{String(je.entryNumber).padStart(4, "0")}
                          </span>
                          <span className="rounded-md border border-kasa-border bg-kasa-panel px-2 py-0.5 text-[11px] font-semibold text-kasa-muted">
                            {je.sourceType}
                          </span>
                          <span className="text-xs font-semibold text-kasa-fg">
                            {je.memo}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs text-kasa-muted">
                            {fmtDate(je.date)}
                          </span>
                          {drSum === crSum && (
                            <span className="rounded-full bg-kasa-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-kasa-accent tabular-nums">
                              {copy.balancedTag} ({fmtMoney(drSum)})
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-2.5 grid grid-cols-1 gap-1.5 rounded-lg border border-kasa-border bg-kasa-panel/50 p-2.5 text-xs sm:grid-cols-2">
                        {je.lines.map((ln) => (
                          <div
                            key={ln.id}
                            className="flex items-center justify-between gap-2 px-1"
                          >
                            <span className="truncate text-start text-kasa-muted">
                              <span className="font-mono font-semibold text-kasa-fg">
                                {ln.account.code}
                              </span>{" "}
                              {ln.account.name}
                            </span>
                            <span className="shrink-0 font-mono font-semibold tabular-nums">
                              {ln.debitMinor > 0 ? (
                                <span className="text-kasa-fg">
                                  Dr {fmtMoney(ln.debitMinor)}
                                </span>
                              ) : (
                                <span className="text-kasa-ledger">
                                  Cr {fmtMoney(ln.creditMinor)}
                                </span>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}

      {/* Recent Transactions Table with 1-Click Shareable Client Portal Links */}
      <div className="kasa-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-kasa-border px-6 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-kasa-fg">
            <FileText className="h-4 w-4 text-kasa-accent" />
            <span>{copy.recentTx}</span>
          </div>
          <Link
            href="/documents"
            className="inline-flex items-center gap-1 text-xs font-semibold text-kasa-accent hover:underline"
          >
            <span>{copy.viewAllDocs}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {(accounting?.recentDocuments ?? []).length === 0 ? (
          <div className="p-8 text-center text-xs text-kasa-muted">
            {copy.noDocs}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-kasa-border bg-kasa-panel/60 text-kasa-muted">
                  <th className="px-6 py-3 text-start font-semibold">{copy.colDoc}</th>
                  <th className="px-4 py-3 text-start font-semibold">{copy.colClient}</th>
                  <th className="px-4 py-3 text-start font-semibold">{copy.colDate}</th>
                  <th className="px-4 py-3 text-start font-semibold">{copy.colStatus}</th>
                  <th className="px-4 py-3 text-end font-semibold">{copy.colTotal}</th>
                  <th className="px-6 py-3 text-end font-semibold">{copy.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kasa-border">
                {(accounting?.recentDocuments ?? []).map((doc) => (
                  <tr
                    key={doc.id}
                    className="transition hover:bg-kasa-panel/40"
                  >
                    <td className="px-6 py-3.5 text-start font-mono font-semibold text-kasa-fg">
                      <Link
                        href={`/documents/${doc.id}`}
                        className="hover:text-kasa-accent hover:underline"
                      >
                        {doc.number}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 text-start text-kasa-fg">
                      {doc.customerName || doc.contact?.name || copy.walkIn}
                    </td>
                    <td className="px-4 py-3.5 text-start text-kasa-muted">
                      {fmtDate(doc.issuedAt)}
                    </td>
                    <td className="px-4 py-3.5 text-start">
                      {renderStatusPill(doc.status, doc.docType)}
                    </td>
                    <td className="px-4 py-3.5 text-end font-semibold text-kasa-fg tabular-nums">
                      {fmtMoney(doc.totalMinor, doc.currency as CurrencyCode)}
                    </td>
                    <td className="px-6 py-3.5 text-end">
                      <div className="inline-flex items-center justify-end gap-2">
                        <Link
                          href={`/p/${doc.publicToken}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-kasa-accent/35 bg-kasa-accent/10 px-2.5 py-1 text-[11px] font-semibold text-kasa-accent transition hover:bg-kasa-accent hover:text-white"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>{copy.clientPortal}</span>
                        </Link>
                        <Link
                          href={`/documents/${doc.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-kasa-border bg-kasa-surface px-2.5 py-1 text-[11px] font-medium text-kasa-fg transition hover:bg-kasa-panel"
                        >
                          <Eye className="h-3 w-3" />
                          <span>{copy.viewInvoice}</span>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
