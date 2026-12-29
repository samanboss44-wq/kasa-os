"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  CornerDownLeft,
  CreditCard,
  FileText,
  Globe,
  Layers,
  Loader2,
  Moon,
  Package,
  Percent,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Tag,
  User,
  Users,
  X,
  Zap,
} from "lucide-react";
import { useKasa } from "@/components/KasaProvider";
import {
  parseOmniCommand,
  type ParsedOmniItem,
} from "@/lib/command-parser";
import { LOCALE_META, type LocaleCode } from "@/lib/i18n";
import {
  calculateDocument,
  fromMinor,
  getCurrencyMeta,
  toMinor,
} from "@/lib/money";
import { cn } from "@/lib/utils";

interface CatalogItemRecord {
  id: string;
  type: string;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  category?: string | null;
  unit: string;
  costMinor: number;
  priceMinor: number;
  trackStock: boolean;
  stockQty: number;
  isFavorite: boolean;
  taxRule?: {
    id: string;
    name: string;
    rate: number;
    isCompound?: boolean;
  } | null;
}

interface ContactRecord {
  id: string;
  type: string;
  name: string;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  balanceMinor: number;
  loyaltyPoints: number;
}

interface ResolvedTxLine {
  index: number;
  qty: number;
  rawQuery: string;
  title: string;
  unit: string;
  unitPriceMinor: number;
  taxRate: number;
  item: CatalogItemRecord | null;
  isAdHoc: boolean;
  willAutoPriceCatalogItem: boolean;
}

interface ActionPaletteEntry {
  id: string;
  kind: "RECIPE" | "COMMAND" | "ITEM" | "CONTACT";
  title: string;
  subtitle?: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

/**
 * Remap parser route aliases to actual App Router endpoints so every command resolves cleanly.
 */
function canonicalizeRoute(route: string | undefined): string {
  if (!route) return "/";
  if (route === "/invoices" || route === "/quotes") return "/documents";
  if (route === "/inventory" || route === "/items") return "/catalog";
  if (route === "/shifts") return "/accounting?tab=shifts";
  if (route === "/audit") return "/accounting?tab=audit";
  return route;
}

function scoreCatalogItem(item: CatalogItemRecord, rawQuery: string): number {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return 0;
  const name = item.name.toLowerCase();
  const sku = (item.sku ?? "").toLowerCase();
  const barcode = (item.barcode ?? "").toLowerCase();
  const category = (item.category ?? "").toLowerCase();

  if (name === q || (sku && sku === q) || (barcode && barcode === q)) return 100;
  if (name.startsWith(q) || (sku && sku.startsWith(q))) return 88;
  if (name.includes(q) || (sku && sku.includes(q))) return 74;

  const qTokens = q.split(/\s+/).filter(Boolean);
  if (qTokens.length > 0 && qTokens.every((tok) => name.includes(tok) || category.includes(tok))) {
    return 62;
  }
  const matchedTokens = qTokens.filter((tok) => name.includes(tok));
  if (matchedTokens.length > 0) {
    return 35 + Math.min(20, matchedTokens.length * 10);
  }
  return 0;
}

function findBestCatalogMatch(
  items: CatalogItemRecord[],
  rawQuery: string
): CatalogItemRecord | null {
  let best: CatalogItemRecord | null = null;
  let bestScore = 0;
  for (const item of items) {
    const score = scoreCatalogItem(item, rawQuery);
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }
  return bestScore >= 40 ? best : null;
}

function findBestContactMatch(
  contacts: ContactRecord[],
  rawQuery: string | null
): ContactRecord | null {
  if (!rawQuery) return null;
  const q = rawQuery.trim().toLowerCase();
  if (!q) return null;

  let best: ContactRecord | null = null;
  let bestScore = 0;

  for (const c of contacts) {
    const name = c.name.toLowerCase();
    const company = (c.company ?? "").toLowerCase();
    const email = (c.email ?? "").toLowerCase();
    let score = 0;

    if (name === q || (company && company === q)) score = 100;
    else if (name.startsWith(q) || (company && company.startsWith(q))) score = 86;
    else if (name.includes(q) || (company && company.includes(q)) || (email && email.includes(q))) {
      score = 70;
    }

    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }

  return bestScore >= 60 ? best : null;
}

export function OmniBar() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    omniOpen,
    setOmniOpen,
    locale,
    setLocale,
    theme,
    setTheme,
    toggleTheme,
    lens,
    setLens,
    currency,
    fmtMoney,
    tr,
  } = useKasa();

  const [query, setQuery] = useState("");
  const [items, setItems] = useState<CatalogItemRecord[]>([]);
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [manualUnitPrices, setManualUnitPrices] = useState<Record<number, string>>({});

  const inputRef = useRef<HTMLInputElement | null>(null);

  // Support external launchpad triggers (e.g. clicking an example command on Dashboard)
  useEffect(() => {
    const handleCustomOpen = (ev: Event) => {
      const custom = ev as CustomEvent<{ query?: string }>;
      if (typeof custom.detail?.query === "string") {
        setQuery(custom.detail.query);
      }
      setOmniOpen(true);
    };
    window.addEventListener("kasa:omnibar", handleCustomOpen);
    return () => window.removeEventListener("kasa:omnibar", handleCustomOpen);
  }, [setOmniOpen]);

  // Fetch live items & contacts whenever OmniBar opens
  useEffect(() => {
    if (!omniOpen) return;

    // Check if any page pre-filled a query in sessionStorage
    try {
      const prefill = sessionStorage.getItem("kasa_omnibar_prefill");
      if (prefill) {
        setQuery(prefill);
        sessionStorage.removeItem("kasa_omnibar_prefill");
      }
    } catch {
      // no-op
    }

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 15);

    let cancelled = false;
    const loadData = async () => {
      setLoadingCatalog(true);
      try {
        const [itemsRes, contactsRes] = await Promise.all([
          fetch("/api/items", { cache: "no-store" }),
          fetch("/api/contacts", { cache: "no-store" }),
        ]);
        if (!cancelled && itemsRes.ok) {
          const data = await itemsRes.json();
          if (Array.isArray(data?.items)) setItems(data.items);
        }
        if (!cancelled && contactsRes.ok) {
          const data = await contactsRes.json();
          if (Array.isArray(data?.contacts)) setContacts(data.contacts);
        }
      } catch {
        // Resilient offline/initial fallback
      } finally {
        if (!cancelled) setLoadingCatalog(false);
      }
    };

    void loadData();
    return () => {
      cancelled = true;
      window.clearTimeout(focusTimer);
    };
  }, [omniOpen]);

  // Reset active selection & manual price overrides when query changes
  useEffect(() => {
    setActiveIndex(0);
    setManualUnitPrices({});
  }, [query]);

  const parsed = useMemo(() => parseOmniCommand(query), [query]);

  // Resolve transaction lines & contact in real time
  const matchedContact = useMemo(
    () => findBestContactMatch(contacts, parsed.customerQuery),
    [contacts, parsed.customerQuery]
  );

  const resolvedLines = useMemo<ResolvedTxLine[]>(() => {
    if (parsed.intent !== "TRANSACTION") return [];
    return parsed.items.map((pItem: ParsedOmniItem, idx: number) => {
      const matched = findBestCatalogMatch(items, pItem.query);
      const manualOverrideStr = manualUnitPrices[idx];
      const manualMajor =
        manualOverrideStr !== undefined && manualOverrideStr.trim() !== ""
          ? Number.parseFloat(manualOverrideStr)
          : undefined;

      let unitPriceMinor = 0;
      if (manualMajor !== undefined && Number.isFinite(manualMajor) && manualMajor >= 0) {
        unitPriceMinor = toMinor(manualMajor, currency);
      } else if (pItem.unitPriceMajor !== undefined) {
        unitPriceMinor = toMinor(pItem.unitPriceMajor, currency);
      } else if (matched) {
        unitPriceMinor = matched.priceMinor;
      }

      const willAutoPriceCatalogItem =
        Boolean(matched) && (matched?.priceMinor ?? 0) === 0 && unitPriceMinor > 0;

      return {
        index: idx,
        qty: pItem.qty,
        rawQuery: pItem.query,
        title: matched ? matched.name : pItem.query,
        unit: matched?.unit ?? "pcs",
        unitPriceMinor,
        taxRate: matched?.taxRule?.rate ?? 0,
        item: matched,
        isAdHoc: !matched,
        willAutoPriceCatalogItem,
      };
    });
  }, [parsed, items, manualUnitPrices, currency]);

  const calculatedTx = useMemo(() => {
    if (parsed.intent !== "TRANSACTION" || resolvedLines.length === 0) return null;
    return calculateDocument({
      lines: resolvedLines.map((l) => ({
        qty: l.qty,
        unitPriceMinor: l.unitPriceMinor,
        unitCostMinor: l.item?.costMinor ?? 0,
        taxRate: l.taxRate,
      })),
      documentDiscountPercent: parsed.discountPercent,
    });
  }, [parsed.intent, parsed.discountPercent, resolvedLines]);

  const closeOmni = useCallback(() => {
    setOmniOpen(false);
  }, [setOmniOpen]);

  // Action 1: Issue Paid Invoice (or Quote / Recurring) Immediately via POST /api/documents
  const handleIssueImmediately = useCallback(async () => {
    if (submitting || parsed.intent !== "TRANSACTION" || !calculatedTx || resolvedLines.length === 0) {
      return;
    }

    setSubmitting(true);
    try {
      const effectiveDocType =
        parsed.docType === "QUOTE"
          ? "QUOTE"
          : parsed.docType === "RECURRING"
            ? "RECURRING"
            : "INVOICE";

      const paymentMethod = parsed.paymentMethod ?? "CARD";

      const payload = {
        docType: effectiveDocType,
        contactId: matchedContact?.id ?? null,
        customerName:
          matchedContact?.name ??
          (parsed.customerQuery ? parsed.customerQuery.trim() : null),
        currency,
        lines: resolvedLines.map((l) => ({
          itemId: l.item?.id ?? null,
          title: l.title,
          unit: l.unit,
          qty: l.qty,
          unitPriceMinor: l.unitPriceMinor,
          discountMinor: 0,
          taxRate: l.taxRate,
        })),
        orderDiscountMinor: calculatedTx.orderDiscountMinor,
        payments:
          effectiveDocType === "INVOICE" && calculatedTx.totalMinor > 0
            ? [
                {
                  method: paymentMethod,
                  amountMinor: calculatedTx.totalMinor,
                  reference: "OmniBar 1-Keystroke Issue",
                },
              ]
            : [],
        recurringInterval: effectiveDocType === "RECURRING" ? "MONTHLY" : null,
        notes: `Issued via KasaOS OmniBar (${query.trim()})`,
      };

      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.document?.id) {
        throw new Error(data?.error || "Failed to issue document");
      }

      const docNum = data.document.number || "Document";
      const autoCount = Number(data.autoPricedCount ?? 0);
      toast.success(
        autoCount > 0
          ? `${docNum} issued (${fmtMoney(calculatedTx.totalMinor)}) · ${autoCount} item auto-priced!`
          : `${docNum} issued & posted to double-entry ledger (${fmtMoney(calculatedTx.totalMinor)})`
      );

      setQuery("");
      setOmniOpen(false);
      router.push(`/documents/${data.document.id}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not issue transaction"
      );
    } finally {
      setSubmitting(false);
    }
  }, [
    submitting,
    parsed,
    calculatedTx,
    resolvedLines,
    matchedContact,
    currency,
    query,
    fmtMoney,
    setOmniOpen,
    router,
  ]);

  // Action 2: Stage draft into sessionStorage ("kasa_pos_staged_v1") and open Flow Register (/pos)
  const handleStageInPos = useCallback(() => {
    if (parsed.intent !== "TRANSACTION" || !calculatedTx || resolvedLines.length === 0) {
      return;
    }

    const mappedLines = resolvedLines.map((l) => ({
      itemId: l.item?.id ?? null,
      id: l.item?.id ?? null,
      title: l.title,
      name: l.title,
      query: l.rawQuery,
      sku: l.item?.sku ?? null,
      unit: l.unit,
      qty: l.qty,
      unitPriceMinor: l.unitPriceMinor,
      priceMinor: l.unitPriceMinor,
      unitPriceMajor: fromMinor(l.unitPriceMinor, currency),
      taxRate: l.taxRate,
      discountMinor: 0,
    }));

    const stagedDraft = {
      source: "omnibar",
      stagedAt: new Date().toISOString(),
      rawQuery: query.trim(),
      docType: parsed.docType === "RETURN" ? "INVOICE" : parsed.docType,
      paymentMethod: parsed.paymentMethod ?? "CARD",
      contactId: matchedContact?.id ?? null,
      contact: matchedContact ?? null,
      customerQuery: parsed.customerQuery ? parsed.customerQuery.trim() : null,
      customerName:
        matchedContact?.name ??
        (parsed.customerQuery ? parsed.customerQuery.trim() : null),
      discountPercent: parsed.discountPercent,
      orderDiscountPercent: parsed.discountPercent,
      orderDiscountMinor: calculatedTx.orderDiscountMinor,
      lines: mappedLines,
      items: mappedLines,
    };

    try {
      sessionStorage.setItem("kasa_pos_staged_v1", JSON.stringify(stagedDraft));
      window.dispatchEvent(
        new CustomEvent("kasa:pos-staged", { detail: stagedDraft })
      );
    } catch {
      // no-op
    }

    toast.success(`${resolvedLines.length} line(s) staged in Flow Register`);
    setQuery("");
    setOmniOpen(false);
    if (pathname === "/pos") {
      window.location.assign("/pos");
    } else {
      router.push("/pos");
    }
  }, [
    parsed,
    calculatedTx,
    resolvedLines,
    currency,
    query,
    matchedContact,
    setOmniOpen,
    pathname,
    router,
  ]);

  // Dynamic sample transaction recipes powered by live catalog/contact names when loaded
  const sampleRecipes = useMemo(() => {
    const priced = items.filter((i) => i.priceMinor > 0);
    const unpriced = items.find((i) => i.priceMinor === 0);
    const itemA = priced[0]?.name ?? "Espresso";
    const itemB = priced[1]?.name ?? "Pour Over";
    const itemC = priced[2]?.name ?? "Ceramic Mug";
    const contactA = contacts[0]?.name?.split(" ")[0] ?? "Sarah";
    const contactB = contacts[1]?.name?.split(" ")[0] ?? "Elena";

    const list = [
      {
        cmd: `+ 3x ${itemA}, 1x ${itemB} @${contactA} -10%`,
        desc: "3+1 items · Contact match · 10% order discount · Paid Invoice",
      },
      {
        cmd: `+ 2x ${itemC} @${contactB} #quote`,
        desc: "Instant shareable client Quote (#quote)",
      },
    ];

    if (unpriced) {
      list.push({
        cmd: `+ 1x ${unpriced.name} = 48 @${contactA} #card`,
        desc: "First-sale auto-pricing (= 48 saves catalog price automatically)",
      });
    } else {
      list.push({
        cmd: `+ 1x Studio Consultation = 120 @${contactA} #bank`,
        desc: "Ad-hoc service line item with inline price & bank settlement",
      });
    }

    return list;
  }, [items, contacts]);

  // Build navigable list of palette actions for non-TRANSACTION intents
  const paletteEntries = useMemo<ActionPaletteEntry[]>(() => {
    if (parsed.intent === "TRANSACTION") return [];

    // Direct single-command intents (NAVIGATE, THEME, LOCALE, LENS)
    if (parsed.intent === "NAVIGATE" && parsed.route) {
      const target = canonicalizeRoute(parsed.route);
      return [
        {
          id: `nav-direct-${target}`,
          kind: "COMMAND",
          title: `${tr("omni.cmd.exec")}: ${target}`,
          subtitle: query.trim(),
          badge: "NAVIGATE",
          icon: ArrowRight,
          onSelect: () => {
            setQuery("");
            closeOmni();
            router.push(target);
          },
        },
      ];
    }

    if (parsed.intent === "THEME" && parsed.theme) {
      return [
        {
          id: `theme-direct-${parsed.theme}`,
          kind: "COMMAND",
          title: tr("omni.cmd.toggleTheme"),
          subtitle: `Theme → ${parsed.theme.toUpperCase()}`,
          badge: "THEME",
          icon: theme === "dark" ? Sun : Moon,
          onSelect: () => {
            if (parsed.theme === "toggle") toggleTheme();
            else if (parsed.theme) setTheme(parsed.theme);
            setQuery("");
            closeOmni();
          },
        },
      ];
    }

    if (parsed.intent === "LOCALE" && parsed.locale) {
      const targetLocale = parsed.locale;
      return [
        {
          id: `locale-direct-${targetLocale}`,
          kind: "COMMAND",
          title: `${LOCALE_META[targetLocale].nativeLabel} (${targetLocale.toUpperCase()})`,
          subtitle: LOCALE_META[targetLocale].dir.toUpperCase(),
          badge: "LOCALE",
          icon: Globe,
          onSelect: () => {
            setLocale(targetLocale);
            setQuery("");
            closeOmni();
          },
        },
      ];
    }

    if (parsed.intent === "LENS" && parsed.lens) {
      const nextLens = parsed.lens === "accountant" ? "ACCOUNTANT" : "OPERATOR";
      return [
        {
          id: `lens-direct-${nextLens}`,
          kind: "COMMAND",
          title:
            nextLens === "ACCOUNTANT"
              ? tr("omni.cmd.switchAccountant")
              : tr("omni.cmd.switchOperator"),
          subtitle: nextLens,
          badge: "LENS",
          icon: Sparkles,
          onSelect: () => {
            setLens(nextLens);
            setQuery("");
            closeOmni();
          },
        },
      ];
    }

    const baseCommands: ActionPaletteEntry[] = [
      {
        id: "cmd-pos",
        kind: "COMMAND",
        title: tr("omni.cmd.openPos"),
        subtitle: "/pos",
        badge: "POS",
        icon: Calculator,
        onSelect: () => {
          setQuery("");
          closeOmni();
          router.push("/pos");
        },
      },
      {
        id: "cmd-docs",
        kind: "COMMAND",
        title: tr("omni.cmd.openDocs"),
        subtitle: "/documents",
        badge: "DOCS",
        icon: FileText,
        onSelect: () => {
          setQuery("");
          closeOmni();
          router.push("/documents");
        },
      },
      {
        id: "cmd-catalog",
        kind: "COMMAND",
        title: tr("omni.cmd.openCatalog"),
        subtitle: "/catalog",
        badge: "STOCK",
        icon: Package,
        onSelect: () => {
          setQuery("");
          closeOmni();
          router.push("/catalog");
        },
      },
      {
        id: "cmd-contacts",
        kind: "COMMAND",
        title: tr("omni.cmd.openContacts"),
        subtitle: "/contacts",
        badge: "CRM",
        icon: Users,
        onSelect: () => {
          setQuery("");
          closeOmni();
          router.push("/contacts");
        },
      },
      {
        id: "cmd-accounting",
        kind: "COMMAND",
        title: tr("omni.cmd.openAccounting"),
        subtitle: "/accounting",
        badge: "DR === CR",
        icon: BookOpen,
        onSelect: () => {
          setQuery("");
          closeOmni();
          router.push("/accounting");
        },
      },
      {
        id: "cmd-settings",
        kind: "COMMAND",
        title: tr("omni.cmd.openSettings"),
        subtitle: "/settings",
        badge: "CONFIG",
        icon: Settings,
        onSelect: () => {
          setQuery("");
          closeOmni();
          router.push("/settings");
        },
      },
      {
        id: "cmd-lens",
        kind: "COMMAND",
        title:
          lens === "OPERATOR"
            ? tr("omni.cmd.switchAccountant")
            : tr("omni.cmd.switchOperator"),
        subtitle: lens === "OPERATOR" ? "lens accountant" : "lens operator",
        badge: "LENS",
        icon: Sparkles,
        onSelect: () => {
          setLens(lens === "OPERATOR" ? "ACCOUNTANT" : "OPERATOR");
          setQuery("");
          closeOmni();
        },
      },
      {
        id: "cmd-theme",
        kind: "COMMAND",
        title: tr("omni.cmd.toggleTheme"),
        subtitle: theme === "dark" ? "theme light" : "theme dark",
        badge: "THEME",
        icon: theme === "dark" ? Sun : Moon,
        onSelect: () => {
          toggleTheme();
          setQuery("");
          closeOmni();
        },
      },
      ...(["en", "fa", "ar", "es"] as LocaleCode[])
        .filter((code) => code !== locale)
        .map((code) => ({
          id: `cmd-lang-${code}`,
          kind: "COMMAND" as const,
          title: `${LOCALE_META[code].nativeLabel} — ${LOCALE_META[code].label}`,
          subtitle: `lang ${code}`,
          badge: code.toUpperCase(),
          icon: Globe,
          onSelect: () => {
            setLocale(code);
            setQuery("");
            closeOmni();
          },
        })),
    ];

    if (parsed.intent === "EMPTY") {
      const recipeEntries: ActionPaletteEntry[] = sampleRecipes.map(
        (rec, idx) => ({
          id: `recipe-${idx}`,
          kind: "RECIPE",
          title: rec.cmd,
          subtitle: rec.desc,
          badge: "TRY",
          icon: Zap,
          onSelect: () => {
            setQuery(rec.cmd);
            inputRef.current?.focus();
          },
        })
      );
      return [...recipeEntries, ...baseCommands];
    }

    // Fuzzy SEARCH across catalog items, contacts, and system commands
    const q = (parsed.searchQuery ?? query).trim().toLowerCase();

    const matchedItems: ActionPaletteEntry[] = items
      .map((item) => ({ item, score: scoreCatalogItem(item, q) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map(({ item }) => ({
        id: `item-${item.id}`,
        kind: "ITEM",
        title: item.name,
        subtitle: [
          item.sku ? `SKU: ${item.sku}` : null,
          item.category || null,
          item.trackStock ? `Stock: ${item.stockQty}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        badge:
          item.priceMinor > 0
            ? fmtMoney(item.priceMinor)
            : "Auto-Price",
        icon: Package,
        onSelect: () => {
          setQuery(`+ 1x ${item.name} `);
          inputRef.current?.focus();
        },
      }));

    const matchedContacts: ActionPaletteEntry[] = contacts
      .filter((c) => {
        const hay = `${c.name} ${c.company ?? ""} ${c.email ?? ""} ${c.phone ?? ""}`.toLowerCase();
        return hay.includes(q.replace(/^@/, ""));
      })
      .slice(0, 5)
      .map((c) => ({
        id: `contact-${c.id}`,
        kind: "CONTACT",
        title: c.name,
        subtitle: [
          c.company || null,
          c.email || null,
          `${c.loyaltyPoints} pts`,
        ]
          .filter(Boolean)
          .join(" · "),
        badge:
          c.balanceMinor > 0
            ? `AR ${fmtMoney(c.balanceMinor)}`
            : c.type,
        icon: User,
        onSelect: () => {
          const mention = c.name.includes(" ") ? `@"${c.name}"` : `@${c.name}`;
          setQuery(`+ 1x ${items[0]?.name ?? "Espresso"} ${mention}`);
          inputRef.current?.focus();
        },
      }));

    const matchedCommands = baseCommands.filter(
      (cmd) =>
        cmd.title.toLowerCase().includes(q) ||
        (cmd.subtitle ?? "").toLowerCase().includes(q) ||
        (cmd.badge ?? "").toLowerCase().includes(q)
    );

    return [...matchedItems, ...matchedContacts, ...matchedCommands];
  }, [
    parsed,
    query,
    tr,
    closeOmni,
    router,
    theme,
    toggleTheme,
    setTheme,
    setLocale,
    setLens,
    lens,
    locale,
    sampleRecipes,
    items,
    contacts,
    fmtMoney,
  ]);

  // Keyboard handling inside OmniBar
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      closeOmni();
      return;
    }

    if (parsed.intent === "TRANSACTION") {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey || e.shiftKey)) {
        e.preventDefault();
        handleStageInPos();
        return;
      }
      if (e.key === "Enter") {
        // Don't hijack Enter if user is editing a manual unit price input field
        if ((e.target as HTMLElement)?.dataset?.priceInput === "true") {
          e.preventDefault();
          inputRef.current?.focus();
          return;
        }
        e.preventDefault();
        void handleIssueImmediately();
        return;
      }
      return;
    }

    if (paletteEntries.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % paletteEntries.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(
        (prev) => (prev - 1 + paletteEntries.length) % paletteEntries.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = paletteEntries[activeIndex] ?? paletteEntries[0];
      target?.onSelect();
    }
  };

  if (!omniOpen) return null;

  const currencyMeta = getCurrencyMeta(currency);
  const issueLabel =
    parsed.docType === "QUOTE"
      ? tr("omni.tx.issueQuoteNow")
      : parsed.docType === "RECURRING"
        ? tr("omni.tx.issueRecurringNow")
        : tr("omni.tx.issueNow");

  const renderEntryGroup = (
    kind: ActionPaletteEntry["kind"],
    headingKey: string
  ) => {
    const groupItems = paletteEntries
      .map((entry, globalIdx) => ({ entry, globalIdx }))
      .filter(({ entry }) => entry.kind === kind);

    if (groupItems.length === 0) return null;

    return (
      <div className="py-1.5">
        <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-kasa-subtle">
          {tr(headingKey)}
        </div>
        <div className="space-y-0.5 px-1.5">
          {groupItems.map(({ entry, globalIdx }) => {
            const selected = globalIdx === activeIndex;
            const Icon = entry.icon;
            return (
              <button
                key={entry.id}
                type="button"
                onMouseEnter={() => setActiveIndex(globalIdx)}
                onClick={entry.onSelect}
                className={cn(
                  "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-start transition-colors",
                  selected
                    ? "bg-kasa-accent-soft text-kasa-fg"
                    : "text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border",
                      selected
                        ? "border-kasa-accent/40 bg-kasa-surface text-kasa-accent"
                        : "border-kasa-border bg-kasa-panel text-kasa-subtle"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={cn(
                        "truncate text-[13px] font-medium text-kasa-fg",
                        entry.kind === "RECIPE" && "font-mono text-xs"
                      )}
                    >
                      {entry.title}
                    </div>
                    {entry.subtitle && (
                      <div className="truncate text-[11px] text-kasa-subtle">
                        {entry.subtitle}
                      </div>
                    )}
                  </div>
                </div>

                {entry.badge && (
                  <span
                    className={cn(
                      "shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold tracking-wide tabular-nums",
                      selected
                        ? "bg-kasa-accent text-white"
                        : "border border-kasa-border bg-kasa-panel text-kasa-muted"
                    )}
                  >
                    {entry.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      data-no-print="true"
      className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 px-3 pt-[8vh] pb-10 backdrop-blur-sm sm:pt-[11vh]"
      role="dialog"
      aria-modal="true"
      aria-label={tr("omni.title")}
      onKeyDown={handleKeyDown}
    >
      {/* Click outside backdrop */}
      <div className="fixed inset-0 -z-10" onClick={closeOmni} />

      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-kasa-border-strong bg-kasa-surface shadow-kasa-omnibar transition-all">
        {/* Top Omni Input Bar */}
        <div className="flex items-center gap-2.5 border-b border-kasa-border px-4 py-3">
          {parsed.intent === "TRANSACTION" ? (
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-kasa-accent text-white shadow-sm">
              <Plus className="h-4 w-4" />
            </div>
          ) : (
            <Search className="h-4 w-4 shrink-0 text-kasa-accent" />
          )}

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr("omni.placeholder")}
            autoComplete="off"
            spellCheck={false}
            className="flex-1 bg-transparent text-sm text-kasa-fg placeholder:text-kasa-subtle focus:outline-none"
          />

          {loadingCatalog && (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-kasa-subtle" />
          )}

          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear query"
              className="rounded-md p-1 text-kasa-subtle hover:bg-kasa-panel hover:text-kasa-fg"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          <kbd className="kasa-kbd">ESC</kbd>
        </div>

        {/* Body: Live Transaction Preview OR Command/Search Palette */}
        <div className="max-h-[64vh] overflow-y-auto">
          {parsed.intent === "TRANSACTION" && calculatedTx ? (
            <div className="p-4 space-y-3.5">
              {/* Transaction Header Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-kasa-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-kasa-accent">
                    <span className="h-1.5 w-1.5 rounded-full bg-kasa-accent animate-pulse" />
                    {tr("omni.tx.badge")}
                  </span>

                  <span className="inline-flex items-center gap-1 rounded-full border border-kasa-border bg-kasa-panel px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-kasa-fg">
                    <Tag className="h-3 w-3 text-kasa-subtle" />
                    {parsed.docType}
                  </span>

                  {parsed.paymentMethod && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-kasa-border bg-kasa-panel px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-kasa-fg">
                      <CreditCard className="h-3 w-3 text-kasa-accent" />
                      {parsed.paymentMethod}
                    </span>
                  )}

                  {parsed.discountPercent > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                      <Percent className="h-3 w-3" />-{parsed.discountPercent}%
                    </span>
                  )}
                </div>

                {/* Customer Pill */}
                <div className="flex items-center gap-1.5 rounded-lg border border-kasa-border bg-kasa-panel px-2.5 py-1 text-xs">
                  <User className="h-3.5 w-3.5 text-kasa-accent" />
                  {matchedContact ? (
                    <span className="font-medium text-kasa-fg">
                      {matchedContact.name}
                      <span className="ms-1.5 text-[10px] text-kasa-subtle tabular-nums">
                        ({matchedContact.loyaltyPoints} pts)
                      </span>
                    </span>
                  ) : parsed.customerQuery ? (
                    <span className="font-medium text-kasa-fg">
                      {parsed.customerQuery}
                      <span className="ms-1.5 rounded bg-kasa-surface px-1 py-0.5 text-[10px] text-kasa-subtle">
                        {tr("omni.tx.newCustomer")}
                      </span>
                    </span>
                  ) : (
                    <span className="text-kasa-muted">
                      {tr("omni.tx.walkIn")}
                    </span>
                  )}
                </div>
              </div>

              {/* Line Items Card */}
              <div className="divide-y divide-kasa-border rounded-xl border border-kasa-border bg-kasa-panel/50">
                {resolvedLines.map((line, idx) => {
                  const calcLine = calculatedTx.lines[idx];
                  const isUnpriced = line.unitPriceMinor === 0;
                  return (
                    <div
                      key={`${line.rawQuery}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="inline-flex h-6 min-w-7 items-center justify-center rounded-md border border-kasa-border-strong bg-kasa-surface px-1.5 font-mono text-[11px] font-semibold text-kasa-fg tabular-nums">
                          {line.qty}×
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-medium text-kasa-fg truncate">
                              {line.title}
                            </span>
                            <span
                              className={cn(
                                "rounded px-1.5 py-0.5 text-[10px] font-medium",
                                line.isAdHoc
                                  ? "bg-zinc-500/15 text-kasa-muted"
                                  : "bg-kasa-accent-soft text-kasa-accent"
                              )}
                            >
                              {line.isAdHoc
                                ? tr("omni.tx.adHoc")
                                : tr("omni.tx.catalogMatch")}
                            </span>
                            {(line.willAutoPriceCatalogItem ||
                              (line.item && line.item.priceMinor === 0)) && (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                                {tr("omni.tx.autoPrice")}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-kasa-subtle tabular-nums">
                            {fmtMoney(line.unitPriceMinor)} / {line.unit}
                            {line.taxRate > 0 ? ` · +${line.taxRate}% tax` : ""}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 ms-auto">
                        {(isUnpriced || manualUnitPrices[idx] !== undefined) && (
                          <label className="flex items-center gap-1 rounded-md border border-amber-500/50 bg-kasa-surface px-2 py-1 text-[11px]">
                            <span className="text-kasa-subtle">
                              {currencyMeta.symbol}
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              data-price-input="true"
                              placeholder={tr("omni.tx.setPrice")}
                              value={manualUnitPrices[idx] ?? ""}
                              onChange={(e) =>
                                setManualUnitPrices((prev) => ({
                                  ...prev,
                                  [idx]: e.target.value,
                                }))
                              }
                              className="w-16 bg-transparent font-mono text-xs text-kasa-fg tabular-nums focus:outline-none"
                            />
                          </label>
                        )}

                        <span className="font-semibold text-sm text-kasa-fg tabular-nums">
                          {fmtMoney(calcLine?.lineTotalMinor ?? 0)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Calculated Totals & Accountant Double-Entry Preview */}
              <div className="rounded-xl border border-kasa-border bg-kasa-surface p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-kasa-muted tabular-nums">
                  <span>
                    {tr("doc.subtotal")}:{" "}
                    <strong className="text-kasa-fg">
                      {fmtMoney(calculatedTx.subtotalMinor)}
                    </strong>
                  </span>
                  {calculatedTx.discountMinor > 0 && (
                    <span className="text-amber-600 dark:text-amber-400">
                      {tr("doc.discount")}: -{fmtMoney(calculatedTx.discountMinor)}
                    </span>
                  )}
                  <span>
                    {tr("doc.tax")}:{" "}
                    <strong className="text-kasa-fg">
                      {fmtMoney(calculatedTx.taxMinor)}
                    </strong>
                  </span>
                  <span className="ms-auto text-sm font-semibold text-kasa-fg">
                    {tr("doc.total")}:{" "}
                    <span className="text-base text-kasa-accent">
                      {fmtMoney(calculatedTx.totalMinor)}
                    </span>
                  </span>
                </div>

                {lens === "ACCOUNTANT" && (
                  <div className="flex items-center justify-between gap-2 border-t border-kasa-border pt-2 text-[11px] text-kasa-ledger">
                    <span className="flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      {tr("omni.tx.ledgerPreview")}
                    </span>
                    <span className="font-mono tabular-nums">
                      Dr {fmtMoney(calculatedTx.totalMinor)} === Cr{" "}
                      {fmtMoney(calculatedTx.totalMinor)}
                    </span>
                  </div>
                )}
              </div>

              {/* Two 1-Keystroke Execution Buttons */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleIssueImmediately()}
                  className="flex items-center justify-between gap-2 rounded-xl bg-kasa-accent px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-kasa-accent-hover disabled:opacity-60"
                >
                  <span className="flex items-center gap-2 truncate">
                    {submitting ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                    ) : (
                      <CornerDownLeft className="h-4 w-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {submitting ? tr("omni.tx.issuing") : issueLabel}
                    </span>
                  </span>
                  <kbd className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] text-white">
                    Enter
                  </kbd>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleStageInPos}
                  className="flex items-center justify-between gap-2 rounded-xl border border-kasa-border-strong bg-kasa-panel px-3.5 py-2.5 text-xs font-semibold text-kasa-fg transition-all hover:bg-kasa-panel-hover disabled:opacity-60"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Layers className="h-4 w-4 shrink-0 text-kasa-accent" />
                    <span className="truncate">{tr("omni.tx.stagePos")}</span>
                  </span>
                  <kbd className="kasa-kbd">Ctrl+↵</kbd>
                </button>
              </div>
            </div>
          ) : paletteEntries.length > 0 ? (
            <div className="divide-y divide-kasa-border/60 py-1">
              {renderEntryGroup("RECIPE", "omni.section.recipes")}
              {renderEntryGroup("ITEM", "omni.section.items")}
              {renderEntryGroup("CONTACT", "omni.section.contacts")}
              {renderEntryGroup("COMMAND", "omni.section.navigation")}
            </div>
          ) : (
            <div className="px-6 py-10 text-center text-xs text-kasa-muted">
              {tr("omni.emptySearch")}
            </div>
          )}
        </div>

        {/* Bottom Keyboard Hints Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-kasa-border bg-kasa-panel/60 px-4 py-2 text-[11px] text-kasa-subtle">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="kasa-kbd">↑</kbd>
              <kbd className="kasa-kbd">↓</kbd>
              <span>{tr("omni.footer.navigate")}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="kasa-kbd">↵</kbd>
              <span>{tr("omni.footer.execute")}</span>
            </span>
            {parsed.intent === "TRANSACTION" && (
              <span className="inline-flex items-center gap-1">
                <kbd className="kasa-kbd">Ctrl+↵</kbd>
                <span>{tr("omni.footer.stage")}</span>
              </span>
            )}
          </div>
          <span className="font-mono text-[10px] text-kasa-muted">
            + 2x Item @Name -10% #quote #card
          </span>
        </div>
      </div>
    </div>
  );
}
