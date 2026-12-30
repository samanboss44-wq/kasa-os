import type { LocaleCode } from "./i18n";

export interface CheckoutModalStrings {
  badge: string;
  title: string;
  subtitle: string;
  tabDirect: string;
  tabCrypto: string;
  tabCard: string;
  amountLabel: string;
  trc20Label: string;
  evmLabel: string;
  copyBtn: string;
  copiedBtn: string;
  networkLabel: string;
  txHashPlaceholder: string;
  emailPlaceholder: string;
  orgPlaceholder: string;
  verifyTxBtn: string;
  verifyingBtn: string;
  mintedTitle: string;
  activateNowBtn: string;
  telegramBtn: string;
  emailDeskBtn: string;
  sandboxTestBtn: string;
  cryptoAutoDesc: string;
  createInvoiceBtn: string;
  creatingInvoiceBtn: string;
  cardDesc: string;
  payByCardBtn: string;
  useDirectUsdtBtn: string;
  closeBtn: string;
}

export const CHECKOUT_MODAL_COPY: Record<LocaleCode, CheckoutModalStrings> = {
  en: {
    badge: "Instant Offline Cryptographic License · by Kasa",
    title: "Complete Your Aurex Upgrade",
    subtitle: "Pay directly with USDT/USDC for instant 2-second on-chain key issuance — zero middlemen.",
    tabDirect: "Direct USDT / USDC (0% Fee)",
    tabCrypto: "Multi-Coin Invoice",
    tabCard: "Card / Global",
    amountLabel: "Exact Transfer Amount",
    trc20Label: "USDT — TRON (TRC20)",
    evmLabel: "USDT / USDC — Polygon · Arbitrum · BSC (BEP20)",
    copyBtn: "Copy",
    copiedBtn: "Copied",
    networkLabel: "Network",
    txHashPlaceholder: "Paste 64-char Transaction Hash (TXID)",
    emailPlaceholder: "License Email (e.g. founder@studio.io)",
    orgPlaceholder: "Studio / Business Name",
    verifyTxBtn: "Verify On-Chain & Issue License Key",
    verifyingBtn: "Verifying On-Chain...",
    mintedTitle: "Payment Verified — Offline Aurex License Key Issued!",
    activateNowBtn: "Go to Settings -> Activate License",
    telegramBtn: "Telegram Fast Desk",
    emailDeskBtn: "Request B2B Invoice via Email",
    sandboxTestBtn: "Test Sample Pro Key in Sandbox",
    cryptoAutoDesc: "Generate a hosted multi-coin invoice with automatic webhook license delivery.",
    createInvoiceBtn: "Continue to Crypto Checkout",
    creatingInvoiceBtn: "Creating Invoice...",
    cardDesc: "Card gateway is optional. Use Direct USDT / USDC for instant 0%-fee self-custody fulfillment.",
    payByCardBtn: "Proceed to Card Checkout",
    useDirectUsdtBtn: "Switch to Direct USDT / USDC (Instant Key)",
    closeBtn: "Close",
  },
  fa: {
    badge: "صدور آنی کلید لایسنس آفلاین · محصول کاسا",
    title: "ارتقای تجاری آئورکس (Aurex)",
    subtitle: "واریز مستقیم USDT/USDC و دریافت آنی کلید لایسنس با تایید آن‌چین در ۲ ثانیه — بدون واسطه.",
    tabDirect: "واریز مستقیم تتر / USDC (کارمزد ۰٪)",
    tabCrypto: "فاکتور رمزارزی خودکار",
    tabCard: "کارت بین‌المللی",
    amountLabel: "مبلغ دقیق قابل واریز",
    trc20Label: "تتر (USDT) — شبکهٔ ترون (TRC20)",
    evmLabel: "USDT / USDC — شبکه‌های Polygon · Arbitrum · BSC (BEP20)",
    copyBtn: "کپی",
    copiedBtn: "کپی شد",
    networkLabel: "شبکهٔ انتقال",
    txHashPlaceholder: "کد هش تراکنش ۶۴کاراکتری (TXID) را وارد کنید",
    emailPlaceholder: "ایمیل ثبت لایسنس (مثلاً founder@studio.io)",
    orgPlaceholder: "نام فروشگاه یا شرکت",
    verifyTxBtn: "استعلام آن‌چین و صدور آنی لایسنس",
    verifyingBtn: "در حال استعلام از بلاک‌چین...",
    mintedTitle: "تراکنش تایید شد — کلید لایسنس آئورکس صادر گردید!",
    activateNowBtn: "رفتن به تنظیمات و فعال‌سازی لایسنس",
    telegramBtn: "پشتیبانی سریع تلگرام",
    emailDeskBtn: "درخواست پیش‌فاکتور سازمانی (ایمیل)",
    sandboxTestBtn: "تست کلید نمونهٔ Pro در محیط دمو",
    cryptoAutoDesc: "ساخت فاکتور چندارزی با ارسال خودکار کلید لایسنس پس از تایید شبکه.",
    createInvoiceBtn: "ادامه و ساخت فاکتور رمزارزی",
    creatingInvoiceBtn: "در حال ساخت فاکتور...",
    cardDesc: "درگاه کارت اختیاری است؛ از تب واریز مستقیم تتر برای دریافت آنی لایسنس با کارمزد ۰٪ استفاده کنید.",
    payByCardBtn: "پرداخت با کارت بین‌المللی",
    useDirectUsdtBtn: "انتخاب واریز مستقیم USDT / USDC (صدور آنی)",
    closeBtn: "بستن",
  },
  ar: {
    badge: "إصدار فوري لمفتاح الترخيص دون اتصال · Kasa",
    title: "إكمال ترقية أوركس (Aurex)",
    subtitle: "ادفع مباشرةً بعملة USDT/USDC للحصول الفوري على مفتاح الترخيص عبر التحقق من البلوكشين.",
    tabDirect: "تحويل USDT / USDC مباشر (0% رسوم)",
    tabCrypto: "فاتورة عملات رقمية",
    tabCard: "بطاقة مصرفية",
    amountLabel: "المبلغ المطلوب بدقة",
    trc20Label: "USDT — شبكة TRON (TRC20)",
    evmLabel: "USDT / USDC — شبكات Polygon · Arbitrum · BSC (BEP20)",
    copyBtn: "نسخ",
    copiedBtn: "تم النسخ",
    networkLabel: "الشبكة",
    txHashPlaceholder: "ألصق معرّف المعاملة (TXID المكون من 64 خانة)",
    emailPlaceholder: "البريد الإلكتروني للترخيص",
    orgPlaceholder: "اسم الشركة أو المتجر",
    verifyTxBtn: "تحقق عبر البلوكشين وأصدر المفتاح",
    verifyingBtn: "جارٍ التحقق من الشبكة...",
    mintedTitle: "تم تأكيد الدفعة — صدر مفتاح ترخيص أوركس بنجاح!",
    activateNowBtn: "الانتقال للإعدادات وتفعيل الترخيص",
    telegramBtn: "مكتب المبيعات عبر تيليجرام",
    emailDeskBtn: "طلب فاتورة شركات عبر البريد",
    sandboxTestBtn: "تجربة مفتاح Pro التجريبي",
    cryptoAutoDesc: "إنشاء فاتورة عملات رقمية مع تسليم تلقائي لمفتاح الترخيص.",
    createInvoiceBtn: "المتابعة للدفع الرقمي",
    creatingInvoiceBtn: "جارٍ إنشاء الفاتورة...",
    cardDesc: "الدفع بالبطاقة اختياري؛ استخدم التحويل المباشر بعملة USDT/USDC لإصدار المفتاح فوراً بلا رسوم.",
    payByCardBtn: "المتابعة للدفع بالبطاقة",
    useDirectUsdtBtn: "التحويل إلى USDT / USDC المباشر",
    closeBtn: "إغلاق",
  },
  es: {
    badge: "Licencia Criptográfica Offline Instantánea · por Kasa",
    title: "Completa tu Actualización de Aurex",
    subtitle: "Paga directo con USDT/USDC para emitir tu clave on-chain en 2 segundos sin intermediarios.",
    tabDirect: "USDT / USDC Directo (0% Comisión)",
    tabCrypto: "Factura Multi-Cripto",
    tabCard: "Tarjeta / Global",
    amountLabel: "Importe Exacto a Transferir",
    trc20Label: "USDT — Red TRON (TRC20)",
    evmLabel: "USDT / USDC — Polygon · Arbitrum · BSC (BEP20)",
    copyBtn: "Copiar",
    copiedBtn: "Copiado",
    networkLabel: "Red",
    txHashPlaceholder: "Pega el Hash de Transacción de 64 caracteres (TXID)",
    emailPlaceholder: "Correo de licencia (ej. founder@studio.io)",
    orgPlaceholder: "Nombre de Estudio / Empresa",
    verifyTxBtn: "Verificar On-Chain y Emitir Clave",
    verifyingBtn: "Verificando en Blockchain...",
    mintedTitle: "¡Pago Verificado — Clave de Licencia Aurex Emitida!",
    activateNowBtn: "Ir a Ajustes -> Activar Licencia",
    telegramBtn: "Mesa Rápida en Telegram",
    emailDeskBtn: "Solicitar Factura B2B por Correo",
    sandboxTestBtn: "Probar Clave Pro de Muestra",
    cryptoAutoDesc: "Genera una factura cripto con entrega automática de licencia por webhook.",
    createInvoiceBtn: "Continuar al Pago Cripto",
    creatingInvoiceBtn: "Creando Factura...",
    cardDesc: "La pasarela con tarjeta es opcional. Usa USDT / USDC Directo para emisión inmediata sin comisiones.",
    payByCardBtn: "Pagar con Tarjeta",
    useDirectUsdtBtn: "Cambiar a USDT / USDC Directo (Clave Instantánea)",
    closeBtn: "Cerrar",
  },
};
