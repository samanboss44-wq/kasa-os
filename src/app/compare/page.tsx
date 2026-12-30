import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ExternalLink, FileSpreadsheet, Rocket, ShieldCheck, Sparkles } from "lucide-react";
import { COMPARE_BASE_URL, COMPARE_ENTRIES } from "@/lib/compare-data";

export const metadata: Metadata = {
  title: "Aurex Comparisons & 60-Second Migration Guides (by Kasa)",
  description:
    "Compare Aurex v1.0 against QuickBooks Online, Square POS Plus, Invoice Ninja, Akaunting, and regional Arabic/Persian accounting suites. $0 MIT Open-Core or $199 Lifetime Pro.",
  alternates: { canonical: `${COMPARE_BASE_URL}/compare` },
  openGraph: {
    title: "Aurex vs Legacy Cloud POS & Accounting — 2026 Comparison Hub",
    description:
      "Side-by-side 3-year ROI benchmarks, architectural breakdowns, and 60-second CSV migration guides for Aurex v1.0 (by Kasa).",
    url: `${COMPARE_BASE_URL}/compare`,
    siteName: "Aurex by Kasa",
    type: "website",
  },
};

export default function CompareIndexPage() {
  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Aurex POS & Double-Entry Accounting Comparisons",
    itemListElement: COMPARE_ENTRIES.map((entry, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: entry.seoTitle,
      url: `${COMPARE_BASE_URL}/compare/${entry.slug}`,
    })),
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 selection:bg-emerald-500/30">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }} />

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16 space-y-12">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 pb-5">
          <Link href="/launch" className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap text-sm font-semibold leading-none text-white transition hover:text-emerald-400">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 font-bold leading-none text-emerald-400">A</span>
            <span className="whitespace-nowrap">Aurex v1.0</span>
            <span className="shrink-0 whitespace-nowrap rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 text-[11px] font-medium leading-none text-zinc-400">/compare</span>
          </Link>
          <a
            href="https://kasaos.space"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold leading-none text-emerald-300 transition hover:border-emerald-400"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>By Kasa Team — KasaOS.space</span>
            <ExternalLink className="h-3 w-3 shrink-0 opacity-80" />
          </a>
        </div>

        <header className="max-w-3xl space-y-4 text-start">
          <div className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold leading-none text-indigo-300">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>2026 Architecture, 3-Year TCO & 60s CSV Migration Benchmarks</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Why Operators & CPAs Replace Cloud Rent with Aurex
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
            Select your current POS, invoicing, or accounting stack below to compare 3-year total cost of ownership, double-entry ledger integrity (`Dr === Cr`), SHA-256 fiscal sealing, and 1-click CSV migration paths.
          </p>
        </header>

        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {COMPARE_ENTRIES.map((entry) => (
            <Link
              key={entry.slug}
              href={`/compare/${entry.slug}`}
              dir={entry.dir}
              lang={entry.lang}
              className="group flex flex-col justify-between rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-6 text-start transition hover:border-emerald-500/50 hover:bg-zinc-900"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="shrink-0 whitespace-nowrap rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold leading-none text-emerald-300">
                    {entry.badge}
                  </span>
                  <span dir="ltr" className="shrink-0 whitespace-nowrap rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] leading-none text-zinc-400">
                    {entry.lang.toUpperCase()} · {entry.dir.toUpperCase()}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-white group-hover:text-emerald-300 transition">{entry.headline}</h2>
                <p className="text-xs leading-relaxed text-zinc-400">{entry.subheadline}</p>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-4 text-xs">
                <div dir="ltr" className="flex items-center gap-2 font-mono">
                  <span className="text-zinc-500 line-through">{entry.threeYearCompetitorCost}</span>
                  <span className="text-emerald-400 font-bold">$0 MIT / {entry.aurexProCost} Pro</span>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold leading-none text-emerald-400">
                  <span>{entry.lang === "fa" ? "مشاهده مقایسه کامل" : entry.lang === "ar" ? "عرض المقارنة الكاملة" : "Read Full Benchmark"}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </section>

        <section className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-zinc-900 via-zinc-900 to-emerald-950/30 p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="space-y-1.5 text-start">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>Test Every Feature Live Before Spending a Dollar</span>
              </div>
              <p className="text-xs text-zinc-400">
                Explore the full interactive sandbox, run a live CSV import, or self-host the MIT Docker image on your own server in 30 seconds.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/launch" className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold leading-none text-zinc-950 transition hover:bg-emerald-400">
                <Rocket className="h-3.5 w-3.5 shrink-0" />
                <span>Try Live Sandbox (Zero Signup)</span>
              </Link>
              <Link href="/onboarding" className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-4 py-2.5 text-xs font-semibold leading-none text-indigo-200 transition hover:bg-indigo-500/25">
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                <span>Test 1-Click CSV Migrator</span>
              </Link>
              <a
                href="https://github.com/samanboss44-wq/kasa-os"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-xs font-semibold leading-none text-zinc-200 transition hover:border-zinc-500"
              >
                <span>Deploy Free on Docker (GitHub)</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
