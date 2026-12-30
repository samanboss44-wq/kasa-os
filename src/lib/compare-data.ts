export interface CompareRow {
  feature: string;
  competitor: string;
  aurex: string;
}

export interface CompareFaq {
  question: string;
  answer: string;
}

export interface CompareEntry {
  slug: string;
  dir: "ltr" | "rtl";
  lang: "en" | "ar" | "fa";
  competitorName: string;
  seoTitle: string;
  seoDescription: string;
  badge: string;
  headline: string;
  subheadline: string;
  threeYearCompetitorCost: string;
  aurexProCost: "$199";
  rows: readonly CompareRow[];
  migrationNote: string;
  faqs: readonly CompareFaq[];
}

export const COMPARE_BASE_URL = (
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://app.kasaos.space"
).replace(/\/+$/, "");

export const COMPARE_ENTRIES: readonly CompareEntry[] = [
  {
    slug: "quickbooks-alternative",
    dir: "ltr",
    lang: "en",
    competitorName: "QuickBooks Online + Square",
    seoTitle: "Aurex vs QuickBooks Online + Square (2026 Comparison & 60s CSV Migration)",
    seoDescription:
      "Compare $3,420–$6,804 in 3-year QuickBooks + POS SaaS rent against Aurex ($0 MIT Open-Core / $199 Pro Lifetime): unified POS + Dr === Cr General Ledger, SHA-256 fiscal seal, and 1-click CSV migration.",
    badge: "QuickBooks + POS Migration Guide · 2026",
    headline: "Aurex vs QuickBooks Online + Square",
    subheadline:
      "Replace $3,420–$6,804 of fragmented 3-year accounting + POS subscriptions with one atomic, self-hostable POS & GAAP Double-Entry Operating System.",
    threeYearCompetitorCost: "$3,420 – $6,804",
    aurexProCost: "$199",
    rows: [
      { feature: "3-Year Software Cost", competitor: "$3,420–$6,804 recurring SaaS + per-seat & sync fees", aurex: "$0 MIT Open-Core Forever · $199 Pro Lifetime (0 recurring rent)" },
      { feature: "POS Register + General Ledger", competitor: "Separate apps requiring $30–$60/mo Synder/A2X bridge", aurex: "1 atomic SQLite ACID transaction (Dr === Cr on every sale & return)" },
      { feature: "Audit & Tamper Integrity", competitor: "Editable cloud entries without cryptographic hash chain", aurex: "Append-only SHA-256 Fiscal Hash Chain + downloadable JSON seal" },
      { feature: "Operator vs CPA Workflow", competitor: "Complex accounting menus overwhelming store staff", aurex: "1-click Dual-Lens switch: Operator Cash Pulse vs 14-Account Trial Balance" },
      { feature: "Multi-Currency & RTL Localization", competitor: "Extra tier surcharge; limited native RTL support", aurex: "5 currencies (USD, EUR, GBP, AED, IRT) & 4 locales (EN, FA, AR, ES) built in" },
      { feature: "Data Sovereignty & Offline Speed", competitor: "100% cloud vendor lock-in; price hikes every year", aurex: "1 Docker container + local NVMe SQLite WAL; own your data forever" },
    ],
    migrationNote:
      "Export your Items or Customers CSV from QuickBooks Online and drop it into Aurex (/onboarding) — auto-detected columns commit cleanly in under 60 seconds.",
    faqs: [
      { question: "Can my accountant still get standard GAAP reports from Aurex?", answer: "Yes. Switching to Accountant Lens exposes a real-time 14-account Chart of Accounts (1000–6000), Trial Balance (Dr === Cr), Profit & Loss, Balance Sheet, Shift Z-Reports, and SHA-256 fiscal verification." },
      { question: "How fast is migrating from QuickBooks Online CSV exports?", answer: "Aurex's 1-click CSV Migrator (/onboarding) auto-detects QuickBooks, Square, Shopify, and Xero column headers, previews normalized prices and balances, and imports transactionally in seconds." },
      { question: "Does Aurex charge per user or per register?", answer: "Never. Both the free MIT Open-Core edition and the $199 Aurex Pro Lifetime license include unlimited staff roles (Owner, Cashier PIN, Accountant) and unlimited registers." },
    ],
  },
  {
    slug: "square-pos-alternative",
    dir: "ltr",
    lang: "en",
    competitorName: "Square POS Plus + Sync Apps",
    seoTitle: "Aurex vs Square POS Plus — Self-Hosted Register with Built-In Double-Entry Ledger",
    seoDescription:
      "Upgrade from Square POS Plus to Aurex: 4-second Ctrl+K OmniBar checkout, real-time Safe-to-Spend Cash after tax reserve, 80mm thermal receipts, and native double-entry accounting without middleware.",
    badge: "Retail, Café & Studio POS Comparison",
    headline: "Aurex vs Square POS Plus",
    subheadline:
      "A 4-second keyboard-first register (Ctrl+K), 80mm thermal receipt engine, and shareable client invoice portal wired directly into a balanced 14-account General Ledger.",
    threeYearCompetitorCost: "$3,204 – $5,400",
    aurexProCost: "$199",
    rows: [
      { feature: "Checkout Speed", competitor: "Multi-tap tablet menus; slow ad-hoc item creation", aurex: "4-second Ctrl+K OmniBar (`+ 3x Espresso @Sarah -10%`) + instant first-sale auto-pricing" },
      { feature: "Safe-to-Spend Cash Visibility", competitor: "Shows gross sales; VAT/Sales Tax mixed into bank balance", aurex: "Live Safe-to-Spend Cash deducting collected VAT/Tax & unpaid payables automatically" },
      { feature: "Accounting Sync", competitor: "Requires QuickBooks/Xero + broken daily batch syncs", aurex: "Zero sync apps — COGS, Inventory, AR, AP, Partner Draws & VAT post live" },
      { feature: "Thermal & A4 Printing", competitor: "Proprietary hardware ecosystem lock-in", aurex: "Standard browser 80mm Thermal Receipt + Editorial/Minimal A4 PDF & `/p/[token]` portal" },
      { feature: "Shift Close (Z-Report)", competitor: "Paid Plus add-on for advanced drawer variance", aurex: "Built-in Cash & Card Shift Z-Report with automatic variance journal posting" },
      { feature: "3-Year Register & Add-On Fees", competitor: "$89+/mo per location + loyalty/invoicing add-ons", aurex: "$0 MIT self-hosted or $199 Pro Lifetime white-label license" },
    ],
    migrationNote:
      "Drop your Square Catalog CSV (`Token, Item Name, SKU, Regular Price, Current Quantity`) into `/onboarding` to mirror your SKUs and stock counts immediately.",
    faqs: [
      { question: "What happens if an item in my store doesn't have a price yet?", answer: "Aurex supports First-Sale Auto-Pricing: enter the unit price once during checkout (or `= 48` in OmniBar) and Aurex saves it to the catalog while posting the balanced journal entry." },
      { question: "Does Aurex support Cashier PIN login and RBAC?", answer: "Yes. Cashiers sign in via 4-digit PIN to operate `/pos` and `/documents` while financial statements, outflows, and partner draws remain restricted to Owner and Accountant roles." },
      { question: "Can I use my own local card terminal or bank transfer?", answer: "Yes. Aurex never forces proprietary card processing rates — record Cash, Card terminal, Bank wire, Partial deposit, or Client Portal payments freely with 0% platform surcharge." },
    ],
  },
  {
    slug: "invoice-ninja-akaunting-alternative",
    dir: "ltr",
    lang: "en",
    competitorName: "Invoice Ninja / Akaunting",
    seoTitle: "Aurex vs Invoice Ninja & Akaunting — Single-Container Next.js + SQLite Financial OS",
    seoDescription:
      "Compare Aurex against Invoice Ninja and Akaunting for Docker & Coolify self-hosters: 1-container Next.js 15 + SQLite WAL architecture, zero PHP/Redis/MySQL sprawl, POS + Client Portal + GAAP Ledger.",
    badge: "Self-Hosted Docker & Coolify Architecture",
    headline: "Aurex vs Invoice Ninja & Akaunting",
    subheadline:
      "One ~120 MB RAM Docker container (`Next.js 15 + SQLite WAL`) uniting Counter POS, Shareable Client Portals, and a Cryptographically Sealed 14-Account General Ledger.",
    threeYearCompetitorCost: "$360 – $1,080",
    aurexProCost: "$199",
    rows: [
      { feature: "Self-Hosted Stack Footprint", competitor: "Multi-container PHP/Laravel + MySQL/MariaDB + Redis + Queue workers", aurex: "Single container (`ghcr.io/samanboss44-wq/kasa-os:latest`) + 1 `/app/data/kasa.db` file" },
      { feature: "Backup & Disaster Recovery", competitor: "mysqldump coordination across DB + `.env` app keys", aurex: "1 atomic `sqlite3 .backup` snapshot (<5 MB compressed) via bundled `deploy-vps.sh`" },
      { feature: "True Double-Entry + Counter POS", competitor: "Invoicing-centric (Invoice Ninja) or plugin-gated POS/double-entry (Akaunting)", aurex: "Unified Counter POS, Inventory COGS, AP, Partner Draws & 14-Account Ledger in core" },
      { feature: "White-Label Licensing", competitor: "Annual recurring white-label subscription per year", aurex: "One-time $199 offline HMAC-SHA256 key (`AUREX-PRO-*`) — zero phone-home telemetry" },
      { feature: "Public Client Invoice Portal", competitor: "Heavy customer portal setup", aurex: "Instant zero-login `/p/[token]` portal with 1-click settlement & print receipt" },
      { feature: "Cryptographic Fiscal Audit", competitor: "Standard relational DB rows mutable by DB admins", aurex: "Verifiable SHA-256 journal hash chain detecting any historical ledger tampering" },
    ],
    migrationNote:
      "Deploy on any $4/mo Ubuntu VPS, Coolify, or Docker host in 30 seconds — your entire ledger lives in `/app/data/kasa.db` with zero external database maintenance.",
    faqs: [
      { question: "Does Aurex phone home to verify Pro or Agency licenses?", answer: "Zero phone-home calls. Aurex verifies `AUREX-PRO-*` and `AUREX-AGENCY-*` keys 100% offline using deterministic HMAC-SHA256 signatures." },
      { question: "Can Aurex run alongside existing websites on my VPS?", answer: "Yes. `distribution/deploy-vps.sh` auto-detects active Nginx/Caddy proxies on ports 80/443 and safely binds Aurex to `127.0.0.1:3100` without touching live sites." },
      { question: "Is SQLite WAL fast enough for daily POS & accounting?", answer: "SQLite WAL on local NVMe processes thousands of ACID double-entry reads/writes per second with sub-millisecond latency and zero network hop overhead." },
    ],
  },
  {
    slug: "arabic-rtl-uae-vat-pos",
    dir: "rtl",
    lang: "ar",
    competitorName: "الأنظمة السحابية التقليدية (Zoho / QBO)",
    seoTitle: "برنامج نقاط البيع والمحاسبة المزدوجة بالعربية والإنجليزية (ضريبة القيمة المضافة 5% و 15%) — Aurex",
    seoDescription:
      "نظام Aurex (أوركس): نقاط بيع سريعة، بوابة فواتير إلكترونية للعملاء، ومحاسبة قيد مزدوج احترافية تدعم العربية (RTL) والإنجليزية والدرهم الإماراتي (AED) وضريبة القيمة المضافة 5% و 15%.",
    badge: "حل متكامل للشركات والمتاجر في الإمارات والخليج · RTL + LTR",
    headline: "أوركس (Aurex): نظام نقاط البيع والمحاسبة مزدوجة القيد بالعربية والإنجليزية",
    subheadline:
      "أدر مبيعاتك وفواتيرك ومخزونك ودفتر الأستاذ العام (14 حساباً متوازناً) بواجهة عربية أصيلة أو إنجليزية فورية مع دعم كامل للدرهم الإماراتي (AED) وضريبة القيمة المضافة (VAT 5% / 15%).",
    threeYearCompetitorCost: "$2,160 – $4,800",
    aurexProCost: "$199",
    rows: [
      { feature: "دعم العربية (RTL) وثنائية اللغة", competitor: "ترجمة جزئية أو محاذاة مكسورة في الفواتير والتقارير", aurex: "واجهة عربية وإنجليزية وإسبانية وفارسية أصيلة بتبديل فوري (RTL / LTR)" },
      { feature: "ضريبة القيمة المضافة والعملات", competitor: "إعدادات معقدة ورسوم إضافية لتعدد العملات", aurex: "دعم جاهز لـ AED و USD و EUR و GBP مع حساب تلقائي لضريبة القيمة المضافة وحجز السيولة الضريبية" },
      { feature: "نقاط البيع + القيد المزدوج معاً", competitor: "فصل بين الكاشير والمحاسبة يتطلب مزامنة يدوية", aurex: "كل فاتورة أو مرتجع يُرحّل فوراً بقيد مزدوج متوازن (مدين === دائن)" },
      { feature: "بوابة فواتير العملاء `/p/[token]`", competitor: "تتطلب تسجيل حساب للعميل أو إرسال ملفات ثابتة", aurex: "رابط فاتورة تفاعلي بعلامتك التجارية (White-Label في نسخة Pro) مع طباعة A4 وحراري 80mm" },
      { feature: "الختم المالي وسجل التدقيق", competitor: "إمكانية تعديل القيود السابقة دون أثر تشفيري", aurex: "سلسلة تجزئة SHA-256 غير قابلة للتلاعب مع شهادة تدقيق رقمية" },
      { feature: "التكلفة خلال 3 سنوات", competitor: "اشتراكات شهرية متكررة لكل مستخدم أو فرع", aurex: "مجاناً مفتوح المصدر (MIT) أو 199$ دفعة واحدة مدى الحياة (بدون اشتراك شهري)" },
    ],
    migrationNote:
      "استورد ملفات المنتجات والعملاء بصيغة CSV بضغطة واحدة عبر `/onboarding`، وشغّل النظام على خادمك الخاص عبر Docker بخصوصية بيانات كاملة 100%.",
    faqs: [
      { question: "هل يدعم Aurex ضريبة القيمة المضافة 5% في الإمارات و 15% في السعودية؟", answer: "نعم، يمكنك ضبط قواعد الضرائب (مثل VAT 5% أو 15% أو معفى 0%) بنقرة واحدة، ويحسب النظام تلقائياً صافي السيولة المتاحة للإنفاق بعد خصم احتياطي الضريبة المستحقة." },
      { question: "هل يمكن للمحاسب مراجعة ميزان المراجعة بالإنجليزية بينما يعمل الكاشير بالعربية؟", answer: "بكل تأكيد. يمكن لكل مستخدم التبديل الفوري بين العربية والإنجليزية وبين عدسة التاجر وعدسة المحاسب (14 حساباً قياسياً وميزان مراجعة متوازن)." },
      { question: "كيف يتم شراء وتفعيل ترخيص Aurex Pro؟", answer: "يمكنك الدفع مباشرةً بعملة USDT/USDC على شبكات TRC20 أو Polygon أو BSC للحصول الفوري خلال ثوانٍ على مفتاح `AUREX-PRO-*` يعمل محلياً دون اتصال خارجي." },
    ],
  },
  {
    slug: "persian-jalali-pos-accounting",
    dir: "rtl",
    lang: "fa",
    competitorName: "نرم‌افزارهای سنتی ویندوزی و ابری گران‌قیمت",
    seoTitle: "نرم‌افزار صندوق فروشگاهی، فاکتور مشتری و حسابداری دوطرفه تحت وب با تقویم شمسی و داکر — آئورکس (Aurex)",
    seoDescription:
      "مقایسه آئورکس (Aurex — محصول تیم کاسا) با نرم‌افزارهای حسابداری سنتی: صندوق فروش ۴ثانیه‌ای، تقویم جلالی (شمسی)، فونت وزیرمتن آفلاین، چاپ حرارتی ۸۰ میلی‌متری، دفتر کل ۱۴حسابی و مالکیت کامل داده با Docker.",
    badge: "راهنمای جامع فروشگاه‌ها، کافه‌ها، استودیوها و شرکت‌ها · تقویم شمسی + داکر",
    headline: "آئورکس (Aurex): صندوق فروش، درگاه فاکتور و حسابداری دوطرفهٔ مدرن تحت وب",
    subheadline:
      "جایگزین مدرن، چهارزبانه و خودمیزبان (Self-Hosted) برای نرم‌افزارهای قدیمی ویندوزی و اشتراک‌های سنگین ابری؛ با تقویم شمسی، تراز آنی بدهکار/بستانکار و قفل رمزنگاری SHA-256.",
    threeYearCompetitorCost: "$1,800 – $4,500",
    aurexProCost: "$199",
    rows: [
      { feature: "پلتفرم و دسترسی از هر دستگاه", competitor: "وابسته به ویندوز محلی یا قفل سخت‌افزاری (دانگل)", aurex: "تحت وب و واکنش‌گرا روی مک، ویندوز، تبلت و موبایل در یک کانتینر سبک Docker" },
      { feature: "تقویم شمسی، ریال/تومان و چندارزی", competitor: "تک‌ارزی یا نیازمند ماژول‌های جداگانهٔ گران‌قیمت", aurex: "تقویم جلالی بومی، فونت وزیرمتن آفلاین و ۵ ارز آماده (IRT، USD، EUR، GBP، AED)" },
      { feature: "سرعت صندوق فروش (POS) و چاپ", competitor: "فرم‌های شلوغ و کند؛ عدم صدور لینک فاکتور آنلاین", aurex: "نوار فرمان ۴ثانیه‌ای `Ctrl+K`، چاپگر حرارتی ۸۰mm، فاکتور A4 و درگاه آنلاین `/p/[token]`" },
      { feature: "حسابداری دوطرفه + سهم شرکا", competitor: "ثبت دستی سند روزنامه یا خطای عدم تراز حساب‌ها", aurex: "ثبت خودکار ۱۴ حساب کل (نقد، بانک، موجودی کالا، بهای تمام‌شده، حساب‌های پرداختنی و برداشت شرکا)" },
      { feature: "امنیت مالی و مالکیت داده", competitor: "امکان دستکاری اسناد قبلی یا قفل شدن داده در کلود ثالث", aurex: "دیتابیس محلی SQLite WAL روی سرور خودتان + زنجیرهٔ هش ضدتحریف SHA-256" },
      { feature: "مدل لایسنس و پرداخت بدون تحریم", competitor: "هزینهٔ تمدید سالانه و وابستگی به سرور لایسنس", aurex: "هستهٔ رایگان MIT برای همیشه · لایسنس دائمی ۱۹۹ دلاری `AUREX-PRO-*` با تایید ۱۰۰٪ آفلاین" },
    ],
    migrationNote:
      "فایل CSV کالاها و مشتریان خود را در بخش `/onboarding` بارگذاری کنید تا در کمتر از یک دقیقه با تراز افتتاحیهٔ استاندارد وارد آئورکس شود.",
    faqs: [
      { question: "آیا آئورکس بدون اینترنت و بدون تماس با سرور خارجی کار می‌کند؟", answer: "بله ۱۰۰٪. فونت‌ها، موتور حسابداری، دیتابیس SQLite و حتی تایید امضای دیجیتال کلید لایسنس `AUREX-PRO-*` کاملاً آفلاین و روی سرور یا سیستم خودتان اجرا می‌شوند." },
      { question: "چگونه بدون کارت بانکی بین‌المللی لایسنس Pro یا Agency تهیه کنیم؟", answer: "در پنجرهٔ ارتقای آئورکس می‌توانید مستقیماً با تتر یا USDC روی شبکه‌های TRC20، Polygon یا BSC پرداخت کنید و کلید لایسنس امضاشده را در ۲ ثانیه به‌صورت آن‌چین تحویل بگیرید." },
      { question: "آیا امکان تفکیک دسترسی صندوقدار و حسابدار وجود دارد؟", answer: "بله؛ صندوقدار با پین‌کد ۴رقمی فقط به صندوق فروش و صدور فاکتور دسترسی دارد، در حالی که گزارش‌های سود و زیان، هزینه‌ها و برداشت شرکا مخصوص مدیر و حسابدار است." },
    ],
  },
];

export function getCompareEntryBySlug(slug: string): CompareEntry | undefined {
  return COMPARE_ENTRIES.find((item) => item.slug === slug);
}
