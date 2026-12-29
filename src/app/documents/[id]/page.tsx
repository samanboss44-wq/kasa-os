"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Link2,
  Minus,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Scale,
  X,
} from "lucide-react";
import { useKasa } from "@/components/KasaProvider";
import type { CurrencyCode } from "@/lib/money";
import type { LocaleCode } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type PrintTheme = "EDITORIAL" | "MINIMAL" | "THERMAL";

interface WorkspaceInfo {
  id: string;
  name: string;
  defaultCurrency: string;
  taxLabel: string;
  taxId: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  invoiceTheme: string;
}

interface DocumentLineDto {
  id: string;
  itemId: string | null;
  title: string;
  unit: string;
  qty: number;
  returnedQty: number;
  unitPriceMinor: number;
  discountMinor: number;
  taxRate: number;
  taxMinor: number;
  lineTotalMinor: number;
}

interface PaymentDto {
  id: string;
  method: string;
  amountMinor: number;
  currency: string;
  reference: string | null;
  createdAt: string;
}

interface ContactDto {
  id: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  taxNumber: string | null;
}

interface DocumentDetailDto {
  id: string;
  number: string;
  docType: string;
  status: string;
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
  notes: string | null;
  issuedAt: string;
  dueAt: string | null;
  contact?: ContactDto | null;
  lines: DocumentLineDto[];
  payments: PaymentDto[];
}

const DETAIL_STRINGS: Record<LocaleCode, Record<string, string>> = {
  en: {
    backToDocs: "Documents",
    themeEditorial: "Editorial",
    themeMinimal: "Minimal",
    themeThermal: "80mm Thermal",
    printPdf: "Print / PDF",
    copyPortalLink: "Copy Client Portal Link",
    copied: "Link Copied!",
    openPortal: "Portal",
    duplicatePos: "Duplicate in POS",
    partialReturn: "Partial Return",
    accountantTitle: "Linked Double-Entry Accounting Breakdown",
    netSubtotal: "Net Taxable Subtotal",
    taxLiability: "Tax Liability (2100)",
    netCollected: "Net Collected (1000/1010)",
    balanceDue: "Balance Due / AR (1100)",
    drCollected: "Dr 1000/1010 Cash & Bank Collected",
    drReceivable: "Dr 1100 Accounts Receivable",
    crRevenue: "Cr 4000/4100 Net Revenue",
    crTax: "Cr 2100 Sales Tax Payable",
    billedTo: "Billed To",
    walkIn: "Walk-in Customer",
    issuedDate: "Issued",
    dueDate: "Due Date",
    taxId: "Tax ID",
    itemDescription: "Description",
    qty: "Qty",
    unitPrice: "Unit Price",
    tax: "Tax",
    amount: "Amount",
    returned: "Returned",
    subtotal: "Subtotal",
    discount: "Discount",
    total: "Total",
    paid: "Paid",
    amountDue: "Balance Due",
    paymentsTitle: "Payment & Refund Ledger",
    notesTitle: "Notes",
    publicPortalFooter: "Interactive Digital Receipt & Instant Online Payment:",
    thankYouThermal: "THANK YOU FOR VISITING",
    returnModalTitle: "Process Partial Return & Refund",
    returnModalSubtitle:
      "Select return quantities per line. Stock, AR/Cash, and reversing double-entry journals update atomically.",
    returnable: "returnable",
    refundMethod: "Refund Settlement Method",
    methodCash: "Cash Refund",
    methodCard: "Card Refund",
    methodCredit: "Account Credit",
    returnReason: "Return Reason (optional)",
    reasonPlaceholder: "e.g. Damaged packaging or size exchange...",
    estimatedRefund: "Estimated Reversal",
    cancel: "Cancel",
    confirmReturn: "Confirm Partial Return",
    returnSuccess: "Partial return posted and double-entry ledger updated.",
    loading: "Loading document...",
    notFound: "Document not found.",
    docInvoice: "INVOICE",
    docQuote: "QUOTE",
    docRecurring: "RECURRING INVOICE",
  },
  fa: {
    backToDocs: "لیست اسناد",
    themeEditorial: "ادیتوریال",
    themeMinimal: "مینیمال سوئیسی",
    themeThermal: "حرارتی ۸۰ میلی‌متری",
    printPdf: "چاپ / PDF",
    copyPortalLink: "کپی لینک پورتال مشتری",
    copied: "کپی شد!",
    openPortal: "پورتال",
    duplicatePos: "کپی در صندوق",
    partialReturn: "مرجوعی جزئی",
    accountantTitle: "تفکیک حسابداری دوطرفه مرتبط با سند",
    netSubtotal: "جمع خالص فروش",
    taxLiability: "بدهی مالیات (۲۱۰۰)",
    netCollected: "وصول‌شده نقد/بانک",
    balanceDue: "مانده مطالبات (۱۱۰۰)",
    drCollected: "بدهکار ۱۰۰۰/۱۰۱۰: وجوه دریافتی نقد و بانک",
    drReceivable: "بدهکار ۱۱۰۰: حساب‌های دریافتنی مشتریان",
    crRevenue: "بستانکار ۴۰۰۰/۴۱۰۰: درآمد خالص فروش",
    crTax: "بستانکار ۲۱۰۰: مالیات بر فروش پرداختنی",
    billedTo: "صادر شده برای",
    walkIn: "مشتری حضوری",
    issuedDate: "تاریخ صدور",
    dueDate: "سررسید",
    taxId: "شناسه مالیاتی",
    itemDescription: "شرح کالا / خدمات",
    qty: "تعداد",
    unitPrice: "قیمت واحد",
    tax: "مالیات",
    amount: "مبلغ کل",
    returned: "مرجوعی",
    subtotal: "جمع اقلام",
    discount: "تخفیف",
    total: "جمع کل",
    paid: "پرداخت‌شده",
    amountDue: "مانده قابل پرداخت",
    paymentsTitle: "سوابق پرداخت و استرداد وجه",
    notesTitle: "توضیحات",
    publicPortalFooter: "رسید دیجیتال و لینک پرداخت آنلاین:",
    thankYouThermal: "از خرید و همراهی شما سپاسگزاریم",
    returnModalTitle: "ثبت مرجوعی جزئی کالا و استرداد وجه",
    returnModalSubtitle:
      "تعداد مرجوعی هر ردیف را مشخص کنید. موجودی انبار و سند برگشت حسابداری به‌صورت خودکار ثبت می‌شود.",
    returnable: "قابل مرجوع",
    refundMethod: "روش تسویه مرجوعی",
    methodCash: "بازگشت نقدی",
    methodCard: "بازگشت به کارت",
    methodCredit: "بستانکار حساب مشتری",
    returnReason: "علت مرجوعی (اختیاری)",
    reasonPlaceholder: "مثلاً تعویض کالا یا برگشت توافقی...",
    estimatedRefund: "برآورد مبلغ برگشتی",
    cancel: "انصراف",
    confirmReturn: "ثبت نهایی مرجوعی",
    returnSuccess: "مرجوعی جزئی ثبت شد و دفتر روزنامه به‌روزرسانی گردید.",
    loading: "در حال بارگذاری سند...",
    notFound: "سند مورد نظر یافت نشد.",
    docInvoice: "فاکتور فروش",
    docQuote: "پیش‌فاکتور",
    docRecurring: "فاکتور دوره‌ای",
  },
  ar: {
    backToDocs: "المستندات",
    themeEditorial: "تحريري",
    themeMinimal: "بسيط",
    themeThermal: "إيصال حراري 80مم",
    printPdf: "طباعة / PDF",
    copyPortalLink: "نسخ رابط بوابة العميل",
    copied: "تم النسخ!",
    openPortal: "البوابة",
    duplicatePos: "نسخ لنقطة البيع",
    partialReturn: "مرتجع جزئي",
    accountantTitle: "تحليل القيد المحاسبي المزدوج المرتبط",
    netSubtotal: "صافي المبيعات الخاضعة",
    taxLiability: "التزام الضريبة (2100)",
    netCollected: "المحصّل نقداً/بنكياً",
    balanceDue: "الرصيد المستحق (1100)",
    drCollected: "مدين 1000/1010: النقد والبنك المحصّل",
    drReceivable: "مدين 1100: الذمم المدينة",
    crRevenue: "دائن 4000/4100: صافي الإيرادات",
    crTax: "دائن 2100: ضريبة المبيعات المستحقة",
    billedTo: "فاتورة إلى",
    walkIn: "عميل مباشر",
    issuedDate: "تاريخ الإصدار",
    dueDate: "تاريخ الاستحقاق",
    taxId: "الرقم الضريبي",
    itemDescription: "الوصف",
    qty: "الكمية",
    unitPrice: "سعر الوحدة",
    tax: "الضريبة",
    amount: "المبلغ",
    returned: "مرتجع",
    subtotal: "المجموع الفرعي",
    discount: "الخصم",
    total: "الإجمالي",
    paid: "المدفوع",
    amountDue: "المبلغ المستحق",
    paymentsTitle: "سجل المدفوعات والمرتجعات",
    notesTitle: "ملاحظات",
    publicPortalFooter: "الإيصال الرقمي والدفع الفوري عبر الإنترنت:",
    thankYouThermal: "شكراً لزيارتكم",
    returnModalTitle: "معالجة مرتجع جزئي واسترداد",
    returnModalSubtitle:
      "حدد كمية الإرجاع لكل بند؛ سيتم تحديث المخزون وقيود اليومية تلقائياً.",
    returnable: "قابل للإرجاع",
    refundMethod: "طريقة الاسترداد",
    methodCash: "استرداد نقدي",
    methodCard: "استرداد للبطاقة",
    methodCredit: "رصيد دائن للعميل",
    returnReason: "سبب الإرجاع (اختياري)",
    reasonPlaceholder: "مثال: استبدال أو تلف التغليف...",
    estimatedRefund: "المبلغ المسترد التقديري",
    cancel: "إلغاء",
    confirmReturn: "تأكيد المرتجع الجزئي",
    returnSuccess: "تم تسجيل المرتجع الجزئي وتحديث القيود المحاسبية.",
    loading: "جاري تحميل المستند...",
    notFound: "المستند غير موجود.",
    docInvoice: "فاتورة ضريبية",
    docQuote: "عرض سعر",
    docRecurring: "فاتورة متكررة",
  },
  es: {
    backToDocs: "Documentos",
    themeEditorial: "Editorial",
    themeMinimal: "Minimal Suizo",
    themeThermal: "Térmico 80mm",
    printPdf: "Imprimir / PDF",
    copyPortalLink: "Copiar Enlace del Portal",
    copied: "¡Copiado!",
    openPortal: "Portal",
    duplicatePos: "Duplicar en TPV",
    partialReturn: "Devolución Parcial",
    accountantTitle: "Desglose Contable de Partida Doble Vinculado",
    netSubtotal: "Base Imponible Neta",
    taxLiability: "Impuesto Devengado (2100)",
    netCollected: "Cobrado Neto (1000/1010)",
    balanceDue: "Saldo Pendiente / AR (1100)",
    drCollected: "Debe 1000/1010: Caja y Bancos Cobrado",
    drReceivable: "Debe 1100: Cuentas por Cobrar",
    crRevenue: "Haber 4000/4100: Ingresos Netos",
    crTax: "Haber 2100: Impuestos por Pagar",
    billedTo: "Facturado a",
    walkIn: "Cliente de Mostrador",
    issuedDate: "Fecha Emisión",
    dueDate: "Vencimiento",
    taxId: "NIF / ID Fiscal",
    itemDescription: "Descripción",
    qty: "Cant.",
    unitPrice: "Precio Unit.",
    tax: "Imp.",
    amount: "Importe",
    returned: "Devuelto",
    subtotal: "Subtotal",
    discount: "Descuento",
    total: "Total",
    paid: "Pagado",
    amountDue: "Pendiente",
    paymentsTitle: "Historial de Pagos y Reembolsos",
    notesTitle: "Notas",
    publicPortalFooter: "Recibo digital verificado y pago en línea:",
    thankYouThermal: "GRACIAS POR SU VISITA",
    returnModalTitle: "Devolución Parcial y Reembolso",
    returnModalSubtitle:
      "Selecciona las cantidades a devolver. El stock y el asiento inverso se registran automáticamente.",
    returnable: "disponible",
    refundMethod: "Método de Reembolso",
    methodCash: "Efectivo",
    methodCard: "Tarjeta",
    methodCredit: "Crédito en Cuenta",
    returnReason: "Motivo (opcional)",
    reasonPlaceholder: "Ej. Cambio de artículo o embalaje...",
    estimatedRefund: "Reembolso Estimado",
    cancel: "Cancelar",
    confirmReturn: "Confirmar Devolución",
    returnSuccess: "Devolución parcial contabilizada correctamente.",
    loading: "Cargando documento...",
    notFound: "Documento no encontrado.",
    docInvoice: "FACTURA",
    docQuote: "PRESUPUESTO",
    docRecurring: "FACTURA RECURRENTE",
  },
};

export default function DocumentDetailPage() {
  const params = useParams<{ id: string }>();
  const docId = params?.id ?? "";
  const { locale, dir, lens, fmtMoney, fmtDate, workspaceName } = useKasa();
  const s = DETAIL_STRINGS[locale] ?? DETAIL_STRINGS.en;

  const [doc, setDoc] = useState<DocumentDetailDto | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceInfo | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [printTheme, setPrintTheme] = useState<PrintTheme>("EDITORIAL");
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Partial return modal state
  const [returnOpen, setReturnOpen] = useState<boolean>(false);
  const [returnQtys, setReturnQtys] = useState<Record<string, number>>({});
  const [refundMethod, setRefundMethod] = useState<"CASH" | "CARD" | "CREDIT">(
    "CARD"
  );
  const [returnReason, setReturnReason] = useState<string>("");
  const [returnSubmitting, setReturnSubmitting] = useState<boolean>(false);
  const [returnError, setReturnError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const fetchDocument = useCallback(async () => {
    if (!docId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(docId)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setDoc(null);
        return;
      }
      const data = await res.json();
      if (data.document) {
        setDoc(data.document);
      }
      if (data.workspace) {
        setWorkspace(data.workspace);
        const wsTheme = String(
          data.workspace.invoiceTheme ?? "EDITORIAL"
        ).toUpperCase();
        if (
          wsTheme === "EDITORIAL" ||
          wsTheme === "MINIMAL" ||
          wsTheme === "THERMAL"
        ) {
          setPrintTheme(wsTheme);
        }
      }
    } catch {
      setDoc(null);
    } finally {
      setLoading(false);
    }
  }, [docId]);

  useEffect(() => {
    void fetchDocument();
  }, [fetchDocument]);

  const docCurrency = ((doc?.currency as CurrencyCode) || "USD") as CurrencyCode;
  const remainingDueMinor = doc
    ? Math.max(0, doc.totalMinor - doc.paidMinor)
    : 0;
  const netSubtotalMinor = doc
    ? Math.max(0, doc.subtotalMinor - doc.discountMinor)
    : 0;

  const hasReturnableLines = useMemo(() => {
    if (!doc || doc.docType !== "INVOICE" || doc.status === "VOID") return false;
    return doc.lines.some((l) => l.qty - (l.returnedQty ?? 0) > 0);
  }, [doc]);

  const estimatedRefundMinor = useMemo(() => {
    if (!doc) return 0;
    let total = 0;
    for (const line of doc.lines) {
      const rQty = returnQtys[line.id] ?? 0;
      if (rQty > 0 && line.qty > 0) {
        const perUnitTotal = line.lineTotalMinor / line.qty;
        total += Math.round(perUnitTotal * rQty);
      }
    }
    return total;
  }, [doc, returnQtys]);

  const handleCopyPortalLink = async () => {
    if (!doc) return;
    const url = `${window.location.origin}/p/${doc.publicToken}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // fallback
    }
  };

  const openReturnModal = () => {
    if (!doc) return;
    const initial: Record<string, number> = {};
    for (const line of doc.lines) {
      initial[line.id] = 0;
    }
    setReturnQtys(initial);
    setReturnReason("");
    setReturnError(null);
    setReturnOpen(true);
  };

  const submitPartialReturn = async () => {
    if (!doc || returnSubmitting) return;
    const selected = Object.entries(returnQtys)
      .filter(([, q]) => q > 0)
      .map(([lineId, returnQty]) => ({ lineId, returnQty }));

    if (selected.length === 0) return;

    setReturnSubmitting(true);
    setReturnError(null);
    try {
      const res = await fetch(
        `/api/documents/${encodeURIComponent(doc.id)}/return`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lines: selected,
            refundMethod,
            reason: returnReason.trim() || undefined,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to process partial return");
      }
      setReturnOpen(false);
      setSuccessBanner(s.returnSuccess);
      await fetchDocument();
    } catch (err) {
      setReturnError(
        err instanceof Error ? err.message : "Return request failed"
      );
    } finally {
      setReturnSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-16 text-center text-sm text-kasa-muted">
        {s.loading}
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-16 text-center space-y-3">
        <FileText className="mx-auto h-8 w-8 text-kasa-subtle" />
        <p className="text-sm font-semibold text-kasa-fg">{s.notFound}</p>
        <Link
          href="/documents"
          className="inline-flex items-center gap-1.5 rounded-lg border border-kasa-border bg-kasa-surface px-3 py-1.5 text-xs font-semibold text-kasa-fg"
        >
          {s.backToDocs}
        </Link>
      </div>
    );
  }

  const studioName = workspace?.name || workspaceName || "Studio Kasa";
  const taxLabel = workspace?.taxLabel || s.tax;
  const docHeading =
    doc.docType === "QUOTE"
      ? s.docQuote
      : doc.docType === "RECURRING"
      ? s.docRecurring
      : s.docInvoice;

  const customerTitle =
    doc.customerName || doc.contact?.name || s.walkIn;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      {/* ================= TOP ACTION BAR (Hidden in Print) ================= */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-kasa-border bg-kasa-surface p-3 shadow-kasa-card">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/documents"
            className="inline-flex items-center gap-1.5 rounded-lg border border-kasa-border bg-kasa-panel px-2.5 py-1.5 text-xs font-semibold text-kasa-fg transition hover:bg-kasa-panel-hover"
          >
            {dir === "rtl" ? (
              <ArrowRight className="h-3.5 w-3.5" />
            ) : (
              <ArrowLeft className="h-3.5 w-3.5" />
            )}
            <span>{s.backToDocs}</span>
          </Link>

          {/* 3 Print Theme Switcher */}
          <div className="inline-flex items-center rounded-lg border border-kasa-border bg-kasa-panel p-0.5">
            {(
              [
                { id: "EDITORIAL", label: s.themeEditorial },
                { id: "MINIMAL", label: s.themeMinimal },
                { id: "THERMAL", label: s.themeThermal },
              ] as const
            ).map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => setPrintTheme(th.id)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-semibold transition",
                  printTheme === th.id
                    ? "bg-kasa-fg text-kasa-surface shadow-sm"
                    : "text-kasa-muted hover:text-kasa-fg"
                )}
              >
                {th.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-kasa-fg px-3 py-1.5 text-xs font-semibold text-kasa-surface transition hover:opacity-90"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{s.printPdf}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyPortalLink()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            {copiedLink ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Link2 className="h-3.5 w-3.5" />
            )}
            <span>{copiedLink ? s.copied : s.copyPortalLink}</span>
          </button>

          <Link
            href={`/p/${encodeURIComponent(doc.publicToken)}`}
            className="inline-flex items-center gap-1 rounded-lg border border-kasa-border bg-kasa-surface px-2.5 py-1.5 text-xs font-semibold text-kasa-fg transition hover:bg-kasa-panel"
          >
            <ExternalLink className="h-3.5 w-3.5 text-kasa-accent" />
            <span>{s.openPortal}</span>
          </Link>

          <Link
            href={`/pos?copyFrom=${encodeURIComponent(doc.id)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-kasa-border bg-kasa-surface px-2.5 py-1.5 text-xs font-semibold text-kasa-fg transition hover:bg-kasa-panel"
          >
            <Copy className="h-3.5 w-3.5 text-kasa-muted" />
            <span>{s.duplicatePos}</span>
          </Link>

          {hasReturnableLines && (
            <button
              type="button"
              onClick={openReturnModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{s.partialReturn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Return Success Banner */}
      {successBanner && (
        <div className="no-print flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {successBanner}
          </span>
          <button type="button" onClick={() => setSuccessBanner(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* ================= ACCOUNTANT LENS: LINKED DOUBLE-ENTRY BREAKDOWN ================= */}
      {lens === "ACCOUNTANT" && (
        <section className="no-print rounded-xl border border-indigo-500/30 bg-kasa-ledger-soft p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-kasa-ledger">
              <Scale className="h-4 w-4" />
              <span>{s.accountantTitle}</span>
            </div>
            <span className="rounded-md bg-kasa-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-kasa-ledger border border-indigo-500/25">
              {doc.docType === "QUOTE"
                ? "NON-POSTING QUOTE"
                : `Dr ${fmtMoney(doc.totalMinor, docCurrency)} === Cr ${fmtMoney(doc.totalMinor, docCurrency)}`}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-lg border border-indigo-500/20 bg-kasa-surface p-2.5">
              <div className="text-[11px] text-kasa-muted">{s.netSubtotal}</div>
              <div className="mt-1 text-sm font-bold tabular-nums text-kasa-fg">
                {fmtMoney(netSubtotalMinor, docCurrency)}
              </div>
            </div>
            <div className="rounded-lg border border-indigo-500/20 bg-kasa-surface p-2.5">
              <div className="text-[11px] text-kasa-muted">{s.taxLiability}</div>
              <div className="mt-1 text-sm font-bold tabular-nums text-kasa-fg">
                {fmtMoney(doc.taxMinor, docCurrency)}
              </div>
            </div>
            <div className="rounded-lg border border-indigo-500/20 bg-kasa-surface p-2.5">
              <div className="text-[11px] text-kasa-muted">{s.netCollected}</div>
              <div className="mt-1 text-sm font-bold tabular-nums text-kasa-accent">
                {fmtMoney(doc.paidMinor, docCurrency)}
              </div>
            </div>
            <div className="rounded-lg border border-indigo-500/20 bg-kasa-surface p-2.5">
              <div className="text-[11px] text-kasa-muted">{s.balanceDue}</div>
              <div className="mt-1 text-sm font-bold tabular-nums text-amber-600 dark:text-amber-400">
                {fmtMoney(remainingDueMinor, docCurrency)}
              </div>
            </div>
          </div>

          {doc.docType !== "QUOTE" && (
            <div className="rounded-lg border border-indigo-500/20 bg-kasa-surface/90 p-3 font-mono text-xs space-y-1">
              {doc.paidMinor > 0 && (
                <div className="flex items-center justify-between text-kasa-fg">
                  <span>{s.drCollected}</span>
                  <span className="tabular-nums font-semibold">
                    {fmtMoney(Math.min(doc.paidMinor, doc.totalMinor), docCurrency)}
                  </span>
                </div>
              )}
              {remainingDueMinor > 0 && (
                <div className="flex items-center justify-between text-kasa-fg">
                  <span>{s.drReceivable}</span>
                  <span className="tabular-nums font-semibold">
                    {fmtMoney(remainingDueMinor, docCurrency)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between ps-4 text-kasa-muted">
                <span>{s.crRevenue}</span>
                <span className="tabular-nums">
                  {fmtMoney(netSubtotalMinor, docCurrency)}
                </span>
              </div>
              {doc.taxMinor > 0 && (
                <div className="flex items-center justify-between ps-4 text-kasa-muted">
                  <span>{s.crTax}</span>
                  <span className="tabular-nums">
                    {fmtMoney(doc.taxMinor, docCurrency)}
                  </span>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* ================= THEME 1: EDITORIAL (Stripe / Atelier Card) ================= */}
      {printTheme === "EDITORIAL" && (
        <article className="kasa-card overflow-hidden">
          <div className="h-2 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500" />
          <div className="p-6 sm:p-10 space-y-8">
            {/* Editorial Header */}
            <div className="flex flex-wrap items-start justify-between gap-6 border-b border-kasa-border pb-7">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-kasa-accent" />
                  <span className="text-lg font-bold tracking-tight text-kasa-fg">
                    {studioName}
                  </span>
                </div>
                {workspace?.address && (
                  <p className="text-xs text-kasa-muted">{workspace.address}</p>
                )}
                <div className="flex flex-wrap items-center gap-3 text-xs text-kasa-muted">
                  {workspace?.email && <span>{workspace.email}</span>}
                  {workspace?.phone && <span>{workspace.phone}</span>}
                  {workspace?.taxId && (
                    <span className="font-mono text-[11px]">
                      {s.taxId}: {workspace.taxId}
                    </span>
                  )}
                </div>
              </div>

              <div className="text-start sm:text-end space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-kasa-accent">
                  {docHeading}
                </div>
                <div className="font-mono text-2xl font-bold text-kasa-fg">
                  {doc.number}
                </div>
                <div className="pt-1">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold",
                      doc.status === "PAID"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : doc.status === "PARTIAL"
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                    )}
                  >
                    {doc.docType === "QUOTE" ? "QUOTE" : doc.status}
                  </span>
                </div>
              </div>
            </div>

            {/* Billed To & Dates */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
              <div className="sm:col-span-2 space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-kasa-muted">
                  {s.billedTo}
                </div>
                <div className="text-base font-semibold text-kasa-fg">
                  {customerTitle}
                </div>
                {doc.contact?.company && (
                  <div className="text-xs text-kasa-muted">
                    {doc.contact.company}
                  </div>
                )}
                <div className="flex flex-wrap gap-3 text-xs text-kasa-muted">
                  {doc.contact?.email && <span>{doc.contact.email}</span>}
                  {doc.contact?.phone && <span>{doc.contact.phone}</span>}
                  {doc.contact?.taxNumber && (
                    <span className="font-mono text-[11px]">
                      {doc.contact.taxNumber}
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-kasa-border bg-kasa-panel/50 p-3.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-kasa-muted">{s.issuedDate}</span>
                  <span className="font-medium text-kasa-fg">
                    {fmtDate(doc.issuedAt)}
                  </span>
                </div>
                {doc.dueAt && (
                  <div className="flex items-center justify-between">
                    <span className="text-kasa-muted">{s.dueDate}</span>
                    <span className="font-medium text-kasa-fg">
                      {fmtDate(doc.dueAt)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-kasa-border pt-1.5">
                  <span className="font-semibold text-kasa-fg">
                    {s.amountDue}
                  </span>
                  <span className="font-bold tabular-nums text-kasa-fg">
                    {fmtMoney(
                      doc.docType === "QUOTE"
                        ? doc.totalMinor
                        : remainingDueMinor,
                      docCurrency
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-kasa-border text-[11px] font-semibold uppercase tracking-wider text-kasa-muted">
                    <th className="py-2.5 text-start">{s.itemDescription}</th>
                    <th className="px-3 py-2.5 text-end">{s.qty}</th>
                    <th className="px-3 py-2.5 text-end">{s.unitPrice}</th>
                    <th className="px-3 py-2.5 text-end">{taxLabel}</th>
                    <th className="py-2.5 text-end">{s.amount}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-kasa-border">
                  {doc.lines.map((line) => (
                    <tr key={line.id}>
                      <td className="py-3.5 pe-3">
                        <div className="font-semibold text-kasa-fg">
                          {line.title}
                        </div>
                        {line.returnedQty > 0 && (
                          <span className="mt-0.5 inline-flex items-center gap-1 rounded bg-rose-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                            <RotateCcw className="h-2.5 w-2.5" />
                            {s.returned}: {line.returnedQty} {line.unit}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-end tabular-nums text-kasa-fg">
                        {line.qty} {line.unit}
                      </td>
                      <td className="px-3 py-3.5 text-end tabular-nums text-kasa-fg">
                        {fmtMoney(line.unitPriceMinor, docCurrency)}
                      </td>
                      <td className="px-3 py-3.5 text-end tabular-nums text-kasa-muted">
                        {line.taxRate}%
                      </td>
                      <td className="py-3.5 text-end font-semibold tabular-nums text-kasa-fg">
                        {fmtMoney(line.lineTotalMinor, docCurrency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals & Payment History */}
            <div className="grid grid-cols-1 gap-6 border-t border-kasa-border pt-6 sm:grid-cols-2">
              <div className="space-y-4">
                {doc.notes && (
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-kasa-muted">
                      {s.notesTitle}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-kasa-fg">
                      {doc.notes}
                    </p>
                  </div>
                )}

                {doc.payments && doc.payments.length > 0 && (
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-kasa-muted">
                      {s.paymentsTitle}
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {doc.payments.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-md bg-kasa-panel/60 px-2.5 py-1.5 text-xs"
                        >
                          <span className="text-kasa-muted">
                            <strong className="text-kasa-fg">{p.method}</strong>{" "}
                            · {fmtDate(p.createdAt)}
                          </span>
                          <span className="font-semibold tabular-nums text-kasa-fg">
                            {fmtMoney(p.amountMinor, docCurrency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="ms-auto w-full max-w-xs space-y-2 text-xs">
                <div className="flex justify-between text-kasa-muted">
                  <span>{s.subtotal}</span>
                  <span className="tabular-nums font-medium text-kasa-fg">
                    {fmtMoney(doc.subtotalMinor, docCurrency)}
                  </span>
                </div>
                {doc.discountMinor > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>{s.discount}</span>
                    <span className="tabular-nums font-medium">
                      -{fmtMoney(doc.discountMinor, docCurrency)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-kasa-muted">
                  <span>{taxLabel}</span>
                  <span className="tabular-nums font-medium text-kasa-fg">
                    {fmtMoney(doc.taxMinor, docCurrency)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-kasa-border pt-2 text-sm font-bold text-kasa-fg">
                  <span>{s.total}</span>
                  <span className="tabular-nums">
                    {fmtMoney(doc.totalMinor, docCurrency)}
                  </span>
                </div>
                {doc.docType !== "QUOTE" && (
                  <>
                    <div className="flex justify-between text-kasa-muted">
                      <span>{s.paid}</span>
                      <span className="tabular-nums text-kasa-accent font-semibold">
                        {fmtMoney(doc.paidMinor, docCurrency)}
                      </span>
                    </div>
                    <div className="flex justify-between rounded-lg bg-kasa-panel px-3 py-2 text-sm font-bold text-kasa-fg">
                      <span>{s.amountDue}</span>
                      <span className="tabular-nums">
                        {fmtMoney(remainingDueMinor, docCurrency)}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Public Client Portal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-kasa-border pt-4 text-[11px] text-kasa-muted">
              <span>{s.publicPortalFooter}</span>
              <span className="font-mono text-kasa-fg">
                /p/{doc.publicToken}
              </span>
            </div>
          </div>
        </article>
      )}

      {/* ================= THEME 2: MINIMAL (Swiss Typographic Grid) ================= */}
      {printTheme === "MINIMAL" && (
        <article className="rounded-none border border-kasa-border bg-kasa-surface p-8 sm:p-12 space-y-10">
          <div className="grid grid-cols-1 gap-8 border-t-2 border-kasa-fg pt-6 sm:grid-cols-12">
            <div className="sm:col-span-6 space-y-1">
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-kasa-fg">
                {studioName}
              </div>
              {workspace?.address && (
                <div className="text-xs text-kasa-muted">{workspace.address}</div>
              )}
              {workspace?.taxId && (
                <div className="font-mono text-[11px] text-kasa-muted">
                  {workspace.taxId}
                </div>
              )}
            </div>

            <div className="sm:col-span-3 space-y-1 text-xs">
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-kasa-muted">
                {s.billedTo}
              </div>
              <div className="font-semibold text-kasa-fg">{customerTitle}</div>
              {doc.contact?.company && (
                <div className="text-kasa-muted">{doc.contact.company}</div>
              )}
              {doc.contact?.taxNumber && (
                <div className="font-mono text-[11px] text-kasa-muted">
                  {doc.contact.taxNumber}
                </div>
              )}
            </div>

            <div className="sm:col-span-3 space-y-1 text-xs sm:text-end">
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-kasa-muted">
                {docHeading}
              </div>
              <div className="font-mono text-lg font-bold text-kasa-fg">
                {doc.number}
              </div>
              <div className="text-kasa-muted">{fmtDate(doc.issuedAt)}</div>
              <div className="font-mono text-[11px] font-semibold uppercase text-kasa-fg">
                [{doc.docType === "QUOTE" ? "QUOTE" : doc.status}]
              </div>
            </div>
          </div>

          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-y border-kasa-fg text-[10px] font-bold uppercase tracking-[0.18em] text-kasa-fg">
                <th className="py-2.5 text-start">#</th>
                <th className="py-2.5 text-start">{s.itemDescription}</th>
                <th className="px-3 py-2.5 text-end">{s.qty}</th>
                <th className="px-3 py-2.5 text-end">{s.unitPrice}</th>
                <th className="px-3 py-2.5 text-end">{taxLabel}</th>
                <th className="py-2.5 text-end">{s.amount}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-kasa-border">
              {doc.lines.map((line, i) => (
                <tr key={line.id}>
                  <td className="py-3 pe-3 font-mono text-[11px] text-kasa-muted">
                    {String(i + 1).padStart(2, "0")}
                  </td>
                  <td className="py-3 pe-3 font-medium text-kasa-fg">
                    {line.title}
                    {line.returnedQty > 0 && (
                      <span className="ms-2 font-mono text-[10px] text-rose-500">
                        (-{line.returnedQty} {s.returned})
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-end font-mono tabular-nums text-kasa-fg">
                    {line.qty}
                  </td>
                  <td className="px-3 py-3 text-end font-mono tabular-nums text-kasa-fg">
                    {fmtMoney(line.unitPriceMinor, docCurrency)}
                  </td>
                  <td className="px-3 py-3 text-end font-mono tabular-nums text-kasa-muted">
                    {line.taxRate}%
                  </td>
                  <td className="py-3 text-end font-mono font-semibold tabular-nums text-kasa-fg">
                    {fmtMoney(line.lineTotalMinor, docCurrency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="grid grid-cols-1 gap-8 border-t border-kasa-fg pt-6 sm:grid-cols-12">
            <div className="sm:col-span-7 text-xs text-kasa-muted space-y-2">
              {doc.notes && <p>{doc.notes}</p>}
              <p className="font-mono text-[11px]">REF TOKEN: {doc.publicToken}</p>
            </div>
            <div className="sm:col-span-5 space-y-1.5 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-kasa-muted">{s.subtotal}</span>
                <span className="tabular-nums text-kasa-fg">
                  {fmtMoney(doc.subtotalMinor, docCurrency)}
                </span>
              </div>
              {doc.discountMinor > 0 && (
                <div className="flex justify-between">
                  <span className="text-kasa-muted">{s.discount}</span>
                  <span className="tabular-nums text-kasa-fg">
                    -{fmtMoney(doc.discountMinor, docCurrency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-kasa-muted">{taxLabel}</span>
                <span className="tabular-nums text-kasa-fg">
                  {fmtMoney(doc.taxMinor, docCurrency)}
                </span>
              </div>
              <div className="flex justify-between border-t border-kasa-fg pt-2 text-sm font-bold text-kasa-fg">
                <span>{s.total}</span>
                <span className="tabular-nums">
                  {fmtMoney(doc.totalMinor, docCurrency)}
                </span>
              </div>
              {doc.docType !== "QUOTE" && (
                <div className="flex justify-between pt-1 text-xs font-bold text-kasa-fg">
                  <span>{s.amountDue}</span>
                  <span className="tabular-nums">
                    {fmtMoney(remainingDueMinor, docCurrency)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </article>
      )}

      {/* ================= THEME 3: 80mm THERMAL RECEIPT (.print-thermal) ================= */}
      {printTheme === "THERMAL" && (
        <article className="print-thermal mx-auto max-w-[330px] rounded-lg border border-kasa-border bg-kasa-surface p-5 font-mono text-xs text-kasa-fg shadow-kasa-card">
          <div className="text-center space-y-1 border-b border-dashed border-kasa-border-strong pb-3">
            <Receipt className="mx-auto h-5 w-5 text-kasa-fg no-print" />
            <div className="text-sm font-bold uppercase">{studioName}</div>
            {workspace?.address && (
              <div className="text-[10px] text-kasa-muted">
                {workspace.address}
              </div>
            )}
            {workspace?.phone && (
              <div className="text-[10px] text-kasa-muted">{workspace.phone}</div>
            )}
            {workspace?.taxId && (
              <div className="text-[10px] text-kasa-muted">
                {s.taxId}: {workspace.taxId}
              </div>
            )}
          </div>

          <div className="border-b border-dashed border-kasa-border-strong py-2.5 text-[11px] space-y-0.5">
            <div className="flex justify-between">
              <span>{docHeading}:</span>
              <span className="font-bold">{doc.number}</span>
            </div>
            <div className="flex justify-between">
              <span>{s.issuedDate}:</span>
              <span>{fmtDate(doc.issuedAt)}</span>
            </div>
            <div className="flex justify-between">
              <span>{s.billedTo}:</span>
              <span className="truncate max-w-[170px]">{customerTitle}</span>
            </div>
          </div>

          <div className="divide-y divide-dashed divide-kasa-border py-2">
            {doc.lines.map((line) => (
              <div key={line.id} className="py-1.5 space-y-0.5">
                <div className="font-semibold leading-tight">{line.title}</div>
                <div className="flex justify-between text-[11px] text-kasa-muted">
                  <span>
                    {line.qty} x {fmtMoney(line.unitPriceMinor, docCurrency)}
                    {line.returnedQty > 0 ? ` (-${line.returnedQty} ret)` : ""}
                  </span>
                  <span className="font-semibold tabular-nums text-kasa-fg">
                    {fmtMoney(line.lineTotalMinor, docCurrency)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-dashed border-kasa-border-strong pt-2.5 space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span>{s.subtotal}</span>
              <span className="tabular-nums">
                {fmtMoney(doc.subtotalMinor, docCurrency)}
              </span>
            </div>
            {doc.discountMinor > 0 && (
              <div className="flex justify-between">
                <span>{s.discount}</span>
                <span className="tabular-nums">
                  -{fmtMoney(doc.discountMinor, docCurrency)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span>{taxLabel}</span>
              <span className="tabular-nums">
                {fmtMoney(doc.taxMinor, docCurrency)}
              </span>
            </div>
            <div className="flex justify-between border-t border-dashed border-kasa-border-strong pt-1.5 text-sm font-bold">
              <span>{s.total}</span>
              <span className="tabular-nums">
                {fmtMoney(doc.totalMinor, docCurrency)}
              </span>
            </div>
            {doc.docType !== "QUOTE" && (
              <>
                <div className="flex justify-between">
                  <span>{s.paid}</span>
                  <span className="tabular-nums">
                    {fmtMoney(doc.paidMinor, docCurrency)}
                  </span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>{s.amountDue}</span>
                  <span className="tabular-nums">
                    {fmtMoney(remainingDueMinor, docCurrency)}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="mt-4 border-t border-dashed border-kasa-border-strong pt-3 text-center space-y-1.5">
            <div className="tracking-[0.25em] text-[10px] font-bold">
              |||| || ||| |||| || ||| ||||
            </div>
            <div className="text-[10px] text-kasa-muted">
              /p/{doc.publicToken}
            </div>
            <div className="text-[10px] font-semibold uppercase">
              {s.thankYouThermal}
            </div>
          </div>
        </article>
      )}

      {/* ================= PARTIAL RETURN MODAL ================= */}
      {returnOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="kasa-card w-full max-w-lg overflow-hidden shadow-kasa-omnibar">
            <div className="flex items-start justify-between gap-3 border-b border-kasa-border bg-kasa-panel/60 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-kasa-fg">
                  {s.returnModalTitle} ({doc.number})
                </h2>
                <p className="mt-0.5 text-xs text-kasa-muted">
                  {s.returnModalSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReturnOpen(false)}
                className="rounded-md p-1 text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[340px] divide-y divide-kasa-border overflow-y-auto px-5">
              {doc.lines.map((line) => {
                const maxReturn = Math.max(
                  0,
                  Number((line.qty - (line.returnedQty ?? 0)).toFixed(3))
                );
                const current = returnQtys[line.id] ?? 0;

                return (
                  <div
                    key={line.id}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-kasa-fg">
                        {line.title}
                      </div>
                      <div className="text-[11px] text-kasa-muted">
                        {fmtMoney(line.unitPriceMinor, docCurrency)} ·{" "}
                        <span className="tabular-nums font-medium">
                          {maxReturn} {line.unit} {s.returnable}
                        </span>
                      </div>
                    </div>

                    <div className="inline-flex items-center rounded-lg border border-kasa-border bg-kasa-panel p-0.5">
                      <button
                        type="button"
                        disabled={current <= 0}
                        onClick={() =>
                          setReturnQtys((prev) => ({
                            ...prev,
                            [line.id]: Math.max(0, current - 1),
                          }))
                        }
                        className="flex h-7 w-7 items-center justify-center rounded text-kasa-muted hover:bg-kasa-surface hover:text-kasa-fg disabled:opacity-35"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-10 text-center font-mono text-xs font-bold tabular-nums text-kasa-fg">
                        {current}
                      </span>
                      <button
                        type="button"
                        disabled={current >= maxReturn}
                        onClick={() =>
                          setReturnQtys((prev) => ({
                            ...prev,
                            [line.id]: Math.min(maxReturn, current + 1),
                          }))
                        }
                        className="flex h-7 w-7 items-center justify-center rounded text-kasa-muted hover:bg-kasa-surface hover:text-kasa-fg disabled:opacity-35"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-kasa-border bg-kasa-panel/40 px-5 py-4 space-y-3">
              {/* Refund Method */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-kasa-muted mb-1.5">
                  {s.refundMethod}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "CARD", label: s.methodCard },
                      { id: "CASH", label: s.methodCash },
                      { id: "CREDIT", label: s.methodCredit },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setRefundMethod(m.id)}
                      className={cn(
                        "rounded-lg border px-2.5 py-2 text-xs font-semibold transition",
                        refundMethod === m.id
                          ? "border-kasa-fg bg-kasa-fg text-kasa-surface"
                          : "border-kasa-border bg-kasa-surface text-kasa-muted hover:text-kasa-fg"
                      )}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Reason */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-kasa-muted mb-1">
                  {s.returnReason}
                </label>
                <input
                  type="text"
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder={s.reasonPlaceholder}
                  className="w-full rounded-lg border border-kasa-border bg-kasa-surface px-3 py-1.5 text-xs text-kasa-fg placeholder:text-kasa-subtle focus:border-kasa-accent focus:outline-none"
                />
              </div>

              {returnError && (
                <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{returnError}</span>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-kasa-border pt-3">
                <div className="text-xs">
                  <span className="text-kasa-muted">{s.estimatedRefund}: </span>
                  <strong className="tabular-nums text-sm text-kasa-fg">
                    {fmtMoney(estimatedRefundMinor, docCurrency)}
                  </strong>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReturnOpen(false)}
                    className="rounded-lg border border-kasa-border bg-kasa-surface px-3 py-1.5 text-xs font-semibold text-kasa-fg hover:bg-kasa-panel"
                  >
                    {s.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={estimatedRefundMinor <= 0 || returnSubmitting}
                    onClick={() => void submitPartialReturn()}
                    className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {s.confirmReturn}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
