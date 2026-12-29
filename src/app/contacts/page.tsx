"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  ExternalLink,
  FileText,
  Landmark,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Scale,
  Search,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useKasa } from "@/components/KasaProvider";
import { fromMinor, getCurrencyMeta, toMinor, type CurrencyCode } from "@/lib/money";

interface ContactDoc {
  id: string;
  number: string;
  docType: string;
  status: string;
  currency: string;
  totalMinor: number;
  paidMinor: number;
  publicToken: string;
  issuedAt: string;
}

interface ContactPayment {
  id: string;
  method: string;
  amountMinor: number;
  currency: string;
  reference: string | null;
  createdAt: string;
}

interface ContactRecord {
  id: string;
  type: "CUSTOMER" | "VENDOR" | string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  taxNumber: string | null;
  balanceMinor: number;
  loyaltyPoints: number;
  notes: string | null;
  createdAt: string;
  _count?: {
    documents: number;
  };
  documents?: ContactDoc[];
  payments?: ContactPayment[];
}

type ContactFilter = "ALL" | "CUSTOMER" | "VENDOR" | "OPEN_BALANCE";

const CONTACTS_COPY = {
  en: {
    title: "Contacts CRM, Loyalty & Receivable Settlement",
    subtitle:
      "Customer and vendor directory, loyalty points ledger, document history, and 1-click double-entry AR settlements.",
    newContactBtn: "New Contact",
    kpiTotal: "Total Contacts",
    kpiOpenAr: "Open Receivables (AR)",
    kpiLoyalty: "Loyalty Points Issued",
    kpiVendors: "Active Vendors",
    tabAll: "All",
    tabCustomers: "Customers",
    tabVendors: "Vendors",
    tabOpenBalance: "Open Balance",
    searchPlaceholder: "Search name, company, email, phone, or Tax ID...",
    typeCustomer: "Customer",
    typeVendor: "Vendor",
    pointsLabel: "pts",
    docsLabel: "docs",
    openBalance: "Open Balance",
    settledBadge: "Settled",
    creditBadge: "Credit",
    settleBtn: "Settle / Record Payment",
    historyBtn: "Ledger & Docs",
    recentDocsTitle: "Recent Documents",
    recentPaymentsTitle: "Recent Payments",
    noDocs: "No documents linked yet.",
    noPayments: "No payments recorded yet.",
    portalLink: "Portal",
    newModalTitle: "Create Customer or Vendor",
    fieldType: "Relationship Type",
    fieldName: "Full Name / Contact Person",
    fieldCompany: "Company / Studio",
    fieldEmail: "Email Address",
    fieldPhone: "Phone",
    fieldTaxId: "Tax ID / VAT / EIN",
    fieldNotes: "CRM Notes",
    saveContact: "Create Contact",
    cancel: "Cancel",
    settleModalTitle: "Settle Balance / Record Ledger Payment",
    settleModalSub:
      "Posts a balanced double-entry payment journal reducing Accounts Receivable (1200) or adding Customer Credit (2200).",
    currentBalance: "Current Open Balance",
    payFullBtn: "Full Balance",
    payHalfBtn: "50% Partial",
    amountLabel: "Settlement Amount",
    methodLabel: "Settlement Method",
    methodCard: "Card / Terminal (1010)",
    methodBank: "Bank Wire (1010)",
    methodCash: "Register Cash (1000)",
    noteLabel: "Reference / Memo",
    ledgerPreviewTitle: "Live Double-Entry Journal Preview",
    postSettlementBtn: "Post Payment to Double-Entry Ledger",
    settledToast: "Payment recorded and balanced journal entry posted for {name}.",
    emptyContacts: "No contacts match your current filter.",
  },
  fa: {
    title: "مشتریان، طرف‌حساب‌ها و تسویه مطالبات",
    subtitle:
      "مدیریت مشتریان و تأمین‌کنندگان، امتیاز وفاداری، سوابق فاکتورها و ثبت دریافت با سند خودکار حسابداری دوطرفه.",
    newContactBtn: "طرف‌حساب جدید",
    kpiTotal: "کل طرف‌حساب‌ها",
    kpiOpenAr: "مطالبات باز مشتریان",
    kpiLoyalty: "امتیاز وفاداری اعطاشده",
    kpiVendors: "تأمین‌کنندگان فعال",
    tabAll: "همه",
    tabCustomers: "مشتریان",
    tabVendors: "تأمین‌کنندگان",
    tabOpenBalance: "دارای بدهی باز",
    searchPlaceholder: "جستجوی نام، شرکت، ایمیل، تلفن یا شناسه مالیاتی...",
    typeCustomer: "مشتری",
    typeVendor: "تأمین‌کننده",
    pointsLabel: "امتیاز",
    docsLabel: "سند",
    openBalance: "مانده حساب",
    settledBadge: "تسویه",
    creditBadge: "بستانکار",
    settleBtn: "تسویه حساب / ثبت دریافت",
    historyBtn: "سوابق و اسناد",
    recentDocsTitle: "اسناد و فاکتورهای اخیر",
    recentPaymentsTitle: "پرداخت‌های اخیر",
    noDocs: "هنوز سندی ثبت نشده است.",
    noPayments: "هنوز پرداختی ثبت نشده است.",
    portalLink: "پرتال",
    newModalTitle: "افزودن مشتری یا تأمین‌کننده جدید",
    fieldType: "نوع طرف‌حساب",
    fieldName: "نام و نام خانوادگی",
    fieldCompany: "نام شرکت / مجموعه",
    fieldEmail: "ایمیل",
    fieldPhone: "شماره تماس",
    fieldTaxId: "شناسه اقتصادی / مالیاتی",
    fieldNotes: "یادداشت CRM",
    saveContact: "ذخیره طرف‌حساب",
    cancel: "انصراف",
    settleModalTitle: "تسویه مانده حساب و ثبت دریافت در دفتر روزنامه",
    settleModalSub:
      "ثبت سند حسابداری متوازن: بدهکار نقد/بانک و بستانکار حساب‌های دریافتنی (1200) یا پیش‌دریافت مشتری (2200).",
    currentBalance: "مانده بدهی فعلی",
    payFullBtn: "کل مانده",
    payHalfBtn: "۵۰٪ علی‌الحساب",
    amountLabel: "مبلغ دریافتی",
    methodLabel: "روش دریافت",
    methodCard: "کارت‌خوان (1010)",
    methodBank: "حواله بانکی (1010)",
    methodCash: "وجه نقد صندوق (1000)",
    noteLabel: "شماره پیگیری / شرح",
    ledgerPreviewTitle: "پیش‌نمایش سند حسابداری دوطرفه",
    postSettlementBtn: "ثبت نهایی دریافت و سند حسابداری",
    settledToast: "دریافت وجه و سند حسابداری دوطرفه برای {name} ثبت شد.",
    emptyContacts: "طرف‌حسابی با فیلتر انتخابی یافت نشد.",
  },
  ar: {
    title: "إدارة العملاء والولاء وتسوية الذمم",
    subtitle:
      "دليل العملاء والموردين، نقاط الولاء، سجل الفواتير، وتسوية المستحقات مباشرة في دفتر القيد المزدوج.",
    newContactBtn: "جهة اتصال جديدة",
    kpiTotal: "إجمالي الجهات",
    kpiOpenAr: "ذمم مدينة مفتوحة",
    kpiLoyalty: "نقاط الولاء الممنوحة",
    kpiVendors: "الموردون النشطون",
    tabAll: "الكل",
    tabCustomers: "العملاء",
    tabVendors: "الموردون",
    tabOpenBalance: "رصيد مفتوح",
    searchPlaceholder: "ابحث بالاسم أو الشركة أو البريد أو الهاتف أو الرقم الضريبي...",
    typeCustomer: "عميل",
    typeVendor: "مورد",
    pointsLabel: "نقطة",
    docsLabel: "مستند",
    openBalance: "الرصيد المفتوح",
    settledBadge: "مسدد",
    creditBadge: "دائن",
    settleBtn: "تسوية / تسجيل دفعة",
    historyBtn: "السجل والمستندات",
    recentDocsTitle: "أحدث المستندات",
    recentPaymentsTitle: "أحدث الدفعات",
    noDocs: "لا توجد مستندات بعد.",
    noPayments: "لا توجد دفعات مسجلة بعد.",
    portalLink: "البوابة",
    newModalTitle: "إضافة عميل أو مورد جديد",
    fieldType: "نوع العلاقة",
    fieldName: "الاسم الكامل",
    fieldCompany: "الشركة / المؤسسة",
    fieldEmail: "البريد الإلكتروني",
    fieldPhone: "الهاتف",
    fieldTaxId: "الرقم الضريبي",
    fieldNotes: "ملاحظات CRM",
    saveContact: "حفظ جهة الاتصال",
    cancel: "إلغاء",
    settleModalTitle: "تسوية الرصيد وتسجيل قيد الدفع",
    settleModalSub:
      "يُنشئ قيد يومية مزدوج متوازن يخفض الذمم المدينة (1200) أو يضيف رصيداً دائناً للعميل (2200).",
    currentBalance: "الرصيد المستحق الحالي",
    payFullBtn: "كامل الرصيد",
    payHalfBtn: "50% دفعة جزئية",
    amountLabel: "مبلغ الدفعة",
    methodLabel: "طريقة الدفع",
    methodCard: "بطاقة بنكية (1010)",
    methodBank: "تحويل بنكي (1010)",
    methodCash: "نقد الصندوق (1000)",
    noteLabel: "مرجع / ملاحظة",
    ledgerPreviewTitle: "معاينة القيد المحاسبي المزدوج",
    postSettlementBtn: "ترحيل الدفعة إلى دفتر الأستاذ",
    settledToast: "تم تسجيل الدفعة وترحيل القيد المزدوج لـ {name}.",
    emptyContacts: "لا توجد جهات اتصال مطابقة.",
  },
  es: {
    title: "CRM de Contactos, Fidelidad y Cobros",
    subtitle:
      "Directorio de clientes y proveedores, puntos de fidelidad, historial y liquidación directa en partida doble.",
    newContactBtn: "Nuevo Contacto",
    kpiTotal: "Contactos Totales",
    kpiOpenAr: "Por Cobrar (AR)",
    kpiLoyalty: "Puntos de Fidelidad",
    kpiVendors: "Proveedores",
    tabAll: "Todos",
    tabCustomers: "Clientes",
    tabVendors: "Proveedores",
    tabOpenBalance: "Con Saldo Pendiente",
    searchPlaceholder: "Buscar nombre, empresa, email, teléfono o NIF/CIF...",
    typeCustomer: "Cliente",
    typeVendor: "Proveedor",
    pointsLabel: "pts",
    docsLabel: "docs",
    openBalance: "Saldo Abierto",
    settledBadge: "Al día",
    creditBadge: "A favor",
    settleBtn: "Liquidar / Registrar Pago",
    historyBtn: "Historial",
    recentDocsTitle: "Documentos Recientes",
    recentPaymentsTitle: "Pagos Recientes",
    noDocs: "Sin documentos asociados.",
    noPayments: "Sin pagos registrados.",
    portalLink: "Portal",
    newModalTitle: "Crear Cliente o Proveedor",
    fieldType: "Tipo de Contacto",
    fieldName: "Nombre Completo",
    fieldCompany: "Empresa / Estudio",
    fieldEmail: "Correo Electrónico",
    fieldPhone: "Teléfono",
    fieldTaxId: "NIF / CIF / Tax ID",
    fieldNotes: "Notas CRM",
    saveContact: "Crear Contacto",
    cancel: "Cancelar",
    settleModalTitle: "Liquidar Saldo / Registrar Cobro en Libro Mayor",
    settleModalSub:
      "Genera un asiento de partida doble reduciendo Cuentas por Cobrar (1200) o abonando Crédito de Cliente (2200).",
    currentBalance: "Saldo Pendiente Actual",
    payFullBtn: "Saldo Total",
    payHalfBtn: "50% Parcial",
    amountLabel: "Importe del Cobro",
    methodLabel: "Método de Cobro",
    methodCard: "Tarjeta (1010)",
    methodBank: "Transferencia Bancaria (1010)",
    methodCash: "Efectivo en Caja (1000)",
    noteLabel: "Referencia / Nota",
    ledgerPreviewTitle: "Vista Previa del Asiento Contable",
    postSettlementBtn: "Contabilizar Cobro en Libro Mayor",
    settledToast: "Cobro registrado y asiento cuadrado contabilizado para {name}.",
    emptyContacts: "Ningún contacto coincide con el filtro actual.",
  },
} as const;

export default function ContactsPage() {
  const { locale, currency, fmtMoney, fmtDate } = useKasa();
  const copy = CONTACTS_COPY[locale] ?? CONTACTS_COPY.en;
  const currencyMeta = getCurrencyMeta(currency);

  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<ContactFilter>("ALL");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Create Contact Modal
  const [newOpen, setNewOpen] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [cType, setCType] = useState<"CUSTOMER" | "VENDOR">("CUSTOMER");
  const [cName, setCName] = useState("");
  const [cCompany, setCCompany] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cTaxId, setCTaxId] = useState("");
  const [cNotes, setCNotes] = useState("");

  // Settle Balance Modal
  const [settleTarget, setSettleTarget] = useState<ContactRecord | null>(null);
  const [settleMajor, setSettleMajor] = useState<string>("");
  const [settleMethod, setSettleMethod] = useState<"CARD" | "CASH" | "BANK">("BANK");
  const [settleNote, setSettleNote] = useState<string>("");
  const [submittingSettle, setSubmittingSettle] = useState(false);

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/contacts", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setContacts(Array.isArray(json.contacts) ? json.contacts : []);
      }
    } catch (err) {
      console.error("Failed to fetch contacts:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchContacts();
  }, [fetchContacts]);

  const kpis = useMemo(() => {
    const customers = contacts.filter((c) => c.type === "CUSTOMER").length;
    const vendors = contacts.filter((c) => c.type === "VENDOR").length;
    const openArMinor = contacts.reduce(
      (sum, c) => (c.balanceMinor > 0 ? sum + c.balanceMinor : sum),
      0
    );
    const totalPoints = contacts.reduce((sum, c) => sum + (c.loyaltyPoints ?? 0), 0);
    const withOpen = contacts.filter((c) => c.balanceMinor > 0).length;
    return { total: contacts.length, customers, vendors, openArMinor, totalPoints, withOpen };
  }, [contacts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (filter === "CUSTOMER" && c.type !== "CUSTOMER") return false;
      if (filter === "VENDOR" && c.type !== "VENDOR") return false;
      if (filter === "OPEN_BALANCE" && c.balanceMinor <= 0) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.company ?? "").toLowerCase().includes(q) ||
        (c.email ?? "").toLowerCase().includes(q) ||
        (c.phone ?? "").toLowerCase().includes(q) ||
        (c.taxNumber ?? "").toLowerCase().includes(q)
      );
    });
  }, [contacts, filter, search]);

  const handleCreateContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    setSavingNew(true);
    try {
      const res = await fetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: cType,
          name: cName.trim(),
          company: cCompany.trim() || null,
          email: cEmail.trim() || null,
          phone: cPhone.trim() || null,
          taxNumber: cTaxId.trim() || null,
          notes: cNotes.trim() || null,
        }),
      });
      if (res.ok) {
        setNewOpen(false);
        setCName("");
        setCCompany("");
        setCEmail("");
        setCPhone("");
        setCTaxId("");
        setCNotes("");
        await fetchContacts();
      }
    } finally {
      setSavingNew(false);
    }
  };

  const openSettleModal = (contact: ContactRecord) => {
    setSettleTarget(contact);
    const defaultMinor = contact.balanceMinor > 0 ? contact.balanceMinor : toMinor(50, currency);
    setSettleMajor(String(fromMinor(defaultMinor, currency)));
    setSettleMethod("BANK");
    setSettleNote("");
  };

  const settlePreviewMinor = useMemo(() => {
    const val = Number.parseFloat(settleMajor);
    return Number.isFinite(val) && val > 0 ? toMinor(val, currency) : 0;
  }, [settleMajor, currency]);

  const handleSettleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget || settlePreviewMinor <= 0) return;
    setSubmittingSettle(true);
    try {
      const res = await fetch(`/api/contacts/${settleTarget.id}/settle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountMinor: settlePreviewMinor,
          method: settleMethod,
          note: settleNote.trim() || undefined,
        }),
      });
      if (res.ok) {
        const targetName = settleTarget.name;
        setSettleTarget(null);
        setBanner(copy.settledToast.replace("{name}", targetName));
        await fetchContacts();
      }
    } finally {
      setSubmittingSettle(false);
    }
  };

  const arPortionMinor = settleTarget
    ? Math.min(Math.max(0, settleTarget.balanceMinor), settlePreviewMinor)
    : 0;
  const creditPortionMinor = Math.max(0, settlePreviewMinor - arPortionMinor);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1 text-start">
          <h1 className="text-2xl font-semibold tracking-tight text-kasa-fg">
            {copy.title}
          </h1>
          <p className="text-sm text-kasa-muted">{copy.subtitle}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void fetchContacts()}
            className="rounded-lg border border-kasa-border bg-kasa-surface p-2 text-kasa-muted transition hover:bg-kasa-panel hover:text-kasa-fg"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-kasa-accent px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>{copy.newContactBtn}</span>
          </button>
        </div>
      </div>

      {banner && (
        <div className="flex items-center justify-between rounded-xl border border-kasa-accent/35 bg-kasa-accent/10 px-4 py-3 text-xs font-medium text-kasa-accent">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4" />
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

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="kasa-card p-4 text-start">
          <div className="flex items-center justify-between text-xs text-kasa-muted">
            <span>{copy.kpiTotal}</span>
            <Users className="h-4 w-4 text-kasa-accent" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-kasa-fg tabular-nums">
            {kpis.total}
          </div>
        </div>

        <div className="kasa-card p-4 text-start">
          <div className="flex items-center justify-between text-xs text-kasa-muted">
            <span>{copy.kpiOpenAr}</span>
            <Wallet className="h-4 w-4 text-kasa-warning" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-kasa-warning tabular-nums">
            {fmtMoney(kpis.openArMinor)}
          </div>
        </div>

        <div className="kasa-card p-4 text-start">
          <div className="flex items-center justify-between text-xs text-kasa-muted">
            <span>{copy.kpiLoyalty}</span>
            <Award className="h-4 w-4 text-kasa-accent" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-kasa-fg tabular-nums">
            {kpis.totalPoints}
          </div>
        </div>

        <div className="kasa-card p-4 text-start">
          <div className="flex items-center justify-between text-xs text-kasa-muted">
            <span>{copy.kpiVendors}</span>
            <Building2 className="h-4 w-4 text-kasa-ledger" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-kasa-fg tabular-nums">
            {kpis.vendors}
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "ALL", label: copy.tabAll, count: kpis.total },
              { id: "CUSTOMER", label: copy.tabCustomers, count: kpis.customers },
              { id: "VENDOR", label: copy.tabVendors, count: kpis.vendors },
              { id: "OPEN_BALANCE", label: copy.tabOpenBalance, count: kpis.withOpen },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filter === t.id
                  ? "bg-kasa-fg text-kasa-canvas shadow-sm"
                  : "border border-kasa-border bg-kasa-surface text-kasa-muted hover:text-kasa-fg"
              }`}
            >
              <span>{t.label}</span>
              <span className="rounded-full bg-kasa-panel/40 px-1.5 text-[10px] tabular-nums">
                {t.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-kasa-subtle" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={copy.searchPlaceholder}
            className="w-full rounded-lg border border-kasa-border bg-kasa-surface py-1.5 ps-9 pe-3 text-xs text-kasa-fg placeholder:text-kasa-subtle focus:border-kasa-accent focus:outline-none"
          />
        </div>
      </div>

      {/* Contacts Cards List */}
      {loading ? (
        <div className="kasa-card flex items-center justify-center gap-2 p-10 text-xs text-kasa-muted">
          <RefreshCw className="h-4 w-4 animate-spin text-kasa-accent" />
          <span>Loading contacts...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="kasa-card p-10 text-center text-xs text-kasa-muted">
          {copy.emptyContacts}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((contact) => {
            const docCount =
              contact._count?.documents ?? contact.documents?.length ?? 0;
            const isExpanded = expandedId === contact.id;
            const initials = contact.name
              .split(" ")
              .map((w) => w[0])
              .slice(0, 2)
              .join("")
              .toUpperCase();

            return (
              <div key={contact.id} className="kasa-card overflow-hidden">
                <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                  {/* Left Identity */}
                  <div className="flex items-start gap-3.5 text-start">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                        contact.type === "VENDOR"
                          ? "bg-kasa-ledger/15 text-kasa-ledger"
                          : "bg-kasa-accent/15 text-kasa-accent"
                      }`}
                    >
                      {initials || "K"}
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-kasa-fg">
                          {contact.name}
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            contact.type === "VENDOR"
                              ? "bg-kasa-ledger/15 text-kasa-ledger"
                              : "bg-kasa-panel text-kasa-muted border border-kasa-border"
                          }`}
                        >
                          {contact.type === "VENDOR"
                            ? copy.typeVendor
                            : copy.typeCustomer}
                        </span>
                        {contact.loyaltyPoints > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-kasa-accent/15 px-2 py-0.5 text-[10px] font-semibold text-kasa-accent tabular-nums">
                            <Award className="h-3 w-3" />
                            {contact.loyaltyPoints} {copy.pointsLabel}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-full bg-kasa-panel px-2 py-0.5 text-[10px] font-medium text-kasa-muted tabular-nums">
                          <FileText className="h-2.5 w-2.5" />
                          {docCount} {copy.docsLabel}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-kasa-muted">
                        {contact.company && (
                          <span className="inline-flex items-center gap-1 font-medium text-kasa-fg">
                            <Building2 className="h-3 w-3 text-kasa-subtle" />
                            {contact.company}
                          </span>
                        )}
                        {contact.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="h-3 w-3 text-kasa-subtle" />
                            {contact.email}
                          </span>
                        )}
                        {contact.phone && (
                          <span className="inline-flex items-center gap-1" dir="ltr">
                            <Phone className="h-3 w-3 text-kasa-subtle" />
                            {contact.phone}
                          </span>
                        )}
                        {contact.taxNumber && (
                          <span className="font-mono text-[11px] text-kasa-subtle">
                            {contact.taxNumber}
                          </span>
                        )}
                      </div>

                      {contact.notes && (
                        <p className="text-xs text-kasa-subtle">{contact.notes}</p>
                      )}
                    </div>
                  </div>

                  {/* Right Balance & Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-kasa-border pt-3 lg:justify-end lg:border-t-0 lg:pt-0">
                    <div className="text-start lg:text-end">
                      <div className="text-[11px] text-kasa-muted">
                        {copy.openBalance}
                      </div>
                      {contact.balanceMinor > 0 ? (
                        <div className="text-base font-bold text-kasa-warning tabular-nums">
                          {fmtMoney(contact.balanceMinor)}
                        </div>
                      ) : contact.balanceMinor < 0 ? (
                        <div className="text-base font-bold text-kasa-info tabular-nums">
                          {fmtMoney(Math.abs(contact.balanceMinor))} ({copy.creditBadge})
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1 text-xs font-semibold text-kasa-accent">
                          <Check className="h-3.5 w-3.5" />
                          <span>{copy.settledBadge}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {contact.type === "CUSTOMER" && (
                        <button
                          type="button"
                          onClick={() => openSettleModal(contact)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                            contact.balanceMinor > 0
                              ? "bg-kasa-accent text-white shadow-sm hover:bg-kasa-accent-hover"
                              : "border border-kasa-border bg-kasa-surface text-kasa-fg hover:bg-kasa-panel"
                          }`}
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          <span>{copy.settleBtn}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : contact.id)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-kasa-border bg-kasa-surface px-2.5 py-2 text-xs font-medium text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
                      >
                        <span>{copy.historyBtn}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expandable Documents & Payments Drawer */}
                {isExpanded && (
                  <div className="grid grid-cols-1 gap-4 border-t border-kasa-border bg-kasa-panel/45 p-5 md:grid-cols-2">
                    <div className="space-y-2 text-start">
                      <div className="text-xs font-semibold text-kasa-fg">
                        {copy.recentDocsTitle}
                      </div>
                      {!contact.documents || contact.documents.length === 0 ? (
                        <div className="text-xs text-kasa-muted">{copy.noDocs}</div>
                      ) : (
                        <div className="space-y-1.5">
                          {contact.documents.map((doc) => (
                            <div
                              key={doc.id}
                              className="flex items-center justify-between rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <Link
                                  href={`/documents/${doc.id}`}
                                  className="font-mono font-semibold text-kasa-fg hover:text-kasa-accent hover:underline"
                                >
                                  {doc.number}
                                </Link>
                                <span className="text-[11px] text-kasa-muted">
                                  {fmtDate(doc.issuedAt)}
                                </span>
                                <span className="rounded bg-kasa-panel px-1.5 py-0.5 text-[10px] font-semibold text-kasa-muted">
                                  {doc.status}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-kasa-fg tabular-nums">
                                  {fmtMoney(doc.totalMinor, doc.currency as CurrencyCode)}
                                </span>
                                <Link
                                  href={`/p/${doc.publicToken}`}
                                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-kasa-accent hover:underline"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  {copy.portalLink}
                                </Link>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 text-start">
                      <div className="text-xs font-semibold text-kasa-fg">
                        {copy.recentPaymentsTitle}
                      </div>
                      {!contact.payments || contact.payments.length === 0 ? (
                        <div className="text-xs text-kasa-muted">
                          {copy.noPayments}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {contact.payments.map((pay) => (
                            <div
                              key={pay.id}
                              className="flex items-center justify-between rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <span className="rounded bg-kasa-accent/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-kasa-accent">
                                  {pay.method}
                                </span>
                                <span className="text-[11px] text-kasa-muted">
                                  {fmtDate(pay.createdAt)}
                                </span>
                                {pay.reference && (
                                  <span className="truncate text-[11px] text-kasa-subtle">
                                    {pay.reference}
                                  </span>
                                )}
                              </div>
                              <span className="font-semibold text-kasa-accent tabular-nums">
                                +{fmtMoney(pay.amountMinor, pay.currency as CurrencyCode)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================================
         NEW CONTACT MODAL
         ============================================================================ */}
      {newOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="kasa-card w-full max-w-md p-6 shadow-kasa-elevated">
            <div className="flex items-center justify-between border-b border-kasa-border pb-3">
              <h2 className="text-base font-semibold text-kasa-fg">
                {copy.newModalTitle}
              </h2>
              <button
                type="button"
                onClick={() => setNewOpen(false)}
                className="rounded-lg p-1 text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateContact} className="mt-4 space-y-3.5 text-xs">
              <div className="text-start">
                <label className="mb-1 block font-medium text-kasa-muted">
                  {copy.fieldType}
                </label>
                <select
                  value={cType}
                  onChange={(e) =>
                    setCType(e.target.value as "CUSTOMER" | "VENDOR")
                  }
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                >
                  <option value="CUSTOMER">{copy.typeCustomer}</option>
                  <option value="VENDOR">{copy.typeVendor}</option>
                </select>
              </div>

              <div className="text-start">
                <label className="mb-1 block font-medium text-kasa-muted">
                  {copy.fieldName} *
                </label>
                <input
                  type="text"
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                />
              </div>

              <div className="text-start">
                <label className="mb-1 block font-medium text-kasa-muted">
                  {copy.fieldCompany}
                </label>
                <input
                  type="text"
                  value={cCompany}
                  onChange={(e) => setCCompany(e.target.value)}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="text-start">
                  <label className="mb-1 block font-medium text-kasa-muted">
                    {copy.fieldEmail}
                  </label>
                  <input
                    type="email"
                    value={cEmail}
                    onChange={(e) => setCEmail(e.target.value)}
                    className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                  />
                </div>
                <div className="text-start">
                  <label className="mb-1 block font-medium text-kasa-muted">
                    {copy.fieldPhone}
                  </label>
                  <input
                    type="text"
                    value={cPhone}
                    onChange={(e) => setCPhone(e.target.value)}
                    className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                  />
                </div>
              </div>

              <div className="text-start">
                <label className="mb-1 block font-medium text-kasa-muted">
                  {copy.fieldTaxId}
                </label>
                <input
                  type="text"
                  value={cTaxId}
                  onChange={(e) => setCTaxId(e.target.value)}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 font-mono text-kasa-fg"
                />
              </div>

              <div className="text-start">
                <label className="mb-1 block font-medium text-kasa-muted">
                  {copy.fieldNotes}
                </label>
                <textarea
                  rows={2}
                  value={cNotes}
                  onChange={(e) => setCNotes(e.target.value)}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-kasa-border pt-3">
                <button
                  type="button"
                  onClick={() => setNewOpen(false)}
                  className="rounded-lg border border-kasa-border bg-kasa-surface px-4 py-2 font-medium text-kasa-muted hover:text-kasa-fg"
                >
                  {copy.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingNew}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-kasa-accent px-4 py-2 font-semibold text-white hover:bg-kasa-accent-hover disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{copy.saveContact}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================================
         SETTLE BALANCE / RECORD DOUBLE-ENTRY PAYMENT MODAL
         ============================================================================ */}
      {settleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="kasa-card w-full max-w-lg p-6 shadow-kasa-elevated">
            <div className="flex items-start justify-between gap-3 border-b border-kasa-border pb-3">
              <div className="text-start">
                <h2 className="text-base font-semibold text-kasa-fg">
                  {copy.settleModalTitle}
                </h2>
                <p className="mt-0.5 text-xs text-kasa-muted">
                  {settleTarget.name} · {copy.settleModalSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="rounded-lg p-1 text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSettleSubmit} className="mt-4 space-y-4 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-kasa-border bg-kasa-panel px-4 py-3">
                <span className="font-medium text-kasa-muted">
                  {copy.currentBalance}
                </span>
                <span className="text-base font-bold text-kasa-warning tabular-nums">
                  {fmtMoney(Math.max(0, settleTarget.balanceMinor))}
                </span>
              </div>

              <div className="text-start">
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="font-medium text-kasa-muted">
                    {copy.amountLabel} ({currency})
                  </label>
                  {settleTarget.balanceMinor > 0 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setSettleMajor(
                            String(fromMinor(settleTarget.balanceMinor, currency))
                          )
                        }
                        className="rounded border border-kasa-border bg-kasa-panel px-2 py-0.5 text-[11px] font-semibold text-kasa-fg hover:border-kasa-accent"
                      >
                        {copy.payFullBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSettleMajor(
                            String(
                              fromMinor(
                                Math.round(settleTarget.balanceMinor / 2),
                                currency
                              )
                            )
                          )
                        }
                        className="rounded border border-kasa-border bg-kasa-panel px-2 py-0.5 text-[11px] font-medium text-kasa-muted hover:text-kasa-fg"
                      >
                        {copy.payHalfBtn}
                      </button>
                    </div>
                  )}
                </div>
                <input
                  type="number"
                  required
                  min={currencyMeta.decimals === 0 ? "1" : "0.01"}
                  step={currencyMeta.decimals === 0 ? "1" : "0.01"}
                  value={settleMajor}
                  onChange={(e) => setSettleMajor(e.target.value)}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2.5 text-sm font-bold text-kasa-fg tabular-nums focus:border-kasa-accent focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(
                  [
                    { id: "BANK", label: copy.methodBank, icon: Landmark },
                    { id: "CARD", label: copy.methodCard, icon: CreditCard },
                    { id: "CASH", label: copy.methodCash, icon: Wallet },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSettleMethod(m.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 font-semibold transition ${
                        settleMethod === m.id
                          ? "border-kasa-accent bg-kasa-accent/10 text-kasa-accent"
                          : "border-kasa-border bg-kasa-surface text-kasa-muted hover:text-kasa-fg"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="text-start">
                <label className="mb-1 block font-medium text-kasa-muted">
                  {copy.noteLabel}
                </label>
                <input
                  type="text"
                  value={settleNote}
                  onChange={(e) => setSettleNote(e.target.value)}
                  placeholder="WIRE-2026 / Receipt Ref..."
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-2 text-kasa-fg"
                />
              </div>

              {/* Double-Entry Journal Preview */}
              {settlePreviewMinor > 0 && (
                <div className="rounded-xl border border-kasa-ledger/30 bg-kasa-ledger-soft p-3.5 text-start space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-kasa-ledger">
                    <span className="inline-flex items-center gap-1.5">
                      <Scale className="h-3.5 w-3.5" />
                      {copy.ledgerPreviewTitle}
                    </span>
                    <span className="rounded-full bg-kasa-accent/15 px-2 py-0.5 text-[10px] text-kasa-accent">
                      Dr === Cr ✓
                    </span>
                  </div>
                  <div className="space-y-1 font-mono text-[11px]">
                    <div className="flex items-center justify-between text-kasa-fg">
                      <span>
                        Dr {settleMethod === "CASH" ? "1000 Cash on Hand" : "1010 Card & Bank Clearing"}
                      </span>
                      <span className="font-bold tabular-nums">
                        {fmtMoney(settlePreviewMinor)}
                      </span>
                    </div>
                    {arPortionMinor > 0 && (
                      <div className="flex items-center justify-between text-kasa-ledger">
                        <span>Cr 1200 Accounts Receivable</span>
                        <span className="font-bold tabular-nums">
                          {fmtMoney(arPortionMinor)}
                        </span>
                      </div>
                    )}
                    {creditPortionMinor > 0 && (
                      <div className="flex items-center justify-between text-kasa-ledger">
                        <span>Cr 2200 Customer Credits</span>
                        <span className="font-bold tabular-nums">
                          {fmtMoney(creditPortionMinor)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-kasa-border pt-4">
                <button
                  type="button"
                  onClick={() => setSettleTarget(null)}
                  className="rounded-lg border border-kasa-border bg-kasa-surface px-4 py-2 font-medium text-kasa-muted hover:text-kasa-fg"
                >
                  {copy.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submittingSettle || settlePreviewMinor <= 0}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-kasa-accent px-4 py-2 font-semibold text-white hover:bg-kasa-accent-hover disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{copy.postSettlementBtn}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
