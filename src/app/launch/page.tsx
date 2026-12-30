"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Cloud,
  Command,
  Copy,
  Crown,
  ExternalLink,
  Globe,
  KeyRound,
  Layers,
  Lock,
  Menu,
  Moon,
  Rocket,
  Scale,
  Server,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  X,
  Zap,
} from "lucide-react";
import { CheckoutModal } from "@/components/CheckoutModal";
import { useKasa } from "@/components/KasaProvider";
import { parseOmniCommand } from "@/lib/command-parser";
import { SUPPORTED_LOCALES, type LocaleCode } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface LaunchCopy {
  navFeatures: string;
  navRoi: string;
  navPricing: string;
  navDeploy: string;
  navMigrate: string;
  openApp: string;
  heroBadge: string;
  heroTitleA: string;
  heroTitleB: string;
  heroSubtitle: string;
  ctaLaunchApp: string;
  ctaSelfHost: string;
  ctaOnboarding: string;
  omniHeader: string;
  omniSub: string;
  omniTryLabel: string;
  omniIntentLabel: string;
  omniParsedTitle: string;
  omniJournalTitle: string;
  omniBalancedBadge: string;
  omniRunBtn: string;
  omniCustomer: string;
  omniWalkIn: string;
  omniDocType: string;
  omniDiscount: string;
  omniItemsEmpty: string;
  roiBadge: string;
  roiTitle: string;
  roiSubtitle: string;
  roiRegistersLabel: string;
  roiInvoicesLabel: string;
  roiCompareSelfHost: string;
  roiCompareCloud: string;
  roiLegacyLabel: string;
  roiLegacyDesc: string;
  roiKasaSelfLabel: string;
  roiKasaCloudLabel: string;
  roiSavingsLabel: string;
  roiSavingsSub: string;
  roiPerMonth: string;
  roiThreeYearTotal: string;
  roiOneTime: string;
  moatsBadge: string;
  moatsTitle: string;
  moatsSubtitle: string;
  moat1Tag: string;
  moat1Title: string;
  moat1Desc: string;
  moat1Cta: string;
  moat2Tag: string;
  moat2Title: string;
  moat2Desc: string;
  moat2Cta: string;
  moat3Tag: string;
  moat3Title: string;
  moat3Desc: string;
  moat3Cta: string;
  moat4Tag: string;
  moat4Title: string;
  moat4Desc: string;
  moat4Cta: string;
  pricingBadge: string;
  pricingTitle: string;
  pricingSubtitle: string;
  mostPopular: string;
  tier1Name: string;
  tier1Price: string;
  tier1Period: string;
  tier1Desc: string;
  tier1Features: string[];
  tier1Cta: string;
  tier2Name: string;
  tier2Price: string;
  tier2Period: string;
  tier2Desc: string;
  tier2Features: string[];
  tier2Cta: string;
  tierAgencyName: string;
  tierAgencyPrice: string;
  tierAgencyPeriod: string;
  tierAgencyDesc: string;
  tierAgencyFeatures: string[];
  tierAgencyCta: string;
  tier3Name: string;
  tier3Price: string;
  tier3Period: string;
  tier3Desc: string;
  tier3Features: string[];
  tier3Cta: string;
  checkoutModalBadge: string;
  checkoutModalTitle: string;
  checkoutModalSub: string;
  checkoutStep1: string;
  checkoutStep2: string;
  checkoutStep3: string;
  checkoutTestBtn: string;
  checkoutCloseBtn: string;
  deployBadge: string;
  deployTitle: string;
  deploySubtitle: string;
  copiedToast: string;
  copyCmd: string;
  copiedCmd: string;
  footerTagline: string;
}

const LAUNCH_COPY: Record<LocaleCode, LaunchCopy> = {
  en: {
    navFeatures: "Architecture",
    navRoi: "3-Yr ROI",
    navPricing: "Pricing",
    navDeploy: "Self-Host",
    navMigrate: "CSV Studio",
    openApp: "Open App",
    heroBadge: "Open-Core POS · Invoicing · Cryptographic Double-Entry",
    heroTitleA: "Fast as a Register.",
    heroTitleB: "True as a General Ledger.",
    heroSubtitle:
      "Replace disconnected POS terminals, invoicing subscriptions, and brittle spreadsheets with one keyboard-first commercial operating system where every receipt posts an atomic SHA-256 sealed journal entry.",
    ctaLaunchApp: "Launch Live App (/)",
    ctaSelfHost: "1-Click Self-Host (docker compose up)",
    ctaOnboarding: "Migration & Fiscal Seal Studio",
    omniHeader: "Interactive Ctrl+K OmniBar Playground",
    omniSub: "Type a natural transaction or click a recipe below — parsed live by Aurex's zero-latency grammar engine:",
    omniTryLabel: "Try instant recipes:",
    omniIntentLabel: "Intent",
    omniParsedTitle: "Live AST Transaction Parse",
    omniJournalTitle: "Atomic Double-Entry Journal Preview",
    omniBalancedBadge: "Dr === Cr Guaranteed",
    omniRunBtn: "Open in Live Workspace",
    omniCustomer: "Customer",
    omniWalkIn: "Walk-in / Counter",
    omniDocType: "Document",
    omniDiscount: "Discount",
    omniItemsEmpty: "Type + 2x Latte = 5.50 @Sarah -10% or a slash command (/pos, lang fa, theme dark)...",
    roiBadge: "Stop Paying the Compounding SaaS Tax",
    roiTitle: "Interactive 3-Year ROI & SaaS Tax Calculator",
    roiSubtitle:
      "Compare Square Plus + QuickBooks Online ($95–$165+/mo = $3,420–$5,940+ over 3 years) against Aurex Pro Self-Hosted ($199 once) or Aurex Cloud ($24/mo flat).",
    roiRegistersLabel: "Registers & Staff Terminals",
    roiInvoicesLabel: "Monthly Invoices & POS Orders",
    roiCompareSelfHost: "Aurex Pro Self-Hosted ($199 once)",
    roiCompareCloud: "Aurex Cloud ($24/mo flat)",
    roiLegacyLabel: "Square Plus + QuickBooks Stack",
    roiLegacyDesc: "Per-register POS fees + accounting seat tiers + volume add-ons",
    roiKasaSelfLabel: "Aurex Pro Self-Hosted",
    roiKasaCloudLabel: "Aurex Cloud Managed",
    roiSavingsLabel: "Your 3-Year Net Savings",
    roiSavingsSub: "Zero per-seat penalties · Unlimited registers · 100% data ownership",
    roiPerMonth: "/mo",
    roiThreeYearTotal: "3-year total",
    roiOneTime: "one-time lifetime license",
    moatsBadge: "Architectural Moats",
    moatsTitle: "Why Serious Businesses Choose Aurex Over Legacy ERPs & Weekend AI Prototypes",
    moatsSubtitle:
      "Built on integer minor-unit arithmetic, double-entry accounting invariants, and tamper-evident SHA-256 hash chains.",
    moat1Tag: "MOAT 01 · ACCOUNTING INVARIANT",
    moat1Title: "Dual-Lens Double-Entry Engine (Dr === Cr Guaranteed)",
    moat1Desc:
      "Toggle instantly between Operator Cash Pulse and Accountant General Ledger. Every sale, discount, tax line, COGS deduction, and credit note posts an atomic balanced journal entry.",
    moat1Cta: "Inspect Live General Ledger",
    moat2Tag: "MOAT 02 · TAMPER-EVIDENT AUDIT",
    moat2Title: "SHA-256 Cryptographic Fiscal Audit Seal",
    moat2Desc:
      "Every journal entry hashes its canonical lines with prevHash → hash, creating an immutable cryptographic chain with downloadable signed JSON Fiscal Audit Certificates.",
    moat2Cta: "Verify Live SHA-256 Chain",
    moat3Tag: "MOAT 03 · ZERO-FRICTION SETTLEMENT",
    moat3Title: "Shareable Client Portal with Instant Pay",
    moat3Desc:
      "Send tokenized public links (/p/kasa-pub-inv-1002) with Editorial A4, Swiss Minimal, and 80mm Thermal print modes, 1-click quote acceptance, and instant payment posting.",
    moat3Cta: "Open Live Portal (/p/kasa-pub-inv-1002)",
    moat4Tag: "MOAT 04 · GLOBAL COMMERCE NATIVE",
    moat4Title: "Native 4-Language LTR/RTL + Minor-Unit Multi-Currency",
    moat4Desc:
      "True zero-float integer math across USD, EUR, GBP, AED, and 0-decimal IRT with instant bidirectional EN / FA / AR / ES layout switching.",
    moat4Cta: "Try Flow Register (/pos)",
    pricingBadge: "Transparent Open-Core Licensing",
    pricingTitle: "Own Your Financial Stack Forever — Or Let Us Host It",
    pricingSubtitle: "No per-cashier fees. No artificial invoice caps. Export your full ledger JSON anytime.",
    mostPopular: "Most Popular",
    tier1Name: "Community Open-Core",
    tier1Price: "$0",
    tier1Period: "forever · MIT Open-Core on GitHub",
    tier1Desc: "Full single-node POS, invoicing, and double-entry accounting for independent studios and makers.",
    tier1Features: [
      "Flow Register POS & Ctrl+K Natural OmniBar",
      "14-Account Double-Entry General Ledger",
      "Editorial A4, Minimal & 80mm Thermal Receipts",
      "QuickBooks / Square / Zoho CSV Importer",
      "Self-host via Docker Compose & SQLite/Postgres",
    ],
    tier1Cta: "Deploy Open-Core Free",
    tier2Name: "Pro Self-Hosted",
    tier2Price: "$199",
    tier2Period: "one-time · lifetime license + updates",
    tier2Desc: "Complete commercial sovereignty on your own VPS or on-premise hardware with zero monthly SaaS tax.",
    tier2Features: [
      "Unlimited Registers, Staff Seats & Monthly Invoices",
      "Signed SHA-256 Fiscal Audit Certificates (.json)",
      "Custom Branded Client Portal & Instant Pay Webhooks",
      "5 Industry Vertical Packs & Automated Z-Report Closes",
      "Lifetime Minor/Major Updates + Commercial SLA Support",
    ],
    tier2Cta: "Buy Pro License ($199)",
    tierAgencyName: "Agency White-Label",
    tierAgencyPrice: "$599",
    tierAgencyPeriod: "one-time · multi-workspace agency license",
    tierAgencyDesc: "Deploy unlimited client workspaces under your own studio or ERP consultancy brand.",
    tierAgencyFeatures: [
      "Unlimited Client Workspaces & Terminals",
      "Full White-Label Portal (Zero Aurex Badge)",
      "Offline HMAC-SHA256 AUREX-AGENCY Key Issuance",
      "Signed Fiscal Audit Exports for All Clients",
      "Priority Commercial Engineering Channel",
    ],
    tierAgencyCta: "Buy Agency License ($599)",
    tier3Name: "Aurex Cloud",
    tier3Price: "$24",
    tier3Period: "/ month · flat workspace rate",
    tier3Desc: "Zero-ops managed infrastructure with global edge speed, encrypted backups, and custom domain SSL.",
    tier3Features: [
      "Everything in Pro Self-Hosted Included",
      "Zero-Ops Managed Hosting & 99.99% Uptime",
      "Automated Point-in-Time Encrypted Backups",
      "Custom Domain (pay.yourbrand.com) & Auto-SSL",
      "1-Click JSON/SQL Snapshot Portability Anytime",
    ],
    tier3Cta: "Launch Cloud ($24/mo)",
    checkoutModalBadge: "Polar.sh / Paddle Instant License Delivery",
    checkoutModalTitle: "Instant License Checkout & Webhook Preview",
    checkoutModalSub:
      "Connect NEXT_PUBLIC_CHECKOUT_PRO_URL / AGENCY_URL / CLOUD_URL to redirect directly to Polar.sh or Paddle. Upon payment, /api/webhooks/license issues a signed offline HMAC-SHA256 key immediately:",
    checkoutStep1: "1. Merchant completes checkout on Polar.sh or Paddle",
    checkoutStep2: "2. Signed webhook POST /api/webhooks/license generates cryptographic key",
    checkoutStep3: "3. Paste AUREX-PRO-... in Settings → Powered-by badge disappears immediately",
    checkoutTestBtn: "Jump to /settings & Test Activating a Pro Key Live",
    checkoutCloseBtn: "Close Preview",
    deployBadge: "Zero-Touch Provisioning",
    deployTitle: "Live on Your Infrastructure in Under 45 Seconds",
    deploySubtitle: "Copy a verified 1-click command for Docker Compose, Railway, Coolify, or Hetzner Cloud.",
    copiedToast: "Deployment command copied to clipboard",
    copyCmd: "Copy",
    copiedCmd: "Copied",
    footerTagline: "Aurex v1.0 by Kasa — Open-Core International POS, Invoicing & Cryptographic Double-Entry Platform.",
  },
  fa: {
    navFeatures: "معماری",
    navRoi: "صرفه‌جویی",
    navPricing: "تعرفه‌ها",
    navDeploy: "نصب داکر",
    navMigrate: "مهاجرت CSV",
    openApp: "ورود به اپ",
    heroBadge: "پلتفرم متن‌باز صندوق فروش · فاکتور رسمی · حسابداری دوطرفه رمزنگاری‌شده",
    heroTitleA: "سریع مثل صندوق فروش.",
    heroTitleB: "دقیق مثل دفتر کل حسابداری.",
    heroSubtitle:
      "صندوق فروشگاهی، صدور پیش‌فاکتور و حسابداری دوطرفه استاندارد را در یک سیستم‌عامل مالی یکپارچه تجربه کنید؛ جایی که هر تراکنش به‌صورت خودکار با زنجیره هش SHA-256 در دفتر روزنامه ثبت و تراز می‌شود.",
    ctaLaunchApp: "ورود به نسخه زنده (/)",
    ctaSelfHost: "نصب خودمیزبان (docker compose up)",
    ctaOnboarding: "استودیو مهاجرت و گواهی مالی",
    omniHeader: "آزمایش زنده نوار فرمان هوشمند Ctrl+K",
    omniSub: "یک دستور فروش طبیعی تایپ کنید یا روی نمونه‌ها کلیک کنید تا موتور تحلیلگر آئورکس در لحظه سند حسابداری آن را بسازد:",
    omniTryLabel: "نمونه دستورات آماده:",
    omniIntentLabel: "نوع فرمان",
    omniParsedTitle: "خروجی ساختاریافته تراکنش زنده",
    omniJournalTitle: "پیش‌نمایش خودکار سند حسابداری دوطرفه",
    omniBalancedBadge: "تضمین تراز بدهکار === بستانکار",
    omniRunBtn: "اجرا در محیط کاری زنده",
    omniCustomer: "مشتری",
    omniWalkIn: "مشتری حضوری",
    omniDocType: "نوع سند",
    omniDiscount: "تخفیف",
    omniItemsEmpty: "نمونه تایپ کنید: + 2x Latte = 5.50 @Sarah -10% یا دستور /pos ...",
    roiBadge: "پایان مالیات ماهانه اشتراک‌های SaaS",
    roiTitle: "محاسبه‌گر تعاملی بازگشت سرمایه ۳ ساله",
    roiSubtitle:
      "هزینه اشتراک Square Plus + QuickBooks ($95 تا $165+ در ماه = $3,420 تا $5,940 در ۳ سال) را با لایسنس دائمی Aurex Pro ($199 یک‌بار پرداخت) یا ابر آئورکس ($24 ماهانه) مقایسه کنید.",
    roiRegistersLabel: "تعداد صندوق‌ها و کاربران فروش",
    roiInvoicesLabel: "تعداد فاکتور و سفارش ماهانه",
    roiCompareSelfHost: "لایسنس دائمی خودمیزبان ($199 یک‌بار)",
    roiCompareCloud: "نسخه ابری مدیریت‌شده ($24 در ماه)",
    roiLegacyLabel: "اشتراک Square Plus + QuickBooks",
    roiLegacyDesc: "هزینه ماهانه به ازای هر صندوق + محدودیت کاربر و سقف فاکتور",
    roiKasaSelfLabel: "نسخه خودمیزبان Aurex Pro",
    roiKasaCloudLabel: "نسخه ابری Aurex Cloud",
    roiSavingsLabel: "صرفه‌جویی خالص ۳ ساله شما",
    roiSavingsSub: "بدون هزینه به ازای هر صندوقدار · تعداد صندوق نامحدود · مالکیت ۱۰۰٪ داده‌ها",
    roiPerMonth: "/ماه",
    roiThreeYearTotal: "مجموع ۳ ساله",
    roiOneTime: "پرداخت یک‌باره مادام‌العمر",
    moatsBadge: "مزیت‌های معماری عمیق",
    moatsTitle: "چرا کسب‌وکارهای حرفه‌ای آئورکس (Aurex) را به ERPهای قدیمی و نمونه‌های اولیه هوش مصنوعی ترجیح می‌دهند؟",
    moatsSubtitle:
      "مبتنی بر محاسبات عدد صحیح بدون خطای اعشار، تراز اجباری حسابداری دوطرفه و زنجیره هش ضدتحریف SHA-256.",
    moat1Tag: "مزیت ۰۱ · تضمین تراز حسابداری",
    moat1Title: "موتور دوگانه‌نگر حسابداری دوطرفه (Dr === Cr)",
    moat1Desc:
      "با یک کلیک بین نمای نبض نقدینگی مدیر و نمای تخصصی حسابدار جابه‌جا شوید. هر فروش، تخفیف، مالیات، بهای تمام‌شده و مرجوعی یک سند متوازن ثبت می‌کند.",
    moat1Cta: "مشاهده دفتر کل زنده",
    moat2Tag: "مزیت ۰۲ · حسابرسی ضدتحریف",
    moat2Title: "مهر مالی رمزنگاری‌شده با زنجیره SHA-256",
    moat2Desc:
      "هر سند روزنامه به هش سند قبلی (prevHash → hash) زنجیر شده و گواهی رسمی حسابرسی JSON قابل دانلود تولید می‌کند.",
    moat2Cta: "بررسی زنجیره SHA-256 زنده",
    moat3Tag: "مزیت ۰۳ · تسویه بدون اصطکاک",
    moat3Title: "درگاه اختصاصی فاکتور مشتری با پرداخت فوری",
    moat3Desc:
      "ارسال لینک رسمی سند (/p/kasa-pub-inv-1002) با سه قالب چاپ A4 استودیویی، مینیمال و رسید حرارتی ۸۰ میلی‌متری همراه با پرداخت آنی.",
    moat3Cta: "مشاهده درگاه زنده مشتری",
    moat4Tag: "مزیت ۰۴ · بومی‌سازی جهانی",
    moat4Title: "پشتیبانی بومی ۴ زبان راست‌به‌چپ/چپ‌به‌راست و ۵ ارز جهانی",
    moat4Desc:
      "محاسبه دقیق واحدهای خرد ارزی برای تومان (IRT)، دلار، یورو، پوند و درهم با تغییر آنی زبان فارسی، انگلیسی، عربی و اسپانیایی.",
    moat4Cta: "آزمایش صندوق فروش سریع (/pos)",
    pricingBadge: "قیمت‌گذاری شفاف متن‌باز",
    pricingTitle: "مالک دائمی زیرساخت مالی خود باشید — یا میزبانی را به ما بسپارید",
    pricingSubtitle: "بدون هزینه اضافه برای صندوقدار جدید. خروجی کامل JSON در هر لحظه.",
    mostPopular: "محبوب‌ترین انتخاب",
    tier1Name: "نسخه کامیونیتی Open-Core",
    tier1Price: "$0",
    tier1Period: "رایگان همیشگی · MIT Open-Core در گیت‌هاب",
    tier1Desc: "مناسب فروشگاه‌های مستقل و استودیوها با تمام امکانات پایه فروش و دفتر کل دوطرفه.",
    tier1Features: [
      "صندوق فروش سریع و نوار فرمان هوشمند Ctrl+K",
      "دفتر کل حسابداری دوطرفه با ۱۴ حساب استاندارد",
      "چاپ فاکتور A4 و رسید حرارتی ۸۰ میلی‌متری",
      "ورود هوشمند CSV از QuickBooks / Square / Zoho",
      "نصب آسان با Docker Compose",
    ],
    tier1Cta: "نصب رایگان Open-Core",
    tier2Name: "نسخه Pro خودمیزبان",
    tier2Price: "$199",
    tier2Period: "یک‌بار پرداخت · لایسنس دائمی + آپدیت‌ها",
    tier2Desc: "استقرار روی سرور شخصی یا لوکال بدون پرداخت هیچ‌گونه اشتراک ماهانه.",
    tier2Features: [
      "تعداد صندوق، پرسنل و فاکتور ماهانه نامحدود",
      "صدور گواهی حسابرسی رمزنگاری SHA-256 (.json)",
      "درگاه پرداخت اختصاصی با برند فروشگاه شما",
      "۵ بسته آماده اصناف و بستن شیفت Z-Report",
      "دریافت دائمی بروزرسانی‌ها و پشتیبانی تجاری",
    ],
    tier2Cta: "خرید لایسنس دائمی Pro ($199)",
    tierAgencyName: "نسخه آژانسی Agency",
    tierAgencyPrice: "$599",
    tierAgencyPeriod: "یک‌بار پرداخت · لایسنس چندفروشگاهی نامحدود",
    tierAgencyDesc: "استقرار نامحدود برای مشتریان و فروشگاه‌های مختلف با برند اختصاصی شرکت شما.",
    tierAgencyFeatures: [
      "ایجاد نامحدود محیط کاری برای مشتریان",
      "حذف کامل نشان Aurex از درگاه فاکتور",
      "کلید رمزنگاری آفلاین AUREX-AGENCY",
      "گواهی حسابرسی SHA-256 برای تمام مجموعه‌ها",
      "پشتیبانی فنی اختصاصی استودیوها و شرکت‌ها",
    ],
    tierAgencyCta: "خرید لایسنس Agency ($599)",
    tier3Name: "نسخه ابری Aurex Cloud",
    tier3Price: "$24",
    tier3Period: "/ ماهانه · نرخ ثابت کل مجموعه",
    tier3Desc: "میزبانی ابری بدون دغدغه فنی با پشتیبان‌گیری خودکار رمزنگاری‌شده و دامنه اختصاصی.",
    tier3Features: [
      "شامل تمامی امکانات نسخه Pro",
      "میزبانی مدیریت‌شده با پایداری ۹۹.۹۹٪",
      "پشتیبان‌گیری خودکار روزانه و رمزنگاری‌شده",
      "اتصال دامنه اختصاصی و گواهی SSL خودکار",
      "امکان دانلود کامل داده‌ها در هر زمان",
    ],
    tier3Cta: "شروع نسخه ابری ($24/ماه)",
    checkoutModalBadge: "تحویل آنی لایسنس با Polar.sh / Paddle",
    checkoutModalTitle: "پیش‌نمایش درگاه خرید و وب‌هوک صدور آنی لایسنس",
    checkoutModalSub:
      "با تنظیم متغیرهای NEXT_PUBLIC_CHECKOUT_PRO_URL کاربران مستقیماً به درگاه پرداخت منتقل می‌شوند و بلافاصله پس از خرید، کلید رمزنگاری AUREX-PRO صادر می‌گردد:",
    checkoutStep1: "۱. تکمیل پرداخت توسط خریدار در Polar.sh یا Paddle",
    checkoutStep2: "۲. فراخوانی وب‌هوک /api/webhooks/license و تولید کلید امضاشده HMAC-SHA256",
    checkoutStep3: "۳. ثبت کلید در بخش تنظیمات و فعال‌سازی آنی White-Label",
    checkoutTestBtn: "انتقال به /settings و تست زنده فعال‌سازی کلید Pro",
    checkoutCloseBtn: "بستن",
    deployBadge: "راه‌اندازی آنی بدون تنظیمات پیچیده",
    deployTitle: "استقرار روی سرور شما در کمتر از ۴۵ ثانیه",
    deploySubtitle: "دستور نصب ۱-کلیکی برای Docker Compose، Railway، Coolify یا سرور Hetzner را کپی کنید.",
    copiedToast: "دستور نصب در کلیپ‌بورد کپی شد",
    copyCmd: "کپی دستور",
    copiedCmd: "کپی شد",
    footerTagline: "آئورکس (Aurex v1.0) محصول تیم کاسا — سیستم‌عامل متن‌باز صندوق فروش، صدور فاکتور و حسابداری دوطرفه بین‌المللی.",
  },
  ar: {
    navFeatures: "المعمارية",
    navRoi: "التوفير",
    navPricing: "الأسعار",
    navDeploy: "التثبيت",
    navMigrate: "استيراد CSV",
    openApp: "فتح التطبيق",
    heroBadge: "نظام مفتوح النواة لنقاط البيع · الفوترة · المحاسبة المزدوجة المشفرة",
    heroTitleA: "سريع كجهاز الكاشير.",
    heroTitleB: "دقيق كدفتر الأستاذ العام.",
    heroSubtitle:
      "استبدل أنظمة نقاط البيع المنفصلة واشتراكات المحاسبة المكلفة بنظام تشغيل تجاري موحد يرحّل كل فاتورة تلقائياً كقيد مزدوج مختوم بتشفير SHA-256.",
    ctaLaunchApp: "تشغيل التطبيق المباشر (/)",
    ctaSelfHost: "استضافة ذاتية (docker compose up)",
    ctaOnboarding: "استوديو الترحيل والختم المالي",
    omniHeader: "تجربة شريط أوامر Ctrl+K التفاعلي",
    omniSub: "اكتب معاملة طبيعية أو اختر وصفة جاهزة لترى التحليل الفوري وقيد اليومية المزدوج:",
    omniTryLabel: "جرّب أوامر فورية:",
    omniIntentLabel: "النية",
    omniParsedTitle: "التحليل الفوري للمعاملة",
    omniJournalTitle: "معاينة قيد اليومية المزدوج",
    omniBalancedBadge: "مدين === دائن مضمون",
    omniRunBtn: "فتح في مساحة العمل المباشرة",
    omniCustomer: "العميل",
    omniWalkIn: "عميل مباشر",
    omniDocType: "المستند",
    omniDiscount: "الخصم",
    omniItemsEmpty: "اكتب + 2x Latte = 5.50 @Sarah -10% أو أمراً مثل /pos...",
    roiBadge: "توقف عن دفع ضريبة اشتراكات SaaS المتراكمة",
    roiTitle: "حاسبة العائد والتوفير لـ 3 سنوات",
    roiSubtitle:
      "قارن تكلفة Square Plus + QuickBooks ($95–$165+/شهرياً = $3,420–$5,940+ خلال 3 سنوات) مع ترخيص Aurex Pro الدائم ($199 مرة واحدة) أو السحابة ($24/شهرياً).",
    roiRegistersLabel: "عدد أجهزة الكاشير والموظفين",
    roiInvoicesLabel: "الفواتير والطلبات الشهرية",
    roiCompareSelfHost: "Aurex Pro استضافة ذاتية ($199 مرة واحدة)",
    roiCompareCloud: "سحابة Aurex ($24/شهرياً)",
    roiLegacyLabel: "حزمة Square Plus + QuickBooks",
    roiLegacyDesc: "رسوم شهرية لكل جهاز كاشير + شرائح المستخدمين والفواتير",
    roiKasaSelfLabel: "Aurex Pro استضافة ذاتية",
    roiKasaCloudLabel: "سحابة Aurex المدارة",
    roiSavingsLabel: "صافي توفيرك خلال 3 سنوات",
    roiSavingsSub: "صفر رسوم لكل موظف · أجهزة كاشير غير محدودة · ملكية كاملة للبيانات",
    roiPerMonth: "/شهر",
    roiThreeYearTotal: "إجمالي 3 سنوات",
    roiOneTime: "ترخيص مدى الحياة لمرة واحدة",
    moatsBadge: "حصون هندسية فريدة",
    moatsTitle: "لماذا تختار الشركات الجادة أوركس (Aurex) بدلاً من الأنظمة القديمة؟",
    moatsSubtitle:
      "مبني على حسابات الوحدات الصغرى الصحيحة، وتوازن القيد المزدوج، وسلاسل التجزئة SHA-256 المقاومة للتلاعب.",
    moat1Tag: "الميزة 01 · توازن محاسبي صارم",
    moat1Title: "محرك القيد المزدوج ثنائي العدسة (Dr === Cr)",
    moat1Desc:
      "تنقل فوراً بين عدسة التاجر وعدسة المحاسب. كل عملية بيع أو خصم أو ضريبة أو مرتجع تنشئ قيداً محاسبياً متوازناً.",
    moat1Cta: "استعراض دفتر الأستاذ المباشر",
    moat2Tag: "الميزة 02 · تدقيق مقاوم للتلاعب",
    moat2Title: "ختم التدقيق المالي المشفر SHA-256",
    moat2Desc:
      "يرتبط كل قيد محاسبي بتجزئة القيد السابق (prevHash → hash) مع إمكانية تنزيل شهادة تدقيق مالي موقعة بصيغة JSON.",
    moat2Cta: "التحقق من سلسلة SHA-256",
    moat3Tag: "الميزة 03 · تحصيل فوري",
    moat3Title: "بوابة عملاء تشاركية مع دفع فوري",
    moat3Desc:
      "شارك روابط فواتير موثقة (/p/kasa-pub-inv-1002) مع قوالب طباعة A4 وحرارية 80مم وقبول عروض الأسعار والسداد بنقرة واحدة.",
    moat3Cta: "معاينة بوابة العميل المباشرة",
    moat4Tag: "الميزة 04 · تجارة عالمية أصيلة",
    moat4Title: "دعم أصلي لـ 4 لغات LTR/RTL وعملات متعددة",
    moat4Desc:
      "دقة حسابية خالية من أخطاء الفاصلة العائمة عبر USD وEUR وGBP وAED وIRT مع تبديل فوري بين العربية والفارسية والإنجليزية والإسبانية.",
    moat4Cta: "تجربة نقطة البيع (/pos)",
    pricingBadge: "تسعير شفاف مفتوح النواة",
    pricingTitle: "امتلك نظامك المالي للأبد — أو دعنا نستضيفه لك",
    pricingSubtitle: "لا رسوم لكل موظف. لا حدود مصطنعة للفواتير. صدّر بياناتك كاملة بصيغة JSON في أي وقت.",
    mostPopular: "الأكثر شعبية",
    tier1Name: "مجتمع Open-Core",
    tier1Price: "$0",
    tier1Period: "مجاناً للأبد · MIT Open-Core على GitHub",
    tier1Desc: "نظام نقاط بيع وفوترة ومحاسبة قيد مزدوج كامل للمتاجر المستقلة.",
    tier1Features: [
      "نقطة بيع سريعة وشريط أوامر Ctrl+K الذكي",
      "دفتر أستاذ عام من 14 حساباً قياسياً",
      "طباعة A4 وإيصالات حرارية 80مم",
      "مستورد CSV ذكي من QuickBooks وSquare وZoho",
      "استضافة ذاتية عبر Docker Compose",
    ],
    tier1Cta: "انشر مجاناً الآن",
    tier2Name: "Pro استضافة ذاتية",
    tier2Price: "$199",
    tier2Period: "دفعة واحدة · ترخيص مدى الحياة + تحديثات",
    tier2Desc: "سيادة كاملة على خادمك الخاص دون أي رسوم اشتراك شهرية.",
    tier2Features: [
      "أجهزة كاشير وموظفون وفواتير غير محدودة",
      "شهادات تدقيق مالي مشفرة SHA-256 (.json)",
      "بوابة عملاء بهويتك التجارية ودفع فوري",
      "5 حزم قطاعات جاهزة وتقارير إغلاق الوردية Z",
      "تحديثات مدى الحياة ودعم فني تجاري",
    ],
    tier2Cta: "شراء ترخيص Pro ($199)",
    tierAgencyName: "Agency متعدد المنشآت",
    tierAgencyPrice: "$599",
    tierAgencyPeriod: "دفعة واحدة · ترخيص وكالات غير محدود",
    tierAgencyDesc: "انشر مساحات عمل غير محدودة لعملائك تحت علامتك التجارية الخاصة.",
    tierAgencyFeatures: [
      "مساحات عمل وأجهزة كاشير غير محدودة",
      "بوابة عملاء بعلامة بيضاء كاملة",
      "مفتاح ترخيص مشفر AUREX-AGENCY دون اتصال",
      "شهادات تدقيق مالي موقعة لجميع العملاء",
      "دعم هندسي تجاري ذو أولوية",
    ],
    tierAgencyCta: "شراء ترخيص Agency ($599)",
    tier3Name: "سحابة Aurex Cloud",
    tier3Price: "$24",
    tier3Period: "/ شهرياً · سعر ثابت للمنشأة",
    tier3Desc: "استضافة مدارة بالكامل مع نسخ احتياطي مشفر ونطاق مخصص.",
    tier3Features: [
      "يشمل جميع مزايا إصدار Pro",
      "استضافة سحابية مدارة بتوافر 99.99%",
      "نسخ احتياطي يومي مشفر وتلقائي",
      "نطاق مخصص وشهادة SSL تلقائية",
      "تصدير كامل للبيانات في أي وقت",
    ],
    tier3Cta: "ابدأ السحابة ($24/شهرياً)",
    checkoutModalBadge: "تسليم فوري للترخيص عبر Polar.sh / Paddle",
    checkoutModalTitle: "معاينة الدفع الفوري وويب هوك إصدار الترخيص",
    checkoutModalSub:
      "عند ضبط NEXT_PUBLIC_CHECKOUT_PRO_URL يتم توجيه المشتري مباشرة لبوابة الدفع، وفور السداد يُصدر /api/webhooks/license مفتاح AUREX-PRO المشفر:",
    checkoutStep1: "1. إتمام الدفع عبر Polar.sh أو Paddle",
    checkoutStep2: "2. استدعاء /api/webhooks/license وتوليد مفتاح HMAC-SHA256",
    checkoutStep3: "3. لصق المفتاح في الإعدادات لتفعيل العلامة البيضاء فوراً",
    checkoutTestBtn: "انتقل إلى /settings واختبر تفعيل مفتاح Pro مباشرة",
    checkoutCloseBtn: "إغلاق",
    deployBadge: "تشغيل فوري",
    deployTitle: "جاهز على خادمك في أقل من 45 ثانية",
    deploySubtitle: "انسخ أمر النشر المباشر لـ Docker Compose أو Railway أو Coolify أو Hetzner.",
    copiedToast: "تم نسخ أمر النشر إلى الحافظة",
    copyCmd: "نسخ",
    copiedCmd: "تم النسخ",
    footerTagline: "أوركس (Aurex v1.0) من تطوير Kasa — منصة مفتوحة النواة لنقاط البيع والفوترة والمحاسبة المزدوجة.",
  },
  es: {
    navFeatures: "Arquitectura",
    navRoi: "Ahorro",
    navPricing: "Precios",
    navDeploy: "Docker",
    navMigrate: "Importar CSV",
    openApp: "Abrir App",
    heroBadge: "POS Open-Core · Facturación · Partida Doble Criptográfica",
    heroTitleA: "Rápido como una Caja.",
    heroTitleB: "Exacto como un Libro Mayor.",
    heroSubtitle:
      "Reemplaza terminales TPV aislados, suscripciones contables costosas y hojas frágiles por un sistema operativo comercial donde cada venta genera un asiento contable cuadrado y sellado con SHA-256.",
    ctaLaunchApp: "Abrir App en Vivo (/)",
    ctaSelfHost: "Auto-Alojar (docker compose up)",
    ctaOnboarding: "Estudio de Migración y Sello Fiscal",
    omniHeader: "Playground Interactivo OmniBar Ctrl+K",
    omniSub: "Escribe una venta natural o pulsa una receta — analizada en vivo por el motor gramatical de Aurex:",
    omniTryLabel: "Recetas instantáneas:",
    omniIntentLabel: "Intención",
    omniParsedTitle: "Análisis AST en Tiempo Real",
    omniJournalTitle: "Vista Previa de Asiento de Partida Doble",
    omniBalancedBadge: "Debe === Haber Garantizado",
    omniRunBtn: "Abrir en Espacio en Vivo",
    omniCustomer: "Cliente",
    omniWalkIn: "Mostrador / Invitado",
    omniDocType: "Documento",
    omniDiscount: "Descuento",
    omniItemsEmpty: "Escribe + 2x Latte = 5.50 @Sarah -10% o un comando (/pos, lang es, theme dark)...",
    roiBadge: "Elimina el Impuesto Recurrente del SaaS",
    roiTitle: "Calculadora Interactiva de ROI a 3 Años",
    roiSubtitle:
      "Compara Square Plus + QuickBooks ($95–$165+/mes = $3,420–$5,940+ en 3 años) frente a Aurex Pro Auto-Alojado ($199 pago único) o Aurex Cloud ($24/mes tarifa plana).",
    roiRegistersLabel: "Cajas TPV y Puestos de Personal",
    roiInvoicesLabel: "Facturas y Pedidos Mensuales",
    roiCompareSelfHost: "Aurex Pro Auto-Alojado ($199 único)",
    roiCompareCloud: "Aurex Cloud ($24/mes plano)",
    roiLegacyLabel: "Square Plus + QuickBooks Online",
    roiLegacyDesc: "Cuotas por TPV + niveles por usuario contable + recargos de volumen",
    roiKasaSelfLabel: "Aurex Pro Auto-Alojado",
    roiKasaCloudLabel: "Aurex Cloud Gestionado",
    roiSavingsLabel: "Tu Ahorro Neto en 3 Años",
    roiSavingsSub: "Cero cargos por cajero · Cajas ilimitadas · 100% propiedad de tus datos",
    roiPerMonth: "/mes",
    roiThreeYearTotal: "total 3 años",
    roiOneTime: "licencia vitalicia de pago único",
    moatsBadge: "Ventajas Arquitectónicas",
    moatsTitle: "Por Qué Empresas Serias Eligen Aurex Sobre ERPs Antiguos y Prototipos Frágiles",
    moatsSubtitle:
      "Construido sobre aritmética entera en unidades menores, invariantes de partida doble y cadenas hash SHA-256 inmutables.",
    moat1Tag: "VENTAJA 01 · INVARIANTE CONTABLE",
    moat1Title: "Motor Dual de Partida Doble (Debe === Haber)",
    moat1Desc:
      "Alterna al instante entre Lente de Operador y Lente Contable. Cada venta, descuento, IVA, costo y devolución registra un asiento atómico cuadrado.",
    moat1Cta: "Inspeccionar Libro Mayor",
    moat2Tag: "VENTAJA 02 · AUDITORÍA INMUTABLE",
    moat2Title: "Sello Fiscal Criptográfico SHA-256",
    moat2Desc:
      "Cada asiento encadena su hash SHA-256 con el asiento previo (prevHash → hash) y permite descargar Certificados de Auditoría Fiscal firmados en JSON.",
    moat2Cta: "Verificar Cadena SHA-256",
    moat3Tag: "VENTAJA 03 · COBRO SIN FRICCIÓN",
    moat3Title: "Portal del Cliente con Pago Instantáneo",
    moat3Desc:
      "Enlaces públicos verificados (/p/kasa-pub-inv-1002) con impresión Editorial A4, Suiza Minimal y Ticket Térmico 80mm más aceptación y pago en 1 clic.",
    moat3Cta: "Ver Portal (/p/kasa-pub-inv-1002)",
    moat4Tag: "VENTAJA 04 · COMERCIO GLOBAL NATIVO",
    moat4Title: "4 Idiomas LTR/RTL Nativos + Multi-Moneda Entera",
    moat4Desc:
      "Matemática entera sin errores flotantes en USD, EUR, GBP, AED e IRT con cambio instantáneo EN / FA / AR / ES.",
    moat4Cta: "Probar Caja Rápida (/pos)",
    pricingBadge: "Licencia Open-Core Transparente",
    pricingTitle: "Sé Dueño de tu Infraestructura Financiera — O Déjanos Alojarla",
    pricingSubtitle: "Sin tarifas por cajero. Sin límites artificiales. Exporta tu JSON completo cuando quieras.",
    mostPopular: "Más Popular",
    tier1Name: "Community Open-Core",
    tier1Price: "$0",
    tier1Period: "para siempre · MIT Open-Core en GitHub",
    tier1Desc: "TPV, facturación y contabilidad de partida doble completa para estudios y comercios independientes.",
    tier1Features: [
      "Caja Rápida TPV y OmniBar Natural Ctrl+K",
      "Libro Mayor de Partida Doble con 14 Cuentas",
      "Impresión A4 Editorial, Minimal y Térmica 80mm",
      "Importador CSV de QuickBooks / Square / Zoho",
      "Auto-alojamiento con Docker Compose",
    ],
    tier1Cta: "Desplegar Open-Core Gratis",
    tier2Name: "Pro Auto-Alojado",
    tier2Price: "$199",
    tier2Period: "pago único · licencia vitalicia + updates",
    tier2Desc: "Soberanía comercial total en tu propio VPS o servidor local con $0 de cuota mensual SaaS.",
    tier2Features: [
      "Cajas, Personal y Facturas Mensuales Ilimitadas",
      "Certificados de Auditoría Fiscal SHA-256 (.json)",
      "Portal de Cliente con Marca Propia y Pago Rápido",
      "5 Packs Verticales y Cierres Z Automatizados",
      "Actualizaciones de por Vida y Soporte Comercial",
    ],
    tier2Cta: "Comprar Licencia Pro ($199)",
    tierAgencyName: "Agency Marca Blanca",
    tierAgencyPrice: "$599",
    tierAgencyPeriod: "pago único · licencia multi-espacio ilimitada",
    tierAgencyDesc: "Despliega espacios ilimitados para clientes bajo la marca de tu agencia o consultora.",
    tierAgencyFeatures: [
      "Espacios de Clientes y Cajas Ilimitados",
      "Portal 100% Marca Blanca (Sin Insignia Aurex)",
      "Clave Criptográfica Offline AUREX-AGENCY",
      "Certificados Fiscales SHA-256 para Clientes",
      "Soporte Comercial Prioritario para Agencias",
    ],
    tierAgencyCta: "Comprar Licencia Agency ($599)",
    tier3Name: "Aurex Cloud",
    tier3Price: "$24",
    tier3Period: "/ mes · tarifa plana por empresa",
    tier3Desc: "Infraestructura gestionada cero-ops con copias cifradas automáticas y dominio personalizado.",
    tier3Features: [
      "Todo lo de Pro Auto-Alojado Incluido",
      "Hosting Gestionado Zero-Ops con 99.99% Uptime",
      "Backups Diarios Cifrados Automáticos",
      "Dominio Propio (pay.tumarca.com) y Auto-SSL",
      "Portabilidad Instantánea JSON en 1 Clic",
    ],
    tier3Cta: "Lanzar Cloud ($24/mes)",
    checkoutModalBadge: "Entrega Instantánea vía Polar.sh / Paddle",
    checkoutModalTitle: "Vista Previa de Checkout y Webhook de Licencia",
    checkoutModalSub:
      "Configura NEXT_PUBLIC_CHECKOUT_PRO_URL para redirigir a Polar.sh o Paddle. Tras el pago, /api/webhooks/license entrega una clave HMAC-SHA256 al instante:",
    checkoutStep1: "1. El cliente completa el pago en Polar.sh o Paddle",
    checkoutStep2: "2. El webhook POST /api/webhooks/license firma la clave criptográfica",
    checkoutStep3: "3. Pega AUREX-PRO-... en Ajustes para activar marca blanca al instante",
    checkoutTestBtn: "Ir a /settings y Probar la Activación Pro en Vivo",
    checkoutCloseBtn: "Cerrar",
    deployBadge: "Despliegue Zero-Touch",
    deployTitle: "En Producción en tu Servidor en Menos de 45 Segundos",
    deploySubtitle: "Copia el comando verificado en 1 clic para Docker Compose, Railway, Coolify o Hetzner.",
    copiedToast: "Comando copiado al portapapeles",
    copyCmd: "Copiar",
    copiedCmd: "Copiado",
    footerTagline: "Aurex v1.0 por Kasa — Plataforma Open-Core Internacional de TPV, Facturación y Contabilidad de Partida Doble.",
  },
};

const OMNI_RECIPES = [
  {
    label: "☕ Café POS (-10%)",
    cmd: '+ 3x Flat White = 5.50, 2x Almond Croissant = 4.25 @"Sarah Jenkins" -10% #card',
  },
  {
    label: "🪑 B2B Studio Quote",
    cmd: '+ 2x Oak Studio Desk = 420, 2x Task Lamp = 95 @"Atelier Nord" #quote',
  },
  {
    label: "🔁 Retainer Invoice",
    cmd: "+ 1x Monthly Accounting Retainer = 1250 @Northwind #recurring",
  },
  {
    label: "⚡ Ledger Command",
    cmd: "/accounting",
  },
] as const;

const DEPLOY_TARGETS = [
  {
    id: "docker",
    name: "Docker Compose",
    badge: "Recommended · Any Linux/macOS/Windows VPS",
    command:
      "curl -fsSL https://raw.githubusercontent.com/samanboss44-wq/kasa-os/main/docker-compose.yml -o compose.yml && docker compose up -d",
  },
  {
    id: "railway",
    name: "Railway 1-Click",
    badge: "Managed Container + Persistent Volume",
    command: "npx @railway/cli@latest init --name kasa-os && railway up --detach",
  },
  {
    id: "coolify",
    name: "Coolify Self-Host",
    badge: "Auto-SSL Traefik + Automatic Backups",
    command:
      "coolify resource create --type docker-compose --repo https://github.com/samanboss44-wq/kasa-os --port 3100",
  },
  {
    id: "hetzner",
    name: "Hetzner Cloud (€4/mo)",
    badge: "Dedicated ARM/x86 Sovereign Node",
    command:
      "hcloud server create --name kasa-ledger --type cx22 --image docker-ce && ssh root@kasa-ledger 'docker compose up -d'",
  },
] as const;

function formatUsdWhole(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export default function LaunchPage() {
  const router = useRouter();
  const { locale, setLocale, theme, toggleTheme, setTheme, setLens } = useKasa();
  const copy = LAUNCH_COPY[locale] ?? LAUNCH_COPY.en;

  // 1. Hero Interactive OmniBar State
  const [omniInput, setOmniInput] = useState<string>(OMNI_RECIPES[0].cmd);
  const parsedOmni = useMemo(() => parseOmniCommand(omniInput), [omniInput]);

  // Compute simulated live double-entry preview from parsedOmni
  const simulatedLedger = useMemo(() => {
    if (parsedOmni.intent !== "TRANSACTION" || parsedOmni.items.length === 0) {
      return null;
    }
    const DEFAULT_PRICES = [18.0, 12.5, 24.0, 9.5];
    const gross = parsedOmni.items.reduce((acc, item, idx) => {
      const unit =
        item.unitPriceMajor !== undefined
          ? item.unitPriceMajor
          : DEFAULT_PRICES[idx % DEFAULT_PRICES.length];
      return acc + item.qty * unit;
    }, 0);
    const discount = gross * (parsedOmni.discountPercent / 100);
    const net = Math.max(0, gross - discount);
    const tax = net * 0.1; // 10% illustrative VAT
    const total = net + tax;
    const debitAccount =
      parsedOmni.docType === "QUOTE"
        ? "1100 Quote Pipeline (Memo)"
        : parsedOmni.paymentMethod === "CASH"
        ? "1000 Cash Drawer"
        : "1010 Card / Bank Clearing";
    return {
      gross,
      discount,
      net,
      tax,
      total,
      debitAccount,
    };
  }, [parsedOmni]);

  // 2. Interactive 3-Year ROI Calculator State
  const [registers, setRegisters] = useState<number>(3);
  const [monthlyInvoices, setMonthlyInvoices] = useState<number>(1200);
  const [kasaPlan, setKasaPlan] = useState<"SELF_HOST" | "CLOUD">("SELF_HOST");

  const roiStats = useMemo(() => {
    // Realistic Square Plus + QuickBooks Online pricing curve:
    // 1 register low volume = $95/mo ($3,420 / 3 yrs)
    // 3 registers typical volume = $165/mo ($5,940 / 3 yrs)
    // Scales with extra registers ($35/mo each) and invoice volume tiers
    const extraRegisters = Math.max(0, registers - 1);
    const volumeTierAdd =
      monthlyInvoices > 5000 ? 75 : monthlyInvoices > 2000 ? 35 : 0;
    const legacyMonthly = 95 + extraRegisters * 35 + volumeTierAdd;
    const legacyThreeYear = legacyMonthly * 36;

    const kasaThreeYear = kasaPlan === "SELF_HOST" ? 199 : 24 * 36;
    const kasaMonthlyEquiv = kasaPlan === "SELF_HOST" ? 0 : 24;
    const netSavings = Math.max(0, legacyThreeYear - kasaThreeYear);
    const kasaBarPct = Math.max(
      5,
      Math.min(100, Math.round((kasaThreeYear / legacyThreeYear) * 100))
    );

    return {
      legacyMonthly,
      legacyThreeYear,
      kasaThreeYear,
      kasaMonthlyEquiv,
      netSavings,
      kasaBarPct,
    };
  }, [registers, monthlyInvoices, kasaPlan]);

  // 3. Deploy Command Copy & Checkout Preview Modal State
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [checkoutPreviewTier, setCheckoutPreviewTier] = useState<
    "PRO" | "AGENCY" | "CLOUD" | null
  >(null);

  const handleCheckoutTier = (tier: "PRO" | "AGENCY" | "CLOUD") => {
    setCheckoutPreviewTier(tier);
  };

  const handleCopyCommand = async (id: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedId(id);
      toast.success(copy.copiedToast);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2200);
    } catch {
      toast.info(cmd);
    }
  };

  const handleRunOmniPlayground = () => {
    if (parsedOmni.intent === "THEME" && parsedOmni.theme) {
      if (parsedOmni.theme === "toggle") toggleTheme();
      else setTheme(parsedOmni.theme);
      return;
    }
    if (parsedOmni.intent === "LOCALE" && parsedOmni.locale) {
      setLocale(parsedOmni.locale);
      return;
    }
    if (parsedOmni.intent === "LENS" && parsedOmni.lens) {
      setLens(parsedOmni.lens === "accountant" ? "ACCOUNTANT" : "OPERATOR");
      router.push("/accounting");
      return;
    }
    if (parsedOmni.intent === "NAVIGATE" && parsedOmni.route) {
      router.push(parsedOmni.route);
      return;
    }
    router.push("/pos");
  };

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const kasaTeamLabel =
    locale === "fa"
      ? "محصول تیم کاسا — KasaOS.space"
      : locale === "ar"
      ? "من تطوير فريق Kasa — KasaOS.space"
      : locale === "es"
      ? "Desarrollado por Kasa — KasaOS.space"
      : "By Kasa Team — KasaOS.space";

  const kasaShortLabel =
    locale === "fa"
      ? "تیم کاسا"
      : locale === "ar"
      ? "فريق Kasa"
      : locale === "es"
      ? "por Kasa"
      : "by Kasa";

  return (
    <div className="min-h-screen bg-kasa-canvas text-kasa-fg selection:bg-kasa-accent/20 selection:text-kasa-accent">
      {/* Subtle Ambient Top Grid Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[520px] bg-[radial-gradient(ellipse_75%_50%_at_50%_-10%,rgba(16,185,129,0.16),rgba(99,102,241,0.06),transparent)]"
      />

      {/* Sticky Glassmorphic Launch Header — Mathematically Centered, Zero-Wrap */}
      <header className="sticky top-0 z-30 border-b border-kasa-border bg-kasa-surface/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:grid lg:grid-cols-[1fr_auto_1fr]">
          {/* Start Cluster */}
          <div className="flex shrink-0 items-center gap-2.5 whitespace-nowrap lg:justify-self-start">
            <Link
              href="/launch"
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap leading-none"
            >
              <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-white shadow-sm">
                <span className="text-xs font-bold leading-none tracking-tight">A</span>
                <span className="absolute -top-0.5 -end-0.5 flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-kasa-accent opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-kasa-accent ring-2 ring-kasa-surface" />
                </span>
              </div>
              <span className="whitespace-nowrap text-sm font-bold leading-none tracking-tight text-kasa-fg">
                Aurex
              </span>
              <span
                dir="ltr"
                className="shrink-0 whitespace-nowrap rounded-full border border-kasa-accent/30 bg-kasa-accent-soft px-2 py-0.5 font-mono text-[10px] font-semibold leading-none text-kasa-accent"
              >
                v1.0
              </span>
            </Link>

            <a
              href="https://kasaos.space"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden xl:inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-kasa-border bg-kasa-panel/80 px-2.5 py-1 text-[11px] font-semibold leading-none text-kasa-muted transition hover:border-kasa-accent/45 hover:text-kasa-accent"
            >
              <Sparkles className="h-3 w-3 shrink-0 text-kasa-accent" />
              <span>{kasaShortLabel}</span>
              <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-75" />
            </a>
          </div>

          {/* Center Cluster — Unified Single-Line Pill Dock */}
          <nav className="hidden lg:inline-flex lg:justify-self-center items-center gap-1 rounded-full border border-kasa-border bg-kasa-panel/80 p-1 whitespace-nowrap">
            <a
              href="#moats"
              className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium leading-none text-kasa-muted transition hover:bg-kasa-surface hover:text-kasa-fg"
            >
              {copy.navFeatures}
            </a>
            <a
              href="#roi"
              className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium leading-none text-kasa-muted transition hover:bg-kasa-surface hover:text-kasa-fg"
            >
              {copy.navRoi}
            </a>
            <a
              href="#pricing"
              className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium leading-none text-kasa-muted transition hover:bg-kasa-surface hover:text-kasa-fg"
            >
              {copy.navPricing}
            </a>
            <a
              href="#deploy"
              className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium leading-none text-kasa-muted transition hover:bg-kasa-surface hover:text-kasa-fg"
            >
              {copy.navDeploy}
            </a>
            <Link
              href="/onboarding"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold leading-none text-kasa-accent transition hover:bg-kasa-accent-soft"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>{copy.navMigrate}</span>
            </Link>
          </nav>

          {/* End Cluster */}
          <div className="flex shrink-0 items-center gap-2 whitespace-nowrap lg:justify-self-end">
            <div className="hidden sm:inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border border-kasa-border bg-kasa-panel p-0.5">
              {SUPPORTED_LOCALES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  className={cn(
                    "shrink-0 whitespace-nowrap rounded-md px-2 py-1.5 text-[11px] font-semibold uppercase leading-none tracking-wider transition-all",
                    locale === code
                      ? "bg-kasa-surface text-kasa-fg shadow-sm"
                      : "text-kasa-muted hover:text-kasa-fg"
                  )}
                >
                  {code}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-kasa-border bg-kasa-panel text-kasa-muted transition hover:text-kasa-fg"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <Link
              href="/"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-kasa-accent px-3.5 text-xs font-semibold leading-none text-white shadow-sm transition hover:bg-kasa-accent-hover"
            >
              <span>{copy.openApp}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" />
            </Link>

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-expanded={mobileNavOpen}
              aria-label="Toggle navigation menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-kasa-border bg-kasa-panel text-kasa-muted transition hover:text-kasa-fg lg:hidden"
            >
              {mobileNavOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Mobile / Tablet Navigation Drawer */}
        {mobileNavOpen && (
          <div className="border-t border-kasa-border bg-kasa-surface/95 px-4 py-4 backdrop-blur-xl lg:hidden">
            <div className="mx-auto max-w-7xl space-y-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <a
                  href="#moats"
                  onClick={() => setMobileNavOpen(false)}
                  className="whitespace-nowrap rounded-xl border border-kasa-border bg-kasa-panel/70 px-3 py-2.5 text-xs font-medium text-kasa-fg"
                >
                  {copy.navFeatures}
                </a>
                <a
                  href="#roi"
                  onClick={() => setMobileNavOpen(false)}
                  className="whitespace-nowrap rounded-xl border border-kasa-border bg-kasa-panel/70 px-3 py-2.5 text-xs font-medium text-kasa-fg"
                >
                  {copy.navRoi}
                </a>
                <a
                  href="#pricing"
                  onClick={() => setMobileNavOpen(false)}
                  className="whitespace-nowrap rounded-xl border border-kasa-border bg-kasa-panel/70 px-3 py-2.5 text-xs font-medium text-kasa-fg"
                >
                  {copy.navPricing}
                </a>
                <a
                  href="#deploy"
                  onClick={() => setMobileNavOpen(false)}
                  className="whitespace-nowrap rounded-xl border border-kasa-border bg-kasa-panel/70 px-3 py-2.5 text-xs font-medium text-kasa-fg"
                >
                  {copy.navDeploy}
                </a>
                <Link
                  href="/onboarding"
                  onClick={() => setMobileNavOpen(false)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-kasa-accent/35 bg-kasa-accent-soft px-3 py-2.5 text-xs font-semibold text-kasa-accent"
                >
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>{copy.navMigrate}</span>
                </Link>
                <a
                  href="https://kasaos.space"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileNavOpen(false)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-kasa-border bg-kasa-panel px-3 py-2.5 text-xs font-semibold text-kasa-fg"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-kasa-accent" />
                  <span>{kasaShortLabel}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                </a>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 sm:hidden">
                <div className="inline-flex items-center rounded-lg border border-kasa-border bg-kasa-panel p-0.5">
                  {SUPPORTED_LOCALES.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLocale(code)}
                      className={cn(
                        "whitespace-nowrap rounded-md px-2.5 py-1.5 text-[11px] font-semibold uppercase leading-none",
                        locale === code
                          ? "bg-kasa-surface text-kasa-fg shadow-sm"
                          : "text-kasa-muted hover:text-kasa-fg"
                      )}
                    >
                      {code}
                    </button>
                  ))}
                </div>
                <a
                  href="https://kasaos.space"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-kasa-accent whitespace-nowrap"
                >
                  KasaOS.space ↗
                </a>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10 mx-auto max-w-6xl space-y-24 px-4 py-12 sm:px-6 sm:py-16">
        {/* ==================== 1. HERO + LIVE CTRL+K OMNIBAR WIDGET ==================== */}
        <section className="space-y-10">
          <div className="mx-auto max-w-4xl space-y-6 text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-kasa-accent/30 bg-kasa-accent-soft px-3.5 py-1.5 text-xs font-semibold text-kasa-accent">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.heroBadge}</span>
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-kasa-fg sm:text-6xl sm:leading-[1.08]">
              <span className="block">{copy.heroTitleA}</span>
              <span className="bg-gradient-to-r from-emerald-500 via-teal-400 to-indigo-500 bg-clip-text text-transparent">
                {copy.heroTitleB}
              </span>
            </h1>

            <p className="mx-auto max-w-2xl text-base leading-relaxed text-kasa-muted sm:text-lg">
              {copy.heroSubtitle}
            </p>

            {/* Hero Primary CTAs */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-xl bg-kasa-accent px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_-6px_rgba(16,185,129,0.5)] transition hover:bg-kasa-accent-hover"
              >
                <Zap className="h-4 w-4" />
                <span>{copy.ctaLaunchApp}</span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </Link>

              <button
                type="button"
                onClick={() => {
                  void handleCopyCommand("hero-docker", "docker compose up -d");
                  document
                    .getElementById("deploy")
                    ?.scrollIntoView({ behavior: "smooth" });
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-kasa-border-strong bg-kasa-surface px-5 py-3 font-mono text-xs sm:text-sm font-semibold text-kasa-fg shadow-kasa-card transition hover:border-kasa-accent"
              >
                <Terminal className="h-4 w-4 text-kasa-accent" />
                <span>{copy.ctaSelfHost}</span>
              </button>

              <Link
                href="/onboarding"
                className="inline-flex items-center gap-1.5 rounded-xl border border-kasa-border bg-kasa-panel px-4 py-3 text-xs sm:text-sm font-semibold text-kasa-muted transition hover:border-kasa-ledger hover:text-kasa-fg"
              >
                <ShieldCheck className="h-4 w-4 text-kasa-ledger" />
                <span>{copy.ctaOnboarding}</span>
              </Link>
            </div>
          </div>

          {/* LIVE INTERACTIVE CTRL+K OMNIBAR TRY-IT WIDGET */}
          <div className="mx-auto max-w-4xl rounded-2xl border border-kasa-accent/35 bg-kasa-surface p-4 sm:p-6 shadow-kasa-omnibar">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-kasa-border">
              <div className="flex items-center gap-2 text-start">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-kasa-accent-soft text-kasa-accent">
                  <Command className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-bold text-kasa-fg">
                    {copy.omniHeader}
                  </div>
                  <div className="text-[11px] text-kasa-muted">{copy.omniSub}</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-kasa-subtle">
                  {copy.omniIntentLabel}:
                </span>
                <span className="rounded-md border border-kasa-accent/30 bg-kasa-accent-soft px-2 py-0.5 font-mono text-[11px] font-bold text-kasa-accent">
                  {parsedOmni.intent}
                </span>
              </div>
            </div>

            {/* Live Input Box */}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <input
                  type="text"
                  dir="ltr"
                  value={omniInput}
                  onChange={(e) => setOmniInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleRunOmniPlayground();
                    }
                  }}
                  placeholder="+ 3x Espresso = 4.50, 1x Croissant = 4.00 @Sarah -10% #card"
                  aria-label={copy.omniHeader}
                  className="w-full rounded-xl border border-kasa-border-strong bg-kasa-panel/70 px-3.5 py-3 font-mono text-xs sm:text-sm text-kasa-fg focus:border-kasa-accent focus:bg-kasa-surface focus:outline-none focus:ring-2 focus:ring-kasa-accent/25"
                />
              </div>
              <button
                type="button"
                onClick={handleRunOmniPlayground}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-zinc-950 dark:bg-white px-4 py-3 text-xs font-semibold text-white dark:text-zinc-950 transition hover:opacity-90"
              >
                <span>{copy.omniRunBtn}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
            </div>

            {/* Clickable Preset Chips */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-kasa-subtle me-1">
                {copy.omniTryLabel}
              </span>
              {OMNI_RECIPES.map((recipe) => (
                <button
                  key={recipe.label}
                  type="button"
                  onClick={() => setOmniInput(recipe.cmd)}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 text-[11px] font-medium transition",
                    omniInput === recipe.cmd
                      ? "border-kasa-accent bg-kasa-accent-soft text-kasa-accent"
                      : "border-kasa-border bg-kasa-panel text-kasa-muted hover:border-kasa-border-strong hover:text-kasa-fg"
                  )}
                >
                  {recipe.label}
                </button>
              ))}
            </div>

            {/* Dual-Pane Live Parse Output: Operator AST + Accountant Double-Entry */}
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {/* Left: Parsed Transaction AST */}
              <div className="rounded-xl border border-kasa-border bg-kasa-panel/50 p-3.5 text-start">
                <div className="flex items-center justify-between border-b border-kasa-border pb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-kasa-subtle">
                    {copy.omniParsedTitle}
                  </span>
                  <span className="rounded bg-kasa-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-kasa-fg border border-kasa-border">
                    {parsedOmni.docType}
                    {parsedOmni.paymentMethod ? ` · ${parsedOmni.paymentMethod}` : ""}
                  </span>
                </div>

                {parsedOmni.intent === "TRANSACTION" && parsedOmni.items.length > 0 ? (
                  <div className="mt-2.5 space-y-2 text-xs">
                    <div className="space-y-1.5">
                      {parsedOmni.items.map((item, idx) => (
                        <div
                          key={`${item.query}-${idx}`}
                          className="flex items-center justify-between rounded-lg bg-kasa-surface px-2.5 py-1.5 border border-kasa-border"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="rounded bg-kasa-accent-soft px-1.5 py-0.5 font-mono text-[11px] font-bold text-kasa-accent tabular-nums">
                              {item.qty}×
                            </span>
                            <span className="truncate font-medium text-kasa-fg">
                              {item.query}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-kasa-muted tabular-nums">
                            {item.unitPriceMajor !== undefined
                              ? `$${item.unitPriceMajor.toFixed(2)}`
                              : "auto"}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-kasa-muted">
                      <span>
                        {copy.omniCustomer}:{" "}
                        <strong className="text-kasa-fg">
                          {parsedOmni.customerQuery || copy.omniWalkIn}
                        </strong>
                      </span>
                      {parsedOmni.discountPercent > 0 && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono font-semibold text-amber-600 dark:text-amber-400">
                          {copy.omniDiscount}: -{parsedOmni.discountPercent}%
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 space-y-1.5 text-xs text-kasa-muted">
                    {parsedOmni.intent === "NAVIGATE" && (
                      <div className="font-mono text-kasa-accent">
                        → Navigate to route: <strong>{parsedOmni.route}</strong>
                      </div>
                    )}
                    {parsedOmni.intent === "LOCALE" && (
                      <div className="font-mono text-kasa-accent">
                        → Switch active locale: <strong>{parsedOmni.locale?.toUpperCase()}</strong>
                      </div>
                    )}
                    {parsedOmni.intent === "THEME" && (
                      <div className="font-mono text-kasa-accent">
                        → Switch UI surface theme: <strong>{parsedOmni.theme}</strong>
                      </div>
                    )}
                    {(parsedOmni.intent === "EMPTY" || parsedOmni.intent === "SEARCH") && (
                      <p>{copy.omniItemsEmpty}</p>
                    )}
                  </div>
                )}
              </div>

              {/* Right: Live Double-Entry Journal Preview */}
              <div className="rounded-xl border border-kasa-ledger/30 bg-kasa-ledger-soft/40 p-3.5 text-start">
                <div className="flex items-center justify-between border-b border-kasa-ledger/20 pb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-kasa-ledger">
                    {copy.omniJournalTitle}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-kasa-accent-soft px-2 py-0.5 text-[10px] font-bold text-kasa-accent">
                    <CheckCircle2 className="h-3 w-3" />
                    {copy.omniBalancedBadge}
                  </span>
                </div>

                {simulatedLedger ? (
                  <div className="mt-2.5 space-y-1.5 font-mono text-[11px] tabular-nums">
                    <div className="flex items-center justify-between rounded bg-kasa-surface/90 px-2.5 py-1.5 border border-kasa-border">
                      <span className="text-kasa-fg">
                        <strong className="text-kasa-accent">DR</strong>{" "}
                        {simulatedLedger.debitAccount}
                      </span>
                      <span className="font-bold text-kasa-fg">
                        ${simulatedLedger.total.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded bg-kasa-surface/90 px-2.5 py-1.5 border border-kasa-border ps-6">
                      <span className="text-kasa-muted">
                        <strong className="text-kasa-ledger">CR</strong> 4000 Sales
                        Revenue
                      </span>
                      <span className="text-kasa-fg">
                        ${simulatedLedger.net.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded bg-kasa-surface/90 px-2.5 py-1.5 border border-kasa-border ps-6">
                      <span className="text-kasa-muted">
                        <strong className="text-kasa-ledger">CR</strong> 2100 Tax
                        Payable (10%)
                      </span>
                      <span className="text-kasa-fg">
                        ${simulatedLedger.tax.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1 text-[10px] text-kasa-subtle">
                      <span>SHA-256 Chain Ready</span>
                      <span>
                        Σ Dr ${simulatedLedger.total.toFixed(2)} === Σ Cr $
                        {simulatedLedger.total.toFixed(2)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 text-xs text-kasa-muted">
                    {copy.omniItemsEmpty}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 2. INTERACTIVE 3-YEAR ROI & SAAS TAX CALCULATOR ==================== */}
        <section id="roi" className="scroll-mt-20 space-y-8">
          <div className="mx-auto max-w-3xl space-y-3 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-kasa-border bg-kasa-panel px-3 py-1 text-xs font-semibold text-kasa-accent">
              {copy.roiBadge}
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-kasa-fg sm:text-4xl">
              {copy.roiTitle}
            </h2>
            <p className="text-sm text-kasa-muted sm:text-base">
              {copy.roiSubtitle}
            </p>
          </div>

          <div className="kasa-card grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-12">
            {/* Sliders & Plan Toggle */}
            <div className="space-y-6 text-start lg:col-span-6">
              <div className="inline-flex w-full rounded-xl border border-kasa-border bg-kasa-panel p-1">
                <button
                  type="button"
                  onClick={() => setKasaPlan("SELF_HOST")}
                  className={cn(
                    "flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition",
                    kasaPlan === "SELF_HOST"
                      ? "bg-kasa-surface text-kasa-fg shadow-sm ring-1 ring-kasa-accent/40"
                      : "text-kasa-muted hover:text-kasa-fg"
                  )}
                >
                  {copy.roiCompareSelfHost}
                </button>
                <button
                  type="button"
                  onClick={() => setKasaPlan("CLOUD")}
                  className={cn(
                    "flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition",
                    kasaPlan === "CLOUD"
                      ? "bg-kasa-surface text-kasa-fg shadow-sm ring-1 ring-kasa-ledger/40"
                      : "text-kasa-muted hover:text-kasa-fg"
                  )}
                >
                  {copy.roiCompareCloud}
                </button>
              </div>

              {/* Slider 1: Registers / Staff */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <label htmlFor="roi-registers" className="text-kasa-fg">
                    {copy.roiRegistersLabel}
                  </label>
                  <span className="rounded-md border border-kasa-border bg-kasa-panel px-2.5 py-1 font-mono text-sm font-bold text-kasa-accent tabular-nums">
                    {registers}
                  </span>
                </div>
                <input
                  id="roi-registers"
                  type="range"
                  min={1}
                  max={15}
                  step={1}
                  value={registers}
                  onChange={(e) => setRegisters(Number.parseInt(e.target.value, 10))}
                  className="h-2 w-full cursor-pointer accent-emerald-500"
                />
                <div className="flex justify-between text-[11px] text-kasa-subtle tabular-nums">
                  <span>1</span>
                  <span>5</span>
                  <span>10</span>
                  <span>15+</span>
                </div>
              </div>

              {/* Slider 2: Monthly Invoices */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <label htmlFor="roi-invoices" className="text-kasa-fg">
                    {copy.roiInvoicesLabel}
                  </label>
                  <span className="rounded-md border border-kasa-border bg-kasa-panel px-2.5 py-1 font-mono text-sm font-bold text-kasa-accent tabular-nums">
                    {monthlyInvoices.toLocaleString("en-US")}
                  </span>
                </div>
                <input
                  id="roi-invoices"
                  type="range"
                  min={200}
                  max={10000}
                  step={200}
                  value={monthlyInvoices}
                  onChange={(e) =>
                    setMonthlyInvoices(Number.parseInt(e.target.value, 10))
                  }
                  className="h-2 w-full cursor-pointer accent-emerald-500"
                />
                <div className="flex justify-between text-[11px] text-kasa-subtle tabular-nums">
                  <span>200</span>
                  <span>2,500</span>
                  <span>5,000</span>
                  <span>10,000+</span>
                </div>
              </div>
            </div>

            {/* Live Cost Bars & 3-Year Savings Callout */}
            <div className="flex flex-col justify-between space-y-5 text-start lg:col-span-6">
              <div className="space-y-4">
                {/* Legacy Bar */}
                <div className="rounded-xl border border-kasa-border bg-kasa-panel/70 p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-kasa-fg">
                        {copy.roiLegacyLabel}
                      </div>
                      <div className="text-[11px] text-kasa-subtle">
                        {copy.roiLegacyDesc}
                      </div>
                    </div>
                    <div className="text-end tabular-nums">
                      <div className="font-mono text-base font-bold text-rose-500">
                        {formatUsdWhole(roiStats.legacyThreeYear)}
                      </div>
                      <div className="text-[11px] text-kasa-muted">
                        {formatUsdWhole(roiStats.legacyMonthly)}
                        {copy.roiPerMonth} · {copy.roiThreeYearTotal}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-rose-500/15">
                    <div className="h-full w-full rounded-full bg-rose-500" />
                  </div>
                </div>

                {/* Aurex Bar */}
                <div className="rounded-xl border border-kasa-accent/40 bg-kasa-accent-soft/40 p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-kasa-fg">
                        {kasaPlan === "SELF_HOST"
                          ? copy.roiKasaSelfLabel
                          : copy.roiKasaCloudLabel}
                      </div>
                      <div className="text-[11px] text-kasa-muted">
                        {kasaPlan === "SELF_HOST"
                          ? `$199 ${copy.roiOneTime} ($0${copy.roiPerMonth})`
                          : `$24${copy.roiPerMonth} · ${copy.roiThreeYearTotal}`}
                      </div>
                    </div>
                    <div className="text-end tabular-nums">
                      <div className="font-mono text-base font-bold text-kasa-accent">
                        {formatUsdWhole(roiStats.kasaThreeYear)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-kasa-border">
                    <div
                      className="h-full rounded-full bg-kasa-accent transition-all duration-300"
                      style={{ width: `${roiStats.kasaBarPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Net Savings Highlight */}
              <div className="rounded-2xl border border-kasa-accent/50 bg-gradient-to-br from-emerald-500/15 via-kasa-surface to-indigo-500/10 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-kasa-accent">
                      {copy.roiSavingsLabel}
                    </div>
                    <div className="mt-1 text-xs text-kasa-muted">
                      {copy.roiSavingsSub}
                    </div>
                  </div>
                  <div className="font-mono text-3xl sm:text-4xl font-extrabold tracking-tight text-kasa-accent tabular-nums">
                    +{formatUsdWhole(roiStats.netSavings)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 3. THE 4 UNFAIR MOATS GRID ==================== */}
        <section id="moats" className="scroll-mt-20 space-y-8">
          <div className="mx-auto max-w-3xl space-y-3 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-kasa-border bg-kasa-panel px-3 py-1 text-xs font-semibold text-kasa-ledger">
              {copy.moatsBadge}
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-kasa-fg sm:text-4xl">
              {copy.moatsTitle}
            </h2>
            <p className="text-sm text-kasa-muted sm:text-base">
              {copy.moatsSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Moat 1 */}
            <div className="kasa-card group flex flex-col justify-between p-6 text-start transition hover:border-kasa-accent/50">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold tracking-wider text-kasa-accent">
                    {copy.moat1Tag}
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-kasa-accent-soft text-kasa-accent">
                    <Scale className="h-4 w-4" />
                  </span>
                </div>
                <h3 className="text-lg font-bold text-kasa-fg">
                  {copy.moat1Title}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-kasa-muted">
                  {copy.moat1Desc}
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-kasa-border flex items-center justify-between">
                <span className="font-mono text-[11px] text-kasa-subtle">
                  Σ Debits === Σ Credits · Assets === L + E
                </span>
                <Link
                  href="/accounting"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-kasa-accent hover:underline"
                >
                  <span>{copy.moat1Cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </Link>
              </div>
            </div>

            {/* Moat 2 */}
            <div className="kasa-card group flex flex-col justify-between p-6 text-start transition hover:border-kasa-ledger/50">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold tracking-wider text-kasa-ledger">
                    {copy.moat2Tag}
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-kasa-ledger-soft text-kasa-ledger">
                    <Lock className="h-4 w-4" />
                  </span>
                </div>
                <h3 className="text-lg font-bold text-kasa-fg">
                  {copy.moat2Title}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-kasa-muted">
                  {copy.moat2Desc}
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-kasa-border flex items-center justify-between">
                <span className="font-mono text-[11px] text-kasa-subtle">
                  prevHash → SHA-256(entry)
                </span>
                <Link
                  href="/onboarding"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-kasa-ledger hover:underline"
                >
                  <span>{copy.moat2Cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </Link>
              </div>
            </div>

            {/* Moat 3 */}
            <div className="kasa-card group flex flex-col justify-between p-6 text-start transition hover:border-kasa-accent/50">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold tracking-wider text-kasa-accent">
                    {copy.moat3Tag}
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-kasa-accent-soft text-kasa-accent">
                    <ExternalLink className="h-4 w-4" />
                  </span>
                </div>
                <h3 className="text-lg font-bold text-kasa-fg">
                  {copy.moat3Title}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-kasa-muted">
                  {copy.moat3Desc}
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-kasa-border flex items-center justify-between">
                <span className="font-mono text-[11px] text-kasa-subtle">
                  Editorial · Minimal · 80mm Thermal
                </span>
                <Link
                  href="/p/kasa-pub-inv-1002"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-kasa-accent hover:underline"
                >
                  <span>{copy.moat3Cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </Link>
              </div>
            </div>

            {/* Moat 4 */}
            <div className="kasa-card group flex flex-col justify-between p-6 text-start transition hover:border-kasa-ledger/50">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold tracking-wider text-kasa-ledger">
                    {copy.moat4Tag}
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-kasa-ledger-soft text-kasa-ledger">
                    <Globe className="h-4 w-4" />
                  </span>
                </div>
                <h3 className="text-lg font-bold text-kasa-fg">
                  {copy.moat4Title}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-kasa-muted">
                  {copy.moat4Desc}
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-kasa-border flex items-center justify-between">
                <span className="font-mono text-[11px] text-kasa-subtle">
                  EN · FA · AR · ES · USD/EUR/GBP/AED/IRT
                </span>
                <Link
                  href="/pos"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-kasa-ledger hover:underline"
                >
                  <span>{copy.moat4Cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 4. 3-TIER TRANSPARENT PRICING ==================== */}
        <section id="pricing" className="scroll-mt-20 space-y-8">
          <div className="mx-auto max-w-3xl space-y-3 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-kasa-border bg-kasa-panel px-3 py-1 text-xs font-semibold text-kasa-accent">
              {copy.pricingBadge}
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-kasa-fg sm:text-4xl">
              {copy.pricingTitle}
            </h2>
            <p className="text-sm text-kasa-muted sm:text-base">
              {copy.pricingSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
            {/* Tier 1: Community Open-Core ($0) */}
            <div className="kasa-card flex flex-col justify-between p-6 text-start">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-kasa-fg">
                    {copy.tier1Name}
                  </span>
                  <Layers className="h-4 w-4 text-kasa-subtle" />
                </div>
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-4xl font-extrabold text-kasa-fg tabular-nums">
                      {copy.tier1Price}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-medium text-kasa-subtle">
                    {copy.tier1Period}
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-kasa-muted">
                  {copy.tier1Desc}
                </p>
                <ul className="space-y-2.5 border-t border-kasa-border pt-4 text-xs text-kasa-fg">
                  {copy.tier1Features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-kasa-accent" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-6">
                <a
                  href="#deploy"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-kasa-border-strong bg-kasa-panel px-4 py-2.5 text-xs font-semibold text-kasa-fg transition hover:border-kasa-accent"
                >
                  <Terminal className="h-3.5 w-3.5 text-kasa-accent" />
                  <span>{copy.tier1Cta}</span>
                </a>
              </div>
            </div>

            {/* Tier 2: Pro Self-Hosted ($199 once — Most Popular) */}
            <div className="relative flex flex-col justify-between rounded-2xl border-2 border-kasa-accent bg-kasa-surface p-6 text-start shadow-kasa-elevated">
              <div className="absolute -top-3 start-6 rounded-full bg-kasa-accent px-3 py-0.5 text-[11px] font-bold text-white shadow-sm">
                {copy.mostPopular}
              </div>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-kasa-fg">
                    {copy.tier2Name}
                  </span>
                  <Server className="h-4 w-4 text-kasa-accent" />
                </div>
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-4xl font-extrabold text-kasa-accent tabular-nums">
                      {copy.tier2Price}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-kasa-accent">
                    {copy.tier2Period}
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-kasa-muted">
                  {copy.tier2Desc}
                </p>
                <ul className="space-y-2.5 border-t border-kasa-border pt-4 text-xs text-kasa-fg">
                  {copy.tier2Features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-kasa-accent" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => handleCheckoutTier("PRO")}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-kasa-accent px-4 py-3 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover"
                >
                  <Rocket className="h-3.5 w-3.5" />
                  <span>{copy.tier2Cta}</span>
                </button>
              </div>
            </div>

            {/* Tier 3: Agency Multi-Workspace ($599 once) */}
            <div className="kasa-card flex flex-col justify-between p-6 text-start border-amber-500/35">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-kasa-fg">
                    {copy.tierAgencyName}
                  </span>
                  <Building2 className="h-4 w-4 text-amber-500" />
                </div>
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-4xl font-extrabold text-kasa-fg tabular-nums">
                      {copy.tierAgencyPrice}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                    {copy.tierAgencyPeriod}
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-kasa-muted">
                  {copy.tierAgencyDesc}
                </p>
                <ul className="space-y-2.5 border-t border-kasa-border pt-4 text-xs text-kasa-fg">
                  {copy.tierAgencyFeatures.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => handleCheckoutTier("AGENCY")}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-500/45 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300 transition hover:bg-amber-500 hover:text-zinc-950"
                >
                  <Crown className="h-3.5 w-3.5" />
                  <span>{copy.tierAgencyCta}</span>
                </button>
              </div>
            </div>

            {/* Tier 4: Aurex Cloud ($24 / month) */}
            <div className="kasa-card flex flex-col justify-between p-6 text-start">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-kasa-fg">
                    {copy.tier3Name}
                  </span>
                  <Cloud className="h-4 w-4 text-kasa-ledger" />
                </div>
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-4xl font-extrabold text-kasa-fg tabular-nums">
                      {copy.tier3Price}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-medium text-kasa-ledger">
                    {copy.tier3Period}
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-kasa-muted">
                  {copy.tier3Desc}
                </p>
                <ul className="space-y-2.5 border-t border-kasa-border pt-4 text-xs text-kasa-fg">
                  {copy.tier3Features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-kasa-ledger" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => handleCheckoutTier("CLOUD")}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-kasa-ledger/40 bg-kasa-ledger-soft px-4 py-2.5 text-xs font-semibold text-kasa-ledger transition hover:bg-kasa-ledger hover:text-white"
                >
                  <Cloud className="h-3.5 w-3.5" />
                  <span>{copy.tier3Cta}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 5. ZERO-TOUCH 1-CLICK DEPLOY STRIP ==================== */}
        <section id="deploy" className="scroll-mt-20 space-y-6">
          <div className="mx-auto max-w-3xl space-y-2 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-kasa-border bg-kasa-panel px-3 py-1 text-xs font-semibold text-kasa-accent">
              {copy.deployBadge}
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-kasa-fg sm:text-3xl">
              {copy.deployTitle}
            </h2>
            <p className="text-xs sm:text-sm text-kasa-muted">
              {copy.deploySubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {DEPLOY_TARGETS.map((target) => {
              const isCopied = copiedId === target.id;
              return (
                <div
                  key={target.id}
                  className="kasa-card flex flex-col justify-between gap-3 p-4 text-start"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-kasa-fg">
                        {target.name}
                      </div>
                      <div className="text-[11px] text-kasa-subtle">
                        {target.badge}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyCommand(target.id, target.command)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition",
                        isCopied
                          ? "border-kasa-accent bg-kasa-accent-soft text-kasa-accent"
                          : "border-kasa-border bg-kasa-panel text-kasa-muted hover:border-kasa-accent hover:text-kasa-fg"
                      )}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>{copy.copiedCmd}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>{copy.copyCmd}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre
                    dir="ltr"
                    className="overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 font-mono text-[11px] text-emerald-400"
                  >
                    <code>$ {target.command}</code>
                  </pre>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Unified Multi-Rail Checkout Modal */}
      <CheckoutModal
        tier={checkoutPreviewTier}
        onClose={() => setCheckoutPreviewTier(null)}
      />

      {/* Clean Footer */}
      <footer className="border-t border-kasa-border bg-kasa-surface/60 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-kasa-muted sm:flex-row sm:px-6">
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <p>{copy.footerTagline}</p>
            <a
              href="https://kasaos.space"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-kasa-accent/30 bg-kasa-accent-soft px-3 py-1 text-[11px] font-semibold text-kasa-accent transition hover:border-kasa-accent"
            >
              <Sparkles className="h-3 w-3" />
              <span>{kasaTeamLabel}</span>
              <ExternalLink className="h-3 w-3 opacity-80" />
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-medium">
            <Link
              href="/compare"
              className="text-kasa-accent hover:text-kasa-fg"
            >
              {locale === "fa"
                ? "مقایسه‌ها و راهنمای مهاجرت (/compare)"
                : locale === "ar"
                ? "المقارنات وأدلة الترحيل (/compare)"
                : locale === "es"
                ? "Comparativas y Guías de Migración (/compare)"
                : "Comparisons & Migration Guides (/compare)"}
            </Link>
            <Link href="/" className="hover:text-kasa-fg">
              Overview (/)
            </Link>
            <Link href="/pos" className="hover:text-kasa-fg">
              Flow Register (/pos)
            </Link>
            <Link href="/onboarding" className="hover:text-kasa-fg">
              Migration & Fiscal Seal (/onboarding)
            </Link>
            <Link href="/p/kasa-pub-inv-1002" className="hover:text-kasa-fg">
              Client Portal (/p/kasa-pub-inv-1002)
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
