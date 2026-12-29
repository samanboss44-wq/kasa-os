"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownUp,
  Check,
  Package,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useKasa } from "@/components/KasaProvider";
import { formatDate, type LocaleCode } from "@/lib/i18n";
import { formatMoney, fromMinor, getCurrencyMeta, toMinor } from "@/lib/money";

type OutflowKind = "PURCHASE" | "EXPENSE" | "PARTNER_DRAW";
type PaymentMethod = "CASH" | "BANK" | "CREDIT";
type ActiveTab = "ALL" | "PURCHASE" | "EXPENSE" | "PARTNER_DRAW";
type DatePreset = "TODAY" | "WEEK" | "MONTH" | "ALL" | "CUSTOM";
type PurchaseSubView = "ITEMS" | "BILLS";
type ItemSortKey = "SPEND" | "UNITS" | "NEWEST";
type OutflowSortKey = "NEWEST" | "HIGHEST";

interface PartnerRecord {
  id: string;
  name: string;
  roleTitle?: string | null;
}

interface ContactRecord {
  id: string;
  name: string;
  type?: "CUSTOMER" | "VENDOR" | string;
}

interface CatalogItemRecord {
  id: string;
  type: "PRODUCT" | "SERVICE" | string;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  unit?: string;
  costMinor: number;
  priceMinor: number;
  stockQty: number;
}

interface OutflowRecord {
  id: string;
  kind: OutflowKind;
  category?: string | null;
  title: string;
  amountMinor: number;
  paidMinor: number;
  currency: string;
  paymentMethod: PaymentMethod;
  partnerId?: string | null;
  partner?: { id: string; name: string } | null;
  contact?: { id: string; name: string } | null;
  occurredAt: string;
  notes?: string | null;
  linesJson?: string | null;
}

interface OutflowTotals {
  allMinor: number;
  purchasesMinor: number;
  expensesMinor: number;
  drawsMinor: number;
  purchasedUnits: number;
}

interface PartnerStat {
  partnerId: string;
  name: string;
  roleTitle?: string | null;
  totalDrawnMinor: number;
  drawCount: number;
  lastDrawAt?: string | null;
}

interface ItemStat {
  itemId: string;
  title: string;
  totalQty: number;
  totalSpentMinor: number;
  avgUnitCostMinor: number;
  currentStockQty: number;
  lastPurchasedAt?: string | null;
}

interface CategoryStat {
  category: string;
  totalMinor: number;
  count: number;
}

interface DraftPurchaseLine {
  itemId: string;
  name: string;
  qty: string;
  unitCostMajor: string;
}

interface OutflowsCopy {
  title: string;
  presetToday: string;
  presetWeek: string;
  presetMonth: string;
  presetAll: string;
  presetCustom: string;
  from: string;
  to: string;
  btnBuyStock: string;
  btnExpense: string;
  btnDraw: string;
  tabAll: string;
  tabPurchases: string;
  tabExpenses: string;
  tabDraws: string;
  subItems: string;
  subBills: string;
  search: string;
  sortNewest: string;
  sortHighest: string;
  sortSpend: string;
  sortUnits: string;
  colTitle: string;
  colType: string;
  colCategory: string;
  colPartner: string;
  colVendor: string;
  colMethod: string;
  colLedger: string;
  colDate: string;
  colAmount: string;
  colItem: string;
  colPurchasedQty: string;
  colTotalSpent: string;
  colAvgCost: string;
  colInStock: string;
  methodCash: string;
  methodBank: string;
  methodCredit: string;
  kindPurchase: string;
  kindExpense: string;
  kindDraw: string;
  addPartner: string;
  partnerName: string;
  partnerRole: string;
  addCategory: string;
  categoryName: string;
  modalBuyStock: string;
  modalExpense: string;
  modalDraw: string;
  pickProducts: string;
  qty: string;
  unitCost: string;
  total: string;
  onCreditToggle: string;
  vendor: string;
  noVendor: string;
  paidNow: string;
  dueBalance: string;
  amount: string;
  noteTitle: string;
  notes: string;
  save: string;
  cancel: string;
  empty: string;
  catLabels: Record<string, string>;
}

const OUTFLOWS_COPY: Record<LocaleCode, OutflowsCopy> = {
  en: {
    title: "Outflows",
    presetToday: "Today",
    presetWeek: "Week",
    presetMonth: "Month",
    presetAll: "All",
    presetCustom: "Custom",
    from: "From",
    to: "To",
    btnBuyStock: "+ Buy Stock",
    btnExpense: "+ Expense",
    btnDraw: "+ Draw",
    tabAll: "All",
    tabPurchases: "Stock Purchases",
    tabExpenses: "Expenses",
    tabDraws: "Partner Draws",
    subItems: "Items",
    subBills: "Bills",
    search: "Search...",
    sortNewest: "Newest",
    sortHighest: "Highest Spend",
    sortSpend: "Highest Spend",
    sortUnits: "Most Units",
    colTitle: "Title",
    colType: "Type",
    colCategory: "Category",
    colPartner: "Partner",
    colVendor: "Vendor",
    colMethod: "Method",
    colLedger: "Journal",
    colDate: "Date",
    colAmount: "Amount",
    colItem: "Item",
    colPurchasedQty: "Purchased Qty",
    colTotalSpent: "Total Spent",
    colAvgCost: "Avg Cost",
    colInStock: "In Stock",
    methodCash: "Cash",
    methodBank: "Bank",
    methodCredit: "Credit",
    kindPurchase: "Stock",
    kindExpense: "Expense",
    kindDraw: "Draw",
    addPartner: "+ Partner",
    partnerName: "Name",
    partnerRole: "Role",
    addCategory: "+ Category",
    categoryName: "Category",
    modalBuyStock: "Buy Stock",
    modalExpense: "Expense",
    modalDraw: "Partner Draw",
    pickProducts: "Search product...",
    qty: "Qty",
    unitCost: "Unit Cost",
    total: "Total",
    onCreditToggle: "On Credit / Vendor",
    vendor: "Vendor",
    noVendor: "None",
    paidNow: "Paid Now",
    dueBalance: "Due",
    amount: "Amount",
    noteTitle: "Title",
    notes: "Note",
    save: "Save",
    cancel: "Cancel",
    empty: "No records",
    catLabels: {
      Commission: "Commission",
      Rent: "Rent",
      Supplies: "Supplies",
      Utilities: "Utilities",
      Inventory: "Inventory",
    },
  },
  fa: {
    title: "هزینه‌ها",
    presetToday: "امروز",
    presetWeek: "هفته",
    presetMonth: "ماه",
    presetAll: "همه",
    presetCustom: "بازه",
    from: "از",
    to: "تا",
    btnBuyStock: "+ خرید کالا",
    btnExpense: "+ ثبت هزینه",
    btnDraw: "+ برداشت",
    tabAll: "همه",
    tabPurchases: "خرید کالا",
    tabExpenses: "هزینه‌ها",
    tabDraws: "برداشت شرکا",
    subItems: "کالاها",
    subBills: "فاکتورها",
    search: "جستجو...",
    sortNewest: "جدیدترین",
    sortHighest: "بیشترین مبلغ",
    sortSpend: "بیشترین خرید",
    sortUnits: "بیشترین تعداد",
    colTitle: "عنوان",
    colType: "نوع",
    colCategory: "دسته",
    colPartner: "شریک",
    colVendor: "تامین‌کننده",
    colMethod: "پرداخت",
    colLedger: "سند",
    colDate: "تاریخ",
    colAmount: "مبلغ",
    colItem: "کالا",
    colPurchasedQty: "تعداد خرید",
    colTotalSpent: "جمع خرید",
    colAvgCost: "میانگین خرید",
    colInStock: "موجودی",
    methodCash: "نقد",
    methodBank: "بانک",
    methodCredit: "نسیه",
    kindPurchase: "خرید کالا",
    kindExpense: "هزینه",
    kindDraw: "برداشت",
    addPartner: "+ شریک",
    partnerName: "نام شریک",
    partnerRole: "سمت",
    addCategory: "+ دسته",
    categoryName: "نام دسته",
    modalBuyStock: "خرید کالا",
    modalExpense: "ثبت هزینه",
    modalDraw: "برداشت شریک",
    pickProducts: "جستجوی کالا...",
    qty: "تعداد",
    unitCost: "فی خرید",
    total: "جمع کل",
    onCreditToggle: "خرید نسیه / تامین‌کننده",
    vendor: "تامین‌کننده",
    noVendor: "بدون انتخاب",
    paidNow: "پرداختی نقد/بانک",
    dueBalance: "مانده بدهی",
    amount: "مبلغ",
    noteTitle: "شرح کوتاه",
    notes: "یادداشت",
    save: "ثبت",
    cancel: "انصراف",
    empty: "موردی نیست",
    catLabels: {
      Commission: "پورسانت",
      Rent: "اجاره",
      Supplies: "ملزومات",
      Utilities: "قبوض",
      Inventory: "موجودی کالا",
    },
  },
  ar: {
    title: "المصروفات",
    presetToday: "اليوم",
    presetWeek: "الأسبوع",
    presetMonth: "الشهر",
    presetAll: "الكل",
    presetCustom: "مخصص",
    from: "من",
    to: "إلى",
    btnBuyStock: "+ شراء مخزون",
    btnExpense: "+ مصروف",
    btnDraw: "+ سحب",
    tabAll: "الكل",
    tabPurchases: "مشتريات المخزون",
    tabExpenses: "المصروفات",
    tabDraws: "مسحوبات الشركاء",
    subItems: "الأصناف",
    subBills: "الفواتير",
    search: "بحث...",
    sortNewest: "الأحدث",
    sortHighest: "الأعلى إنفاقاً",
    sortSpend: "الأعلى إنفاقاً",
    sortUnits: "الأكثر كمية",
    colTitle: "البيان",
    colType: "النوع",
    colCategory: "الفئة",
    colPartner: "الشريك",
    colVendor: "المورد",
    colMethod: "الدفع",
    colLedger: "القيد",
    colDate: "التاريخ",
    colAmount: "المبلغ",
    colItem: "الصنف",
    colPurchasedQty: "الكمية المشتراة",
    colTotalSpent: "إجمالي الشراء",
    colAvgCost: "متوسط التكلفة",
    colInStock: "بالمخزون",
    methodCash: "نقد",
    methodBank: "بنك",
    methodCredit: "آجل",
    kindPurchase: "مخزون",
    kindExpense: "مصروف",
    kindDraw: "سحب",
    addPartner: "+ شريك",
    partnerName: "الاسم",
    partnerRole: "الدور",
    addCategory: "+ فئة",
    categoryName: "الفئة",
    modalBuyStock: "شراء مخزون",
    modalExpense: "مصروف",
    modalDraw: "سحب شريك",
    pickProducts: "ابحث عن صنف...",
    qty: "الكمية",
    unitCost: "سعر التكلفة",
    total: "الإجمالي",
    onCreditToggle: "شراء آجل / مورد",
    vendor: "المورد",
    noVendor: "بدون",
    paidNow: "المدفوع الآن",
    dueBalance: "المتبقي",
    amount: "المبلغ",
    noteTitle: "البيان",
    notes: "ملاحظة",
    save: "حفظ",
    cancel: "إلغاء",
    empty: "لا توجد سجلات",
    catLabels: {
      Commission: "عمولات",
      Rent: "إيجار",
      Supplies: "مستلزمات",
      Utilities: "مرافق",
      Inventory: "مخزون",
    },
  },
  es: {
    title: "Gastos",
    presetToday: "Hoy",
    presetWeek: "Semana",
    presetMonth: "Mes",
    presetAll: "Todo",
    presetCustom: "Rango",
    from: "Desde",
    to: "Hasta",
    btnBuyStock: "+ Comprar Stock",
    btnExpense: "+ Gasto",
    btnDraw: "+ Retiro",
    tabAll: "Todo",
    tabPurchases: "Compras Stock",
    tabExpenses: "Gastos",
    tabDraws: "Retiros Socios",
    subItems: "Artículos",
    subBills: "Facturas",
    search: "Buscar...",
    sortNewest: "Recientes",
    sortHighest: "Mayor Gasto",
    sortSpend: "Mayor Gasto",
    sortUnits: "Más Unidades",
    colTitle: "Concepto",
    colType: "Tipo",
    colCategory: "Categoría",
    colPartner: "Socio",
    colVendor: "Proveedor",
    colMethod: "Método",
    colLedger: "Asiento",
    colDate: "Fecha",
    colAmount: "Importe",
    colItem: "Artículo",
    colPurchasedQty: "Cant. Comprada",
    colTotalSpent: "Total Gastado",
    colAvgCost: "Costo Prom.",
    colInStock: "En Stock",
    methodCash: "Efectivo",
    methodBank: "Banco",
    methodCredit: "Crédito",
    kindPurchase: "Stock",
    kindExpense: "Gasto",
    kindDraw: "Retiro",
    addPartner: "+ Socio",
    partnerName: "Nombre",
    partnerRole: "Rol",
    addCategory: "+ Categoría",
    categoryName: "Categoría",
    modalBuyStock: "Comprar Stock",
    modalExpense: "Gasto",
    modalDraw: "Retiro Socio",
    pickProducts: "Buscar producto...",
    qty: "Cant.",
    unitCost: "Costo Unit.",
    total: "Total",
    onCreditToggle: "A Crédito / Proveedor",
    vendor: "Proveedor",
    noVendor: "Ninguno",
    paidNow: "Pagado Hoy",
    dueBalance: "Pendiente",
    amount: "Importe",
    noteTitle: "Concepto",
    notes: "Nota",
    save: "Guardar",
    cancel: "Cancelar",
    empty: "Sin registros",
    catLabels: {
      Commission: "Comisiones",
      Rent: "Alquiler",
      Supplies: "Insumos",
      Utilities: "Servicios",
      Inventory: "Inventario",
    },
  },
};

const DEFAULT_EXPENSE_CATEGORIES = ["Commission", "Rent", "Supplies", "Utilities"];

function toLocalDateInputValue(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildDateRangeParams(
  preset: DatePreset,
  customFrom: string,
  customTo: string
): { from?: string; to?: string } {
  const now = new Date();
  if (preset === "ALL") {
    return {};
  }
  if (preset === "TODAY") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { from: start.toISOString(), to: end.toISOString() };
  }
  if (preset === "WEEK") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { from: start.toISOString(), to: end.toISOString() };
  }
  if (preset === "MONTH") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { from: start.toISOString(), to: end.toISOString() };
  }
  // CUSTOM
  const res: { from?: string; to?: string } = {};
  if (customFrom) {
    const [y, m, d] = customFrom.split("-").map(Number);
    if (y && m && d) {
      res.from = new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
    }
  }
  if (customTo) {
    const [y, m, d] = customTo.split("-").map(Number);
    if (y && m && d) {
      res.to = new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
    }
  }
  return res;
}

function getDoubleEntryBadgeText(row: OutflowRecord): string {
  if (row.kind === "PURCHASE") {
    const paid = row.paidMinor ?? 0;
    const total = row.amountMinor ?? 0;
    if (paid <= 0 || row.paymentMethod === "CREDIT") {
      return "Dr 1300 / Cr 2000";
    }
    const assetCr = row.paymentMethod === "BANK" ? "1010" : "1000";
    if (paid < total) {
      return `Dr 1300 / Cr ${assetCr}·2000`;
    }
    return `Dr 1300 / Cr ${assetCr}`;
  }

  if (row.kind === "PARTNER_DRAW") {
    const assetCr = row.paymentMethod === "BANK" ? "1010" : "1000";
    return `Dr 3100 / Cr ${assetCr}`;
  }

  const assetCr = row.paymentMethod === "BANK" ? "1010" : "1000";
  return `Dr 6000 / Cr ${assetCr}`;
}

export default function OutflowsHubPage() {
  const { locale, lens, currency } = useKasa();
  const copy = OUTFLOWS_COPY[locale] ?? OUTFLOWS_COPY.en;
  const currencyMeta = getCurrencyMeta(currency);
  const isAccountantLens = String(lens).toLowerCase() === "accountant";

  // Header Date Range State
  const [datePreset, setDatePreset] = useState<DatePreset>("ALL");
  const [customFrom, setCustomFrom] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toLocalDateInputValue(d);
  });
  const [customTo, setCustomTo] = useState<string>(() => toLocalDateInputValue(new Date()));

  // Active KPI Tab
  const [activeTab, setActiveTab] = useState<ActiveTab>("ALL");

  // Remote Data State
  const [loading, setLoading] = useState<boolean>(true);
  const [outflows, setOutflows] = useState<OutflowRecord[]>([]);
  const [partners, setPartners] = useState<PartnerRecord[]>([]);
  const [serverCategories, setServerCategories] = useState<string[]>(DEFAULT_EXPENSE_CATEGORIES);
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [totals, setTotals] = useState<OutflowTotals>({
    allMinor: 0,
    purchasesMinor: 0,
    expensesMinor: 0,
    drawsMinor: 0,
    purchasedUnits: 0,
  });
  const [partnerStats, setPartnerStats] = useState<PartnerStat[]>([]);
  const [itemStats, setItemStats] = useState<ItemStat[]>([]);
  const [categoryStats, setCategoryStats] = useState<CategoryStat[]>([]);

  // Reference Catalog & Contacts for Purchase Modal
  const [catalogItems, setCatalogItems] = useState<CatalogItemRecord[]>([]);
  const [contacts, setContacts] = useState<ContactRecord[]>([]);

  // View Filters & Sorts
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [outflowSort, setOutflowSort] = useState<OutflowSortKey>("NEWEST");
  const [purchaseSubView, setPurchaseSubView] = useState<PurchaseSubView>("ITEMS");
  const [itemSort, setItemSort] = useState<ItemSortKey>("SPEND");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>("ALL");

  // Inline + Partner & + Category Creators
  const [addingPartnerInline, setAddingPartnerInline] = useState<boolean>(false);
  const [newPartnerName, setNewPartnerName] = useState<string>("");
  const [newPartnerRole, setNewPartnerRole] = useState<string>("");
  const [savingPartner, setSavingPartner] = useState<boolean>(false);

  const [addingCategoryInline, setAddingCategoryInline] = useState<boolean>(false);
  const [newCategoryName, setNewCategoryName] = useState<string>("");

  // Unified 3-Second Modal State
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalKind, setModalKind] = useState<OutflowKind>("PURCHASE");
  const [submittingModal, setSubmittingModal] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modal Shared Cash vs Bank
  const [modalMethod, setModalMethod] = useState<"CASH" | "BANK">("CASH");

  // Modal 1: Buy Stock
  const [productSearch, setProductSearch] = useState<string>("");
  const [draftLines, setDraftLines] = useState<DraftPurchaseLine[]>([]);
  const [onCreditEnabled, setOnCreditEnabled] = useState<boolean>(false);
  const [selectedVendorId, setSelectedVendorId] = useState<string>("");
  const [paidNowMajor, setPaidNowMajor] = useState<string>("0");
  const [purchaseNote, setPurchaseNote] = useState<string>("");

  // Modal 2: Expense
  const [modalExpenseCategory, setModalExpenseCategory] = useState<string>("Rent");
  const [modalExpenseAmountMajor, setModalExpenseAmountMajor] = useState<string>("");
  const [modalExpenseTitle, setModalExpenseTitle] = useState<string>("");

  // Modal 3: Partner Draw
  const [modalDrawPartnerId, setModalDrawPartnerId] = useState<string>("");
  const [modalDrawAmountMajor, setModalDrawAmountMajor] = useState<string>("");
  const [modalDrawNotes, setModalDrawNotes] = useState<string>("");

  const amountInputRef = useRef<HTMLInputElement | null>(null);
  const productSearchInputRef = useRef<HTMLInputElement | null>(null);

  const allCategories = useMemo(() => {
    const merged = new Set<string>(DEFAULT_EXPENSE_CATEGORIES);
    for (const c of serverCategories) {
      if (c && c.trim() && c !== "Inventory") merged.add(c.trim());
    }
    for (const c of customCategories) {
      if (c && c.trim()) merged.add(c.trim());
    }
    return Array.from(merged);
  }, [serverCategories, customCategories]);

  const formatCatLabel = useCallback(
    (cat?: string | null) => {
      if (!cat) return "—";
      return copy.catLabels[cat] ?? cat;
    },
    [copy]
  );

  const loadOutflows = useCallback(async () => {
    setLoading(true);
    try {
      const range = buildDateRangeParams(datePreset, customFrom, customTo);
      const qs = new URLSearchParams();
      if (range.from) qs.set("from", range.from);
      if (range.to) qs.set("to", range.to);

      const url = qs.toString() ? `/api/outflows?${qs.toString()}` : "/api/outflows";
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setOutflows(Array.isArray(data.outflows) ? data.outflows : []);
        const nextPartners: PartnerRecord[] = Array.isArray(data.partners) ? data.partners : [];
        setPartners(nextPartners);
        if (Array.isArray(data.categories)) {
          setServerCategories(data.categories);
        }
        if (data.totals) {
          setTotals({
            allMinor: data.totals.allMinor ?? 0,
            purchasesMinor: data.totals.purchasesMinor ?? 0,
            expensesMinor: data.totals.expensesMinor ?? 0,
            drawsMinor: data.totals.drawsMinor ?? 0,
            purchasedUnits: data.totals.purchasedUnits ?? 0,
          });
        }
        setPartnerStats(Array.isArray(data.partnerStats) ? data.partnerStats : []);
        setItemStats(Array.isArray(data.itemStats) ? data.itemStats : []);
        setCategoryStats(Array.isArray(data.categoryStats) ? data.categoryStats : []);

        setModalDrawPartnerId((prev) => prev || nextPartners[0]?.id || "");
      }
    } catch (err) {
      console.error("Failed to load outflows:", err);
    } finally {
      setLoading(false);
    }
  }, [datePreset, customFrom, customTo]);

  const loadReferenceData = useCallback(async () => {
    try {
      const [itemsRes, contactsRes] = await Promise.all([
        fetch("/api/items", { cache: "no-store" }),
        fetch("/api/contacts", { cache: "no-store" }),
      ]);
      if (itemsRes.ok) {
        const d = await itemsRes.json();
        if (Array.isArray(d.items)) {
          setCatalogItems(d.items);
        }
      }
      if (contactsRes.ok) {
        const d = await contactsRes.json();
        if (Array.isArray(d.contacts)) {
          setContacts(d.contacts);
        }
      }
    } catch {
      // ignore fallback errors during warm-up
    }
  }, []);

  useEffect(() => {
    void loadOutflows();
  }, [loadOutflows]);

  useEffect(() => {
    void loadReferenceData();
  }, [loadReferenceData]);

  // Escape key closes modal
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen]);

  const openModal = useCallback(
    (
      kind: OutflowKind,
      opts?: { partnerId?: string; category?: string; prefillItem?: CatalogItemRecord }
    ) => {
      setErrorMsg(null);
      setModalKind(kind);
      if (opts?.partnerId) {
        setModalDrawPartnerId(opts.partnerId);
      } else if (!modalDrawPartnerId && partners[0]?.id) {
        setModalDrawPartnerId(partners[0].id);
      }
      if (opts?.category) {
        setModalExpenseCategory(opts.category);
      } else if (!allCategories.includes(modalExpenseCategory)) {
        setModalExpenseCategory(allCategories[0] ?? "Rent");
      }
      if (opts?.prefillItem) {
        const it = opts.prefillItem;
        setDraftLines([
          {
            itemId: it.id,
            name: it.name,
            qty: "1",
            unitCostMajor: String(fromMinor(it.costMinor || 0, currency)),
          },
        ]);
      }
      setModalOpen(true);
      setTimeout(() => {
        if (kind === "PURCHASE") {
          productSearchInputRef.current?.focus();
        } else {
          amountInputRef.current?.focus();
        }
      }, 30);
    },
    [allCategories, currency, modalDrawPartnerId, modalExpenseCategory, partners]
  );

  // Merged Partner Cards (guarantees every active partner appears even if partnerStats empty)
  const mergedPartnerCards = useMemo<PartnerStat[]>(() => {
    const byId = new Map<string, PartnerStat>();
    for (const st of partnerStats) {
      byId.set(st.partnerId, st);
    }
    for (const p of partners) {
      if (!byId.has(p.id)) {
        byId.set(p.id, {
          partnerId: p.id,
          name: p.name,
          roleTitle: p.roleTitle ?? null,
          totalDrawnMinor: 0,
          drawCount: 0,
          lastDrawAt: null,
        });
      }
    }
    return Array.from(byId.values());
  }, [partnerStats, partners]);

  const categoryTotalsMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const st of categoryStats) {
      map.set(st.category, st.totalMinor);
    }
    return map;
  }, [categoryStats]);

  // Filtered & Sorted Outflow Rows
  const visibleOutflows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = outflows.filter((row) => {
      if (activeTab === "PURCHASE" && row.kind !== "PURCHASE") return false;
      if (activeTab === "EXPENSE") {
        if (row.kind !== "EXPENSE") return false;
        if (selectedCategory !== "ALL" && (row.category ?? "") !== selectedCategory) {
          return false;
        }
      }
      if (activeTab === "PARTNER_DRAW") {
        if (row.kind !== "PARTNER_DRAW") return false;
        if (selectedPartnerId !== "ALL" && row.partnerId !== selectedPartnerId) {
          return false;
        }
      }
      if (!q) return true;
      const partnerName = row.partner?.name?.toLowerCase() ?? "";
      const vendorName = row.contact?.name?.toLowerCase() ?? "";
      const cat = (row.category ?? "").toLowerCase();
      return (
        row.title.toLowerCase().includes(q) ||
        partnerName.includes(q) ||
        vendorName.includes(q) ||
        cat.includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (outflowSort === "HIGHEST") {
        return b.amountMinor - a.amountMinor;
      }
      return new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime();
    });
  }, [outflows, activeTab, selectedCategory, selectedPartnerId, searchQuery, outflowSort]);

  // Filtered & Sorted Purchased Item Stats
  const visibleItemStats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? itemStats.filter((it) => it.title.toLowerCase().includes(q))
      : itemStats;

    return [...filtered].sort((a, b) => {
      if (itemSort === "UNITS") return b.totalQty - a.totalQty;
      if (itemSort === "NEWEST") {
        const ta = a.lastPurchasedAt ? new Date(a.lastPurchasedAt).getTime() : 0;
        const tb = b.lastPurchasedAt ? new Date(b.lastPurchasedAt).getTime() : 0;
        return tb - ta;
      }
      return b.totalSpentMinor - a.totalSpentMinor;
    });
  }, [itemStats, searchQuery, itemSort]);

  // Searchable Product Picker Candidates in Modal
  const productCandidates = useMemo(() => {
    const productsOnly = catalogItems.filter((it) => it.type === "PRODUCT");
    const pool = productsOnly.length > 0 ? productsOnly : catalogItems;
    const q = productSearch.trim().toLowerCase();
    if (!q) return pool.slice(0, 8);
    return pool
      .filter(
        (it) =>
          it.name.toLowerCase().includes(q) ||
          (it.sku ?? "").toLowerCase().includes(q) ||
          (it.barcode ?? "").toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [catalogItems, productSearch]);

  const sortedContactsForVendor = useMemo(() => {
    return [...contacts].sort((a, b) => {
      const aVendor = a.type === "VENDOR" ? 0 : 1;
      const bVendor = b.type === "VENDOR" ? 0 : 1;
      if (aVendor !== bVendor) return aVendor - bVendor;
      return a.name.localeCompare(b.name);
    });
  }, [contacts]);

  // Draft Purchase Totals
  const purchaseTotalMinor = useMemo(() => {
    return draftLines.reduce((sum, line) => {
      const qty = Number.parseFloat(line.qty);
      const major = Number.parseFloat(line.unitCostMajor);
      if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(major) || major < 0) {
        return sum;
      }
      return sum + Math.round(qty * toMinor(major, currency));
    }, 0);
  }, [draftLines, currency]);

  const paidNowMinor = useMemo(() => {
    if (!onCreditEnabled) return purchaseTotalMinor;
    const parsed = Number.parseFloat(paidNowMajor);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.min(purchaseTotalMinor, toMinor(parsed, currency));
  }, [onCreditEnabled, paidNowMajor, purchaseTotalMinor, currency]);

  const dueMinor = Math.max(0, purchaseTotalMinor - paidNowMinor);

  const addProductToDraft = (item: CatalogItemRecord) => {
    setDraftLines((prev) => {
      const idx = prev.findIndex((l) => l.itemId === item.id);
      if (idx >= 0) {
        const next = [...prev];
        const curQty = Number.parseFloat(next[idx].qty) || 0;
        next[idx] = { ...next[idx], qty: String(curQty + 1) };
        return next;
      }
      return [
        ...prev,
        {
          itemId: item.id,
          name: item.name,
          qty: "1",
          unitCostMajor: String(fromMinor(item.costMinor || 0, currency)),
        },
      ];
    });
    setProductSearch("");
  };

  const handleCreatePartnerInline = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newPartnerName.trim();
    if (!name) return;
    setSavingPartner(true);
    try {
      const res = await fetch("/api/outflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_PARTNER",
          name,
          roleTitle: newPartnerRole.trim() || undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setNewPartnerName("");
        setNewPartnerRole("");
        setAddingPartnerInline(false);
        await loadOutflows();
        if (data?.partner?.id) {
          setModalDrawPartnerId(data.partner.id);
        }
      }
    } finally {
      setSavingPartner(false);
    }
  };

  const handleCreateCategoryInline = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCategoryName.trim();
    if (!clean) return;
    setCustomCategories((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setSelectedCategory(clean);
    setModalExpenseCategory(clean);
    setNewCategoryName("");
    setAddingCategoryInline(false);
  };

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmittingModal(true);

    try {
      let payload: Record<string, unknown>;

      if (modalKind === "PURCHASE") {
        const validLines = draftLines
          .map((l) => ({
            itemId: l.itemId,
            qty: Number.parseFloat(l.qty),
            unitCostMinor: toMinor(Number.parseFloat(l.unitCostMajor) || 0, currency),
          }))
          .filter((l) => Number.isFinite(l.qty) && l.qty > 0 && l.unitCostMinor >= 0);

        if (validLines.length === 0 || purchaseTotalMinor <= 0) {
          setSubmittingModal(false);
          return;
        }

        const effectivePaymentMethod: PaymentMethod =
          onCreditEnabled && paidNowMinor <= 0 ? "CREDIT" : modalMethod;

        payload = {
          action: "CREATE_PURCHASE",
          lines: validLines,
          paidMinor: onCreditEnabled ? paidNowMinor : purchaseTotalMinor,
          paymentMethod: effectivePaymentMethod,
          contactId: onCreditEnabled && selectedVendorId ? selectedVendorId : undefined,
          notes: purchaseNote.trim() || undefined,
        };
      } else if (modalKind === "EXPENSE") {
        const amountMinor = toMinor(Number.parseFloat(modalExpenseAmountMajor) || 0, currency);
        if (amountMinor <= 0) {
          setSubmittingModal(false);
          return;
        }
        const category = modalExpenseCategory.trim() || "Supplies";
        const title = modalExpenseTitle.trim() || formatCatLabel(category);

        payload = {
          action: "CREATE_EXPENSE",
          category,
          title,
          amountMinor,
          paymentMethod: modalMethod,
        };
      } else {
        const amountMinor = toMinor(Number.parseFloat(modalDrawAmountMajor) || 0, currency);
        if (!modalDrawPartnerId || amountMinor <= 0) {
          setSubmittingModal(false);
          return;
        }

        payload = {
          action: "CREATE_DRAW",
          partnerId: modalDrawPartnerId,
          amountMinor,
          paymentMethod: modalMethod,
          notes: modalDrawNotes.trim() || undefined,
        };
      }

      const res = await fetch("/api/outflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setErrorMsg(typeof errData?.error === "string" ? errData.error : "Error");
        return;
      }

      // Reset draft state cleanly
      if (modalKind === "PURCHASE") {
        setDraftLines([]);
        setOnCreditEnabled(false);
        setSelectedVendorId("");
        setPaidNowMajor("0");
        setPurchaseNote("");
      } else if (modalKind === "EXPENSE") {
        setModalExpenseAmountMajor("");
        setModalExpenseTitle("");
      } else {
        setModalDrawAmountMajor("");
        setModalDrawNotes("");
      }

      setModalOpen(false);
      await Promise.all([loadOutflows(), loadReferenceData()]);
    } finally {
      setSubmittingModal(false);
    }
  };

  const renderMethodBadge = (row: OutflowRecord) => {
    const unpaidMinor = Math.max(0, (row.amountMinor ?? 0) - (row.paidMinor ?? 0));
    if (row.paymentMethod === "CREDIT" || (row.kind === "PURCHASE" && unpaidMinor > 0 && row.paidMinor === 0)) {
      return (
        <span className="inline-flex items-center rounded-md bg-kasa-warning/15 px-2 py-0.5 text-[11px] font-medium text-kasa-warning">
          {copy.methodCredit}
        </span>
      );
    }
    const label = row.paymentMethod === "BANK" ? copy.methodBank : copy.methodCash;
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-flex items-center rounded-md border border-kasa-border bg-kasa-panel px-2 py-0.5 text-[11px] font-medium text-kasa-muted">
          {label}
        </span>
        {row.kind === "PURCHASE" && unpaidMinor > 0 && (
          <span className="inline-flex items-center rounded-md bg-kasa-warning/15 px-1.5 py-0.5 text-[10px] font-semibold text-kasa-warning tabular-nums">
            {copy.dueBalance} {formatMoney(unpaidMinor, currency, locale)}
          </span>
        )}
      </span>
    );
  };

  const renderKindPill = (kind: OutflowKind) => {
    if (kind === "PURCHASE") {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-kasa-accent/15 px-2 py-0.5 text-[11px] font-medium text-kasa-accent">
          <Package className="h-3 w-3" />
          {copy.kindPurchase}
        </span>
      );
    }
    if (kind === "PARTNER_DRAW") {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-kasa-info/15 px-2 py-0.5 text-[11px] font-medium text-kasa-info">
          <Users className="h-3 w-3" />
          {copy.kindDraw}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-kasa-panel px-2 py-0.5 text-[11px] font-medium text-kasa-muted">
        <Receipt className="h-3 w-3" />
        {copy.kindExpense}
      </span>
    );
  };

  const kpiCards: Array<{ id: ActiveTab; label: string; amountMinor: number }> = [
    { id: "ALL", label: copy.tabAll, amountMinor: totals.allMinor },
    { id: "PURCHASE", label: copy.tabPurchases, amountMinor: totals.purchasesMinor },
    { id: "EXPENSE", label: copy.tabExpenses, amountMinor: totals.expensesMinor },
    { id: "PARTNER_DRAW", label: copy.tabDraws, amountMinor: totals.drawsMinor },
  ];

  const datePresets: Array<{ id: DatePreset; label: string }> = [
    { id: "TODAY", label: copy.presetToday },
    { id: "WEEK", label: copy.presetWeek },
    { id: "MONTH", label: copy.presetMonth },
    { id: "ALL", label: copy.presetAll },
    { id: "CUSTOM", label: copy.presetCustom },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6 lg:p-8">
      {/* 1. Single Compact Header Row: 1-Word Title + Inline Date Preset Pills + 3 Crisp Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-kasa-fg sm:text-2xl">
            {copy.title}
          </h1>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-kasa-border bg-kasa-surface p-1">
            {datePresets.map((p) => {
              const active = datePreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDatePreset(p.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "bg-kasa-accent text-white shadow-sm"
                      : "text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {datePreset === "CUSTOM" && (
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-kasa-border bg-kasa-surface px-2 py-1 text-xs">
              <span className="text-kasa-muted">{copy.from}</span>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="rounded border border-kasa-border bg-kasa-panel px-1.5 py-0.5 text-xs text-kasa-fg focus:border-kasa-accent focus:outline-none"
              />
              <span className="text-kasa-muted">{copy.to}</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="rounded border border-kasa-border bg-kasa-panel px-1.5 py-0.5 text-xs text-kasa-fg focus:border-kasa-accent focus:outline-none"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOutflows()}
            aria-label="Refresh"
            className="rounded-lg border border-kasa-border bg-kasa-surface p-2 text-kasa-muted transition hover:bg-kasa-panel hover:text-kasa-fg"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={() => openModal("PURCHASE")}
            className="rounded-lg bg-kasa-accent px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover"
          >
            {copy.btnBuyStock}
          </button>

          <button
            type="button"
            onClick={() => openModal("EXPENSE")}
            className="rounded-lg border border-kasa-border bg-kasa-surface px-3 py-1.5 text-xs font-semibold text-kasa-fg transition hover:bg-kasa-panel"
          >
            {copy.btnExpense}
          </button>

          <button
            type="button"
            onClick={() => openModal("PARTNER_DRAW")}
            className="rounded-lg border border-kasa-border bg-kasa-surface px-3 py-1.5 text-xs font-semibold text-kasa-fg transition hover:bg-kasa-panel"
          >
            {copy.btnDraw}
          </button>
        </div>
      </div>

      {/* 2. 4 Clickable KPI Cards ARE the Tabs (Short Title + Formatted Total ONLY) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const active = activeTab === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setActiveTab(card.id)}
              className={`rounded-xl border p-4 text-start transition ${
                active
                  ? "border-kasa-accent bg-kasa-accent/10 ring-1 ring-kasa-accent/35"
                  : "border-kasa-border bg-kasa-surface hover:bg-kasa-panel/70"
              }`}
            >
              <div
                className={`text-xs font-medium ${
                  active ? "text-kasa-accent" : "text-kasa-muted"
                }`}
              >
                {card.label}
              </div>
              <div className="mt-1.5 text-xl font-bold tracking-tight text-kasa-fg tabular-nums sm:text-2xl">
                {formatMoney(card.amountMinor, currency, locale)}
              </div>
            </button>
          );
        })}
      </div>

      {/* 3A. Contextual Strip: PARTNER DRAWS — Compact Partner Mini-Cards + Inline + Partner */}
      {activeTab === "PARTNER_DRAW" && (
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
          {mergedPartnerCards.map((p) => {
            const selected = selectedPartnerId === p.partnerId;
            const isZero = p.totalDrawnMinor === 0;
            return (
              <div
                key={p.partnerId}
                onClick={() =>
                  setSelectedPartnerId((prev) => (prev === p.partnerId ? "ALL" : p.partnerId))
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedPartnerId((prev) =>
                      prev === p.partnerId ? "ALL" : p.partnerId
                    );
                  }
                }}
                className={`group flex min-w-[164px] shrink-0 cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-start transition ${
                  selected
                    ? "border-kasa-accent bg-kasa-accent/10"
                    : "border-kasa-border bg-kasa-surface hover:bg-kasa-panel/70"
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-kasa-fg">
                    {p.name}
                  </div>
                  <div
                    className={`mt-0.5 text-sm font-bold tabular-nums ${
                      isZero ? "text-kasa-subtle" : "text-kasa-fg"
                    }`}
                  >
                    {isZero ? "0" : formatMoney(p.totalDrawnMinor, currency, locale)}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openModal("PARTNER_DRAW", { partnerId: p.partnerId });
                  }}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-kasa-border bg-kasa-panel text-kasa-fg transition hover:border-kasa-accent hover:bg-kasa-accent hover:text-white"
                  aria-label={`${copy.btnDraw} ${p.name}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}

          {!addingPartnerInline ? (
            <button
              type="button"
              onClick={() => setAddingPartnerInline(true)}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-kasa-border bg-kasa-surface px-3.5 py-2.5 text-xs font-semibold text-kasa-muted transition hover:border-kasa-accent hover:text-kasa-accent"
            >
              {copy.addPartner}
            </button>
          ) : (
            <form
              onSubmit={(e) => void handleCreatePartnerInline(e)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-kasa-border bg-kasa-surface p-1.5"
            >
              <input
                type="text"
                autoFocus
                value={newPartnerName}
                onChange={(e) => setNewPartnerName(e.target.value)}
                placeholder={copy.partnerName}
                className="w-28 rounded-md border border-kasa-border bg-kasa-panel px-2 py-1 text-xs text-kasa-fg focus:border-kasa-accent focus:outline-none"
              />
              <input
                type="text"
                value={newPartnerRole}
                onChange={(e) => setNewPartnerRole(e.target.value)}
                placeholder={copy.partnerRole}
                className="w-20 rounded-md border border-kasa-border bg-kasa-panel px-2 py-1 text-xs text-kasa-fg focus:border-kasa-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingPartner || !newPartnerName.trim()}
                className="rounded-md bg-kasa-accent p-1.5 text-white hover:bg-kasa-accent-hover disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingPartnerInline(false);
                  setNewPartnerName("");
                  setNewPartnerRole("");
                }}
                className="rounded-md p-1.5 text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </form>
          )}
        </div>
      )}

      {/* 3B. Contextual Strip: EXPENSES — Clickable Category Pills + Inline + Category */}
      {activeTab === "EXPENSE" && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              selectedCategory === "ALL"
                ? "border-kasa-accent bg-kasa-accent text-white"
                : "border-kasa-border bg-kasa-surface text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
            }`}
          >
            {copy.tabAll}
          </button>

          {allCategories.map((cat) => {
            const active = selectedCategory === cat;
            const catTotal = categoryTotalsMap.get(cat) ?? 0;
            return (
              <button
                key={cat}
                type="button"
                onClick={() =>
                  setSelectedCategory((prev) => (prev === cat ? "ALL" : cat))
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "border-kasa-accent bg-kasa-accent text-white"
                    : "border-kasa-border bg-kasa-surface text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
                }`}
              >
                <span>{formatCatLabel(cat)}</span>
                {catTotal > 0 && (
                  <span
                    className={`tabular-nums text-[11px] ${
                      active ? "text-white/85" : "text-kasa-subtle"
                    }`}
                  >
                    {formatMoney(catTotal, currency, locale)}
                  </span>
                )}
              </button>
            );
          })}

          {!addingCategoryInline ? (
            <button
              type="button"
              onClick={() => setAddingCategoryInline(true)}
              className="rounded-full border border-dashed border-kasa-border bg-kasa-surface px-3 py-1 text-xs font-medium text-kasa-muted transition hover:border-kasa-accent hover:text-kasa-accent"
            >
              {copy.addCategory}
            </button>
          ) : (
            <form
              onSubmit={handleCreateCategoryInline}
              className="inline-flex items-center gap-1 rounded-full border border-kasa-border bg-kasa-surface px-2 py-0.5"
            >
              <input
                type="text"
                autoFocus
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder={copy.categoryName}
                className="w-24 bg-transparent px-1.5 py-0.5 text-xs text-kasa-fg focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newCategoryName.trim()}
                className="rounded-full bg-kasa-accent p-1 text-white disabled:opacity-40"
              >
                <Check className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingCategoryInline(false);
                  setNewCategoryName("");
                }}
                className="rounded-full p-1 text-kasa-muted hover:text-kasa-fg"
              >
                <X className="h-3 w-3" />
              </button>
            </form>
          )}
        </div>
      )}

      {/* 3C. Compact Filter & Sort Bar + Contextual Table */}
      <div className="kasa-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-kasa-border px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === "PURCHASE" && (
              <div className="inline-flex items-center rounded-lg border border-kasa-border bg-kasa-panel p-0.5">
                <button
                  type="button"
                  onClick={() => setPurchaseSubView("ITEMS")}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    purchaseSubView === "ITEMS"
                      ? "bg-kasa-surface text-kasa-fg shadow-sm"
                      : "text-kasa-muted hover:text-kasa-fg"
                  }`}
                >
                  {copy.subItems}
                </button>
                <button
                  type="button"
                  onClick={() => setPurchaseSubView("BILLS")}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    purchaseSubView === "BILLS"
                      ? "bg-kasa-surface text-kasa-fg shadow-sm"
                      : "text-kasa-muted hover:text-kasa-fg"
                  }`}
                >
                  {copy.subBills}
                </button>
              </div>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-kasa-subtle" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={copy.search}
                className="w-44 rounded-lg border border-kasa-border bg-kasa-panel py-1.5 ps-8 pe-3 text-xs text-kasa-fg placeholder:text-kasa-subtle focus:border-kasa-accent focus:bg-kasa-surface focus:outline-none sm:w-56"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <ArrowDownUp className="h-3.5 w-3.5 text-kasa-subtle" />
            {activeTab === "PURCHASE" && purchaseSubView === "ITEMS" ? (
              <div className="inline-flex items-center gap-1">
                {(
                  [
                    { id: "SPEND", label: copy.sortSpend },
                    { id: "UNITS", label: copy.sortUnits },
                    { id: "NEWEST", label: copy.sortNewest },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setItemSort(s.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      itemSort === s.id
                        ? "bg-kasa-accent/15 text-kasa-accent"
                        : "text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="inline-flex items-center gap-1">
                {(
                  [
                    { id: "NEWEST", label: copy.sortNewest },
                    { id: "HIGHEST", label: copy.sortHighest },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setOutflowSort(s.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      outflowSort === s.id
                        ? "bg-kasa-accent/15 text-kasa-accent"
                        : "text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Table Mode 1: Stock Purchases -> Items Aggregation Table */}
        {activeTab === "PURCHASE" && purchaseSubView === "ITEMS" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="border-b border-kasa-border bg-kasa-panel/50 text-kasa-muted">
                <tr>
                  <th className="px-4 py-2.5 text-start font-medium">{copy.colItem}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{copy.colPurchasedQty}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{copy.colTotalSpent}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{copy.colAvgCost}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{copy.colInStock}</th>
                  {isAccountantLens && (
                    <th className="px-4 py-2.5 text-end font-medium">{copy.colLedger}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-kasa-border">
                {visibleItemStats.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isAccountantLens ? 6 : 5}
                      className="px-4 py-10 text-center text-xs text-kasa-subtle"
                    >
                      {copy.empty}
                    </td>
                  </tr>
                ) : (
                  visibleItemStats.map((it) => (
                    <tr
                      key={it.itemId}
                      className="transition hover:bg-kasa-panel/40"
                    >
                      <td className="px-4 py-3 font-semibold text-kasa-fg">
                        {it.title}
                      </td>
                      <td className="px-4 py-3 font-medium text-kasa-fg tabular-nums">
                        {it.totalQty}
                      </td>
                      <td className="px-4 py-3 font-semibold text-kasa-fg tabular-nums">
                        {formatMoney(it.totalSpentMinor, currency, locale)}
                      </td>
                      <td className="px-4 py-3 text-kasa-muted tabular-nums">
                        {formatMoney(it.avgUnitCostMinor, currency, locale)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                            it.currentStockQty > 0
                              ? "bg-kasa-accent/15 text-kasa-accent"
                              : "bg-kasa-warning/15 text-kasa-warning"
                          }`}
                        >
                          {it.currentStockQty}
                        </span>
                      </td>
                      {isAccountantLens && (
                        <td className="px-4 py-3 text-end">
                          <span className="inline-flex rounded-md border border-kasa-ledger/25 bg-kasa-ledger/10 px-2 py-0.5 font-mono text-[11px] text-kasa-ledger">
                            Dr 1300
                          </span>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* Table Mode 2: Outflows Stream (All / Purchase Bills / Expenses / Partner Draws) */
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="border-b border-kasa-border bg-kasa-panel/50 text-kasa-muted">
                <tr>
                  <th className="px-4 py-2.5 text-start font-medium">
                    {activeTab === "PARTNER_DRAW" ? copy.colPartner : copy.colTitle}
                  </th>
                  {activeTab === "ALL" && (
                    <th className="px-4 py-2.5 text-start font-medium">{copy.colType}</th>
                  )}
                  {activeTab === "EXPENSE" && (
                    <th className="px-4 py-2.5 text-start font-medium">{copy.colCategory}</th>
                  )}
                  {activeTab === "PURCHASE" && (
                    <th className="px-4 py-2.5 text-start font-medium">{copy.colVendor}</th>
                  )}
                  <th className="px-4 py-2.5 text-start font-medium">{copy.colMethod}</th>
                  {isAccountantLens && (
                    <th className="px-4 py-2.5 text-start font-medium">{copy.colLedger}</th>
                  )}
                  <th className="px-4 py-2.5 text-start font-medium">{copy.colDate}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{copy.colAmount}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kasa-border">
                {visibleOutflows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={(activeTab === "PARTNER_DRAW" ? 4 : 5) + (isAccountantLens ? 1 : 0)}
                      className="px-4 py-10 text-center text-xs text-kasa-subtle"
                    >
                      {copy.empty}
                    </td>
                  </tr>
                ) : (
                  visibleOutflows.map((row) => {
                    const primaryText =
                      activeTab === "PARTNER_DRAW"
                        ? row.partner?.name || row.title
                        : row.title;
                    const secondaryTag =
                      activeTab === "ALL"
                        ? row.partner?.name ||
                          row.contact?.name ||
                          (row.category && row.category !== "Inventory"
                            ? formatCatLabel(row.category)
                            : null)
                        : activeTab === "PARTNER_DRAW"
                          ? row.notes
                          : null;

                    return (
                      <tr key={row.id} className="transition hover:bg-kasa-panel/40">
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-kasa-fg">{primaryText}</span>
                            {secondaryTag && (
                              <span className="rounded bg-kasa-panel px-1.5 py-0.5 text-[11px] text-kasa-muted">
                                {secondaryTag}
                              </span>
                            )}
                          </div>
                        </td>

                        {activeTab === "ALL" && (
                          <td className="px-4 py-3">{renderKindPill(row.kind)}</td>
                        )}

                        {activeTab === "EXPENSE" && (
                          <td className="px-4 py-3">
                            <span className="rounded-md bg-kasa-panel px-2 py-0.5 text-[11px] font-medium text-kasa-muted">
                              {formatCatLabel(row.category)}
                            </span>
                          </td>
                        )}

                        {activeTab === "PURCHASE" && (
                          <td className="px-4 py-3 text-kasa-muted">
                            {row.contact?.name || "—"}
                          </td>
                        )}

                        <td className="px-4 py-3">{renderMethodBadge(row)}</td>

                        {isAccountantLens && (
                          <td className="px-4 py-3">
                            <span className="inline-flex rounded-md border border-kasa-ledger/25 bg-kasa-ledger/10 px-2 py-0.5 font-mono text-[11px] text-kasa-ledger">
                              {getDoubleEntryBadgeText(row)}
                            </span>
                          </td>
                        )}

                        <td className="px-4 py-3 text-kasa-muted tabular-nums">
                          {formatDate(row.occurredAt, locale)}
                        </td>

                        <td className="px-4 py-3 text-end font-semibold text-kasa-fg tabular-nums">
                          {formatMoney(row.amountMinor, currency, locale)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ============================================================================
         4. 3-SECOND UNIFIED MODAL ([ Buy Stock | Expense | Partner Draw ])
         ============================================================================ */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-kasa-border bg-kasa-surface p-5 shadow-kasa-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Mode Switcher Pills + Close */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex flex-1 items-center gap-1 rounded-xl border border-kasa-border bg-kasa-panel p-1">
                {(
                  [
                    { id: "PURCHASE", label: copy.modalBuyStock },
                    { id: "EXPENSE", label: copy.modalExpense },
                    { id: "PARTNER_DRAW", label: copy.modalDraw },
                  ] as const
                ).map((m) => {
                  const active = modalKind === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setModalKind(m.id);
                      }}
                      className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "bg-kasa-accent text-white shadow-sm"
                          : "text-kasa-muted hover:text-kasa-fg"
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-kasa-muted transition hover:bg-kasa-panel hover:text-kasa-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleModalSubmit(e)} className="mt-4 space-y-4">
              {/* ------------------- MODE 1: BUY STOCK ------------------- */}
              {modalKind === "PURCHASE" && (
                <>
                  {/* Searchable Product Picker */}
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-kasa-subtle" />
                      <input
                        ref={productSearchInputRef}
                        type="text"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder={copy.pickProducts}
                        className="w-full rounded-xl border border-kasa-border bg-kasa-panel py-2 ps-9 pe-3 text-xs text-kasa-fg placeholder:text-kasa-subtle focus:border-kasa-accent focus:bg-kasa-surface focus:outline-none"
                      />
                    </div>

                    <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                      {productCandidates.map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => addProductToDraft(it)}
                          className="inline-flex items-center gap-1 rounded-lg border border-kasa-border bg-kasa-panel/70 px-2.5 py-1 text-xs font-medium text-kasa-fg transition hover:border-kasa-accent hover:bg-kasa-accent/10"
                        >
                          <Plus className="h-3 w-3 text-kasa-accent" />
                          <span>{it.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Draft Lines */}
                  {draftLines.length > 0 && (
                    <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-kasa-border bg-kasa-panel/40 p-2.5">
                      {draftLines.map((line, idx) => (
                        <div
                          key={line.itemId}
                          className="flex items-center gap-2 text-xs"
                        >
                          <span className="min-w-0 flex-1 truncate font-medium text-kasa-fg">
                            {line.name}
                          </span>
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={line.qty}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftLines((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, qty: val } : r))
                              );
                            }}
                            aria-label={copy.qty}
                            placeholder={copy.qty}
                            className="w-16 rounded-lg border border-kasa-border bg-kasa-surface px-2 py-1 text-center text-xs text-kasa-fg tabular-nums focus:border-kasa-accent focus:outline-none"
                          />
                          <input
                            type="number"
                            min="0"
                            step={currencyMeta.decimals === 0 ? "1" : "0.01"}
                            value={line.unitCostMajor}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftLines((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, unitCostMajor: val } : r
                                )
                              );
                            }}
                            aria-label={copy.unitCost}
                            placeholder={copy.unitCost}
                            className="w-24 rounded-lg border border-kasa-border bg-kasa-surface px-2 py-1 text-end text-xs text-kasa-fg tabular-nums focus:border-kasa-accent focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setDraftLines((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="rounded p-1 text-kasa-subtle hover:bg-kasa-panel hover:text-kasa-danger"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Cash vs Bank + On Credit Toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-1 rounded-xl border border-kasa-border bg-kasa-panel p-1">
                      {(["CASH", "BANK"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setModalMethod(m)}
                          className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                            modalMethod === m
                              ? "bg-kasa-surface text-kasa-fg shadow-sm"
                              : "text-kasa-muted hover:text-kasa-fg"
                          }`}
                        >
                          {m === "CASH" ? copy.methodCash : copy.methodBank}
                        </button>
                      ))}
                    </div>

                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-kasa-muted select-none">
                      <input
                        type="checkbox"
                        checked={onCreditEnabled}
                        onChange={(e) => {
                          setOnCreditEnabled(e.target.checked);
                          if (e.target.checked) {
                            setPaidNowMajor("0");
                          }
                        }}
                        className="h-3.5 w-3.5 rounded border-kasa-border accent-emerald-500"
                      />
                      <span>{copy.onCreditToggle}</span>
                    </label>
                  </div>

                  {/* Hidden-by-default Vendor & Partial Paid Amount */}
                  {onCreditEnabled && (
                    <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-kasa-border bg-kasa-panel/50 p-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-kasa-muted">
                          {copy.vendor}
                        </label>
                        <select
                          value={selectedVendorId}
                          onChange={(e) => setSelectedVendorId(e.target.value)}
                          className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-2.5 py-1.5 text-xs text-kasa-fg focus:border-kasa-accent focus:outline-none"
                        >
                          <option value="">{copy.noVendor}</option>
                          {sortedContactsForVendor.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-kasa-muted">
                          {copy.paidNow} ({currencyMeta.symbol})
                        </label>
                        <input
                          type="number"
                          min="0"
                          step={currencyMeta.decimals === 0 ? "1" : "0.01"}
                          value={paidNowMajor}
                          onChange={(e) => setPaidNowMajor(e.target.value)}
                          className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-2.5 py-1.5 text-xs text-kasa-fg tabular-nums focus:border-kasa-accent focus:outline-none"
                        />
                      </div>

                      {dueMinor > 0 && (
                        <div className="flex items-center justify-between text-xs sm:col-span-2">
                          <span className="text-kasa-muted">{copy.dueBalance}</span>
                          <span className="font-semibold text-kasa-warning tabular-nums">
                            {formatMoney(dueMinor, currency, locale)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* ------------------- MODE 2: EXPENSE ------------------- */}
              {modalKind === "EXPENSE" && (
                <>
                  {/* 1-Tap Category Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {allCategories.map((cat) => {
                      const active = modalExpenseCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setModalExpenseCategory(cat)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                            active
                              ? "border-kasa-accent bg-kasa-accent text-white"
                              : "border-kasa-border bg-kasa-panel text-kasa-muted hover:text-kasa-fg"
                          }`}
                        >
                          {formatCatLabel(cat)}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-kasa-muted">
                        {copy.amount} ({currencyMeta.symbol})
                      </label>
                      <input
                        ref={amountInputRef}
                        type="number"
                        min="0"
                        step={currencyMeta.decimals === 0 ? "1" : "0.01"}
                        required
                        value={modalExpenseAmountMajor}
                        onChange={(e) => setModalExpenseAmountMajor(e.target.value)}
                        placeholder="0"
                        className="w-full rounded-xl border border-kasa-border bg-kasa-panel px-3 py-2 text-sm font-semibold text-kasa-fg tabular-nums focus:border-kasa-accent focus:bg-kasa-surface focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-kasa-muted">
                        {copy.noteTitle}
                      </label>
                      <input
                        type="text"
                        value={modalExpenseTitle}
                        onChange={(e) => setModalExpenseTitle(e.target.value)}
                        placeholder={formatCatLabel(modalExpenseCategory)}
                        className="w-full rounded-xl border border-kasa-border bg-kasa-panel px-3 py-2 text-sm text-kasa-fg focus:border-kasa-accent focus:bg-kasa-surface focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-1 rounded-xl border border-kasa-border bg-kasa-panel p-1">
                    {(["CASH", "BANK"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setModalMethod(m)}
                        className={`rounded-lg px-3.5 py-1 text-xs font-semibold transition ${
                          modalMethod === m
                            ? "bg-kasa-surface text-kasa-fg shadow-sm"
                            : "text-kasa-muted hover:text-kasa-fg"
                        }`}
                      >
                        {m === "CASH" ? copy.methodCash : copy.methodBank}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {/* ------------------- MODE 3: PARTNER DRAW ------------------- */}
              {modalKind === "PARTNER_DRAW" && (
                <>
                  {/* 1-Tap Partner Pills + Quick Inline + Partner */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {partners.map((p) => {
                      const active = modalDrawPartnerId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setModalDrawPartnerId(p.id)}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                            active
                              ? "border-kasa-accent bg-kasa-accent text-white"
                              : "border-kasa-border bg-kasa-panel text-kasa-muted hover:text-kasa-fg"
                          }`}
                        >
                          {p.name}
                        </button>
                      );
                    })}

                    {!addingPartnerInline ? (
                      <button
                        type="button"
                        onClick={() => setAddingPartnerInline(true)}
                        className="rounded-full border border-dashed border-kasa-border bg-kasa-surface px-3 py-1 text-xs font-medium text-kasa-muted transition hover:border-kasa-accent hover:text-kasa-accent"
                      >
                        {copy.addPartner}
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1 rounded-full border border-kasa-border bg-kasa-surface px-2 py-0.5">
                        <input
                          type="text"
                          autoFocus
                          value={newPartnerName}
                          onChange={(e) => setNewPartnerName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void handleCreatePartnerInline(e);
                            }
                          }}
                          placeholder={copy.partnerName}
                          className="w-24 bg-transparent px-1.5 py-0.5 text-xs text-kasa-fg focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={savingPartner || !newPartnerName.trim()}
                          onClick={(e) => void handleCreatePartnerInline(e)}
                          className="rounded-full bg-kasa-accent p-1 text-white disabled:opacity-40"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAddingPartnerInline(false);
                            setNewPartnerName("");
                          }}
                          className="rounded-full p-1 text-kasa-muted hover:text-kasa-fg"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-kasa-muted">
                        {copy.amount} ({currencyMeta.symbol})
                      </label>
                      <input
                        ref={amountInputRef}
                        type="number"
                        min="0"
                        step={currencyMeta.decimals === 0 ? "1" : "0.01"}
                        required
                        value={modalDrawAmountMajor}
                        onChange={(e) => setModalDrawAmountMajor(e.target.value)}
                        placeholder="0"
                        className="w-full rounded-xl border border-kasa-border bg-kasa-panel px-3 py-2 text-sm font-semibold text-kasa-fg tabular-nums focus:border-kasa-accent focus:bg-kasa-surface focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-kasa-muted">
                        {copy.notes}
                      </label>
                      <input
                        type="text"
                        value={modalDrawNotes}
                        onChange={(e) => setModalDrawNotes(e.target.value)}
                        placeholder="—"
                        className="w-full rounded-xl border border-kasa-border bg-kasa-panel px-3 py-2 text-sm text-kasa-fg focus:border-kasa-accent focus:bg-kasa-surface focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-1 rounded-xl border border-kasa-border bg-kasa-panel p-1">
                    {(["CASH", "BANK"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setModalMethod(m)}
                        className={`rounded-lg px-3.5 py-1 text-xs font-semibold transition ${
                          modalMethod === m
                            ? "bg-kasa-surface text-kasa-fg shadow-sm"
                            : "text-kasa-muted hover:text-kasa-fg"
                        }`}
                      >
                        {m === "CASH" ? copy.methodCash : copy.methodBank}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {errorMsg && (
                <div className="rounded-lg border border-kasa-danger/35 bg-kasa-danger/10 px-3 py-2 text-xs text-kasa-danger">
                  {errorMsg}
                </div>
              )}

              {/* Modal Footer */}
              <div className="flex items-center justify-between border-t border-kasa-border pt-3">
                <div className="flex items-center gap-2 text-xs">
                  {modalKind === "PURCHASE" && (
                    <span className="font-bold text-kasa-fg tabular-nums">
                      {copy.total}: {formatMoney(purchaseTotalMinor, currency, locale)}
                    </span>
                  )}
                  {isAccountantLens && (
                    <span className="rounded-md border border-kasa-ledger/25 bg-kasa-ledger/10 px-2 py-0.5 font-mono text-[11px] text-kasa-ledger">
                      {modalKind === "PURCHASE"
                        ? onCreditEnabled && paidNowMinor <= 0
                          ? "Dr 1300 / Cr 2000"
                          : onCreditEnabled && paidNowMinor < purchaseTotalMinor
                            ? `Dr 1300 / Cr ${modalMethod === "BANK" ? "1010" : "1000"}·2000`
                            : `Dr 1300 / Cr ${modalMethod === "BANK" ? "1010" : "1000"}`
                        : modalKind === "PARTNER_DRAW"
                          ? `Dr 3100 / Cr ${modalMethod === "BANK" ? "1010" : "1000"}`
                          : `Dr 6000 / Cr ${modalMethod === "BANK" ? "1010" : "1000"}`}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-lg border border-kasa-border bg-kasa-surface px-3 py-1.5 text-xs font-medium text-kasa-muted transition hover:bg-kasa-panel hover:text-kasa-fg"
                  >
                    {copy.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={
                      submittingModal ||
                      (modalKind === "PURCHASE" && purchaseTotalMinor <= 0)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-kasa-accent px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover disabled:opacity-40"
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    <span>{copy.save}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
