"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Globe,
  Landmark,
  Moon,
  PartyPopper,
  Printer,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
} from "lucide-react";
import { useKasa } from "@/components/KasaProvider";
import {
  SUPPORTED_CURRENCIES,
  formatMoney,
  fromMinor,
  toMinor,
  type CurrencyCode,
} from "@/lib/money";
import { SUPPORTED_LOCALES, formatDate, type LocaleCode } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// Realistic indicative FX rates per 1 USD for interactive client currency preview
const INDICATIVE_USD_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  AED: 3.6725,
  IRT: 88500,
};

interface PublicWorkspaceDto {
  id: string;
  name: string;
  defaultCurrency: string;
  taxLabel: string;
  taxId: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  licenseTier?: string;
  hidePoweredBy?: boolean;
}

interface PublicLineDto {
  id: string;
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

interface PublicPaymentDto {
  id: string;
  method: string;
  amountMinor: number;
  currency: string;
  reference: string | null;
  createdAt: string;
}

interface PublicContactDto {
  id: string;
  name: string;
  company: string | null;
  email: string | null;
}

interface PublicDocumentDto {
  id: string;
  number: string;
  docType: string;
  status: string;
  currency: string;
  customerName: string | null;
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  totalMinor: number;
  paidMinor: number;
  publicToken: string;
  notes: string | null;
  issuedAt: string;
  dueAt: string | null;
  contact?: PublicContactDto | null;
  lines: PublicLineDto[];
  payments: PublicPaymentDto[];
}

const PORTAL_STRINGS: Record<LocaleCode, Record<string, string>> = {
  en: {
    verifiedBadge: "Verified Digital Document",
    previewCurrencyLabel: "Preview in Currency",
    indicativeFxNotice: "Indicative FX preview only · Official settlement in",
    printDownload: "Print / Save PDF",
    invoiceTitle: "Invoice",
    quoteTitle: "Proposal / Quote",
    recurringTitle: "Recurring Invoice",
    issuedOn: "Issued",
    dueOn: "Due",
    billedTo: "Prepared For",
    valuedClient: "Valued Client",
    statusPaid: "Paid in Full",
    statusPartial: "Partially Paid",
    statusOpen: "Awaiting Payment",
    statusQuote: "Valid Quote",
    itemCol: "Item / Service",
    qtyCol: "Qty",
    priceCol: "Unit Price",
    taxCol: "Tax",
    totalCol: "Total",
    returned: "Returned",
    subtotal: "Subtotal",
    discount: "Discount",
    total: "Total Amount",
    paidSoFar: "Paid to Date",
    amountDue: "Balance Due",
    paymentHistory: "Verified Payment History",
    notes: "Merchant Notes",
    payInstantlyTitle: "Pay Balance Instantly",
    payInstantlySubtitle:
      "Instant settlement posts directly to the merchant ledger and issues your verified receipt.",
    methodCard: "Card",
    methodApplePay: "Apple Pay",
    methodBank: "Instant Bank",
    cardHint: "Simulated 1-click encrypted card checkout (•••• 4242)",
    applePayHint: "Simulated biometric Apple Pay / Passkey settlement",
    bankHint: "Simulated instant RTP / SEPA / Open Banking transfer",
    payerNotePlaceholder: "Optional payment reference or note...",
    payNowBtn: "Pay Now",
    processing: "Settling Payment...",
    paidCelebrationTitle: "Payment Verified — Official Paid Receipt",
    paidCelebrationSubtitle:
      "Thank you! Your balance is settled in full and recorded on the double-entry ledger.",
    loading: "Loading secure client portal...",
    notFound: "This document link could not be found or has expired.",
    poweredBy: "Powered by Aurex · Kasa — Fast POS & Double-Entry Accounting",
  },
  fa: {
    verifiedBadge: "سند دیجیتال تاییدشده",
    previewCurrencyLabel: "پیش‌نمایش ارز",
    indicativeFxNotice: "نرخ تبدیلی صرفاً نمایشی است · تسویه رسمی به",
    printDownload: "چاپ / دریافت PDF",
    invoiceTitle: "فاکتور فروش",
    quoteTitle: "پیش‌فاکتور رسمی",
    recurringTitle: "فاکتور دوره‌ای",
    issuedOn: "تاریخ صدور",
    dueOn: "سررسید",
    billedTo: "صادرشده برای",
    valuedClient: "مشتری گرامی",
    statusPaid: "تسویه کامل",
    statusPartial: "پرداخت جزئی",
    statusOpen: "در انتظار پرداخت",
    statusQuote: "پیش‌فاکتور معتبر",
    itemCol: "شرح کالا / خدمات",
    qtyCol: "تعداد",
    priceCol: "قیمت واحد",
    taxCol: "مالیات",
    totalCol: "جمع",
    returned: "مرجوعی",
    subtotal: "جمع اقلام",
    discount: "تخفیف",
    total: "مبلغ کل سند",
    paidSoFar: "پرداخت‌شده تاکنون",
    amountDue: "مانده قابل پرداخت",
    paymentHistory: "سوابق پرداخت ثبت‌شده",
    notes: "توضیحات فروشگاه",
    payInstantlyTitle: "پرداخت آنلاین و آنی مانده حساب",
    payInstantlySubtitle:
      "پرداخت شما بلافاصله در دفتر حسابداری دوطرفه ثبت شده و رسید رسمی صادر می‌گردد.",
    methodCard: "کارت بانکی",
    methodApplePay: "اپل پی / کیف پول",
    methodBank: "انتقال آنی بانکی",
    cardHint: "شبیه‌سازی پرداخت امن کارتی یک‌کلیکی (•••• 4242)",
    applePayHint: "شبیه‌سازی پرداخت سریع کیف پول دیجیتال",
    bankHint: "شبیه‌سازی تسویه آنی حساب‌به‌حساب بانکی",
    payerNotePlaceholder: "توضیح یا شماره پیگیری پرداخت (اختیاری)...",
    payNowBtn: "پرداخت آنی",
    processing: "در حال ثبت پرداخت...",
    paidCelebrationTitle: "پرداخت تایید شد — رسید رسمی تسویه کامل",
    paidCelebrationSubtitle:
      "سپاسگزاریم! صورتحساب شما به‌طور کامل تسویه و در سیستم مالی ثبت گردید.",
    loading: "در حال بارگذاری پورتال امن مشتری...",
    notFound: "لینک سند یافت نشد یا منقضی شده است.",
    poweredBy: "Powered by Aurex · Kasa — صندوق فروش سریع و حسابداری دوطرفه",
  },
  ar: {
    verifiedBadge: "مستند رقمي موثّق",
    previewCurrencyLabel: "معاينة بالعملة",
    indicativeFxNotice: "معاينة سعر صرف استرشادية فقط · التسوية الرسمية بعملة",
    printDownload: "طباعة / حفظ PDF",
    invoiceTitle: "فاتورة",
    quoteTitle: "عرض سعر",
    recurringTitle: "فاتورة متكررة",
    issuedOn: "تاريخ الإصدار",
    dueOn: "تاريخ الاستحقاق",
    billedTo: "مُعدّ إلى",
    valuedClient: "عميلنا العزيز",
    statusPaid: "مدفوعة بالكامل",
    statusPartial: "مدفوعة جزئياً",
    statusOpen: "بانتظار الدفع",
    statusQuote: "عرض سعر ساري",
    itemCol: "البند / الخدمة",
    qtyCol: "الكمية",
    priceCol: "سعر الوحدة",
    taxCol: "الضريبة",
    totalCol: "الإجمالي",
    returned: "مرتجع",
    subtotal: "المجموع الفرعي",
    discount: "الخصم",
    total: "إجمالي المستند",
    paidSoFar: "المدفوع حتى الآن",
    amountDue: "المبلغ المستحق",
    paymentHistory: "سجل المدفوعات الموثّق",
    notes: "ملاحظات المتجر",
    payInstantlyTitle: "سداد الرصيد فوراً",
    payInstantlySubtitle:
      "يتم قيد الدفعة مباشرة في دفتر الأستاذ وإصدار إيصال مدفوع موثق.",
    methodCard: "بطاقة بنكية",
    methodApplePay: "Apple Pay",
    methodBank: "تحويل بنكي فوري",
    cardHint: "محاكاة دفع فوري مشفر بالبطاقة (•••• 4242)",
    applePayHint: "محاكاة دفع سريع عبر المحفظة الرقمية",
    bankHint: "محاكاة تحويل مصرفي فوري مباشر",
    payerNotePlaceholder: "مرجع الدفع أو ملاحظة (اختياري)...",
    payNowBtn: "ادفع الآن",
    processing: "جاري تأكيد الدفع...",
    paidCelebrationTitle: "تم تأكيد الدفع — إيصال سداد رسمي",
    paidCelebrationSubtitle:
      "شكراً لك! تمت تسوية الفاتورة بالكامل وتوثيقها في السجل المحاسبي.",
    loading: "جاري تحميل بوابة العميل الآمنة...",
    notFound: "تعذر العثور على رابط المستند.",
    poweredBy: "Powered by Aurex · Kasa — نقاط بيع سريعة ومحاسبة قيد مزدوج",
  },
  es: {
    verifiedBadge: "Documento Digital Verificado",
    previewCurrencyLabel: "Vista Previa en Divisa",
    indicativeFxNotice: "Tipo de cambio orientativo · Liquidación oficial en",
    printDownload: "Imprimir / Guardar PDF",
    invoiceTitle: "Factura",
    quoteTitle: "Presupuesto",
    recurringTitle: "Factura Recurrente",
    issuedOn: "Emitida",
    dueOn: "Vencimiento",
    billedTo: "Preparado Para",
    valuedClient: "Cliente Estimado",
    statusPaid: "Pagada Totalmente",
    statusPartial: "Pago Parcial",
    statusOpen: "Pendiente de Pago",
    statusQuote: "Presupuesto Activo",
    itemCol: "Artículo / Servicio",
    qtyCol: "Cant.",
    priceCol: "Precio Unit.",
    taxCol: "Imp.",
    totalCol: "Total",
    returned: "Devuelto",
    subtotal: "Subtotal",
    discount: "Descuento",
    total: "Importe Total",
    paidSoFar: "Pagado",
    amountDue: "Saldo Pendiente",
    paymentHistory: "Historial de Pagos Verificado",
    notes: "Notas",
    payInstantlyTitle: "Pagar Saldo al Instante",
    payInstantlySubtitle:
      "El pago se contabiliza al instante en el libro mayor y emite tu recibo oficial.",
    methodCard: "Tarjeta",
    methodApplePay: "Apple Pay",
    methodBank: "Banco Instantáneo",
    cardHint: "Simulación de pago cifrado con tarjeta (•••• 4242)",
    applePayHint: "Simulación de pago biométrico Apple Pay",
    bankHint: "Simulación de transferencia bancaria instantánea",
    payerNotePlaceholder: "Referencia o nota opcional del pago...",
    payNowBtn: "Pagar Ahora",
    processing: "Procesando Pago...",
    paidCelebrationTitle: "Pago Verificado — Recibo Oficial Pagado",
    paidCelebrationSubtitle:
      "¡Gracias! Tu factura ha quedado saldada y registrada en contabilidad.",
    loading: "Cargando portal seguro del cliente...",
    notFound: "No se encontró este enlace de documento.",
    poweredBy: "Powered by Aurex · Kasa — TPV Rápido y Contabilidad de Partida Doble",
  },
};

function convertMinorIndicative(
  amountMinor: number,
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode
): number {
  if (fromCurrency === toCurrency) return amountMinor;
  const majorSource = fromMinor(amountMinor, fromCurrency);
  const inUsd = majorSource / (INDICATIVE_USD_RATES[fromCurrency] || 1);
  const targetMajor = inUsd * (INDICATIVE_USD_RATES[toCurrency] || 1);
  return toMinor(targetMajor, toCurrency);
}

export default function PublicClientPortalPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";
  const { locale, setLocale, theme, toggleTheme } = useKasa();
  const s = PORTAL_STRINGS[locale] ?? PORTAL_STRINGS.en;

  const [doc, setDoc] = useState<PublicDocumentDto | null>(null);
  const [workspace, setWorkspace] = useState<PublicWorkspaceDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [previewCurrency, setPreviewCurrency] = useState<CurrencyCode>("USD");

  const [payMethod, setPayMethod] = useState<"CARD" | "APPLE_PAY" | "BANK">(
    "CARD"
  );
  const [payerNote, setPayerNote] = useState<string>("");
  const [paying, setPaying] = useState<boolean>(false);
  const [justPaidCelebration, setJustPaidCelebration] =
    useState<boolean>(false);
  const [payError, setPayError] = useState<string | null>(null);

  const fetchPublicDoc = useCallback(async (syncCurrency = false) => {
    if (!token) return;
    try {
      let res = await fetch(
        `/api/public/documents/${encodeURIComponent(token)}`,
        { cache: "no-store" }
      );
      if (res.status === 404) {
        res = await fetch(`/api/public/${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
      }
      if (!res.ok) {
        setDoc(null);
        return;
      }
      const data = await res.json();
      if (data.document) {
        setDoc(data.document);
        if (syncCurrency) {
          const nativeCurr = String(
            data.document.currency || "USD"
          ).toUpperCase() as CurrencyCode;
          if (SUPPORTED_CURRENCIES.includes(nativeCurr)) {
            setPreviewCurrency(nativeCurr);
          }
        }
      }
      if (data.workspace) {
        setWorkspace(data.workspace);
      }
    } catch {
      setDoc(null);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void fetchPublicDoc(true);
  }, [fetchPublicDoc]);

  const docCurrency = ((doc?.currency?.toUpperCase() as CurrencyCode) ||
    "USD") as CurrencyCode;
  const isFxPreview = previewCurrency !== docCurrency;

  const fmtDisplay = useCallback(
    (minor: number) => {
      const converted = convertMinorIndicative(
        minor,
        docCurrency,
        previewCurrency
      );
      return formatMoney(converted, previewCurrency, locale);
    },
    [docCurrency, previewCurrency, locale]
  );

  const fmtNative = useCallback(
    (minor: number) => formatMoney(minor, docCurrency, locale),
    [docCurrency, locale]
  );

  const remainingMinor = doc ? Math.max(0, doc.totalMinor - doc.paidMinor) : 0;
  const isUnpaid = Boolean(
    doc && remainingMinor > 0 && doc.status !== "VOID"
  );
  const isPaidReceipt = Boolean(
    doc && doc.docType !== "QUOTE" && (doc.status === "PAID" || remainingMinor === 0)
  );

  const indicativeRateText = useMemo(() => {
    if (!isFxPreview) return null;
    const oneUnitMajor =
      (INDICATIVE_USD_RATES[previewCurrency] || 1) /
      (INDICATIVE_USD_RATES[docCurrency] || 1);
    const formattedRate =
      previewCurrency === "IRT"
        ? Math.round(oneUnitMajor).toLocaleString()
        : oneUnitMajor.toFixed(4);
    return `1 ${docCurrency} ≈ ${formattedRate} ${previewCurrency}`;
  }, [isFxPreview, docCurrency, previewCurrency]);

  const handleInstantPay = async () => {
    if (!doc || paying || remainingMinor <= 0) return;
    setPaying(true);
    setPayError(null);
    try {
      const methodTag =
        payMethod === "APPLE_PAY"
          ? "Apple Pay"
          : payMethod === "BANK"
          ? "Instant Bank Transfer"
          : "Card •••• 4242";
      const combinedNote = payerNote.trim()
        ? `${methodTag} — ${payerNote.trim()}`
        : methodTag;

      const res = await fetch(
        `/api/public/${encodeURIComponent(token)}/pay`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ payerNote: combinedNote }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Payment failed");
      }
      setJustPaidCelebration(true);
      await fetchPublicDoc(false);
    } catch (err) {
      setPayError(err instanceof Error ? err.message : "Payment failed");
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-kasa-canvas px-4 text-sm text-kasa-muted">
        {s.loading}
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-kasa-canvas px-4 text-center">
        <ShieldCheck className="mb-3 h-10 w-10 text-kasa-subtle" />
        <p className="text-sm font-semibold text-kasa-fg">{s.notFound}</p>
      </div>
    );
  }

  const studioName = workspace?.name || "Studio Kasa";
  const taxLabel = workspace?.taxLabel || "VAT";
  const docTypeLabel =
    doc.docType === "QUOTE"
      ? s.quoteTitle
      : doc.docType === "RECURRING"
      ? s.recurringTitle
      : s.invoiceTitle;

  return (
    <div className="min-h-screen bg-kasa-canvas px-4 pt-6 pb-20 sm:px-6 sm:pt-10 sm:pb-24">
      <div className="mx-auto max-w-4xl space-y-5">
        {/* ================= TOP CLIENT UTILITY BAR (No-Print) ================= */}
        <header className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-kasa-border bg-kasa-surface/90 px-4 py-3 shadow-kasa-card backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{s.verifiedBadge}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Interactive Preview in Currency Pill */}
            <div className="inline-flex items-center gap-1 rounded-xl border border-kasa-border bg-kasa-panel p-1">
              <span className="hidden px-1.5 text-[11px] font-medium text-kasa-muted md:inline">
                {s.previewCurrencyLabel}:
              </span>
              {SUPPORTED_CURRENCIES.map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => setPreviewCurrency(curr)}
                  className={cn(
                    "rounded-lg px-2 py-0.5 text-[11px] font-semibold transition",
                    previewCurrency === curr
                      ? "bg-kasa-accent text-white shadow-xs"
                      : "text-kasa-muted hover:text-kasa-fg"
                  )}
                >
                  {curr}
                </button>
              ))}
            </div>

            {/* Language Switcher: EN / FA / AR / ES */}
            <div className="inline-flex items-center rounded-xl border border-kasa-border bg-kasa-panel p-1">
              <Globe className="mx-1.5 h-3.5 w-3.5 text-kasa-muted" />
              {SUPPORTED_LOCALES.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setLocale(loc)}
                  className={cn(
                    "rounded-lg px-2 py-0.5 text-[11px] font-semibold uppercase transition",
                    locale === loc
                      ? "bg-kasa-fg text-kasa-surface"
                      : "text-kasa-muted hover:text-kasa-fg"
                  )}
                >
                  {loc}
                </button>
              ))}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-kasa-border bg-kasa-surface text-kasa-muted transition hover:bg-kasa-panel hover:text-kasa-fg"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>

            {/* Print / Download PDF */}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-kasa-fg px-3 py-1.5 text-xs font-semibold text-kasa-surface transition hover:opacity-90"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{s.printDownload}</span>
            </button>
          </div>
        </header>

        {/* Indicative Currency Conversion Banner */}
        {isFxPreview && (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2 text-xs text-amber-800 dark:text-amber-200">
            <span className="flex items-center gap-1.5 font-medium">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              {s.indicativeFxNotice} <strong>{docCurrency}</strong> (
              {fmtNative(doc.totalMinor)})
            </span>
            <span className="font-mono font-semibold">{indicativeRateText}</span>
          </div>
        )}

        {/* ================= CONFETTI / EMERALD PAID CELEBRATION BANNER ================= */}
        {isPaidReceipt && (
          <div
            className={cn(
              "relative overflow-hidden rounded-2xl border border-emerald-500/40 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-emerald-500/15 p-5 shadow-kasa-card",
              justPaidCelebration && "ring-2 ring-emerald-500/40"
            )}
          >
            {/* Decorative Confetti Accents */}
            {justPaidCelebration && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden opacity-75"
              >
                <span className="absolute start-[8%] top-2 h-2 w-2 rotate-12 rounded-xs bg-emerald-400" />
                <span className="absolute start-[22%] bottom-3 h-2.5 w-1.5 -rotate-12 rounded-xs bg-amber-400" />
                <span className="absolute start-[45%] top-3 h-2 w-2 rotate-45 rounded-full bg-teal-400" />
                <span className="absolute end-[28%] top-2 h-2.5 w-1.5 rotate-12 rounded-xs bg-indigo-400" />
                <span className="absolute end-[12%] bottom-2 h-2 w-2 -rotate-45 rounded-xs bg-emerald-500" />
              </div>
            )}

            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-sm">
                  {justPaidCelebration ? (
                    <PartyPopper className="h-5 w-5" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-bold text-kasa-fg sm:text-base">
                    {s.paidCelebrationTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-kasa-muted">
                    {s.paidCelebrationSubtitle}
                  </p>
                </div>
              </div>

              <div className="text-start sm:text-end">
                <div className="text-xs font-medium text-kasa-muted">
                  {s.paidSoFar}
                </div>
                <div className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {fmtDisplay(doc.paidMinor)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= MAIN DOCUMENT + INSTANT CHECKOUT GRID ================= */}
        <div
          className={cn(
            "grid grid-cols-1 gap-5 items-start",
            isUnpaid && "lg:grid-cols-12"
          )}
        >
          {/* Document Statement Card */}
          <article
            className={cn(
              "kasa-card overflow-hidden",
              isUnpaid ? "lg:col-span-7" : "w-full"
            )}
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500" />

            <div className="p-6 sm:p-8 space-y-7">
              {/* Workspace Identity + Document Status */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-kasa-border pb-6">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-kasa-accent" />
                    <span className="text-base font-bold tracking-tight text-kasa-fg">
                      {studioName}
                    </span>
                  </div>
                  {workspace?.address && (
                    <p className="text-xs text-kasa-muted">
                      {workspace.address}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-3 text-xs text-kasa-muted">
                    {workspace?.email && <span>{workspace.email}</span>}
                    {workspace?.phone && <span>{workspace.phone}</span>}
                    {workspace?.taxId && (
                      <span className="font-mono text-[11px]">
                        {workspace.taxId}
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-start sm:text-end space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-kasa-muted">
                    {docTypeLabel}
                  </div>
                  <div className="font-mono text-xl font-bold text-kasa-fg">
                    {doc.number}
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                      doc.docType === "QUOTE"
                        ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                        : isPaidReceipt
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : doc.status === "PARTIAL"
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                    )}
                  >
                    {doc.docType === "QUOTE"
                      ? s.statusQuote
                      : isPaidReceipt
                      ? s.statusPaid
                      : doc.status === "PARTIAL"
                      ? s.statusPartial
                      : s.statusOpen}
                  </span>
                </div>
              </div>

              {/* Client & Dates Strip */}
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-kasa-border bg-kasa-panel/45 p-4 sm:grid-cols-3 text-xs">
                <div>
                  <div className="text-[11px] font-medium text-kasa-muted">
                    {s.billedTo}
                  </div>
                  <div className="mt-0.5 font-semibold text-kasa-fg">
                    {doc.customerName || doc.contact?.name || s.valuedClient}
                  </div>
                  {doc.contact?.company && (
                    <div className="text-[11px] text-kasa-muted">
                      {doc.contact.company}
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-[11px] font-medium text-kasa-muted">
                    {s.issuedOn}
                  </div>
                  <div className="mt-0.5 font-semibold text-kasa-fg">
                    {formatDate(doc.issuedAt, locale)}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium text-kasa-muted">
                    {doc.dueAt ? s.dueOn : s.amountDue}
                  </div>
                  <div className="mt-0.5 font-semibold text-kasa-fg">
                    {doc.dueAt
                      ? formatDate(doc.dueAt, locale)
                      : fmtDisplay(remainingMinor)}
                  </div>
                </div>
              </div>

              {/* Line Items Breakdown */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-kasa-border text-[11px] font-semibold uppercase tracking-wider text-kasa-muted">
                      <th className="py-2.5 text-start">{s.itemCol}</th>
                      <th className="px-2.5 py-2.5 text-end">{s.qtyCol}</th>
                      <th className="px-2.5 py-2.5 text-end">{s.priceCol}</th>
                      <th className="px-2.5 py-2.5 text-end">{taxLabel}</th>
                      <th className="py-2.5 text-end">{s.totalCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-kasa-border">
                    {doc.lines.map((line) => (
                      <tr key={line.id}>
                        <td className="py-3 pe-3">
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
                        <td className="px-2.5 py-3 text-end tabular-nums text-kasa-fg">
                          {line.qty} {line.unit}
                        </td>
                        <td className="px-2.5 py-3 text-end tabular-nums text-kasa-fg">
                          {fmtDisplay(line.unitPriceMinor)}
                        </td>
                        <td className="px-2.5 py-3 text-end tabular-nums text-kasa-muted">
                          {line.taxRate}%
                        </td>
                        <td className="py-3 text-end font-semibold tabular-nums text-kasa-fg">
                          {fmtDisplay(line.lineTotalMinor)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals Summary */}
              <div className="border-t border-kasa-border pt-4">
                <div className="ms-auto w-full max-w-xs space-y-1.5 text-xs">
                  <div className="flex justify-between text-kasa-muted">
                    <span>{s.subtotal}</span>
                    <span className="tabular-nums font-medium text-kasa-fg">
                      {fmtDisplay(doc.subtotalMinor)}
                    </span>
                  </div>
                  {doc.discountMinor > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>{s.discount}</span>
                      <span className="tabular-nums font-medium">
                        -{fmtDisplay(doc.discountMinor)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-kasa-muted">
                    <span>{taxLabel}</span>
                    <span className="tabular-nums font-medium text-kasa-fg">
                      {fmtDisplay(doc.taxMinor)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-kasa-border pt-2 text-sm font-bold text-kasa-fg">
                    <span>{s.total}</span>
                    <span className="tabular-nums">
                      {fmtDisplay(doc.totalMinor)}
                    </span>
                  </div>
                  {doc.docType !== "QUOTE" && (
                    <>
                      <div className="flex justify-between text-kasa-muted">
                        <span>{s.paidSoFar}</span>
                        <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                          {fmtDisplay(doc.paidMinor)}
                        </span>
                      </div>
                      <div className="flex justify-between rounded-lg bg-kasa-panel px-3 py-2 text-sm font-bold text-kasa-fg">
                        <span>{s.amountDue}</span>
                        <span className="tabular-nums">
                          {fmtDisplay(remainingMinor)}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Payment History & Notes */}
              {(doc.notes || (doc.payments && doc.payments.length > 0)) && (
                <div className="space-y-4 border-t border-kasa-border pt-5 text-xs">
                  {doc.payments && doc.payments.length > 0 && (
                    <div>
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-kasa-muted">
                        {s.paymentHistory}
                      </div>
                      <div className="space-y-1.5">
                        {doc.payments.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between rounded-lg border border-kasa-border bg-kasa-panel/50 px-3 py-2"
                          >
                            <div>
                              <span className="font-semibold text-kasa-fg">
                                {p.method}
                              </span>
                              <span className="ms-2 text-kasa-muted">
                                {formatDate(p.createdAt, locale)}
                              </span>
                              {p.reference && (
                                <span className="ms-2 font-mono text-[11px] text-kasa-subtle">
                                  ({p.reference})
                                </span>
                              )}
                            </div>
                            <span className="font-semibold tabular-nums text-kasa-fg">
                              {fmtDisplay(p.amountMinor)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {doc.notes && (
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-kasa-muted">
                        {s.notes}
                      </div>
                      <p className="mt-1 text-kasa-fg">{doc.notes}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </article>

          {/* ================= INTERACTIVE "PAY INSTANTLY" CHECKOUT CARD ================= */}
          {isUnpaid && (
            <aside className="no-print kasa-card lg:sticky lg:top-8 lg:col-span-5 p-6 space-y-5">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-kasa-fg">
                    {s.payInstantlyTitle}
                  </h2>
                  <ShieldCheck className="h-5 w-5 text-kasa-accent" />
                </div>
                <p className="mt-1 text-xs text-kasa-muted">
                  {s.payInstantlySubtitle}
                </p>
              </div>

              {/* Amount Due Highlight */}
              <div className="rounded-xl border border-kasa-border bg-kasa-panel/60 p-4">
                <div className="text-xs font-medium text-kasa-muted">
                  {s.amountDue}
                </div>
                <div className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-kasa-fg">
                  {fmtNative(remainingMinor)}
                </div>
                {isFxPreview && (
                  <div className="mt-0.5 text-xs font-medium tabular-nums text-kasa-accent">
                    ≈ {fmtDisplay(remainingMinor)} ({previewCurrency})
                  </div>
                )}
              </div>

              {/* Simulated Method Selector: Card / Apple Pay / Instant Bank */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPayMethod("CARD")}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 rounded-xl border p-2.5 text-xs font-semibold transition",
                    payMethod === "CARD"
                      ? "border-kasa-accent bg-kasa-accent-soft text-kasa-accent"
                      : "border-kasa-border bg-kasa-surface text-kasa-muted hover:text-kasa-fg"
                  )}
                >
                  <CreditCard className="h-4 w-4" />
                  <span>{s.methodCard}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPayMethod("APPLE_PAY")}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 rounded-xl border p-2.5 text-xs font-semibold transition",
                    payMethod === "APPLE_PAY"
                      ? "border-kasa-accent bg-kasa-accent-soft text-kasa-accent"
                      : "border-kasa-border bg-kasa-surface text-kasa-muted hover:text-kasa-fg"
                  )}
                >
                  <Smartphone className="h-4 w-4" />
                  <span>{s.methodApplePay}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPayMethod("BANK")}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 rounded-xl border p-2.5 text-xs font-semibold transition",
                    payMethod === "BANK"
                      ? "border-kasa-accent bg-kasa-accent-soft text-kasa-accent"
                      : "border-kasa-border bg-kasa-surface text-kasa-muted hover:text-kasa-fg"
                  )}
                >
                  <Landmark className="h-4 w-4" />
                  <span>{s.methodBank}</span>
                </button>
              </div>

              <div className="rounded-lg border border-kasa-border bg-kasa-panel/50 px-3 py-2.5 text-xs text-kasa-muted">
                {payMethod === "CARD"
                  ? s.cardHint
                  : payMethod === "APPLE_PAY"
                  ? s.applePayHint
                  : s.bankHint}
              </div>

              <input
                type="text"
                value={payerNote}
                onChange={(e) => setPayerNote(e.target.value)}
                placeholder={s.payerNotePlaceholder}
                className="w-full rounded-xl border border-kasa-border bg-kasa-surface px-3 py-2 text-xs text-kasa-fg placeholder:text-kasa-subtle focus:border-kasa-accent focus:outline-none"
              />

              {payError && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
                  {payError}
                </div>
              )}

              <button
                type="button"
                disabled={paying}
                onClick={() => void handleInstantPay()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-kasa-accent px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-kasa-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {paying
                    ? s.processing
                    : `${s.payNowBtn} · ${fmtNative(remainingMinor)}`}
                </span>
              </button>
            </aside>
          )}
        </div>

        {/* Viral Open-Core Footer Gate (hidden cleanly when workspace.hidePoweredBy === true on PRO / AGENCY) */}
        {!(
          typeof workspace?.hidePoweredBy === "boolean"
            ? workspace.hidePoweredBy
            : workspace?.licenseTier === "PRO" ||
              workspace?.licenseTier === "AGENCY"
        ) && (
          <footer className="no-print pt-3 flex justify-center">
            <a
              href="https://kasaos.space"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-2.5 rounded-full border border-kasa-border bg-kasa-surface/90 px-4 py-2 text-xs font-medium text-kasa-muted shadow-kasa-card transition hover:border-kasa-accent/50 hover:text-kasa-fg"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-zinc-950 text-[10px] font-bold text-white dark:bg-zinc-900 border border-zinc-800">
                A
              </span>
              <span>{s.poweredBy}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-kasa-accent transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
          </footer>
        )}
      </div>
    </div>
  );
}
