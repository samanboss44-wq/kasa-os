"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, ExternalLink, KeyRound, ShieldCheck, X } from "lucide-react";
import { useKasa } from "@/components/KasaProvider";
import { CHECKOUT_MODAL_COPY } from "@/lib/checkout-copy";

export type CheckoutTier = "PRO" | "AGENCY" | "CLOUD";
type TabKey = "direct" | "crypto" | "card";
type ChainKey = "TRC20" | "POLYGON" | "ARBITRUM" | "BSC";

interface CheckoutConfig {
  demoMode: boolean;
  cardUrls: Record<CheckoutTier, string>;
  crypto: { automatedProvider: "oxapay" | "nowpayments" | null; hostedUrls: Record<CheckoutTier, string> };
  direct: {
    usdtAddress: string;
    evmAddress: string;
    usdtNetwork: string;
    onChainVerifierEnabled: boolean;
    telegramUrl: string;
    salesEmail: string;
  };
}

const TIER_LABEL: Record<CheckoutTier, string> = { PRO: "$199", AGENCY: "$599", CLOUD: "$24/mo" };
const TIER_USDT: Record<CheckoutTier, string> = { PRO: "$199 USDT", AGENCY: "$599 USDT", CLOUD: "$24 USDT" };

export function CheckoutModal({ tier, onClose }: { tier: CheckoutTier | null; onClose: () => void }) {
  const { locale } = useKasa();
  const copy = CHECKOUT_MODAL_COPY[locale] ?? CHECKOUT_MODAL_COPY.en;

  const [cfg, setCfg] = useState<CheckoutConfig | null>(null);
  const [tab, setTab] = useState<TabKey>("direct");
  const [network, setNetwork] = useState<ChainKey>("TRC20");
  const [txHash, setTxHash] = useState("");
  const [email, setEmail] = useState("");
  const [orgName, setOrgName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [mintedKey, setMintedKey] = useState("");
  const [copiedField, setCopiedField] = useState("");

  useEffect(() => {
    if (!tier) return;
    setErr("");
    setMintedKey("");
    setTxHash("");
    let active = true;
    fetch("/api/checkout/config", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: CheckoutConfig | null) => {
        if (!active || !data) return;
        setCfg(data);
        if (data.cardUrls?.[tier]) setTab("card");
        else if (data.crypto?.automatedProvider || data.crypto?.hostedUrls?.[tier]) setTab("crypto");
        else setTab("direct");
        if (!data.direct?.usdtAddress && data.direct?.evmAddress) setNetwork("POLYGON");
        else setNetwork("TRC20");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tier]);

  if (!tier) return null;

  const copyText = async (id: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(id);
      setTimeout(() => setCopiedField((prev) => (prev === id ? "" : prev)), 2000);
    } catch {}
  };

  const handleVerifyTx = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/checkout/verify-tx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier, network, txHash, email, orgName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.licenseKey) throw new Error(data?.error || `HTTP ${res.status}`);
      setMintedKey(String(data.licenseKey));
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleCryptoInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/checkout/crypto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier, email, orgName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.paymentUrl) throw new Error(data?.error || `HTTP ${res.status}`);
      window.location.href = String(data.paymentUrl);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Invoice creation failed.");
      setBusy(false);
    }
  };

  const cardUrl = cfg?.cardUrls?.[tier] || "";
  const cryptoHostedUrl = cfg?.crypto?.hostedUrls?.[tier] || "";
  const trc20Addr = cfg?.direct?.usdtAddress || "";
  const evmAddr = cfg?.direct?.evmAddress || "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="kasa-card relative max-h-[92vh] w-full max-w-xl overflow-y-auto space-y-4 p-6 text-start shadow-kasa-elevated"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-kasa-accent/35 bg-kasa-accent-soft px-2.5 py-0.5 text-[11px] font-bold text-kasa-accent">
              <KeyRound className="h-3 w-3" />
              <span>{copy.badge} · {tier} ({TIER_LABEL[tier]})</span>
            </span>
            <h3 className="text-lg font-bold text-kasa-fg">{copy.title}</h3>
            <p className="text-xs text-kasa-muted">{copy.subtitle}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg border border-kasa-border bg-kasa-panel p-1.5 text-kasa-muted hover:text-kasa-fg">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-kasa-border bg-kasa-panel p-1 text-xs font-semibold">
          {(["direct", "crypto", "card"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => { setTab(k); setErr(""); }}
              className={`rounded-lg px-2.5 py-2 transition ${tab === k ? "bg-kasa-accent text-white shadow-sm" : "text-kasa-muted hover:text-kasa-fg"}`}
            >
              {k === "direct" ? copy.tabDirect : k === "crypto" ? copy.tabCrypto : copy.tabCard}
            </button>
          ))}
        </div>

        {err && <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-500">{err}</div>}

        {tab === "direct" && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between rounded-xl border border-kasa-border bg-kasa-panel/70 px-3.5 py-2.5 text-xs">
              <span className="font-medium text-kasa-muted">{copy.amountLabel}</span>
              <span dir="ltr" className="font-mono text-sm font-bold text-kasa-accent">{TIER_USDT[tier]} / USDC</span>
            </div>

            {trc20Addr && (
              <div className="space-y-1 rounded-xl border border-kasa-border bg-kasa-panel/50 p-3">
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-kasa-muted">
                  <span>{copy.trc20Label}</span>
                  <button type="button" onClick={() => copyText("trc20", trc20Addr)} className="inline-flex items-center gap-1 text-kasa-accent hover:underline">
                    {copiedField === "trc20" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedField === "trc20" ? copy.copiedBtn : copy.copyBtn}</span>
                  </button>
                </div>
                <div dir="ltr" className="break-all font-mono text-xs text-kasa-fg">{trc20Addr}</div>
              </div>
            )}

            {evmAddr && (
              <div className="space-y-1 rounded-xl border border-kasa-border bg-kasa-panel/50 p-3">
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-kasa-muted">
                  <span>{copy.evmLabel}</span>
                  <button type="button" onClick={() => copyText("evm", evmAddr)} className="inline-flex items-center gap-1 text-kasa-accent hover:underline">
                    {copiedField === "evm" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedField === "evm" ? copy.copiedBtn : copy.copyBtn}</span>
                  </button>
                </div>
                <div dir="ltr" className="break-all font-mono text-xs text-kasa-fg">{evmAddr}</div>
              </div>
            )}

            {mintedKey ? (
              <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-500">
                  <ShieldCheck className="h-4 w-4" />
                  <span>{copy.mintedTitle}</span>
                </div>
                <div dir="ltr" className="break-all rounded-lg border border-emerald-500/30 bg-zinc-950 p-3 font-mono text-xs text-emerald-400">{mintedKey}</div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => copyText("key", mintedKey)} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-emerald-500">
                    {copiedField === "key" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedField === "key" ? copy.copiedBtn : copy.copyBtn}</span>
                  </button>
                  <Link href="/settings#license" onClick={onClose} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500">
                    <span>{copy.activateNowBtn}</span>
                    <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleVerifyTx} className="space-y-2.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <label className="space-y-1 text-[11px] font-semibold text-kasa-muted">
                    <span>{copy.networkLabel}</span>
                    <select value={network} onChange={(e) => setNetwork(e.target.value as ChainKey)} className="w-full rounded-lg border border-kasa-border bg-kasa-panel px-2.5 py-2 text-xs text-kasa-fg">
                      <option value="TRC20">TRON (TRC20)</option>
                      <option value="POLYGON">Polygon</option>
                      <option value="ARBITRUM">Arbitrum</option>
                      <option value="BSC">BSC (BEP20)</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-[11px] font-semibold text-kasa-muted sm:col-span-2">
                    <span>TXID</span>
                    <input dir="ltr" required value={txHash} onChange={(e) => setTxHash(e.target.value)} placeholder={copy.txHashPlaceholder} className="w-full rounded-lg border border-kasa-border bg-kasa-panel px-3 py-2 font-mono text-xs text-kasa-fg" />
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={copy.emailPlaceholder} className="w-full rounded-lg border border-kasa-border bg-kasa-panel px-3 py-2 text-xs text-kasa-fg" />
                  <input type="text" value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder={copy.orgPlaceholder} className="w-full rounded-lg border border-kasa-border bg-kasa-panel px-3 py-2 text-xs text-kasa-fg" />
                </div>
                <button type="submit" disabled={busy} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-kasa-accent px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-kasa-accent-hover disabled:opacity-60">
                  <ShieldCheck className="h-4 w-4" />
                  <span>{busy ? copy.verifyingBtn : copy.verifyTxBtn}</span>
                </button>
              </form>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-kasa-border pt-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                {cfg?.direct?.telegramUrl && (
                  <a href={cfg.direct.telegramUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-kasa-accent hover:underline">
                    <span>{copy.telegramBtn}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {cfg?.direct?.salesEmail && (
                  <a href={`mailto:${cfg.direct.salesEmail}`} className="inline-flex items-center gap-1 font-medium text-kasa-muted hover:text-kasa-fg">
                    <span>{copy.emailDeskBtn}</span>
                  </a>
                )}
              </div>
              {cfg?.demoMode && (
                <Link href="/settings#license" onClick={onClose} className="inline-flex items-center gap-1 font-semibold text-kasa-accent hover:underline">
                  <span>{copy.sandboxTestBtn}</span>
                  <ArrowRight className="h-3 w-3 rtl:rotate-180" />
                </Link>
              )}
            </div>
          </div>
        )}

        {tab === "crypto" && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-kasa-muted">{copy.cryptoAutoDesc}</p>
            {cfg?.crypto?.automatedProvider ? (
              <form onSubmit={handleCryptoInvoice} className="space-y-2.5">
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={copy.emailPlaceholder} className="w-full rounded-lg border border-kasa-border bg-kasa-panel px-3 py-2 text-xs text-kasa-fg" />
                <input type="text" value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder={copy.orgPlaceholder} className="w-full rounded-lg border border-kasa-border bg-kasa-panel px-3 py-2 text-xs text-kasa-fg" />
                <button type="submit" disabled={busy} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-kasa-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-kasa-accent-hover disabled:opacity-60">
                  <span>{busy ? copy.creatingInvoiceBtn : copy.createInvoiceBtn}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </button>
              </form>
            ) : cryptoHostedUrl ? (
              <a href={cryptoHostedUrl} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-kasa-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-kasa-accent-hover">
                <span>{copy.createInvoiceBtn}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <button type="button" onClick={() => setTab("direct")} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-kasa-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-kasa-accent-hover">
                <span>{copy.useDirectUsdtBtn}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
            )}
          </div>
        )}

        {tab === "card" && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-kasa-muted">{copy.cardDesc}</p>
            {cardUrl ? (
              <a href={cardUrl} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-kasa-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-kasa-accent-hover">
                <span>{copy.payByCardBtn}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <button type="button" onClick={() => setTab("direct")} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-kasa-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-kasa-accent-hover">
                <span>{copy.useDirectUsdtBtn}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
            )}
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button type="button" onClick={onClose} className="rounded-xl border border-kasa-border bg-kasa-panel px-4 py-2 text-xs font-semibold text-kasa-muted hover:text-kasa-fg">
            {copy.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
