"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Scale,
  Search,
  X,
} from "lucide-react";
import { useKasa } from "@/components/KasaProvider";
import type { CurrencyCode } from "@/lib/money";
import type { LocaleCode } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface DocumentLineSummary {
  id: string;
  title: string;
  qty: number;
  returnedQty: number;
  lineTotalMinor: number;
}

interface ContactSummary {
  id: string;
  name: string;
  company: string | null;
  email: string | null;
}

interface DocumentRow {
  id: string;
  number: string;
  docType: "INVOICE" | "QUOTE" | "RECURRING" | "RETURN" | string;
  status: "DRAFT" | "OPEN" | "PAID" | "PARTIAL" | "VOID" | string;
  currency: string;
  contactId: string | null;
  customerName: string | null;
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  totalMinor: number;
  paidMinor: number;
  publicToken: string;
  recurringInterval: string | null;
  nextRunDate: string | null;
  notes: string | null;
  issuedAt: string;
  dueAt: string | null;
  contact?: ContactSummary | null;
  lines?: DocumentLineSummary[];
}

type FilterTab = "ALL" | "INVOICES" | "QUOTES" | "RECURRING" | "UNPAID";

const DOCS_STRINGS: Record<LocaleCode, Record<string, string>> = {
  en: {
    title: "Documents & Recurring Hub",
    subtitle: "Invoices, quotes, automated billing schedules & public client links",
    newInPos: "New in Flow Register",
    tabAll: "All",
    tabInvoices: "Invoices",
    tabQuotes: "Quotes",
    tabRecurring: "Recurring",
    tabUnpaid: "Unpaid / Open",
    searchPlaceholder: "Search number, customer, company, or item...",
    kpiInvoiced: "Total Invoiced",
    kpiCollected: "Collected Paid",
    kpiReceivables: "Open Receivables (AR)",
    kpiQuotesRecurring: "Quotes & Recurring",
    colDocument: "Document",
    colCustomer: "Customer",
    colIssued: "Issued / Schedule",
    colStatus: "Status",
    colTotal: "Total",
    colPaid: "Paid / Due",
    colActions: "Actions",
    walkIn: "Walk-in Customer",
    recurringBadge: "Recurring",
    returnedBadge: "Returned",
    dueLabel: "Due",
    view: "View",
    copyToPos: "Copy to POS",
    clientPortal: "Client Portal",
    emptyTitle: "No matching documents",
    emptyHint: "Adjust your search or create a new sale or quote in Flow Register.",
    loading: "Loading documents...",
    accountantNote:
      "Ledger Control: Open & Partial invoices map directly to Account 1100 (Accounts Receivable); Quotes carry zero GL impact until converted.",
    statusPaid: "PAID",
    statusOpen: "OPEN",
    statusPartial: "PARTIAL",
    statusQuote: "QUOTE",
    statusVoid: "VOID",
  },
  fa: {
    title: "مرکز فاکتورها و اسناد دوره‌ای",
    subtitle: "فاکتورهای فروش، پیش‌فاکتورها، صورتحساب‌های ماهانه و لینک پورتال مشتری",
    newInPos: "ثبت جدید در صندوق",
    tabAll: "همه",
    tabInvoices: "فاکتورها",
    tabQuotes: "پیش‌فاکتورها",
    tabRecurring: "دوره‌ای",
    tabUnpaid: "باز / تسویه‌نشده",
    searchPlaceholder: "جستجوی شماره سند، مشتری، شرکت یا کالا...",
    kpiInvoiced: "جمع کل فاکتورها",
    kpiCollected: "وصول‌شده",
    kpiReceivables: "مطالبات باز (AR)",
    kpiQuotesRecurring: "پیش‌فاکتور و دوره‌ای",
    colDocument: "شماره سند",
    colCustomer: "مشتری",
    colIssued: "تاریخ صدور / سررسید",
    colStatus: "وضعیت",
    colTotal: "مبلغ کل",
    colPaid: "پرداختی / مانده",
    colActions: "عملیات سریع",
    walkIn: "مشتری حضوری",
    recurringBadge: "دوره‌ای",
    returnedBadge: "مرجوعی",
    dueLabel: "مانده",
    view: "مشاهده",
    copyToPos: "کپی در صندوق",
    clientPortal: "پورتال مشتری",
    emptyTitle: "سندی یافت نشد",
    emptyHint: "فیلتر جستجو را تغییر دهید یا سند جدیدی در صندوق فروش ثبت کنید.",
    loading: "در حال بارگذاری اسناد...",
    accountantNote:
      "کنترل دفتر کل: فاکتورهای باز و پرداخت جزئی مستقیماً با حساب ۱۱۰۰ (حساب‌های دریافتنی) تطبیق دارند؛ پیش‌فاکتورها اثر حسابداری ندارند.",
    statusPaid: "تسویه شده",
    statusOpen: "باز",
    statusPartial: "پرداخت جزئی",
    statusQuote: "پیش‌فاکتور",
    statusVoid: "باطل",
  },
  ar: {
    title: "مركز الفواتير والمستندات المتكررة",
    subtitle: "الفواتير، عروض الأسعار، الفوترة الدورية وروابط بوابة العملاء",
    newInPos: "جديد في نقطة البيع",
    tabAll: "الكل",
    tabInvoices: "الفواتير",
    tabQuotes: "عروض الأسعار",
    tabRecurring: "المتكررة",
    tabUnpaid: "غير مدفوعة / مفتوحة",
    searchPlaceholder: "ابحث برقم المستند أو العميل أو العنصر...",
    kpiInvoiced: "إجمالي الفواتير",
    kpiCollected: "المحصّل",
    kpiReceivables: "ذمم مدينة مفتوحة",
    kpiQuotesRecurring: "عروض ومتكررة",
    colDocument: "المستند",
    colCustomer: "العميل",
    colIssued: "التاريخ / الاستحقاق",
    colStatus: "الحالة",
    colTotal: "الإجمالي",
    colPaid: "المدفوع / المتبقي",
    colActions: "إجراءات",
    walkIn: "عميل مباشر",
    recurringBadge: "متكرر",
    returnedBadge: "مرتجع",
    dueLabel: "متبقي",
    view: "عرض",
    copyToPos: "نسخ لنقطة البيع",
    clientPortal: "بوابة العميل",
    emptyTitle: "لا توجد مستندات مطابقة",
    emptyHint: "عدّل البحث أو أنشئ فاتورة جديدة من نقطة البيع.",
    loading: "جاري تحميل المستندات...",
    accountantNote:
      "مراقبة دفتر الأستاذ: الفواتير المفتوحة والجزئية ترتبط مباشرة بحساب 1100 (الذمم المدينة)؛ عروض الأسعار لا تؤثر على القيود.",
    statusPaid: "مدفوعة",
    statusOpen: "مفتوحة",
    statusPartial: "جزئية",
    statusQuote: "عرض سعر",
    statusVoid: "ملغاة",
  },
  es: {
    title: "Centro de Documentos y Recurrentes",
    subtitle: "Facturas, presupuestos, cobros periódicos y portal público de clientes",
    newInPos: "Nuevo en Caja TPV",
    tabAll: "Todos",
    tabInvoices: "Facturas",
    tabQuotes: "Presupuestos",
    tabRecurring: "Recurrentes",
    tabUnpaid: "Pendientes / Abiertas",
    searchPlaceholder: "Buscar número, cliente, empresa o artículo...",
    kpiInvoiced: "Total Facturado",
    kpiCollected: "Cobrado",
    kpiReceivables: "Por Cobrar (AR)",
    kpiQuotesRecurring: "Presupuestos y Rec.",
    colDocument: "Documento",
    colCustomer: "Cliente",
    colIssued: "Emisión / Vencimiento",
    colStatus: "Estado",
    colTotal: "Total",
    colPaid: "Pagado / Pendiente",
    colActions: "Acciones",
    walkIn: "Cliente de Mostrador",
    recurringBadge: "Recurrente",
    returnedBadge: "Devolución",
    dueLabel: "Pendiente",
    view: "Ver",
    copyToPos: "Copiar a TPV",
    clientPortal: "Portal Cliente",
    emptyTitle: "No hay documentos coincidentes",
    emptyHint: "Ajusta tu búsqueda o crea una nueva venta en Caja TPV.",
    loading: "Cargando documentos...",
    accountantNote:
      "Control Contable: Las facturas abiertas/parciales concilian con la cuenta 1100 (Clientes); los presupuestos no generan asiento.",
    statusPaid: "PAGADA",
    statusOpen: "ABIERTA",
    statusPartial: "PARCIAL",
    statusQuote: "PRESUPUESTO",
    statusVoid: "ANULADA",
  },
};

export default function DocumentsHubPage() {
  const { locale, lens, fmtMoney, fmtDate } = useKasa();
  const s = DOCS_STRINGS[locale] ?? DOCS_STRINGS.en;

  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [tab, setTab] = useState<FilterTab>("ALL");
  const [query, setQuery] = useState<string>("");

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/documents", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setDocuments(Array.isArray(data.documents) ? data.documents : []);
      }
    } catch {
      // ignore network error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDocuments();
  }, [fetchDocuments]);

  const metrics = useMemo(() => {
    let invoicedMinor = 0;
    let collectedMinor = 0;
    let openArMinor = 0;
    let quotesAndRecurringCount = 0;

    for (const doc of documents) {
      if (doc.docType === "INVOICE") {
        invoicedMinor += doc.totalMinor;
        collectedMinor += doc.paidMinor;
        openArMinor += Math.max(0, doc.totalMinor - doc.paidMinor);
      } else if (doc.docType === "QUOTE" || doc.docType === "RECURRING") {
        quotesAndRecurringCount += 1;
      }
    }

    return {
      invoicedMinor,
      collectedMinor,
      openArMinor,
      quotesAndRecurringCount,
    };
  }, [documents]);

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((doc) => {
      if (tab === "INVOICES" && doc.docType !== "INVOICE") return false;
      if (tab === "QUOTES" && doc.docType !== "QUOTE") return false;
      if (
        tab === "RECURRING" &&
        doc.docType !== "RECURRING" &&
        !doc.recurringInterval
      ) {
        return false;
      }
      if (tab === "UNPAID") {
        const isUnpaidInvoice =
          doc.docType === "INVOICE" &&
          (doc.status === "OPEN" ||
            doc.status === "PARTIAL" ||
            doc.totalMinor > doc.paidMinor);
        if (!isUnpaidInvoice) return false;
      }

      if (!q) return true;
      const inNumber = doc.number.toLowerCase().includes(q);
      const inCustomer = (doc.customerName ?? "").toLowerCase().includes(q);
      const inContact =
        (doc.contact?.name ?? "").toLowerCase().includes(q) ||
        (doc.contact?.company ?? "").toLowerCase().includes(q) ||
        (doc.contact?.email ?? "").toLowerCase().includes(q);
      const inLines = (doc.lines ?? []).some((l) =>
        l.title.toLowerCase().includes(q)
      );
      return inNumber || inCustomer || inContact || inLines;
    });
  }, [documents, tab, query]);

  const tabCounts = useMemo(() => {
    return {
      ALL: documents.length,
      INVOICES: documents.filter((d) => d.docType === "INVOICE").length,
      QUOTES: documents.filter((d) => d.docType === "QUOTE").length,
      RECURRING: documents.filter(
        (d) => d.docType === "RECURRING" || Boolean(d.recurringInterval)
      ).length,
      UNPAID: documents.filter(
        (d) =>
          d.docType === "INVOICE" &&
          (d.status === "OPEN" ||
            d.status === "PARTIAL" ||
            d.totalMinor > d.paidMinor)
      ).length,
    };
  }, [documents]);

  const renderStatusPill = (doc: DocumentRow) => {
    if (doc.docType === "QUOTE") {
      return (
        <span className="inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
          {s.statusQuote}
        </span>
      );
    }
    if (doc.status === "PAID") {
      return (
        <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
          {s.statusPaid}
        </span>
      );
    }
    if (doc.status === "PARTIAL") {
      return (
        <span className="inline-flex items-center rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
          {s.statusPartial}
        </span>
      );
    }
    if (doc.status === "VOID") {
      return (
        <span className="inline-flex items-center rounded-full border border-kasa-border bg-kasa-panel px-2.5 py-0.5 text-[11px] font-semibold text-kasa-muted">
          {s.statusVoid}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full border border-indigo-500/35 bg-indigo-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
        {s.statusOpen}
      </span>
    );
  };

  return (
    <div className="mx-auto max-w-[1360px] space-y-5 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-kasa-fg sm:text-2xl">
            {s.title}
          </h1>
          <p className="mt-0.5 text-xs text-kasa-muted sm:text-sm">
            {s.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchDocuments()}
            className="inline-flex items-center justify-center rounded-lg border border-kasa-border bg-kasa-surface p-2 text-kasa-muted transition hover:bg-kasa-panel hover:text-kasa-fg"
            title="Refresh"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </button>

          <Link
            href="/pos"
            className="inline-flex items-center gap-1.5 rounded-lg bg-kasa-accent px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover"
          >
            <Plus className="h-4 w-4" />
            <span>{s.newInPos}</span>
          </Link>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="kasa-card p-4">
          <div className="text-xs font-medium text-kasa-muted">
            {s.kpiInvoiced}
          </div>
          <div className="mt-1.5 text-xl font-bold tracking-tight tabular-nums text-kasa-fg">
            {fmtMoney(metrics.invoicedMinor)}
          </div>
        </div>

        <div className="kasa-card p-4">
          <div className="text-xs font-medium text-kasa-muted">
            {s.kpiCollected}
          </div>
          <div className="mt-1.5 text-xl font-bold tracking-tight tabular-nums text-kasa-accent">
            {fmtMoney(metrics.collectedMinor)}
          </div>
        </div>

        <div className="kasa-card p-4">
          <div className="text-xs font-medium text-kasa-muted">
            {s.kpiReceivables}
          </div>
          <div className="mt-1.5 text-xl font-bold tracking-tight tabular-nums text-amber-600 dark:text-amber-400">
            {fmtMoney(metrics.openArMinor)}
          </div>
        </div>

        <div className="kasa-card p-4">
          <div className="text-xs font-medium text-kasa-muted">
            {s.kpiQuotesRecurring}
          </div>
          <div className="mt-1.5 text-xl font-bold tracking-tight tabular-nums text-kasa-fg">
            {metrics.quotesAndRecurringCount}
          </div>
        </div>
      </div>

      {/* Accountant Lens Reconciliation Note */}
      {lens === "ACCOUNTANT" && (
        <div className="flex items-center gap-2.5 rounded-xl border border-indigo-500/30 bg-kasa-ledger-soft px-4 py-2.5 text-xs text-kasa-fg">
          <Scale className="h-4 w-4 shrink-0 text-kasa-ledger" />
          <span>{s.accountantNote}</span>
        </div>
      )}

      {/* Filter Tabs + Search Bar */}
      <div className="kasa-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-kasa-border bg-kasa-panel/50 px-4 py-3">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: "ALL", label: s.tabAll },
                { id: "INVOICES", label: s.tabInvoices },
                { id: "QUOTES", label: s.tabQuotes },
                { id: "RECURRING", label: s.tabRecurring },
                { id: "UNPAID", label: s.tabUnpaid },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                  tab === item.id
                    ? "bg-kasa-fg text-kasa-surface shadow-sm"
                    : "text-kasa-muted hover:bg-kasa-surface hover:text-kasa-fg"
                )}
              >
                <span>{item.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.2 text-[10px] tabular-nums",
                    tab === item.id
                      ? "bg-kasa-surface/20 text-kasa-surface"
                      : "bg-kasa-surface text-kasa-muted"
                  )}
                >
                  {tabCounts[item.id]}
                </span>
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-kasa-subtle" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={s.searchPlaceholder}
              className="w-full rounded-lg border border-kasa-border bg-kasa-surface py-1.5 ps-8 pe-7 text-xs text-kasa-fg placeholder:text-kasa-subtle focus:border-kasa-accent focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute end-2 top-1/2 -translate-y-1/2 text-kasa-muted hover:text-kasa-fg"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Linear / Stripe Style Documents Table */}
        {loading ? (
          <div className="py-16 text-center text-sm text-kasa-muted">
            {s.loading}
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="py-16 text-center">
            <FileText className="mx-auto mb-2 h-8 w-8 text-kasa-subtle" />
            <p className="text-sm font-semibold text-kasa-fg">{s.emptyTitle}</p>
            <p className="mt-1 text-xs text-kasa-muted">{s.emptyHint}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-xs">
              <thead>
                <tr className="border-b border-kasa-border bg-kasa-panel/30 text-[11px] font-semibold uppercase tracking-wider text-kasa-muted">
                  <th className="py-3 ps-4 pe-3 text-start">{s.colDocument}</th>
                  <th className="px-3 py-3 text-start">{s.colCustomer}</th>
                  <th className="px-3 py-3 text-start">{s.colIssued}</th>
                  <th className="px-3 py-3 text-start">{s.colStatus}</th>
                  <th className="px-3 py-3 text-end">{s.colTotal}</th>
                  <th className="px-3 py-3 text-end">{s.colPaid}</th>
                  <th className="py-3 ps-3 pe-4 text-end">{s.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-kasa-border">
                {filteredDocs.map((doc) => {
                  const returnedUnits = (doc.lines ?? []).reduce(
                    (acc, l) => acc + (Number(l.returnedQty) || 0),
                    0
                  );
                  const remainingMinor = Math.max(
                    0,
                    doc.totalMinor - doc.paidMinor
                  );
                  const docCurrency = (doc.currency || "USD") as CurrencyCode;

                  return (
                    <tr
                      key={doc.id}
                      className="group transition hover:bg-kasa-panel/45"
                    >
                      <td className="py-3.5 ps-4 pe-3 align-middle">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/documents/${doc.id}`}
                            className="font-mono text-xs font-semibold text-kasa-fg hover:text-kasa-accent hover:underline"
                          >
                            {doc.number}
                          </Link>

                          {(doc.docType === "RECURRING" ||
                            Boolean(doc.recurringInterval)) && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                              <Repeat className="h-2.5 w-2.5" />
                              {doc.recurringInterval || s.recurringBadge}
                            </span>
                          )}

                          {returnedUnits > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                              <RotateCcw className="h-2.5 w-2.5" />
                              {s.returnedBadge} ({returnedUnits})
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-kasa-muted">
                          {(doc.lines ?? []).length} line
                          {(doc.lines ?? []).length === 1 ? "" : "s"}
                        </div>
                      </td>

                      <td className="px-3 py-3.5 align-middle">
                        <div className="font-medium text-kasa-fg">
                          {doc.customerName || doc.contact?.name || s.walkIn}
                        </div>
                        {doc.contact?.company && (
                          <div className="text-[11px] text-kasa-muted">
                            {doc.contact.company}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                        <div className="text-kasa-fg">
                          {fmtDate(doc.issuedAt)}
                        </div>
                        {doc.dueAt && (
                          <div className="text-[11px] text-kasa-muted">
                            {s.dueLabel}: {fmtDate(doc.dueAt)}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3.5 align-middle">
                        {renderStatusPill(doc)}
                      </td>

                      <td className="px-3 py-3.5 text-end align-middle font-semibold tabular-nums text-kasa-fg whitespace-nowrap">
                        {fmtMoney(doc.totalMinor, docCurrency)}
                      </td>

                      <td className="px-3 py-3.5 text-end align-middle tabular-nums whitespace-nowrap">
                        <div className="font-medium text-kasa-fg">
                          {fmtMoney(doc.paidMinor, docCurrency)}
                        </div>
                        {doc.docType === "INVOICE" && remainingMinor > 0 && (
                          <div className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                            {s.dueLabel}: {fmtMoney(remainingMinor, docCurrency)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 ps-3 pe-4 text-end align-middle whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Link
                            href={`/documents/${doc.id}`}
                            className="inline-flex items-center gap-1 rounded-md border border-kasa-border bg-kasa-surface px-2.5 py-1 text-[11px] font-semibold text-kasa-fg transition hover:bg-kasa-panel"
                          >
                            <Eye className="h-3 w-3 text-kasa-muted" />
                            <span>{s.view}</span>
                          </Link>

                          <Link
                            href={`/pos?copyFrom=${encodeURIComponent(doc.id)}`}
                            className="inline-flex items-center gap-1 rounded-md border border-kasa-border bg-kasa-surface px-2.5 py-1 text-[11px] font-semibold text-kasa-fg transition hover:bg-kasa-panel"
                          >
                            <Copy className="h-3 w-3 text-kasa-muted" />
                            <span>{s.copyToPos}</span>
                          </Link>

                          <Link
                            href={`/p/${encodeURIComponent(doc.publicToken)}`}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>{s.clientPortal}</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
