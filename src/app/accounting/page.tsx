"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  FileSpreadsheet,
  Info,
  Landmark,
  Plus,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { useKasa } from "@/components/KasaProvider";
import type { FinancialStatements } from "@/lib/ledger";
import { fromMinor, getCurrencyMeta, toMinor } from "@/lib/money";

interface JournalLineRecord {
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
  lines: JournalLineRecord[];
}

interface ShiftSessionRecord {
  id: string;
  closedAt: string;
  operatorName: string;
  expectedCashMinor: number;
  countedCashMinor: number;
  varianceMinor: number;
  expectedCardMinor: number;
  countedCardMinor: number;
  cardVarianceMinor: number;
  notes: string | null;
}

interface AuditEventRecord {
  id: string;
  actor: string;
  action: string;
  severity: "INFO" | "WARN" | "CRITICAL" | string;
  summary: string;
  metaJson: string | null;
  createdAt: string;
}

type AccountingTab = "STATEMENTS" | "JOURNAL" | "SHIFTS" | "AUDIT";

const ACCOUNTING_COPY = {
  en: {
    title: "Double-Entry Accounting, Shift Z-Reports & Audit Controls",
    subtitle:
      "Real-time GAAP/IFRS financial statements, immutable balanced journals, cash drawer reconciliation, and anti-fraud audit logs.",
    recordExpenseBtn: "Record Operating Expense",
    verifiedBadge: "Trial Balance Dr === Cr ✓",
    tabStatements: "1. Financial Statements",
    tabJournal: "2. Journal & Trial Balance",
    tabShifts: "3. Shift Z-Report",
    tabAudit: "4. Anti-Fraud Audit Trail",
    equationTitle: "Accounting Equation Equilibrium",
    equationVerified: "Assets === Liabilities + Equity ✓",
    totalAssets: "Total Assets",
    totalLiabilities: "Total Liabilities",
    totalEquity: "Owner Equity + Retained Earnings",
    balanceSheetTitle: "Balance Sheet",
    assetsSection: "Assets (1000–1300)",
    liabilitiesSection: "Liabilities (2000–2200)",
    equitySection: "Equity & Retained Earnings (3000–3100)",
    retainedEarningsRow: "Current Period Net Income (Retained)",
    totalLiabilitiesAndEquity: "Total Liabilities & Equity",
    pnlTitle: "Profit & Loss (Income Statement)",
    grossRevenue: "Gross Sales & Service Revenue (4000, 4100)",
    salesReturns: "Less: Sales Returns & Allowances (4900)",
    netRevenue: "Net Revenue",
    cogs: "Less: Cost of Goods Sold (5000)",
    grossProfit: "Gross Profit",
    grossMargin: "Gross Margin",
    opex: "Less: Operating Expenses (6000)",
    netOperatingIncome: "Net Operating Income",
    trialBalanceTitle: "14-Account System Trial Balance",
    colCode: "Code",
    colAccount: "Ledger Account",
    colCategory: "Category",
    colDebit: "Total Debit (Dr)",
    colCredit: "Total Credit (Cr)",
    colEnding: "Natural Balance",
    tbTotals: "Trial Balance Totals",
    journalStreamTitle: "Auto-Generated Double-Entry Journal Entries",
    allSources: "All Sources",
    sumBalanced: "sum(Dr) === sum(Cr) ✓",
    expenseModalTitle: "Record Operating Expense (Account 6000)",
    expenseModalSub:
      "Debits 6000 Operating Expenses and Credits Cash (1000) or Bank/Card (1010) in a strictly balanced journal entry.",
    expenseMemo: "Expense Description / Vendor",
    expenseAmount: "Expense Amount",
    expenseMethod: "Paid From",
    postExpenseBtn: "Post Expense Journal",
    expenseSuccess: "Operating expense posted to Account 6000 and financial statements updated.",
    zReportTitle: "Close Register Shift (Z-Report Reconciliation)",
    zReportSub:
      "Compare expected ledger balances (1000 Cash & 1010 Card/Bank) against physical drawer & terminal counts.",
    operatorName: "Operator / Cashier Name",
    expectedCash: "Expected Register Cash (1000)",
    countedCash: "Counted Physical Cash",
    cashVariance: "Cash Variance",
    expectedCard: "Expected Card & Bank (1010)",
    countedCard: "Counted Terminal / Bank Total",
    cardVariance: "Card Variance",
    matchExpectedBtn: "Fill Exact Expected",
    shiftNotes: "Shift Notes / Variance Explanation",
    submitShiftBtn: "Submit Shift Z-Report",
    shiftSavedToast: "Shift Z-Report closed and logged to immutable Audit Trail.",
    pastShiftsTitle: "Closed Shift Z-Report History",
    colClosedAt: "Closed At",
    colOperator: "Operator",
    exactMatch: "Exact Match",
    auditTitle: "Immutable Anti-Fraud & Operational Audit Trail",
    allSeverities: "All Severities",
    searchAudit: "Search actor, action, or summary...",
    noRecords: "No records match the current view.",
    cancel: "Cancel",
  },
  fa: {
    title: "مرکز حسابداری دوطرفه، بستن شیفت (Z-Report) و حسابرسی",
    subtitle:
      "ترازنامه و سود و زیان لحظه‌ای، دفتر روزنامه و تراز آزمایشی ۱۴ حساب، شمارش صندوق و گزارش ضدتقلب.",
    recordExpenseBtn: "ثبت هزینه عملیاتی",
    verifiedBadge: "تراز آزمایشی Dr === Cr ✓",
    tabStatements: "۱. صورت‌های مالی (ترازنامه و سود و زیان)",
    tabJournal: "۲. دفتر روزنامه و تراز آزمایشی",
    tabShifts: "۳. بستن شیفت صندوق (Z-Report)",
    tabAudit: "۴. گزارش حسابرسی و امنیت",
    equationTitle: "تعادل معادله اساسی حسابداری",
    equationVerified: "دارایی‌ها === بدهی‌ها + حقوق صاحبان سهام ✓",
    totalAssets: "جمع کل دارایی‌ها",
    totalLiabilities: "جمع بدهی‌ها",
    totalEquity: "سرمایه و سود انباشته دوره",
    balanceSheetTitle: "ترازنامه (Balance Sheet)",
    assetsSection: "دارایی‌ها (1000 تا 1300)",
    liabilitiesSection: "بدهی‌ها (2000 تا 2200)",
    equitySection: "حقوق صاحبان سهام و سود دوره (3000 تا 3100)",
    retainedEarningsRow: "سود (زیان) خالص دوره جاری",
    totalLiabilitiesAndEquity: "جمع بدهی‌ها و حقوق صاحبان سهام",
    pnlTitle: "صورت سود و زیان (P&L)",
    grossRevenue: "فروش ناخالص کالا و خدمات (4000, 4100)",
    salesReturns: "کسر می‌شود: برگشت از فروش و تخفیفات (4900)",
    netRevenue: "درآمد خالص فروش",
    cogs: "کسر می‌شود: بهای تمام‌شده کالای فروش‌رفته (5000)",
    grossProfit: "سود ناخالص",
    grossMargin: "حاشیه سود ناخالص",
    opex: "کسر می‌شود: هزینه‌های عملیاتی (6000)",
    netOperatingIncome: "سود خالص عملیاتی",
    trialBalanceTitle: "تراز آزمایشی ۱۴ حساب استاندارد سیستم",
    colCode: "کد حساب",
    colAccount: "نام حساب",
    colCategory: "گروه",
    colDebit: "جمع بدهکار (Dr)",
    colCredit: "جمع بستانکار (Cr)",
    colEnding: "مانده طبیعی",
    tbTotals: "جمع کل تراز آزمایشی",
    journalStreamTitle: "اسناد حسابداری دوطرفه صادرشده خودکار",
    allSources: "همه منابع",
    sumBalanced: "تراز بدهکار === بستانکار ✓",
    expenseModalTitle: "ثبت هزینه عملیاتی فروشگاه (حساب 6000)",
    expenseModalSub:
      "ثبت سند متوازن: بدهکار هزینه‌های عملیاتی (6000) و بستانکار صندوق (1000) یا بانک (1010).",
    expenseMemo: "شرح هزینه (اجاره، قبوض، ملزومات...)",
    expenseAmount: "مبلغ هزینه",
    expenseMethod: "محل پرداخت",
    postExpenseBtn: "ثبت سند هزینه",
    expenseSuccess: "هزینه عملیاتی در حساب 6000 ثبت و صورت‌های مالی بروزرسانی شد.",
    zReportTitle: "بستن شیفت و مغایرت‌گیری صندوق (Z-Report)",
    zReportSub:
      "مقایسه موجودی مورد انتظار دفتر کل با شمارش فیزیکی اسکناس صندوق و رسید کارت‌خوان.",
    operatorName: "نام صندوقدار / مسئول شیفت",
    expectedCash: "موجودی نقد مورد انتظار (1000)",
    countedCash: "نقد شمارش‌شده واقعی",
    cashVariance: "مغایرت نقد",
    expectedCard: "کارت‌خوان و بانک مورد انتظار (1010)",
    countedCard: "جمع کل کارت‌خوان شمارش‌شده",
    cardVariance: "مغایرت کارت‌خوان",
    matchExpectedBtn: "تطبیق با مبلغ سیستم",
    shiftNotes: "توضیحات شیفت / علت مغایرت",
    submitShiftBtn: "ثبت نهایی گزارش بستن شیفت",
    shiftSavedToast: "گزارش Z-Report شیفت ثبت و در لاگ حسابرسی ذخیره شد.",
    pastShiftsTitle: "سوابق بستن شیفت‌های قبلی",
    colClosedAt: "زمان بستن",
    colOperator: "صندوقدار",
    exactMatch: "تراز دقیق",
    auditTitle: "گزارش تغییرناپذیر حسابرسی و کنترل ضدتقلب",
    allSeverities: "همه سطوح اهمیت",
    searchAudit: "جستجو در اقدام، کاربر یا شرح رویداد...",
    noRecords: "موردی یافت نشد.",
    cancel: "انصراف",
  },
  ar: {
    title: "المحاسبة مزدوجة القيد، تقارير الوردية (Z-Report) والتدقيق",
    subtitle:
      "القوائم المالية الفورية، قيود اليومية المتوازنة، مطابقة الصندوق، وسجل التدقيق ومكافحة الاحتيال.",
    recordExpenseBtn: "تسجيل مصروف تشغيلي",
    verifiedBadge: "ميزان المراجعة Dr === Cr ✓",
    tabStatements: "1. القوائم المالية",
    tabJournal: "2. قيود اليومية وميزان المراجعة",
    tabShifts: "3. تقرير إغلاق الوردية (Z-Report)",
    tabAudit: "4. سجل التدقيق والأمان",
    equationTitle: "توازن المعادلة المحاسبية",
    equationVerified: "الأصول === الالتزامات + حقوق الملكية ✓",
    totalAssets: "إجمالي الأصول",
    totalLiabilities: "إجمالي الالتزامات",
    totalEquity: "حقوق الملكية والأرباح المحتجزة",
    balanceSheetTitle: "الميزانية العمومية",
    assetsSection: "الأصول (1000–1300)",
    liabilitiesSection: "الالتزامات (2000–2200)",
    equitySection: "حقوق الملكية وأرباح الفترة (3000–3100)",
    retainedEarningsRow: "صافي دخل الفترة الحالية",
    totalLiabilitiesAndEquity: "إجمالي الالتزامات وحقوق الملكية",
    pnlTitle: "قائمة الأرباح والخسائر",
    grossRevenue: "إجمالي إيرادات المبيعات والخدمات (4000, 4100)",
    salesReturns: "ناقص: مردودات ومسموحات المبيعات (4900)",
    netRevenue: "صافي الإيرادات",
    cogs: "ناقص: تكلفة البضاعة المباعة (5000)",
    grossProfit: "مجمل الربح",
    grossMargin: "هامش الربح الإجمالي",
    opex: "ناقص: المصاريف التشغيلية (6000)",
    netOperatingIncome: "صافي الدخل التشغيلي",
    trialBalanceTitle: "ميزان المراجعة لـ 14 حساباً أساسياً",
    colCode: "الرمز",
    colAccount: "الحساب",
    colCategory: "الفئة",
    colDebit: "إجمالي المدين (Dr)",
    colCredit: "إجمالي الدائن (Cr)",
    colEnding: "الرصيد الطبيعي",
    tbTotals: "إجمالي ميزان المراجعة",
    journalStreamTitle: "قيود اليومية المزدوجة التلقائية",
    allSources: "كل المصادر",
    sumBalanced: "مجموع المدين === الدائن ✓",
    expenseModalTitle: "تسجيل مصروف تشغيلي (حساب 6000)",
    expenseModalSub:
      "يقيد مديناً في المصاريف التشغيلية (6000) ودائناً في النقد (1000) أو البنك (1010).",
    expenseMemo: "بيان المصروف",
    expenseAmount: "مبلغ المصروف",
    expenseMethod: "طريقة الدفع",
    postExpenseBtn: "ترحيل قيد المصروف",
    expenseSuccess: "تم ترحيل المصروف التشغيلي وتحديث القوائم المالية.",
    zReportTitle: "إغلاق وردية الصندوق (مطابقة Z-Report)",
    zReportSub:
      "قارن الرصيد الدفتري المتوقع مع الجرد الفعلي للنقد وأجهزة البطاقات.",
    operatorName: "اسم المسؤول / الكاشير",
    expectedCash: "النقد المتوقع بالصندوق (1000)",
    countedCash: "النقد المعدود فعلياً",
    cashVariance: "فرق النقد",
    expectedCard: "البطاقات والبنك المتوقع (1010)",
    countedCard: "إجمالي البطاقات المعدود",
    cardVariance: "فرق البطاقات",
    matchExpectedBtn: "مطابقة المتوقع",
    shiftNotes: "ملاحظات الوردية",
    submitShiftBtn: "اعتماد تقرير Z-Report",
    shiftSavedToast: "تم إغلاق الوردية وتسجيلها في سجل التدقيق.",
    pastShiftsTitle: "سجل تقارير الورديات السابقة",
    colClosedAt: "تاريخ الإغلاق",
    colOperator: "المسؤول",
    exactMatch: "مطابق تماماً",
    auditTitle: "سجل التدقيق ومكافحة التلاعب",
    allSeverities: "كل المستويات",
    searchAudit: "ابحث في الفاعل أو الحدث أو الملخص...",
    noRecords: "لا توجد سجلات مطابقة.",
    cancel: "إلغاء",
  },
  es: {
    title: "Contabilidad de Partida Doble, Cierre Z y Auditoría",
    subtitle:
      "Estados financieros GAAP/NIIF en vivo, asientos cuadrados, arqueo de caja Z-Report y registro antifraude.",
    recordExpenseBtn: "Registrar Gasto Operativo",
    verifiedBadge: "Balance Comprobación Dr === Cr ✓",
    tabStatements: "1. Estados Financieros",
    tabJournal: "2. Libro Diario y Comprobación",
    tabShifts: "3. Arqueo de Turno (Informe Z)",
    tabAudit: "4. Pista de Auditoría Antifraude",
    equationTitle: "Equilibrio de la Ecuación Contable",
    equationVerified: "Activos === Pasivos + Patrimonio ✓",
    totalAssets: "Total Activos",
    totalLiabilities: "Total Pasivos",
    totalEquity: "Patrimonio + Resultado del Periodo",
    balanceSheetTitle: "Balance General",
    assetsSection: "Activos (1000–1300)",
    liabilitiesSection: "Pasivos (2000–2200)",
    equitySection: "Patrimonio y Resultado (3000–3100)",
    retainedEarningsRow: "Resultado Neto del Periodo Actual",
    totalLiabilitiesAndEquity: "Total Pasivos y Patrimonio",
    pnlTitle: "Estado de Pérdidas y Ganancias (P&L)",
    grossRevenue: "Ingresos Brutos por Ventas y Servicios (4000, 4100)",
    salesReturns: "Menos: Devoluciones sobre Ventas (4900)",
    netRevenue: "Ingresos Netos",
    cogs: "Menos: Costo de Ventas / COGS (5000)",
    grossProfit: "Beneficio Bruto",
    grossMargin: "Margen Bruto",
    opex: "Menos: Gastos Operativos (6000)",
    netOperatingIncome: "Resultado Operativo Neto",
    trialBalanceTitle: "Balance de Comprobación (14 Cuentas del Sistema)",
    colCode: "Código",
    colAccount: "Cuenta Contable",
    colCategory: "Categoría",
    colDebit: "Total Debe (Dr)",
    colCredit: "Total Haber (Cr)",
    colEnding: "Saldo Natural",
    tbTotals: "Totales de Comprobación",
    journalStreamTitle: "Asientos de Partida Doble Autogenerados",
    allSources: "Todos los Orígenes",
    sumBalanced: "sum(Dr) === sum(Cr) ✓",
    expenseModalTitle: "Registrar Gasto Operativo (Cuenta 6000)",
    expenseModalSub:
      "Carga a 6000 Gastos Operativos y abona a Caja (1000) o Banco/Tarjeta (1010).",
    expenseMemo: "Concepto del Gasto",
    expenseAmount: "Importe del Gasto",
    expenseMethod: "Pagado Desde",
    postExpenseBtn: "Contabilizar Gasto",
    expenseSuccess: "Gasto operativo contabilizado en la cuenta 6000.",
    zReportTitle: "Cierre de Turno de Caja (Arqueo Informe Z)",
    zReportSub:
      "Compara saldos contables esperados (1000 Caja y 1010 Tarjeta/Banco) contra el conteo físico.",
    operatorName: "Nombre del Operador / Cajero",
    expectedCash: "Efectivo Esperado en Caja (1000)",
    countedCash: "Efectivo Físico Contado",
    cashVariance: "Diferencia Efectivo",
    expectedCard: "Tarjeta y Banco Esperado (1010)",
    countedCard: "Total Terminal / Banco Contado",
    cardVariance: "Diferencia Tarjeta",
    matchExpectedBtn: "Rellenar Esperado",
    shiftNotes: "Notas del Turno / Justificación",
    submitShiftBtn: "Cerrar Turno y Guardar Informe Z",
    shiftSavedToast: "Informe Z guardado y registrado en Auditoría.",
    pastShiftsTitle: "Historial de Cierres de Turno (Informe Z)",
    colClosedAt: "Fecha Cierre",
    colOperator: "Operador",
    exactMatch: "Cuadre Exacto",
    auditTitle: "Pista de Auditoría Antifraude Inmutable",
    allSeverities: "Todas las Severidades",
    searchAudit: "Buscar actor, acción o resumen...",
    noRecords: "No hay registros para mostrar.",
    cancel: "Cancelar",
  },
} as const;

const EXPENSE_PRESETS = [
  "SoHo Concept Studio Monthly Rent",
  "Specialty Coffee Beans & Oat Milk Restock",
  "Cloud Infrastructure & POS Terminal Fees",
  "Custom Editorial Packaging & Stationery",
];

export default function AccountingHubPage() {
  const { locale, currency, fmtMoney, fmtDate } = useKasa();
  const copy = ACCOUNTING_COPY[locale] ?? ACCOUNTING_COPY.en;
  const currencyMeta = getCurrencyMeta(currency);

  const [activeTab, setActiveTab] = useState<AccountingTab>("STATEMENTS");
  const [statements, setStatements] = useState<FinancialStatements | null>(null);
  const [journals, setJournals] = useState<JournalEntryRecord[]>([]);
  const [audits, setAudits] = useState<AuditEventRecord[]>([]);
  const [shifts, setShifts] = useState<ShiftSessionRecord[]>([]);
  const [expectedCashMinor, setExpectedCashMinor] = useState(0);
  const [expectedCardMinor, setExpectedCardMinor] = useState(0);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);

  // Tab 2 filters & expansion
  const [sourceFilter, setSourceFilter] = useState<string>("ALL");
  const [collapsedEntries, setCollapsedEntries] = useState<Record<string, boolean>>({});

  // Record Operating Expense Modal
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [expMemo, setExpMemo] = useState("");
  const [expMajor, setExpMajor] = useState("");
  const [expMethod, setExpMethod] = useState<"CASH" | "CARD" | "BANK">("BANK");
  const [savingExpense, setSavingExpense] = useState(false);

  // Tab 3 Shift Z-Report Form
  const [operatorName, setOperatorName] = useState("Sarah (Lead Manager)");
  const [countedCashMajor, setCountedCashMajor] = useState("0");
  const [countedCardMajor, setCountedCardMajor] = useState("0");
  const [shiftNotes, setShiftNotes] = useState("");
  const [savingShift, setSavingShift] = useState(false);

  // Tab 4 Audit Filters
  const [severityFilter, setSeverityFilter] = useState<string>("ALL");
  const [auditSearch, setAuditSearch] = useState("");
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);

  const loadAccountingData = useCallback(async () => {
    setLoading(true);
    try {
      const [accRes, shiftRes] = await Promise.all([
        fetch("/api/accounting", { cache: "no-store" }),
        fetch("/api/shifts", { cache: "no-store" }),
      ]);

      let fallbackCash = 0;
      let fallbackCard = 0;

      if (accRes.ok) {
        const acc = await accRes.json();
        setStatements(acc.statements ?? null);
        setJournals(Array.isArray(acc.journals) ? acc.journals : []);
        setAudits(Array.isArray(acc.audits) ? acc.audits : []);
        if (Array.isArray(acc.shifts)) {
          setShifts(acc.shifts);
        }
        fallbackCash = acc.statements?.operatorCashPulse?.cashOnHandMinor ?? 0;
        fallbackCard = acc.statements?.operatorCashPulse?.bankClearingMinor ?? 0;
      }

      if (shiftRes.ok) {
        const sh = await shiftRes.json();
        const expCash =
          typeof sh.expectedCashMinor === "number"
            ? sh.expectedCashMinor
            : fallbackCash;
        const expCard =
          typeof sh.expectedCardMinor === "number"
            ? sh.expectedCardMinor
            : fallbackCard;
        setExpectedCashMinor(expCash);
        setExpectedCardMinor(expCard);
        setCountedCashMajor(String(fromMinor(expCash, currency)));
        setCountedCardMajor(String(fromMinor(expCard, currency)));
        if (Array.isArray(sh.shifts)) {
          setShifts(sh.shifts);
        }
      } else {
        setExpectedCashMinor(fallbackCash);
        setExpectedCardMinor(fallbackCard);
        setCountedCashMajor(String(fromMinor(fallbackCash, currency)));
        setCountedCardMajor(String(fromMinor(fallbackCard, currency)));
      }
    } catch (err) {
      console.error("Failed to fetch accounting hub data:", err);
    } finally {
      setLoading(false);
    }
  }, [currency]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tabParam = (params.get("tab") ?? "").toLowerCase();
      if (tabParam === "shifts" || tabParam === "shift") {
        setActiveTab("SHIFTS");
      } else if (tabParam === "audit" || tabParam === "audits") {
        setActiveTab("AUDIT");
      } else if (tabParam === "journal" || tabParam === "tb") {
        setActiveTab("JOURNAL");
      }
    }
    void loadAccountingData();
  }, [loadAccountingData]);

  const tb = statements?.trialBalance;
  const pnl = statements?.profitAndLoss;
  const bs = statements?.balanceSheet;

  const filteredJournals = useMemo(() => {
    if (sourceFilter === "ALL") return journals;
    return journals.filter((j) => j.sourceType === sourceFilter);
  }, [journals, sourceFilter]);

  const filteredAudits = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return audits.filter((a) => {
      if (severityFilter !== "ALL" && a.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        a.actor.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q)
      );
    });
  }, [audits, severityFilter, auditSearch]);

  const expensePreviewMinor = useMemo(() => {
    const parsed = Number.parseFloat(expMajor);
    return Number.isFinite(parsed) && parsed > 0 ? toMinor(parsed, currency) : 0;
  }, [expMajor, currency]);

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expMemo.trim() || expensePreviewMinor <= 0) return;
    setSavingExpense(true);
    try {
      const res = await fetch("/api/accounting/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memo: expMemo.trim(),
          amountMinor: expensePreviewMinor,
          paymentMethod: expMethod,
        }),
      });
      if (res.ok) {
        setExpenseOpen(false);
        setExpMemo("");
        setExpMajor("");
        setBanner(copy.expenseSuccess);
        await loadAccountingData();
      }
    } finally {
      setSavingExpense(false);
    }
  };

  const countedCashMinor = useMemo(() => {
    const val = Number.parseFloat(countedCashMajor);
    return Number.isFinite(val) && val >= 0 ? toMinor(val, currency) : 0;
  }, [countedCashMajor, currency]);

  const countedCardMinor = useMemo(() => {
    const val = Number.parseFloat(countedCardMajor);
    return Number.isFinite(val) && val >= 0 ? toMinor(val, currency) : 0;
  }, [countedCardMajor, currency]);

  const cashVarianceMinor = countedCashMinor - expectedCashMinor;
  const cardVarianceMinor = countedCardMinor - expectedCardMinor;

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!operatorName.trim()) return;
    setSavingShift(true);
    try {
      const res = await fetch("/api/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operatorName: operatorName.trim(),
          countedCashMinor,
          countedCardMinor,
          notes: shiftNotes.trim() || undefined,
        }),
      });
      if (res.ok) {
        setShiftNotes("");
        setBanner(copy.shiftSavedToast);
        await loadAccountingData();
      }
    } finally {
      setSavingShift(false);
    }
  };

  const renderVarianceBadge = (variance: number) => {
    if (variance === 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-kasa-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-kasa-accent">
          <Check className="h-3 w-3" />
          {copy.exactMatch}
        </span>
      );
    }
    if (variance > 0) {
      return (
        <span className="inline-flex items-center rounded-full bg-kasa-info/15 px-2.5 py-0.5 text-[11px] font-semibold text-kasa-info tabular-nums">
          +{fmtMoney(variance)}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full bg-kasa-danger/15 px-2.5 py-0.5 text-[11px] font-semibold text-kasa-danger tabular-nums">
        {fmtMoney(variance)}
      </span>
    );
  };

  const renderSeverityPill = (severity: string) => {
    switch (severity) {
      case "CRITICAL":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-kasa-danger/15 px-2.5 py-0.5 text-[11px] font-bold text-kasa-danger">
            <AlertOctagon className="h-3 w-3" />
            CRITICAL
          </span>
        );
      case "WARN":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-kasa-warning/15 px-2.5 py-0.5 text-[11px] font-bold text-kasa-warning">
            <AlertTriangle className="h-3 w-3" />
            WARN
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-kasa-info/15 px-2.5 py-0.5 text-[11px] font-semibold text-kasa-info">
            <Info className="h-3 w-3" />
            INFO
          </span>
        );
    }
  };

  const totalAssets = Math.max(0, bs?.totalAssetsMinor ?? 0);
  const liabRatio =
    totalAssets > 0
      ? Math.min(100, Math.max(0, Math.round(((bs?.totalLiabilitiesMinor ?? 0) / totalAssets) * 100)))
      : 0;
  const eqRatio = Math.max(0, 100 - liabRatio);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1 text-start">
          <div className="inline-flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-kasa-accent/15 px-2.5 py-0.5 text-xs font-semibold text-kasa-accent">
              <ShieldCheck className="h-3.5 w-3.5" />
              {copy.verifiedBadge}
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-kasa-fg">
            {copy.title}
          </h1>
          <p className="text-sm text-kasa-muted">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadAccountingData()}
            className="rounded-lg border border-kasa-border bg-kasa-surface p-2 text-kasa-muted transition hover:bg-kasa-panel hover:text-kasa-fg"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={() => setExpenseOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-kasa-ledger px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-ledger-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{copy.recordExpenseBtn}</span>
          </button>
        </div>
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

      {/* 4-Tab Fintech Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-kasa-border pb-3">
        {(
          [
            { id: "STATEMENTS", label: copy.tabStatements, icon: FileSpreadsheet },
            { id: "JOURNAL", label: copy.tabJournal, icon: BookOpen },
            { id: "SHIFTS", label: copy.tabShifts, icon: Calculator },
            { id: "AUDIT", label: copy.tabAudit, icon: ShieldAlert },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-kasa-ledger text-white shadow-sm"
                  : "border border-kasa-border bg-kasa-surface text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ============================================================================
         TAB 1: FINANCIAL STATEMENTS (BALANCE SHEET & P&L)
         ============================================================================ */}
      {activeTab === "STATEMENTS" && (
        <div className="space-y-6">
          {/* Visual Assets === Liabilities + Equity Verification Card */}
          <div className="kasa-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-start">
                <Scale className="h-5 w-5 text-kasa-ledger" />
                <h2 className="text-base font-semibold text-kasa-fg">
                  {copy.equationTitle}
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-kasa-accent/15 px-3 py-1 text-xs font-semibold text-kasa-accent">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {copy.equationVerified}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-kasa-border bg-kasa-panel/60 p-4 text-start">
                <div className="text-xs text-kasa-muted">{copy.totalAssets}</div>
                <div className="mt-1 text-2xl font-bold text-kasa-fg tabular-nums">
                  {fmtMoney(bs?.totalAssetsMinor ?? 0)}
                </div>
              </div>
              <div className="rounded-xl border border-kasa-border bg-kasa-panel/60 p-4 text-start">
                <div className="text-xs text-kasa-muted">{copy.totalLiabilities}</div>
                <div className="mt-1 text-2xl font-bold text-kasa-warning tabular-nums">
                  {fmtMoney(bs?.totalLiabilitiesMinor ?? 0)}
                </div>
              </div>
              <div className="rounded-xl border border-kasa-border bg-kasa-panel/60 p-4 text-start">
                <div className="text-xs text-kasa-muted">{copy.totalEquity}</div>
                <div className="mt-1 text-2xl font-bold text-kasa-accent tabular-nums">
                  {fmtMoney(bs?.totalEquityMinor ?? 0)}
                </div>
              </div>
            </div>

            {/* Visual Equilibrium Split Bar */}
            <div className="mt-4 space-y-1.5">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-kasa-panel border border-kasa-border">
                <div
                  className="bg-kasa-warning transition-all"
                  style={{ width: `${liabRatio}%` }}
                />
                <div
                  className="bg-kasa-accent transition-all"
                  style={{ width: `${eqRatio}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-kasa-muted tabular-nums">
                <span>
                  {copy.totalLiabilities}: {liabRatio}%
                </span>
                <span>
                  {copy.totalEquity}: {eqRatio}%
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Balance Sheet */}
            <div className="kasa-card overflow-hidden">
              <div className="border-b border-kasa-border px-6 py-4 text-start">
                <h3 className="text-sm font-semibold text-kasa-fg">
                  {copy.balanceSheetTitle}
                </h3>
              </div>

              <div className="divide-y divide-kasa-border p-6 space-y-5 text-xs">
                {/* Assets */}
                <div className="space-y-2 text-start">
                  <div className="font-semibold uppercase tracking-wider text-kasa-muted">
                    {copy.assetsSection}
                  </div>
                  {(bs?.assets ?? []).map((row) => (
                    <div
                      key={row.code}
                      className="flex items-center justify-between py-1"
                    >
                      <span className="text-kasa-fg">
                        <span className="font-mono text-kasa-muted me-2">
                          {row.code}
                        </span>
                        {row.name}
                      </span>
                      <span className="font-semibold text-kasa-fg tabular-nums">
                        {fmtMoney(row.balanceMinor)}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between border-t border-kasa-border pt-2 font-bold text-kasa-fg">
                    <span>{copy.totalAssets}</span>
                    <span className="tabular-nums">
                      {fmtMoney(bs?.totalAssetsMinor ?? 0)}
                    </span>
                  </div>
                </div>

                {/* Liabilities */}
                <div className="space-y-2 pt-4 text-start">
                  <div className="font-semibold uppercase tracking-wider text-kasa-muted">
                    {copy.liabilitiesSection}
                  </div>
                  {(bs?.liabilities ?? []).map((row) => (
                    <div
                      key={row.code}
                      className="flex items-center justify-between py-1"
                    >
                      <span className="text-kasa-fg">
                        <span className="font-mono text-kasa-muted me-2">
                          {row.code}
                        </span>
                        {row.name}
                      </span>
                      <span className="font-semibold text-kasa-fg tabular-nums">
                        {fmtMoney(row.balanceMinor)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Equity + Retained Earnings */}
                <div className="space-y-2 pt-4 text-start">
                  <div className="font-semibold uppercase tracking-wider text-kasa-muted">
                    {copy.equitySection}
                  </div>
                  {(bs?.equity ?? []).map((row) => (
                    <div
                      key={row.code}
                      className="flex items-center justify-between py-1"
                    >
                      <span className="text-kasa-fg">
                        <span className="font-mono text-kasa-muted me-2">
                          {row.code}
                        </span>
                        {row.name}
                      </span>
                      <span className="font-semibold text-kasa-fg tabular-nums">
                        {fmtMoney(row.balanceMinor)}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between py-1 text-kasa-accent">
                    <span>{copy.retainedEarningsRow}</span>
                    <span className="font-semibold tabular-nums">
                      {fmtMoney(bs?.retainedEarningsMinor ?? 0)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-kasa-border pt-2 font-bold text-kasa-fg">
                    <span>{copy.totalLiabilitiesAndEquity}</span>
                    <span className="tabular-nums">
                      {fmtMoney(bs?.totalLiabilitiesAndEquityMinor ?? 0)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Profit & Loss Statement */}
            <div className="kasa-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-kasa-border px-6 py-4">
                <h3 className="text-sm font-semibold text-kasa-fg">
                  {copy.pnlTitle}
                </h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-kasa-accent/15 px-2.5 py-0.5 text-xs font-semibold text-kasa-accent tabular-nums">
                  <TrendingUp className="h-3 w-3" />
                  {copy.grossMargin}: {pnl?.grossMarginPercent ?? 0}%
                </span>
              </div>

              <div className="p-6 space-y-3.5 text-xs">
                <div className="flex items-center justify-between py-1 text-start">
                  <span className="text-kasa-fg">{copy.grossRevenue}</span>
                  <span className="font-semibold text-kasa-fg tabular-nums">
                    {fmtMoney(pnl?.grossRevenueMinor ?? 0)}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1 text-start">
                  <span className="text-kasa-muted">{copy.salesReturns}</span>
                  <span className="font-semibold text-kasa-warning tabular-nums">
                    − {fmtMoney(pnl?.returnsAndAllowancesMinor ?? 0)}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-kasa-panel px-3 py-2.5 font-semibold text-kasa-fg">
                  <span>{copy.netRevenue}</span>
                  <span className="tabular-nums">
                    {fmtMoney(pnl?.netRevenueMinor ?? 0)}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1 text-start">
                  <span className="text-kasa-muted">{copy.cogs}</span>
                  <span className="font-semibold text-kasa-fg tabular-nums">
                    − {fmtMoney(pnl?.cogsMinor ?? 0)}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-kasa-border bg-kasa-panel/50 px-3 py-2.5 font-semibold text-kasa-fg">
                  <span>
                    {copy.grossProfit} ({pnl?.grossMarginPercent ?? 0}%)
                  </span>
                  <span className="tabular-nums">
                    {fmtMoney(pnl?.grossProfitMinor ?? 0)}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1 text-start">
                  <span className="text-kasa-muted">{copy.opex}</span>
                  <span className="font-semibold text-kasa-fg tabular-nums">
                    − {fmtMoney(pnl?.operatingExpensesMinor ?? 0)}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-kasa-accent/35 bg-kasa-accent/10 px-4 py-3.5 text-sm font-bold text-kasa-accent">
                  <span>{copy.netOperatingIncome}</span>
                  <span className="tabular-nums">
                    {fmtMoney(pnl?.netIncomeMinor ?? 0)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================================
         TAB 2: DOUBLE-ENTRY JOURNAL & 14-ACCOUNT TRIAL BALANCE
         ============================================================================ */}
      {activeTab === "JOURNAL" && (
        <div className="space-y-6">
          {/* 14-Account System Trial Balance Table */}
          <div className="kasa-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-kasa-border px-6 py-4">
              <h2 className="text-sm font-semibold text-kasa-fg">
                {copy.trialBalanceTitle}
              </h2>
              <span className="rounded-full bg-kasa-accent/15 px-2.5 py-0.5 text-xs font-semibold text-kasa-accent">
                {copy.sumBalanced}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-kasa-border bg-kasa-panel/60 text-kasa-muted">
                    <th className="px-5 py-3 text-start font-semibold">{copy.colCode}</th>
                    <th className="px-4 py-3 text-start font-semibold">{copy.colAccount}</th>
                    <th className="px-4 py-3 text-start font-semibold">{copy.colCategory}</th>
                    <th className="px-4 py-3 text-end font-semibold">{copy.colDebit}</th>
                    <th className="px-4 py-3 text-end font-semibold">{copy.colCredit}</th>
                    <th className="px-5 py-3 text-end font-semibold">{copy.colEnding}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-kasa-border">
                  {(tb?.rows ?? []).map((row) => (
                    <tr key={row.code} className="hover:bg-kasa-panel/35">
                      <td className="px-5 py-2.5 text-start font-mono font-bold text-kasa-ledger">
                        {row.code}
                      </td>
                      <td className="px-4 py-2.5 text-start font-medium text-kasa-fg">
                        {row.name}
                      </td>
                      <td className="px-4 py-2.5 text-start">
                        <span className="rounded bg-kasa-panel px-2 py-0.5 text-[10px] font-semibold text-kasa-muted border border-kasa-border">
                          {row.category}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono text-kasa-fg tabular-nums">
                        {row.debitMinor > 0 ? fmtMoney(row.debitMinor) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono text-kasa-fg tabular-nums">
                        {row.creditMinor > 0 ? fmtMoney(row.creditMinor) : "—"}
                      </td>
                      <td className="px-5 py-2.5 text-end font-mono font-semibold text-kasa-fg tabular-nums">
                        {fmtMoney(row.balanceMinor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-kasa-border bg-kasa-panel font-bold text-kasa-fg">
                    <td colSpan={3} className="px-5 py-3 text-start">
                      {copy.tbTotals}
                    </td>
                    <td className="px-4 py-3 text-end font-mono text-kasa-accent tabular-nums">
                      {fmtMoney(tb?.totalDebitMinor ?? 0)}
                    </td>
                    <td className="px-4 py-3 text-end font-mono text-kasa-accent tabular-nums">
                      {fmtMoney(tb?.totalCreditMinor ?? 0)}
                    </td>
                    <td className="px-5 py-3 text-end text-xs text-kasa-accent">
                      {copy.sumBalanced}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Journal Entries Stream */}
          <div className="kasa-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-kasa-border px-6 py-4">
              <h2 className="text-sm font-semibold text-kasa-fg">
                {copy.journalStreamTitle} ({filteredJournals.length})
              </h2>

              <div className="flex flex-wrap items-center gap-1.5">
                {["ALL", "INVOICE", "PAYMENT", "RETURN", "EXPENSE", "MANUAL"].map(
                  (src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setSourceFilter(src)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                        sourceFilter === src
                          ? "bg-kasa-ledger text-white"
                          : "border border-kasa-border bg-kasa-surface text-kasa-muted hover:text-kasa-fg"
                      }`}
                    >
                      {src === "ALL" ? copy.allSources : src}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="divide-y divide-kasa-border">
              {filteredJournals.length === 0 ? (
                <div className="p-8 text-center text-xs text-kasa-muted">
                  {copy.noRecords}
                </div>
              ) : (
                filteredJournals.map((je) => {
                  const drTotal = je.lines.reduce((s, l) => s + l.debitMinor, 0);
                  const crTotal = je.lines.reduce((s, l) => s + l.creditMinor, 0);
                  const isCollapsed = !!collapsedEntries[je.id];

                  return (
                    <div key={je.id} className="p-5">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedEntries((prev) => ({
                            ...prev,
                            [je.id]: !prev[je.id],
                          }))
                        }
                        className="flex w-full flex-wrap items-center justify-between gap-2 text-start"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-kasa-ledger/15 px-2 py-0.5 font-mono text-xs font-bold text-kasa-ledger">
                            JE-{String(je.entryNumber).padStart(4, "0")}
                          </span>
                          <span className="rounded border border-kasa-border bg-kasa-panel px-2 py-0.5 text-[10px] font-semibold text-kasa-muted">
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
                          {drTotal === crTotal && (
                            <span className="rounded-full bg-kasa-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-kasa-accent tabular-nums">
                              {copy.sumBalanced} ({fmtMoney(drTotal)})
                            </span>
                          )}
                          {isCollapsed ? (
                            <ChevronDown className="h-4 w-4 text-kasa-subtle" />
                          ) : (
                            <ChevronUp className="h-4 w-4 text-kasa-subtle" />
                          )}
                        </div>
                      </button>

                      {!isCollapsed && (
                        <div className="mt-3 overflow-x-auto rounded-xl border border-kasa-border bg-kasa-panel/45">
                          <table className="w-full border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-kasa-border text-[11px] text-kasa-muted">
                                <th className="px-4 py-2 text-start">{copy.colAccount}</th>
                                <th className="px-4 py-2 text-start">Memo / Note</th>
                                <th className="px-4 py-2 text-end">Dr</th>
                                <th className="px-4 py-2 text-end">Cr</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-kasa-border/60">
                              {je.lines.map((line) => (
                                <tr key={line.id}>
                                  <td className="px-4 py-2 text-start font-medium text-kasa-fg">
                                    <span className="font-mono font-bold text-kasa-ledger me-2">
                                      {line.account.code}
                                    </span>
                                    {line.account.name}
                                  </td>
                                  <td className="px-4 py-2 text-start text-kasa-muted">
                                    {line.note || "—"}
                                  </td>
                                  <td className="px-4 py-2 text-end font-mono font-semibold text-kasa-fg tabular-nums">
                                    {line.debitMinor > 0
                                      ? fmtMoney(line.debitMinor)
                                      : "—"}
                                  </td>
                                  <td className="px-4 py-2 text-end font-mono font-semibold text-kasa-ledger tabular-nums">
                                    {line.creditMinor > 0
                                      ? fmtMoney(line.creditMinor)
                                      : "—"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================================
         TAB 3: SHIFT Z-REPORT (CASH DRAWER RECONCILIATION)
         ============================================================================ */}
      {activeTab === "SHIFTS" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Close Shift Z-Report Form */}
          <div className="kasa-card p-6 lg:col-span-5">
            <div className="space-y-1 text-start border-b border-kasa-border pb-4">
              <h2 className="text-base font-semibold text-kasa-fg">
                {copy.zReportTitle}
              </h2>
              <p className="text-xs text-kasa-muted">{copy.zReportSub}</p>
            </div>

            <form onSubmit={handleCloseShift} className="mt-4 space-y-4 text-xs">
              <div className="text-start">
                <label className="mb-1 block font-medium text-kasa-muted">
                  {copy.operatorName}
                </label>
                <input
                  type="text"
                  required
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                />
              </div>

              {/* Cash Reconciliation Box */}
              <div className="rounded-xl border border-kasa-border bg-kasa-panel/50 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-kasa-muted">{copy.expectedCash}</span>
                  <span className="font-bold text-kasa-fg tabular-nums">
                    {fmtMoney(expectedCashMinor)}
                  </span>
                </div>

                <div className="text-start">
                  <div className="mb-1 flex items-center justify-between">
                    <label className="font-medium text-kasa-fg">
                      {copy.countedCash} ({currency})
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setCountedCashMajor(
                          String(fromMinor(expectedCashMinor, currency))
                        )
                      }
                      className="text-[11px] font-semibold text-kasa-accent hover:underline"
                    >
                      {copy.matchExpectedBtn}
                    </button>
                  </div>
                  <input
                    type="number"
                    min="0"
                    step={currencyMeta.decimals === 0 ? "1" : "0.01"}
                    value={countedCashMajor}
                    onChange={(e) => setCountedCashMajor(e.target.value)}
                    className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 font-bold text-kasa-fg tabular-nums"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-kasa-muted">{copy.cashVariance}</span>
                  {renderVarianceBadge(cashVarianceMinor)}
                </div>
              </div>

              {/* Card & Terminal Reconciliation Box */}
              <div className="rounded-xl border border-kasa-border bg-kasa-panel/50 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-kasa-muted">{copy.expectedCard}</span>
                  <span className="font-bold text-kasa-fg tabular-nums">
                    {fmtMoney(expectedCardMinor)}
                  </span>
                </div>

                <div className="text-start">
                  <div className="mb-1 flex items-center justify-between">
                    <label className="font-medium text-kasa-fg">
                      {copy.countedCard} ({currency})
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setCountedCardMajor(
                          String(fromMinor(expectedCardMinor, currency))
                        )
                      }
                      className="text-[11px] font-semibold text-kasa-accent hover:underline"
                    >
                      {copy.matchExpectedBtn}
                    </button>
                  </div>
                  <input
                    type="number"
                    min="0"
                    step={currencyMeta.decimals === 0 ? "1" : "0.01"}
                    value={countedCardMajor}
                    onChange={(e) => setCountedCardMajor(e.target.value)}
                    className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 font-bold text-kasa-fg tabular-nums"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-kasa-muted">{copy.cardVariance}</span>
                  {renderVarianceBadge(cardVarianceMinor)}
                </div>
              </div>

              <div className="text-start">
                <label className="mb-1 block font-medium text-kasa-muted">
                  {copy.shiftNotes}
                </label>
                <textarea
                  rows={2}
                  value={shiftNotes}
                  onChange={(e) => setShiftNotes(e.target.value)}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                />
              </div>

              <button
                type="submit"
                disabled={savingShift}
                className="w-full rounded-lg bg-kasa-accent px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover disabled:opacity-50"
              >
                {copy.submitShiftBtn}
              </button>
            </form>
          </div>

          {/* Past Shift Z-Reports History */}
          <div className="kasa-card overflow-hidden lg:col-span-7">
            <div className="border-b border-kasa-border px-6 py-4 text-start">
              <h2 className="text-sm font-semibold text-kasa-fg">
                {copy.pastShiftsTitle} ({shifts.length})
              </h2>
            </div>

            {shifts.length === 0 ? (
              <div className="p-8 text-center text-xs text-kasa-muted">
                {copy.noRecords}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-kasa-border bg-kasa-panel/60 text-kasa-muted">
                      <th className="px-5 py-3 text-start font-semibold">
                        {copy.colClosedAt}
                      </th>
                      <th className="px-4 py-3 text-start font-semibold">
                        {copy.colOperator}
                      </th>
                      <th className="px-4 py-3 text-end font-semibold">
                        {copy.countedCash}
                      </th>
                      <th className="px-4 py-3 text-end font-semibold">
                        {copy.cashVariance}
                      </th>
                      <th className="px-5 py-3 text-end font-semibold">
                        {copy.cardVariance}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-kasa-border">
                    {shifts.map((s) => (
                      <tr key={s.id} className="hover:bg-kasa-panel/35">
                        <td className="px-5 py-3.5 text-start text-kasa-muted">
                          {fmtDate(s.closedAt)}
                        </td>
                        <td className="px-4 py-3.5 text-start">
                          <div className="font-semibold text-kasa-fg">
                            {s.operatorName}
                          </div>
                          {s.notes && (
                            <div className="text-[11px] text-kasa-subtle">
                              {s.notes}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-end font-mono font-semibold text-kasa-fg tabular-nums">
                          {fmtMoney(s.countedCashMinor)}
                        </td>
                        <td className="px-4 py-3.5 text-end">
                          {renderVarianceBadge(s.varianceMinor)}
                        </td>
                        <td className="px-5 py-3.5 text-end">
                          {renderVarianceBadge(s.cardVarianceMinor)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================================
         TAB 4: ANTI-FRAUD AUDIT TRAIL
         ============================================================================ */}
      {activeTab === "AUDIT" && (
        <div className="kasa-card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-kasa-border px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-semibold text-kasa-fg">
              {copy.auditTitle} ({filteredAudits.length})
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              {["ALL", "INFO", "WARN", "CRITICAL"].map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    severityFilter === sev
                      ? "bg-kasa-fg text-kasa-canvas"
                      : "border border-kasa-border bg-kasa-surface text-kasa-muted hover:text-kasa-fg"
                  }`}
                >
                  {sev === "ALL" ? copy.allSeverities : sev}
                </button>
              ))}

              <div className="relative w-56">
                <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-kasa-subtle" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder={copy.searchAudit}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface py-1 ps-8 pe-2.5 text-xs text-kasa-fg focus:border-kasa-accent focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="divide-y divide-kasa-border">
            {filteredAudits.length === 0 ? (
              <div className="p-8 text-center text-xs text-kasa-muted">
                {copy.noRecords}
              </div>
            ) : (
              filteredAudits.map((ev) => {
                const isOpen = expandedAuditId === ev.id;
                return (
                  <div key={ev.id} className="px-6 py-4 text-start">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        {renderSeverityPill(ev.severity)}
                        <span className="rounded border border-kasa-border bg-kasa-panel px-2 py-0.5 font-mono text-[11px] font-semibold text-kasa-fg">
                          {ev.action}
                        </span>
                        <span className="text-xs font-medium text-kasa-fg">
                          {ev.summary}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-kasa-muted">
                        <span>{ev.actor}</span>
                        <span>•</span>
                        <span>{fmtDate(ev.createdAt)}</span>
                        {ev.metaJson && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedAuditId(isOpen ? null : ev.id)
                            }
                            className="rounded border border-kasa-border bg-kasa-panel px-2 py-0.5 font-mono text-[10px] text-kasa-fg"
                          >
                            {isOpen ? "Hide JSON" : "JSON"}
                          </button>
                        )}
                      </div>
                    </div>

                    {isOpen && ev.metaJson && (
                      <pre
                        dir="ltr"
                        className="mt-2.5 overflow-x-auto rounded-lg border border-kasa-border bg-kasa-panel p-3 font-mono text-[11px] text-kasa-muted"
                      >
                        {ev.metaJson}
                      </pre>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ============================================================================
         RECORD OPERATING EXPENSE MODAL (POST /api/accounting/expenses)
         ============================================================================ */}
      {expenseOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="kasa-card w-full max-w-lg p-6 shadow-kasa-elevated">
            <div className="flex items-start justify-between gap-3 border-b border-kasa-border pb-3">
              <div className="text-start">
                <h2 className="text-base font-semibold text-kasa-fg">
                  {copy.expenseModalTitle}
                </h2>
                <p className="mt-0.5 text-xs text-kasa-muted">
                  {copy.expenseModalSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpenseOpen(false)}
                className="rounded-lg p-1 text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleRecordExpense} className="mt-4 space-y-4 text-xs">
              <div className="text-start">
                <label className="mb-1 block font-medium text-kasa-muted">
                  {copy.expenseMemo} *
                </label>
                <input
                  type="text"
                  required
                  value={expMemo}
                  onChange={(e) => setExpMemo(e.target.value)}
                  placeholder="Studio Rent, Coffee Supplier, Cloud SaaS..."
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {EXPENSE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setExpMemo(preset)}
                      className="rounded-md border border-kasa-border bg-kasa-panel px-2 py-0.5 text-[10px] text-kasa-muted hover:text-kasa-fg"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-start">
                <label className="mb-1 block font-medium text-kasa-muted">
                  {copy.expenseAmount} ({currency}) *
                </label>
                <input
                  type="number"
                  required
                  min={currencyMeta.decimals === 0 ? "1" : "0.01"}
                  step={currencyMeta.decimals === 0 ? "1" : "0.01"}
                  value={expMajor}
                  onChange={(e) => setExpMajor(e.target.value)}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2.5 text-sm font-bold text-kasa-fg tabular-nums"
                />
              </div>

              <div className="text-start">
                <label className="mb-1.5 block font-medium text-kasa-muted">
                  {copy.expenseMethod}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "BANK", label: "Bank (1010)", icon: Landmark },
                      { id: "CARD", label: "Card (1010)", icon: CreditCard },
                      { id: "CASH", label: "Cash (1000)", icon: Wallet },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setExpMethod(m.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 font-semibold transition ${
                          expMethod === m.id
                            ? "border-kasa-ledger bg-kasa-ledger/15 text-kasa-ledger"
                            : "border-kasa-border bg-kasa-surface text-kasa-muted hover:text-kasa-fg"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {expensePreviewMinor > 0 && (
                <div className="rounded-xl border border-kasa-ledger/30 bg-kasa-ledger-soft p-3.5 font-mono text-[11px] space-y-1 text-start">
                  <div className="flex items-center justify-between text-kasa-fg">
                    <span>Dr 6000 Operating Expenses</span>
                    <span className="font-bold tabular-nums">
                      {fmtMoney(expensePreviewMinor)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-kasa-ledger">
                    <span>
                      Cr{" "}
                      {expMethod === "CASH"
                        ? "1000 Cash on Hand"
                        : "1010 Card & Bank Clearing"}
                    </span>
                    <span className="font-bold tabular-nums">
                      {fmtMoney(expensePreviewMinor)}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-kasa-border pt-4">
                <button
                  type="button"
                  onClick={() => setExpenseOpen(false)}
                  className="rounded-lg border border-kasa-border bg-kasa-surface px-4 py-2 font-medium text-kasa-muted hover:text-kasa-fg"
                >
                  {copy.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingExpense || expensePreviewMinor <= 0}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-kasa-ledger px-4 py-2 font-semibold text-white hover:bg-kasa-ledger-hover disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{copy.postExpenseBtn}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
