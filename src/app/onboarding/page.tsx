"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Link2,
  Lock,
  Package,
  RefreshCw,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import { useKasa } from "@/components/KasaProvider";
import type { LocaleCode } from "@/lib/i18n";
import { SUPPORTED_CURRENCIES, type CurrencyCode } from "@/lib/money";
import { cn } from "@/lib/utils";

/* ==================== EXACT MOAT-ENGINE API CONTRACTS ==================== */
interface PresetItem {
  id: string;
  title: string;
  subtitle: string;
  defaultCurrency: string;
  defaultLocale: string;
  taxLabel: string;
  taxRate: number;
  itemCount: number;
  sampleItems: string[];
}

interface PresetsGetResponse {
  presets: PresetItem[];
}

interface PresetsPostResponse {
  ok: boolean;
  addedItems: number;
}

interface ImportCsvResponse {
  detectedSource: string;
  mappedCount?: number;
  importedCount?: number;
  previewRows?: Array<Record<string, unknown>>;
  warnings?: string[];
}

interface IntegrityEntryPreview {
  entryNumber: number;
  memo: string;
  debitTotal: number;
  hash: string;
  prevHash: string;
}

interface IntegrityGetResponse {
  ok: boolean;
  chainHeadHash: string;
  entryCount: number;
  trialBalanceEqual: boolean;
  balanceSheetEqual: boolean;
  totalVolumeMinor: number;
  entriesPreview: IntegrityEntryPreview[];
  auditCertificate: Record<string, unknown>;
}

const SAMPLE_SQUARE_ITEMS_CSV = `Item Name,SKU,Category,Price,Cost,Current Quantity
Single Origin Espresso,SQ-ESP-01,Coffee Bar,4.50,1.10,240
Ceremonial Matcha Latte,SQ-MAT-02,Coffee Bar,6.25,1.85,160
Almond Butter Croissant,SQ-BAK-03,Bakery,4.75,1.45,65
Pour-Over Gooseneck Kettle,SQ-MER-04,Equipment,68.00,31.00,18
House Roasted Beans 250g,SQ-BEA-05,Retail Beans,18.50,7.20,90`;

const SAMPLE_QUICKBOOKS_CONTACTS_CSV = `Display Name,Company,Email,Phone,Type,Tax ID,Opening Balance
Elena Rostova,Atelier Nord Studio,elena@ateliernord.io,+1-415-890-2211,CUSTOMER,US-94-382910,240.00
Marcus Vance,Vance Architecture,billing@vancearch.com,+1-212-555-0194,CUSTOMER,US-13-774120,0.00
Kyoto Roasters Supply,Kyoto Roasters Co,orders@kyotoroasters.jp,+81-75-221-8890,VENDOR,JP-80112009,0.00
Sofia Mendoza,Casa Verde Hospitality,sofia@casaverde.es,+34-91-555-3402,CUSTOMER,ES-B8492011,125.50`;

const ONBOARDING_COPY: Record<
  LocaleCode,
  {
    pageBadge: string;
    pageTitle: string;
    pageSubtitle: string;
    viewLaunchBtn: string;
    sec1Badge: string;
    sec1Title: string;
    sec1Sub: string;
    replaceCatalogLabel: string;
    applyPackBtn: string;
    applyingPackBtn: string;
    appliedPackToast: string;
    itemsCountUnit: string;
    sec2Badge: string;
    sec2Title: string;
    sec2Sub: string;
    targetItems: string;
    targetContacts: string;
    loadSampleBtn: string;
    uploadCsvBtn: string;
    csvPlaceholder: string;
    previewMappingBtn: string;
    importNowBtn: string;
    detectedSourceLabel: string;
    mappedRowsLabel: string;
    importedRowsLabel: string;
    openCatalogLink: string;
    openContactsLink: string;
    sec3Badge: string;
    sec3Title: string;
    sec3Sub: string;
    reverifyBtn: string;
    sealVerifiedTitle: string;
    sealWarningTitle: string;
    chainHeadLabel: string;
    trialBalancePill: string;
    balanceSheetPill: string;
    sealedEntriesLabel: string;
    ledgerVolumeLabel: string;
    hashChainBlocksTitle: string;
    downloadCertBtn: string;
    certDownloadedToast: string;
    hashCopiedToast: string;
    noEntriesYet: string;
  }
> = {
  en: {
    pageBadge: "Zero-Friction Setup · Migration · Cryptographic Audit",
    pageTitle: "1-Click Onboarding, CSV Migrator & SHA-256 Fiscal Studio",
    pageSubtitle:
      "Provision an industry-tailored catalog & tax profile in one click, migrate from Square, QuickBooks, or Zoho in 60 seconds, and verify your tamper-evident SHA-256 general ledger seal.",
    viewLaunchBtn: "Preview Public Launch Site (/launch)",
    sec1Badge: "SECTION 01 · VERTICAL PROVISIONING",
    sec1Title: "1-Click Industry Vertical Packs",
    sec1Sub:
      "Pre-configured regional currencies, VAT/Sales Tax rules, and ready-to-sell items tailored to your business model.",
    replaceCatalogLabel: "Replace existing catalog items cleanly before applying pack",
    applyPackBtn: "Apply Industry Pack",
    applyingPackBtn: "Provisioning...",
    appliedPackToast: "Industry vertical pack applied to workspace",
    itemsCountUnit: "items",
    sec2Badge: "SECTION 02 · COMPETITOR SWITCHER",
    sec2Title: "1-Minute Switch from QuickBooks / Square / Zoho (Smart CSV Importer)",
    sec2Sub:
      "Auto-detects Square POS, QuickBooks Online, Zoho Invoice, and generic CSV headers — preview column mapping safely with dry-run before committing.",
    targetItems: "Items & Catalog",
    targetContacts: "Customers & Vendors",
    loadSampleBtn: "Load Sample Square/QuickBooks CSV",
    uploadCsvBtn: "Upload .CSV File",
    csvPlaceholder: "Paste Square, QuickBooks, or Zoho CSV rows here...",
    previewMappingBtn: "Preview Mapping (Dry Run)",
    importNowBtn: "Import Now",
    detectedSourceLabel: "Detected Source",
    mappedRowsLabel: "Mapped Rows",
    importedRowsLabel: "Imported Records",
    openCatalogLink: "View in Catalog →",
    openContactsLink: "View in Contacts CRM →",
    sec3Badge: "SECTION 03 · CRYPTOGRAPHIC FISCAL AUDIT",
    sec3Title: "SHA-256 Cryptographic Fiscal Chain & Ledger Integrity Verifier",
    sec3Sub:
      "Live mathematical audit of every journal entry hash link (prevHash → hash), Trial Balance (Dr === Cr), and Balance Sheet (Assets === L + E).",
    reverifyBtn: "Re-Verify Chain",
    sealVerifiedTitle: "Cryptographic Fiscal Seal Verified · Tamper-Evident Ledger Intact",
    sealWarningTitle: "Integrity Attention Required · Inspect Ledger Invariants",
    chainHeadLabel: "Live Chain Head SHA-256 Digest",
    trialBalancePill: "Dr === Cr · Trial Balance",
    balanceSheetPill: "Assets === L + E · Balance Sheet",
    sealedEntriesLabel: "Sealed Journal Entries",
    ledgerVolumeLabel: "Verified Ledger Volume",
    hashChainBlocksTitle: "Visual SHA-256 Hash-Chain Blocks (prevHash → hash)",
    downloadCertBtn: "Download Signed Fiscal Audit Certificate (.json)",
    certDownloadedToast: "Signed Fiscal Audit Certificate (.json) downloaded",
    hashCopiedToast: "Chain head SHA-256 digest copied",
    noEntriesYet: "No journal entries posted yet — genesis hash block active.",
  },
  fa: {
    pageBadge: "راه‌اندازی سریع · مهاجرت داده · گواهی حسابرسی رمزنگاری",
    pageTitle: "استودیو راه‌اندازی ۱-کلیکی، مهاجرت CSV و مهر مالی SHA-256",
    pageSubtitle:
      "بسته تخصصی صنف خود را با ارز و مالیات استاندارد در یک کلیک فعال کنید، کالاها و مشتریان را از نرم‌افزارهای قبلی وارد کنید و زنجیره هش دفتر کل دوطرفه را راستی‌آزمایی نمایید.",
    viewLaunchBtn: "مشاهده وب‌سایت معرفی (/launch)",
    sec1Badge: "بخش ۰۱ · بسته‌های آماده اصناف",
    sec1Title: "راه‌اندازی ۱-کلیکی بسته‌های تخصصی کسب‌وکار",
    sec1Sub:
      "شامل ارز پیش‌فرض، نرخ مالیات بر ارزش افزوده و کاتالوگ کالاها و خدمات آماده فروش برای شروع فوری.",
    replaceCatalogLabel: "جایگزینی کامل کالاهای فعلی کاتالوگ با اقلام این بسته",
    applyPackBtn: "اعمال بسته صنفی",
    applyingPackBtn: "در حال اعمال...",
    appliedPackToast: "بسته صنفی با موفقیت روی محیط کاری اعمال شد",
    itemsCountUnit: "کالا/خدمت",
    sec2Badge: "بخش ۰۲ · مهاجرت هوشمند",
    sec2Title: "مهاجرت ۱ دقیقه‌ای از QuickBooks / Square / Zoho (ورود هوشمند CSV)",
    sec2Sub:
      "تشخیص خودکار ستون‌های فایل CSV؛ ابتدا پیش‌نمایش نگاشت ستون‌ها (Dry Run) را بررسی و سپس نهایی کنید.",
    targetItems: "کالاها و خدمات",
    targetContacts: "مشتریان و تأمین‌کنندگان",
    loadSampleBtn: "بارگذاری نمونه CSV استاندارد Square/QuickBooks",
    uploadCsvBtn: "آپلود فایل .CSV",
    csvPlaceholder: "متن CSV خروجی Square، QuickBooks یا Zoho را اینجا جای‌گذاری کنید...",
    previewMappingBtn: "پیش‌نمایش نگاشت (Dry Run)",
    importNowBtn: "ثبت و ورود نهایی",
    detectedSourceLabel: "منبع تشخیص‌داده‌شده",
    mappedRowsLabel: "ردیف‌های شناسایی‌شده",
    importedRowsLabel: "رکوردهای واردشده",
    openCatalogLink: "مشاهده در کاتالوگ ←",
    openContactsLink: "مشاهده در مشتریان ←",
    sec3Badge: "بخش ۰۳ · حسابرسی مالی رمزنگاری‌شده",
    sec3Title: "راستی‌آزمایی زنجیره مالی SHA-256 و یکپارچگی دفتر کل",
    sec3Sub:
      "بررسی زنده زنجیره هش اسناد روزنامه (prevHash → hash)، تراز آزمایشی (بدهکار === بستانکار) و ترازنامه (دارایی === بدهی + سرمایه).",
    reverifyBtn: "بررسی مجدد زنجیره",
    sealVerifiedTitle: "مهر مالی رمزنگاری تأیید شد · دفتر کل کاملاً تراز و غیرقابل‌تحریف",
    sealWarningTitle: "نیاز به بررسی یکپارچگی دفتر کل",
    chainHeadLabel: "هش سرزنجیره زنده (Chain Head SHA-256)",
    trialBalancePill: "Dr === Cr · تراز آزمایشی",
    balanceSheetPill: "Assets === L + E · ترازنامه",
    sealedEntriesLabel: "اسناد مهروموم‌شده",
    ledgerVolumeLabel: "حجم گردش تأییدشده",
    hashChainBlocksTitle: "بلوک‌های بصری زنجیره هش (prevHash → hash)",
    downloadCertBtn: "دانلود گواهی رسمی حسابرسی مالی (.json)",
    certDownloadedToast: "گواهی رسمی حسابرسی مالی دانلود شد",
    hashCopiedToast: "هش SHA-256 کپی شد",
    noEntriesYet: "هنوز سند روزنامه‌ای ثبت نشده است — بلوک جنسیس فعال است.",
  },
  ar: {
    pageBadge: "إعداد فوري · ترحيل البيانات · تدقيق مشفر",
    pageTitle: "استوديو الإعداد بنقرة واحدة وترحيل CSV والختم المالي SHA-256",
    pageSubtitle:
      "فعّل حزمة قطاعك التجاري بالعملة والضريبة المناسبة بنقرة واحدة، واستورد بياناتك من Square أو QuickBooks أو Zoho، وتحقق من سلامة سلسلة التجزئة SHA-256.",
    viewLaunchBtn: "معاينة صفحة الإطلاق (/launch)",
    sec1Badge: "القسم 01 · حزم القطاعات الجاهزة",
    sec1Title: "حزم القطاعات التجارية بنقرة واحدة",
    sec1Sub: "عملات إقليمية وقواعد ضريبية ومنتجات جاهزة للبيع مصممة لنوع نشاطك.",
    replaceCatalogLabel: "استبدال عناصر الكتالوج الحالية بالكامل قبل تطبيق الحزمة",
    applyPackBtn: "تطبيق حزمة القطاع",
    applyingPackBtn: "جارٍ التطبيق...",
    appliedPackToast: "تم تطبيق حزمة القطاع بنجاح",
    itemsCountUnit: "عنصر",
    sec2Badge: "القسم 02 · الانتقال السريع",
    sec2Title: "الانتقال في دقيقة من QuickBooks / Square / Zoho (مستورد CSV الذكي)",
    sec2Sub:
      "يكتشف تلقائياً أعمدة Square وQuickBooks وZoho مع معاينة آمنة (Dry Run) قبل الاستيراد الفعلي.",
    targetItems: "المنتجات والكتالوج",
    targetContacts: "العملاء والموردون",
    loadSampleBtn: "تحميل نموذج CSV من Square/QuickBooks",
    uploadCsvBtn: "رفع ملف .CSV",
    csvPlaceholder: "الصق صفوف CSV هنا...",
    previewMappingBtn: "معاينة المطابقة (Dry Run)",
    importNowBtn: "استيراد الآن",
    detectedSourceLabel: "المصدر المكتشف",
    mappedRowsLabel: "الصفوف المطابقة",
    importedRowsLabel: "السجلات المستوردة",
    openCatalogLink: "عرض في الكتالوج ←",
    openContactsLink: "عرض في العملاء ←",
    sec3Badge: "القسم 03 · التدقيق المالي المشفر",
    sec3Title: "مدقق سلسلة SHA-256 المالية وتوازن دفتر الأستاذ",
    sec3Sub:
      "تحقق فوري من روابط التجزئة (prevHash → hash) وميزان المراجعة (Dr === Cr) والميزانية العمومية.",
    reverifyBtn: "إعادة التحقق",
    sealVerifiedTitle: "الختم المالي المشفر موثق · السجل المحاسبي متوازن وسليم",
    sealWarningTitle: "تنبيه: يرجى مراجعة توازن السجل",
    chainHeadLabel: "تجزئة رأس السلسلة الحالية SHA-256",
    trialBalancePill: "Dr === Cr · ميزان المراجعة",
    balanceSheetPill: "Assets === L + E · الميزانية",
    sealedEntriesLabel: "القيود المختومة",
    ledgerVolumeLabel: "إجمالي الحجم الموثق",
    hashChainBlocksTitle: "كتل سلسلة التجزئة المرئية (prevHash → hash)",
    downloadCertBtn: "تنزيل شهادة التدقيق المالي الموقعة (.json)",
    certDownloadedToast: "تم تنزيل شهادة التدقيق المالي (.json)",
    hashCopiedToast: "تم نسخ تجزئة SHA-256",
    noEntriesYet: "لا توجد قيود يومية بعد — كتلة التكوين نشطة.",
  },
  es: {
    pageBadge: "Configuración 1-Clic · Migración CSV · Auditoría Criptográfica",
    pageTitle: "Estudio de Onboarding, Migrador CSV y Sello Fiscal SHA-256",
    pageSubtitle:
      "Aprovisiona un catálogo e impuestos por sector en un clic, migra desde Square, QuickBooks o Zoho en 60 segundos y verifica la cadena criptográfica SHA-256 de tu libro mayor.",
    viewLaunchBtn: "Ver Web de Lanzamiento (/launch)",
    sec1Badge: "SECCIÓN 01 · PACKS VERTICALES",
    sec1Title: "Packs Verticales por Industria en 1 Clic",
    sec1Sub:
      "Monedas regionales, tasas de IVA/Impuestos y artículos listos para vender adaptados a tu sector.",
    replaceCatalogLabel: "Reemplazar artículos existentes del catálogo antes de aplicar el pack",
    applyPackBtn: "Aplicar Pack Vertical",
    applyingPackBtn: "Aplicando...",
    appliedPackToast: "Pack vertical aplicado correctamente",
    itemsCountUnit: "artículos",
    sec2Badge: "SECCIÓN 02 · MIGRADOR INTELIGENTE",
    sec2Title: "Cambio en 1 Minuto desde QuickBooks / Square / Zoho (Importador CSV)",
    sec2Sub:
      "Detecta cabeceras de Square, QuickBooks y Zoho automáticamente — previsualiza el mapeo (Dry Run) antes de importar.",
    targetItems: "Artículos y Catálogo",
    targetContacts: "Clientes y Proveedores",
    loadSampleBtn: "Cargar CSV Ejemplo Square/QuickBooks",
    uploadCsvBtn: "Subir Archivo .CSV",
    csvPlaceholder: "Pega aquí tus filas CSV de Square, QuickBooks o Zoho...",
    previewMappingBtn: "Previsualizar Mapeo (Dry Run)",
    importNowBtn: "Importar Ahora",
    detectedSourceLabel: "Origen Detectado",
    mappedRowsLabel: "Filas Mapeadas",
    importedRowsLabel: "Registros Importados",
    openCatalogLink: "Ver en Catálogo →",
    openContactsLink: "Ver en Contactos →",
    sec3Badge: "SECCIÓN 03 · AUDITORÍA FISCAL SHA-256",
    sec3Title: "Verificador de Cadena Fiscal SHA-256 e Integridad Contable",
    sec3Sub:
      "Auditoría matemática en vivo de cada bloque hash (prevHash → hash), Balance de Comprobación (Debe === Haber) y Balance General.",
    reverifyBtn: "Re-Verificar Cadena",
    sealVerifiedTitle: "Sello Fiscal Criptográfico Verificado · Libro Mayor Íntegro",
    sealWarningTitle: "Atención Requerida en Integridad Contable",
    chainHeadLabel: "Digest SHA-256 de Cabeza de Cadena",
    trialBalancePill: "Dr === Cr · Balance Sumas y Saldos",
    balanceSheetPill: "Activo === P + PN · Balance General",
    sealedEntriesLabel: "Asientos Sellados",
    ledgerVolumeLabel: "Volumen Contable Verificado",
    hashChainBlocksTitle: "Bloques Visuales de Cadena Hash (prevHash → hash)",
    downloadCertBtn: "Descargar Certificado de Auditoría Fiscal Firmado (.json)",
    certDownloadedToast: "Certificado Fiscal (.json) descargado",
    hashCopiedToast: "Hash SHA-256 copiado al portapapeles",
    noEntriesYet: "Aún no hay asientos registrados — bloque génesis activo.",
  },
};

function shortHash(hash: string | undefined | null): string {
  if (!hash) return "00000000…0000";
  if (hash.length <= 16) return hash;
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

function formatPreviewCell(val: unknown): string {
  if (val === null || val === undefined) return "—";
  if (typeof val === "boolean") return val ? "Yes" : "No";
  if (typeof val === "number") return String(val);
  if (typeof val === "string") return val || "—";
  return JSON.stringify(val);
}

export default function OnboardingMoatPage() {
  const { locale, setCurrency, fmtMoney, refreshWorkspace } = useKasa();
  const copy = ONBOARDING_COPY[locale] ?? ONBOARDING_COPY.en;

  // Section 1: Industry Vertical Presets State
  const [presets, setPresets] = useState<PresetItem[]>([]);
  const [loadingPresets, setLoadingPresets] = useState<boolean>(true);
  const [replaceCatalog, setReplaceCatalog] = useState<boolean>(false);
  const [applyingPresetId, setApplyingPresetId] = useState<string | null>(null);
  const [appliedResult, setAppliedResult] = useState<{
    presetId: string;
    addedItems: number;
  } | null>(null);

  // Section 2: CSV Smart Importer State
  const [csvTarget, setCsvTarget] = useState<"ITEMS" | "CONTACTS">("ITEMS");
  const [csvText, setCsvText] = useState<string>(SAMPLE_SQUARE_ITEMS_CSV);
  const [csvLoading, setCsvLoading] = useState<"PREVIEW" | "IMPORT" | null>(null);
  const [csvResult, setCsvResult] = useState<ImportCsvResponse | null>(null);
  const [lastWasImport, setLastWasImport] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Section 3: SHA-256 Fiscal Integrity State
  const [integrity, setIntegrity] = useState<IntegrityGetResponse | null>(null);
  const [loadingIntegrity, setLoadingIntegrity] = useState<boolean>(true);
  const [copiedHead, setCopiedHead] = useState<boolean>(false);

  const loadPresets = useCallback(async () => {
    setLoadingPresets(true);
    try {
      const res = await fetch("/api/moat/presets", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as PresetsGetResponse;
        setPresets(Array.isArray(data.presets) ? data.presets : []);
      }
    } catch (err) {
      console.error("Failed to fetch industry presets:", err);
    } finally {
      setLoadingPresets(false);
    }
  }, []);

  const loadIntegrity = useCallback(async () => {
    setLoadingIntegrity(true);
    try {
      const res = await fetch("/api/moat/integrity", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as IntegrityGetResponse;
        setIntegrity(data);
      }
    } catch (err) {
      console.error("Failed to verify ledger integrity:", err);
    } finally {
      setLoadingIntegrity(false);
    }
  }, []);

  useEffect(() => {
    void loadPresets();
    void loadIntegrity();
  }, [loadPresets, loadIntegrity]);

  const handleApplyPreset = async (preset: PresetItem) => {
    setApplyingPresetId(preset.id);
    try {
      const res = await fetch("/api/moat/presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          presetId: preset.id,
          replaceCatalog,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as PresetsPostResponse;
        if (
          preset.defaultCurrency &&
          (SUPPORTED_CURRENCIES as readonly string[]).includes(
            preset.defaultCurrency.toUpperCase()
          )
        ) {
          setCurrency(preset.defaultCurrency.toUpperCase() as CurrencyCode);
        }
        await refreshWorkspace();
        await loadIntegrity();
        setAppliedResult({
          presetId: preset.id,
          addedItems: json.addedItems ?? 0,
        });
        toast.success(`${copy.appliedPackToast} (+${json.addedItems ?? 0})`);
      } else {
        toast.error("Failed to apply preset pack");
      }
    } catch {
      toast.error("Network error while applying preset pack");
    } finally {
      setApplyingPresetId(null);
    }
  };

  const handleSwitchCsvTarget = (nextTarget: "ITEMS" | "CONTACTS") => {
    setCsvTarget(nextTarget);
    setCsvResult(null);
    setLastWasImport(false);
    setCsvText(
      nextTarget === "ITEMS"
        ? SAMPLE_SQUARE_ITEMS_CSV
        : SAMPLE_QUICKBOOKS_CONTACTS_CSV
    );
  };

  const handleLoadSampleCsv = () => {
    setCsvResult(null);
    setLastWasImport(false);
    setCsvText(
      csvTarget === "ITEMS"
        ? SAMPLE_SQUARE_ITEMS_CSV
        : SAMPLE_QUICKBOOKS_CONTACTS_CSV
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setCsvText(text);
      setCsvResult(null);
      setLastWasImport(false);
    } finally {
      e.target.value = "";
    }
  };

  const handleRunCsv = async (dryRun: boolean) => {
    if (!csvText.trim()) return;
    setCsvLoading(dryRun ? "PREVIEW" : "IMPORT");
    try {
      const res = await fetch("/api/moat/import-csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target: csvTarget,
          csvText,
          dryRun,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as ImportCsvResponse;
        setCsvResult(data);
        setLastWasImport(!dryRun);
        if (!dryRun) {
          await refreshWorkspace();
          toast.success(
            `${data.importedCount ?? data.mappedCount ?? 0} ${
              copy.importedRowsLabel
            } (${data.detectedSource})`
          );
        }
      } else {
        toast.error("CSV parse failed — check headers and rows");
      }
    } catch {
      toast.error("Network error during CSV import");
    } finally {
      setCsvLoading(null);
    }
  };

  const handleCopyChainHead = async () => {
    if (!integrity?.chainHeadHash) return;
    try {
      await navigator.clipboard.writeText(integrity.chainHeadHash);
      setCopiedHead(true);
      toast.success(copy.hashCopiedToast);
      setTimeout(() => setCopiedHead(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadCertificate = () => {
    if (!integrity) return;
    const payload =
      integrity.auditCertificate &&
      Object.keys(integrity.auditCertificate).length > 0
        ? integrity.auditCertificate
        : {
            platform: "KasaOS Cryptographic Fiscal Engine",
            generatedAt: new Date().toISOString(),
            ok: integrity.ok,
            chainHeadHash: integrity.chainHeadHash,
            entryCount: integrity.entryCount,
            trialBalanceEqual: integrity.trialBalanceEqual,
            balanceSheetEqual: integrity.balanceSheetEqual,
            totalVolumeMinor: integrity.totalVolumeMinor,
          };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const day = new Date().toISOString().slice(0, 10);
    anchor.href = url;
    anchor.download = `kasaos-fiscal-audit-certificate-${day}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast.success(copy.certDownloadedToast);
  };

  const previewColumns =
    csvResult?.previewRows && csvResult.previewRows.length > 0
      ? Array.from(
          csvResult.previewRows.reduce((keys, row) => {
            Object.keys(row).forEach((k) => keys.add(k));
            return keys;
          }, new Set<string>())
        )
      : [];

  const isSealHealthy = Boolean(
    integrity?.ok &&
      integrity?.trialBalanceEqual &&
      integrity?.balanceSheetEqual
  );

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-4 sm:p-6 lg:p-8">
      {/* Studio Top Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-kasa-border pb-6 sm:flex-row sm:items-start">
        <div className="space-y-2 text-start">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-kasa-accent/30 bg-kasa-accent-soft px-3 py-1 text-[11px] font-semibold text-kasa-accent">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{copy.pageBadge}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-kasa-fg sm:text-3xl">
            {copy.pageTitle}
          </h1>
          <p className="max-w-3xl text-xs sm:text-sm leading-relaxed text-kasa-muted">
            {copy.pageSubtitle}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/launch"
            className="inline-flex items-center gap-1.5 rounded-xl border border-kasa-border bg-kasa-surface px-3.5 py-2 text-xs font-semibold text-kasa-fg shadow-kasa-card transition hover:border-kasa-accent"
          >
            <Rocket className="h-3.5 w-3.5 text-kasa-accent" />
            <span>{copy.viewLaunchBtn}</span>
          </Link>
        </div>
      </div>

      {/* ==================== SECTION 1: 1-CLICK INDUSTRY VERTICAL PACKS ==================== */}
      <section className="kasa-card space-y-5 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-kasa-border pb-4 sm:flex-row sm:items-center">
          <div className="space-y-1 text-start">
            <div className="font-mono text-[11px] font-bold tracking-wider text-kasa-accent">
              {copy.sec1Badge}
            </div>
            <h2 className="flex items-center gap-2 text-base font-bold text-kasa-fg sm:text-lg">
              <Building2 className="h-4 w-4 text-kasa-accent" />
              <span>{copy.sec1Title}</span>
            </h2>
            <p className="text-xs text-kasa-muted">{copy.sec1Sub}</p>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-kasa-border bg-kasa-panel px-3 py-2 text-xs font-medium text-kasa-fg">
            <input
              type="checkbox"
              checked={replaceCatalog}
              onChange={(e) => setReplaceCatalog(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-emerald-500"
            />
            <span>{copy.replaceCatalogLabel}</span>
          </label>
        </div>

        {loadingPresets ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-48 animate-pulse rounded-xl border border-kasa-border bg-kasa-panel/60"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {presets.map((preset) => {
              const isApplying = applyingPresetId === preset.id;
              const isJustApplied = appliedResult?.presetId === preset.id;
              return (
                <div
                  key={preset.id}
                  className={cn(
                    "flex flex-col justify-between rounded-xl border p-4 text-start transition",
                    isJustApplied
                      ? "border-kasa-accent bg-kasa-accent-soft/30"
                      : "border-kasa-border bg-kasa-panel/40 hover:border-kasa-border-strong"
                  )}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md border border-kasa-accent/30 bg-kasa-accent-soft px-2 py-0.5 font-mono text-[10px] font-bold text-kasa-accent">
                        {preset.defaultCurrency}
                      </span>
                      <span className="rounded-md border border-kasa-border bg-kasa-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-kasa-fg">
                        {preset.taxLabel} {preset.taxRate}%
                      </span>
                      <span className="rounded-md border border-kasa-border bg-kasa-surface px-2 py-0.5 font-mono text-[10px] text-kasa-muted uppercase">
                        {preset.defaultLocale}
                      </span>
                      <span className="ms-auto text-[11px] font-semibold text-kasa-subtle tabular-nums">
                        {preset.itemCount} {copy.itemsCountUnit}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-kasa-fg">
                        {preset.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-kasa-muted">
                        {preset.subtitle}
                      </p>
                    </div>

                    {Array.isArray(preset.sampleItems) &&
                      preset.sampleItems.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {preset.sampleItems.slice(0, 4).map((sample) => (
                            <span
                              key={sample}
                              className="rounded bg-kasa-surface px-2 py-0.5 text-[10px] font-medium text-kasa-muted border border-kasa-border"
                            >
                              {sample}
                            </span>
                          ))}
                        </div>
                      )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-kasa-border">
                    <button
                      type="button"
                      disabled={applyingPresetId !== null}
                      onClick={() => void handleApplyPreset(preset)}
                      className={cn(
                        "inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-50",
                        isJustApplied
                          ? "bg-kasa-accent text-white"
                          : "border border-kasa-border-strong bg-kasa-surface text-kasa-fg hover:border-kasa-accent hover:bg-kasa-accent hover:text-white"
                      )}
                    >
                      {isApplying ? (
                        <>
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          <span>{copy.applyingPackBtn}</span>
                        </>
                      ) : isJustApplied ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>
                            +{appliedResult.addedItems} {copy.itemsCountUnit}
                          </span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5 text-kasa-accent group-hover:text-white" />
                          <span>{copy.applyPackBtn}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ==================== SECTION 2: 1-MINUTE COMPETITOR CSV SMART IMPORTER ==================== */}
      <section className="kasa-card space-y-5 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-kasa-border pb-4 lg:flex-row lg:items-center">
          <div className="space-y-1 text-start">
            <div className="font-mono text-[11px] font-bold tracking-wider text-kasa-ledger">
              {copy.sec2Badge}
            </div>
            <h2 className="flex items-center gap-2 text-base font-bold text-kasa-fg sm:text-lg">
              <FileSpreadsheet className="h-4 w-4 text-kasa-ledger" />
              <span>{copy.sec2Title}</span>
            </h2>
            <p className="text-xs text-kasa-muted">{copy.sec2Sub}</p>
          </div>

          {/* Toggle ITEMS vs CONTACTS */}
          <div className="inline-flex shrink-0 items-center rounded-xl border border-kasa-border bg-kasa-panel p-1">
            <button
              type="button"
              onClick={() => handleSwitchCsvTarget("ITEMS")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                csvTarget === "ITEMS"
                  ? "bg-kasa-surface text-kasa-fg shadow-sm ring-1 ring-kasa-accent/40"
                  : "text-kasa-muted hover:text-kasa-fg"
              )}
            >
              <Package className="h-3.5 w-3.5 text-kasa-accent" />
              <span>{copy.targetItems}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchCsvTarget("CONTACTS")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                csvTarget === "CONTACTS"
                  ? "bg-kasa-surface text-kasa-fg shadow-sm ring-1 ring-kasa-ledger/40"
                  : "text-kasa-muted hover:text-kasa-fg"
              )}
            >
              <Users className="h-3.5 w-3.5 text-kasa-ledger" />
              <span>{copy.targetContacts}</span>
            </button>
          </div>
        </div>

        {/* Helper Actions: Load Sample CSV + Upload .CSV File */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSampleCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-kasa-border bg-kasa-panel px-3 py-1.5 text-xs font-semibold text-kasa-fg transition hover:border-kasa-accent"
            >
              <Sparkles className="h-3.5 w-3.5 text-kasa-accent" />
              <span>{copy.loadSampleBtn}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleFileUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-kasa-border bg-kasa-surface px-3 py-1.5 text-xs font-semibold text-kasa-muted transition hover:border-kasa-border-strong hover:text-kasa-fg"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{copy.uploadCsvBtn}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={csvLoading !== null || !csvText.trim()}
              onClick={() => void handleRunCsv(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-kasa-ledger/45 bg-kasa-ledger-soft px-3.5 py-2 text-xs font-semibold text-kasa-ledger transition hover:bg-kasa-ledger hover:text-white disabled:opacity-50"
            >
              {csvLoading === "PREVIEW" && (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              )}
              <span>{copy.previewMappingBtn}</span>
            </button>

            <button
              type="button"
              disabled={csvLoading !== null || !csvText.trim()}
              onClick={() => void handleRunCsv(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-kasa-accent px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover disabled:opacity-50"
            >
              {csvLoading === "IMPORT" ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>{copy.importNowBtn}</span>
            </button>
          </div>
        </div>

        {/* CSV Textarea */}
        <textarea
          dir="ltr"
          rows={6}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          placeholder={copy.csvPlaceholder}
          className="w-full rounded-xl border border-kasa-border bg-kasa-panel/50 p-3.5 font-mono text-xs text-kasa-fg focus:border-kasa-accent focus:bg-kasa-surface focus:outline-none"
        />

        {/* Dry-Run Preview / Import Confirmation Output */}
        {csvResult && (
          <div className="space-y-3 rounded-xl border border-kasa-border bg-kasa-panel/40 p-4 text-start">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md border border-kasa-accent/35 bg-kasa-accent-soft px-2.5 py-1 text-xs font-bold text-kasa-accent">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {copy.detectedSourceLabel}: {csvResult.detectedSource}
                </span>

                {typeof csvResult.mappedCount === "number" && (
                  <span className="rounded-md border border-kasa-border bg-kasa-surface px-2.5 py-1 font-mono text-xs font-semibold text-kasa-fg tabular-nums">
                    {copy.mappedRowsLabel}: {csvResult.mappedCount}
                  </span>
                )}

                {lastWasImport && typeof csvResult.importedCount === "number" && (
                  <span className="rounded-md bg-kasa-accent px-2.5 py-1 font-mono text-xs font-bold text-white tabular-nums">
                    {copy.importedRowsLabel}: +{csvResult.importedCount}
                  </span>
                )}
              </div>

              {lastWasImport && (
                <Link
                  href={csvTarget === "ITEMS" ? "/catalog" : "/contacts"}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-kasa-accent hover:underline"
                >
                  <span>
                    {csvTarget === "ITEMS"
                      ? copy.openCatalogLink
                      : copy.openContactsLink}
                  </span>
                </Link>
              )}
            </div>

            {Array.isArray(csvResult.warnings) && csvResult.warnings.length > 0 && (
              <div className="space-y-1 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
                {csvResult.warnings.map((warn, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>{warn}</span>
                  </div>
                ))}
              </div>
            )}

            {csvResult.previewRows &&
              csvResult.previewRows.length > 0 &&
              previewColumns.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-kasa-border bg-kasa-surface">
                  <table className="w-full text-start text-xs">
                    <thead className="border-b border-kasa-border bg-kasa-panel text-[11px] font-semibold uppercase tracking-wider text-kasa-subtle">
                      <tr>
                        {previewColumns.map((col) => (
                          <th key={col} className="px-3 py-2 text-start">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-kasa-border">
                      {csvResult.previewRows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-kasa-panel/50">
                          {previewColumns.map((col) => (
                            <td
                              key={col}
                              className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-kasa-fg"
                            >
                              {formatPreviewCell(row[col])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
          </div>
        )}
      </section>

      {/* ==================== SECTION 3: SHA-256 CRYPTOGRAPHIC FISCAL VERIFIER ==================== */}
      <section className="kasa-card space-y-5 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-kasa-border pb-4 sm:flex-row sm:items-center">
          <div className="space-y-1 text-start">
            <div className="font-mono text-[11px] font-bold tracking-wider text-kasa-accent">
              {copy.sec3Badge}
            </div>
            <h2 className="flex items-center gap-2 text-base font-bold text-kasa-fg sm:text-lg">
              <ShieldCheck className="h-4 w-4 text-kasa-accent" />
              <span>{copy.sec3Title}</span>
            </h2>
            <p className="text-xs text-kasa-muted">{copy.sec3Sub}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadIntegrity()}
              disabled={loadingIntegrity}
              className="inline-flex items-center gap-1.5 rounded-lg border border-kasa-border bg-kasa-panel px-3 py-2 text-xs font-semibold text-kasa-fg transition hover:border-kasa-accent"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", loadingIntegrity && "animate-spin")}
              />
              <span>{copy.reverifyBtn}</span>
            </button>

            <button
              type="button"
              disabled={!integrity}
              onClick={handleDownloadCertificate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white px-3.5 py-2 text-xs font-semibold text-white dark:text-zinc-950 shadow-sm transition hover:opacity-90 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{copy.downloadCertBtn}</span>
            </button>
          </div>
        </div>

        {loadingIntegrity && !integrity ? (
          <div className="h-44 animate-pulse rounded-xl border border-kasa-border bg-kasa-panel/60" />
        ) : integrity ? (
          <div className="space-y-5">
            {/* Green Cryptographic Seal Banner */}
            <div
              className={cn(
                "rounded-2xl border p-4 sm:p-5 text-start",
                isSealHealthy
                  ? "border-emerald-500/40 bg-emerald-500/10"
                  : "border-amber-500/40 bg-amber-500/10"
              )}
            >
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                      isSealHealthy
                        ? "bg-emerald-500 text-white shadow-[0_0_20px_rgba(16,185,129,0.4)]"
                        : "bg-amber-500 text-white"
                    )}
                  >
                    {isSealHealthy ? (
                      <ShieldCheck className="h-6 w-6" />
                    ) : (
                      <ShieldAlert className="h-6 w-6" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-kasa-fg">
                      {isSealHealthy
                        ? copy.sealVerifiedTitle
                        : copy.sealWarningTitle}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                          integrity.trialBalanceEqual
                            ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                            : "bg-rose-500/20 text-rose-600"
                        )}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {copy.trialBalancePill}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                          integrity.balanceSheetEqual
                            ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                            : "bg-rose-500/20 text-rose-600"
                        )}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {copy.balanceSheetPill}
                      </span>
                    </div>
                  </div>
                </div>

                {/* KPI Counters */}
                <div className="flex items-center gap-6 border-t border-kasa-border/60 pt-3 lg:border-t-0 lg:pt-0">
                  <div>
                    <div className="text-[11px] text-kasa-muted">
                      {copy.sealedEntriesLabel}
                    </div>
                    <div className="font-mono text-lg font-extrabold text-kasa-fg tabular-nums">
                      {integrity.entryCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-kasa-muted">
                      {copy.ledgerVolumeLabel}
                    </div>
                    <div className="font-mono text-lg font-extrabold text-kasa-accent tabular-nums">
                      {fmtMoney(integrity.totalVolumeMinor)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Chain Head SHA-256 Digest Box */}
              <div className="mt-4 rounded-xl border border-kasa-border bg-kasa-surface/95 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-kasa-subtle">
                    <Lock className="h-3 w-3 text-kasa-accent" />
                    {copy.chainHeadLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyChainHead()}
                    className="inline-flex items-center gap-1 rounded-md border border-kasa-border bg-kasa-panel px-2 py-0.5 text-[11px] font-semibold text-kasa-muted hover:text-kasa-fg"
                  >
                    {copiedHead ? (
                      <Check className="h-3 w-3 text-kasa-accent" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>SHA-256</span>
                  </button>
                </div>
                <div
                  dir="ltr"
                  className="mt-1.5 break-all font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400"
                >
                  {integrity.chainHeadHash}
                </div>
              </div>
            </div>

            {/* Visual Hash-Chain Blocks (prevHash -> hash) */}
            <div className="space-y-3 text-start">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-kasa-subtle">
                <Link2 className="h-3.5 w-3.5 text-kasa-accent" />
                <span>{copy.hashChainBlocksTitle}</span>
              </div>

              {Array.isArray(integrity.entriesPreview) &&
              integrity.entriesPreview.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {integrity.entriesPreview.map((block) => (
                    <div
                      key={`${block.entryNumber}-${block.hash}`}
                      className="relative flex flex-col justify-between rounded-xl border border-kasa-border bg-kasa-panel/50 p-3.5 transition hover:border-kasa-accent/50"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-zinc-950 dark:bg-zinc-800 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-400 tabular-nums">
                            JE #{block.entryNumber}
                          </span>
                          <span className="font-mono text-xs font-bold text-kasa-fg tabular-nums">
                            {fmtMoney(block.debitTotal)}
                          </span>
                        </div>
                        <p className="truncate text-xs font-medium text-kasa-fg">
                          {block.memo}
                        </p>
                      </div>

                      <div
                        dir="ltr"
                        className="mt-3 flex items-center justify-between gap-1.5 rounded-lg border border-kasa-border bg-kasa-surface px-2.5 py-1.5 font-mono text-[10px]"
                      >
                        <span
                          title={block.prevHash}
                          className="truncate text-kasa-subtle"
                        >
                          {shortHash(block.prevHash)}
                        </span>
                        <ArrowRight className="h-3 w-3 shrink-0 text-kasa-accent" />
                        <span
                          title={block.hash}
                          className="truncate font-bold text-emerald-600 dark:text-emerald-400"
                        >
                          {shortHash(block.hash)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-kasa-border bg-kasa-panel/40 p-4 text-xs text-kasa-muted">
                  {copy.noEntriesYet}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
