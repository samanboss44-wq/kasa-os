import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, ExternalLink, FileSpreadsheet, HelpCircle, Rocket, ShieldCheck, Sparkles, XCircle } from "lucide-react";
import { COMPARE_BASE_URL, COMPARE_ENTRIES, getCompareEntryBySlug } from "@/lib/compare-data";

interface CompareDetailProps {
  params: Promise<{ slug: string }>;
}

const UI_LABELS = {
  en: {
    allGuides: "All Comparison Guides",
    featureCol: "Capability & Architecture",
    aurexCol: "Aurex v1.0 (by Kasa)",
    tcoTitle: "3-Year Total Cost & 60-Second Migration",
    competitor3Yr: "Competitor 3-Year Rent",
    aurexCostLabel: "Aurex MIT / Pro Lifetime",
    aurexCostValue: "$0 MIT · $199 Lifetime",
    faqHeading: "Frequently Asked Migration & Technical Questions",
    ctaSandbox: "Try Live Sandbox (Zero Signup)",
    ctaCsv: "Test 1-Click CSV Migrator",
    ctaDocker: "Deploy Free on Docker (GitHub)",
    studioCredit: "By Kasa Team — KasaOS.space",
    moreGuides: "Explore Other Benchmarks & Regional Guides",
  },
  ar: {
    allGuides: "جميع أدلة المقارنة والترحيل",
    featureCol: "الميزة والمعمارية المحاسبية",
    aurexCol: "أوركس — Aurex v1.0",
    tcoTitle: "توفير 3 سنوات والترحيل الفوري خلال 60 ثانية",
    competitor3Yr: "تكلفة المنافس خلال 3 سنوات",
    aurexCostLabel: "ترخيص Aurex مفتوح المصدر / مدى الحياة",
    aurexCostValue: "0$ MIT · 199$ مدى الحياة",
    faqHeading: "الأسئلة الشائعة حول الترحيل والضرائب والتشغيل",
    ctaSandbox: "جرّب النسخة الحية مجاناً (دون تسجيل)",
    ctaCsv: "اختبر أداة استيراد CSV بنقرة واحدة",
    ctaDocker: "تنصيب مجاني عبر Docker (GitHub)",
    studioCredit: "من تطوير فريق Kasa — KasaOS.space",
    moreGuides: "مقارنات وأدلة أخرى",
  },
  fa: {
    allGuides: "همهٔ مقایسه‌ها و راهنماهای مهاجرت",
    featureCol: "قابلیت و معماری مالی",
    aurexCol: "آئورکس — Aurex v1.0",
    tcoTitle: "صرفه‌جویی ۳ساله و مهاجرت ۶۰ثانیه‌ای با CSV",
    competitor3Yr: "هزینهٔ ۳سالهٔ نرم‌افزار رقیب",
    aurexCostLabel: "آئورکس (هستهٔ آزاد MIT / لایسنس دائمی)",
    aurexCostValue: "۰ دلار MIT · ۱۹۹ دلار دائمی",
    faqHeading: "پرسش‌های متداول فنی، مالی و مهاجرت داده",
    ctaSandbox: "ورود به نسخهٔ زندهٔ دمو (بدون ثبت‌نام)",
    ctaCsv: "تست مهاجرت ۱کلیکی فایل CSV",
    ctaDocker: "نصب رایگان با Docker (گیت‌هاب)",
    studioCredit: "محصول تیم کاسا — KasaOS.space",
    moreGuides: "سایر راهنماهای مقایسه و جایگزینی",
  },
} as const;

export function generateStaticParams() {
  return COMPARE_ENTRIES.map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({ params }: CompareDetailProps): Promise<Metadata> {
  const { slug } = await params;
  const entry = getCompareEntryBySlug(slug);
  if (!entry) return { title: "Comparison Not Found — Aurex" };
  const canonicalUrl = `${COMPARE_BASE_URL}/compare/${entry.slug}`;
  return {
    title: entry.seoTitle,
    description: entry.seoDescription,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: entry.seoTitle,
      description: entry.seoDescription,
      url: canonicalUrl,
      siteName: "Aurex by Kasa",
      type: "article",
    },
  };
}

export default async function CompareDetailPage({ params }: CompareDetailProps) {
  const { slug } = await params;
  const entry = getCompareEntryBySlug(slug);
  if (!entry) notFound();

  const labels = UI_LABELS[entry.lang];
  const canonicalUrl = `${COMPARE_BASE_URL}/compare/${entry.slug}`;
  const otherEntries = COMPARE_ENTRIES.filter((e) => e.slug !== entry.slug);

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "Aurex",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Docker, Linux, Windows, macOS, Web",
        url: `${COMPARE_BASE_URL}/launch`,
        description: entry.seoDescription,
        author: { "@type": "Organization", name: "Kasa", url: "https://kasaos.space" },
        offers: [
          { "@type": "Offer", name: "Aurex Community (MIT Open-Core)", price: "0", priceCurrency: "USD" },
          { "@type": "Offer", name: "Aurex Pro Lifetime White-Label", price: "199", priceCurrency: "USD" },
        ],
      },
      {
        "@type": "FAQPage",
        url: canonicalUrl,
        mainEntity: entry.faqs.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
      },
    ],
  };

  return (
    <div dir={entry.dir} lang={entry.lang} className="min-h-screen bg-zinc-950 text-zinc-100 selection:bg-emerald-500/30">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />

      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-14 space-y-10">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 pb-4">
          <Link href="/compare" className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-xs font-semibold leading-none text-zinc-300 transition hover:text-emerald-400">
            <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" />
            <span>{labels.allGuides}</span>
          </Link>
          <a href="https://kasaos.space" target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold leading-none text-emerald-300 transition hover:border-emerald-400">
            <Sparkles className="h-3 w-3 shrink-0" />
            <span>{labels.studioCredit}</span>
            <ExternalLink className="h-3 w-3 shrink-0 opacity-80" />
          </a>
        </div>

        <header className="space-y-4 text-start">
          <div className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold leading-none text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>{entry.badge}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">{entry.headline}</h1>
          <p className="max-w-3xl text-sm leading-relaxed text-zinc-400 sm:text-base">{entry.subheadline}</p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link href="/launch" className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold leading-none text-zinc-950 transition hover:bg-emerald-400">
              <Rocket className="h-3.5 w-3.5 shrink-0" />
              <span>{labels.ctaSandbox}</span>
            </Link>
            <Link href="/onboarding" className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-4 py-2.5 text-xs font-semibold leading-none text-indigo-200 transition hover:bg-indigo-500/25">
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
              <span>{labels.ctaCsv}</span>
            </Link>
            <a href="https://github.com/samanboss44-wq/kasa-os" target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-semibold leading-none text-zinc-200 transition hover:border-zinc-500">
              <span>{labels.ctaDocker}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>
          </div>
        </header>

        <section className="grid grid-cols-1 gap-4 rounded-2xl border border-emerald-500/30 bg-zinc-900/80 p-5 sm:grid-cols-3 sm:items-center">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-start">
            <div className="text-[11px] font-medium text-zinc-400">{labels.competitor3Yr}</div>
            <div dir="ltr" className="mt-1 font-mono text-lg font-bold text-rose-400 line-through">{entry.threeYearCompetitorCost}</div>
          </div>
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-start">
            <div className="text-[11px] font-medium text-emerald-300">{labels.aurexCostLabel}</div>
            <div className="mt-1 font-mono text-lg font-bold text-emerald-400">{labels.aurexCostValue}</div>
          </div>
          <div className="space-y-1 text-start text-xs text-zinc-300">
            <div className="font-bold text-white">{labels.tcoTitle}</div>
            <p className="leading-relaxed text-zinc-400">{entry.migrationNote}</p>
          </div>
        </section>

        <section className="overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-900/60">
          <table className="w-full min-w-[640px] border-collapse text-start text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-zinc-800 bg-zinc-900/90">
                <th className="py-3.5 ps-5 pe-4 text-start font-semibold text-zinc-300">{labels.featureCol}</th>
                <th className="py-3.5 px-4 text-start font-semibold text-zinc-400">{entry.competitorName}</th>
                <th className="py-3.5 ps-4 pe-5 text-start font-bold text-emerald-400">{labels.aurexCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {entry.rows.map((row) => (
                <tr key={row.feature} className="hover:bg-zinc-900/80 transition">
                  <td className="py-3.5 ps-5 pe-4 font-semibold text-white align-top">{row.feature}</td>
                  <td className="py-3.5 px-4 text-zinc-400 align-top">
                    <span className="inline-flex items-start gap-2"><XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400/80" /><span>{row.competitor}</span></span>
                  </td>
                  <td className="py-3.5 ps-4 pe-5 text-zinc-100 align-top">
                    <span className="inline-flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /><span>{row.aurex}</span></span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white"><HelpCircle className="h-5 w-5 text-indigo-400" /><span>{labels.faqHeading}</span></h2>
          <div className="space-y-3">
            {entry.faqs.map((faq) => (
              <details key={faq.question} open className="group rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 text-start">
                <summary className="cursor-pointer list-none text-sm font-semibold text-white">{faq.question}</summary>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400 sm:text-sm">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <footer className="space-y-3 border-t border-zinc-800 pt-6">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400 text-start">{labels.moreGuides}</div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {otherEntries.map((item) => (
              <Link key={item.slug} href={`/compare/${item.slug}`} dir={item.dir} className="rounded-xl border border-zinc-800/90 bg-zinc-900/40 px-4 py-3 text-start text-xs font-semibold text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-300">
                {item.headline}
              </Link>
            ))}
          </div>
        </footer>
      </div>
    </div>
  );
}
