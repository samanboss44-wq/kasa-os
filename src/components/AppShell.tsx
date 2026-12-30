"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Toaster, toast } from "sonner";
import {
  BookOpen,
  Calculator,
  CheckCircle2,
  Command,
  Crown,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Package,
  Plus,
  Rocket,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useKasa, type RoleCode } from "@/components/KasaProvider";
import { SUPPORTED_LOCALES, type LocaleCode } from "@/lib/i18n";
import { CURRENCY_META, SUPPORTED_CURRENCIES, type CurrencyCode } from "@/lib/money";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const COMMERCE_NAV: NavItem[] = [
  { href: "/", labelKey: "shell.nav.overview", icon: LayoutDashboard },
  { href: "/pos", labelKey: "shell.nav.pos", icon: Calculator, badge: "POS" },
  { href: "/documents", labelKey: "shell.nav.documents", icon: FileText },
  { href: "/catalog", labelKey: "shell.nav.catalog", icon: Package },
  { href: "/contacts", labelKey: "shell.nav.contacts", icon: Users },
];

const FINANCE_NAV: NavItem[] = [
  { href: "/accounting", labelKey: "shell.nav.accounting", icon: Scale },
  { href: "/outflows", labelKey: "shell.nav.outflows", icon: Wallet },
  {
    href: "/onboarding",
    labelKey: "shell.nav.onboarding",
    icon: ShieldCheck,
    badge: "SHA",
  },
  { href: "/settings", labelKey: "shell.nav.settings", icon: Settings },
];

const EXTRA_NAV_LABELS: Record<LocaleCode, Record<string, string>> = {
  en: {
    "shell.nav.outflows": "Outflows",
    "shell.nav.onboarding": "Migration & Fiscal Seal",
    "shell.nav.launch": "Aurex Launch Page",
    "shell.nav.launchSub": "By Kasa · Public SaaS site",
    "shell.sandbox.badge": "Sandbox",
    "shell.sandbox.roleLabel": "Role:",
    "shell.role.OWNER": "Owner",
    "shell.role.CASHIER": "Cashier",
    "shell.role.ACCOUNTANT": "Accountant",
    "shell.auth.signIn": "Sign In",
    "shell.auth.signOut": "Sign Out",
    "shell.auth.pinLogin": "PIN / Login",
    "shell.auth.switchedRole": "Switched active role to",
    "shell.auth.signedOut": "Signed out",
    "shell.quickPos": "New Sale",
  },
  fa: {
    "shell.nav.outflows": "هزینه‌ها",
    "shell.nav.onboarding": "مهاجرت و گواهی مالی",
    "shell.nav.launch": "صفحه معرفی آئورکس",
    "shell.nav.launchSub": "محصول کاسا · وب‌سایت فروش",
    "shell.sandbox.badge": "نسخه آزمایشی",
    "shell.sandbox.roleLabel": "نقش:",
    "shell.role.OWNER": "مدیر",
    "shell.role.CASHIER": "صندوقدار",
    "shell.role.ACCOUNTANT": "حسابدار",
    "shell.auth.signIn": "ورود",
    "shell.auth.signOut": "خروج",
    "shell.auth.pinLogin": "ورود / پین",
    "shell.auth.switchedRole": "تغییر نقش فعال به",
    "shell.auth.signedOut": "خروج انجام شد",
    "shell.quickPos": "فروش سریع",
  },
  ar: {
    "shell.nav.outflows": "المصروفات",
    "shell.nav.onboarding": "الترحيل والختم المالي",
    "shell.nav.launch": "صفحة إطلاق أوركس",
    "shell.nav.launchSub": "من فريق Kasa · موقع المبيعات",
    "shell.sandbox.badge": "بيئة تجريبية",
    "shell.sandbox.roleLabel": "الدور:",
    "shell.role.OWNER": "المالك",
    "shell.role.CASHIER": "الكاشير",
    "shell.role.ACCOUNTANT": "المحاسب",
    "shell.auth.signIn": "دخول",
    "shell.auth.signOut": "خروج",
    "shell.auth.pinLogin": "دخول / PIN",
    "shell.auth.switchedRole": "تم تبديل الدور إلى",
    "shell.auth.signedOut": "تم تسجيل الخروج",
    "shell.quickPos": "بيع سريع",
  },
  es: {
    "shell.nav.outflows": "Gastos",
    "shell.nav.onboarding": "Migración y Sello Fiscal",
    "shell.nav.launch": "Página de Aurex",
    "shell.nav.launchSub": "Por Kasa · Vista web SaaS",
    "shell.sandbox.badge": "Sandbox",
    "shell.sandbox.roleLabel": "Rol:",
    "shell.role.OWNER": "Propietario",
    "shell.role.CASHIER": "Cajero",
    "shell.role.ACCOUNTANT": "Contable",
    "shell.auth.signIn": "Entrar",
    "shell.auth.signOut": "Salir",
    "shell.auth.pinLogin": "PIN / Acceso",
    "shell.auth.switchedRole": "Rol activo cambiado a",
    "shell.auth.signedOut": "Sesión cerrada",
    "shell.quickPos": "Venta Rápida",
  },
};

const MOBILE_BOTTOM_NAV: NavItem[] = [
  { href: "/", labelKey: "shell.nav.overview", icon: LayoutDashboard },
  { href: "/pos", labelKey: "shell.nav.pos", icon: Calculator },
  { href: "/documents", labelKey: "shell.nav.documents", icon: FileText },
  { href: "/catalog", labelKey: "shell.nav.catalog", icon: Package },
  { href: "/accounting", labelKey: "shell.nav.accounting", icon: BookOpen },
];

const CURRENCY_OPTIONS: { code: CurrencyCode; label: string }[] = [
  { code: "USD", label: "USD $" },
  { code: "EUR", label: "EUR €" },
  { code: "GBP", label: "GBP £" },
  { code: "AED", label: "AED" },
  { code: "IRT", label: "IRT" },
];

const DEMO_ROLES: RoleCode[] = ["OWNER", "CASHIER", "ACCOUNTANT"];

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getInitials(name?: string | null): string {
  if (!name) return "AU";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "AU";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const {
    locale,
    setLocale,
    dir,
    theme,
    toggleTheme,
    lens,
    setLens,
    currency,
    setCurrency,
    setOmniOpen,
    tr,
    workspaceName,
    user,
    demoMode,
    licenseTier,
    switchDemoRole,
    logout,
  } = useKasa();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [switchingRole, setSwitchingRole] = useState<RoleCode | null>(null);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const navLabel = (key: string): string =>
    EXTRA_NAV_LABELS[locale]?.[key] ?? EXTRA_NAV_LABELS.en[key] ?? tr(key);

  const isStandaloneRoute =
    pathname.startsWith("/p/") ||
    pathname.startsWith("/launch") ||
    pathname === "/compare" ||
    pathname.startsWith("/compare/") ||
    pathname === "/login" ||
    pathname.startsWith("/login/");

  // Standalone Public Client Invoice Portal (/p/[token]), SaaS Launch Website (/launch), /compare, & Login (/login):
  // Render children directly full-bleed without merchant sidebar/topbar.
  // Only show floating bottom-end locale/theme controls on /p/ and /login (since /launch has its own top switcher and /compare is static per-locale).
  if (isStandaloneRoute) {
    const showFloatingControls =
      pathname.startsWith("/p/") ||
      pathname === "/login" ||
      pathname.startsWith("/login/");

    return (
      <div className="min-h-screen bg-kasa-canvas text-kasa-fg">
        {children}

        {showFloatingControls && (
          <div
            data-no-print="true"
            className="no-print fixed bottom-4 end-4 z-40 flex items-center gap-1.5 rounded-full border border-kasa-border bg-kasa-surface/90 px-2.5 py-1.5 shadow-kasa-elevated backdrop-blur-md whitespace-nowrap"
          >
            <div className="flex items-center gap-0.5 pe-1 border-e border-kasa-border">
              {SUPPORTED_LOCALES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  className={cn(
                    "shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none uppercase tracking-wider transition-colors",
                    locale === code
                      ? "bg-kasa-accent text-white"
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
              aria-label={theme === "dark" ? tr("common.lightMode") : tr("common.darkMode")}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg transition-colors"
            >
              {theme === "dark" ? (
                <Sun className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        )}

        <Toaster
          richColors
          theme={theme}
          position={dir === "rtl" ? "bottom-left" : "bottom-right"}
        />
      </div>
    );
  }

  const isCashier = user?.role === "CASHIER";
  const visibleFinanceNav = isCashier ? [] : FINANCE_NAV;
  const visibleMobileNav = isCashier
    ? MOBILE_BOTTOM_NAV.filter((item) => item.href !== "/accounting")
    : MOBILE_BOTTOM_NAV;

  const allNavItems = [...COMMERCE_NAV, ...visibleFinanceNav];
  const activeNav =
    [...COMMERCE_NAV, ...FINANCE_NAV].find((item) =>
      isRouteActive(pathname, item.href)
    ) ?? COMMERCE_NAV[0];

  const isAccountant = lens === "ACCOUNTANT";

  const handleRoleSwitch = async (role: RoleCode) => {
    if (switchingRole || user?.role === role) return;
    setSwitchingRole(role);
    try {
      await switchDemoRole(role);
      const roleTitle = navLabel(`shell.role.${role}`);
      toast.success(`${navLabel("shell.auth.switchedRole")} ${roleTitle}`);

      // If switching to Cashier while currently on a finance-only route, move to /pos immediately
      const isFinanceRoute = FINANCE_NAV.some((item) =>
        isRouteActive(pathname, item.href)
      );
      if (role === "CASHIER" && isFinanceRoute) {
        router.push("/pos");
      }
    } finally {
      setSwitchingRole(null);
    }
  };

  const handleSignOut = async () => {
    await logout();
    toast.success(navLabel("shell.auth.signedOut"));
    router.push("/login");
  };

  const renderNavList = (items: NavItem[], groupLabelKey: string) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1">
        <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-kasa-subtle">
          {tr(groupLabelKey)}
        </div>
        {items.map((item) => {
          const active = isRouteActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group relative flex items-center justify-between rounded-lg px-2.5 py-2 text-[13px] transition-all",
                active
                  ? isAccountant
                    ? "bg-kasa-ledger-soft text-kasa-fg font-medium"
                    : "bg-kasa-accent-soft text-kasa-fg font-medium"
                  : "text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
              )}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-y-1.5 start-0 w-[3px] rounded-e-full transition-colors",
                    isAccountant ? "bg-kasa-ledger" : "bg-kasa-accent"
                  )}
                />
              )}
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    active
                      ? isAccountant
                        ? "text-kasa-ledger"
                        : "text-kasa-accent"
                      : "text-kasa-subtle group-hover:text-kasa-fg"
                  )}
                />
                <span className="truncate text-start">{navLabel(item.labelKey)}</span>
              </span>
              {item.badge && (
                <span
                  className={cn(
                    "ms-2 rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide",
                    active
                      ? isAccountant
                        ? "bg-kasa-ledger/15 text-kasa-ledger"
                        : "bg-kasa-accent/15 text-kasa-accent"
                      : "bg-kasa-panel text-kasa-subtle group-hover:bg-kasa-surface"
                  )}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    );
  };

  const renderSidebarContent = () => (
    <>
      {/* Brand Mark + Workspace Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-kasa-border px-4">
        <Link href="/" className="flex items-center gap-2.5 min-w-0 group">
          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-950 dark:bg-zinc-900 border border-zinc-800 text-white shadow-sm">
            <span className="text-xs font-bold tracking-tight">A</span>
            <span className="absolute -top-0.5 -end-0.5 flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-kasa-accent opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-kasa-accent ring-2 ring-kasa-surface" />
            </span>
          </div>
          <div className="min-w-0 text-start">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold tracking-tight text-kasa-fg">
                {locale === "fa" ? "آئورکس" : locale === "ar" ? "أوركس" : "Aurex"}
              </span>
              <span
                className={cn(
                  "rounded px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wider",
                  licenseTier !== "COMMUNITY"
                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    : isAccountant
                    ? "bg-kasa-ledger-soft text-kasa-ledger"
                    : "bg-kasa-accent-soft text-kasa-accent"
                )}
              >
                {licenseTier === "COMMUNITY" ? "v1" : licenseTier}
              </span>
            </div>
            <p className="truncate text-[11px] text-kasa-subtle">
              {workspaceName}
            </p>
          </div>
        </Link>
      </div>

      {/* OmniBar Quick-Trigger Button */}
      <div className="px-3 pt-3 pb-1">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setOmniOpen(true);
          }}
          className="group flex w-full items-center justify-between gap-2 rounded-lg border border-kasa-border bg-kasa-panel/80 px-2.5 py-2 text-start transition-all hover:border-kasa-accent/45 hover:bg-kasa-panel-hover focus:outline-none focus:ring-2 focus:ring-kasa-accent/25"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search className="h-3.5 w-3.5 shrink-0 text-kasa-accent" />
            <span className="truncate text-xs text-kasa-muted group-hover:text-kasa-fg">
              {tr("shell.omnibar.trigger")}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-0.5">
            <kbd className="kasa-kbd">Ctrl</kbd>
            <kbd className="kasa-kbd">K</kbd>
          </span>
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-3">
        {renderNavList(COMMERCE_NAV, "shell.group.commerce")}
        {renderNavList(visibleFinanceNav, "shell.group.finance")}
      </nav>

      {/* Bottom Utility Section: User Avatar/Role Chip + Product Launch Preview + Balanced Badge */}
      <div className="shrink-0 space-y-2 border-t border-kasa-border p-3">
        {/* User Avatar / Role Chip & Sign In / Sign Out */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-kasa-border bg-kasa-panel/50 px-2.5 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold text-white shadow-xs",
                user?.role === "ACCOUNTANT"
                  ? "bg-kasa-ledger"
                  : user?.role === "CASHIER"
                  ? "bg-sky-600"
                  : "bg-kasa-accent"
              )}
            >
              {getInitials(user?.name)}
            </div>
            <div className="min-w-0 text-start">
              <div className="truncate text-xs font-semibold text-kasa-fg">
                {user?.name || "Studio Operator"}
              </div>
              <div className="flex items-center gap-1">
                <span
                  className={cn(
                    "inline-flex items-center rounded px-1 py-0.2 text-[9px] font-bold uppercase tracking-wider",
                    user?.role === "ACCOUNTANT"
                      ? "bg-kasa-ledger/15 text-kasa-ledger"
                      : user?.role === "CASHIER"
                      ? "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                      : "bg-kasa-accent/15 text-kasa-accent"
                  )}
                >
                  {navLabel(`shell.role.${user?.role ?? "OWNER"}`)}
                </span>
              </div>
            </div>
          </div>

          {user && !user.isDemoFallback ? (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              title={navLabel("shell.auth.signOut")}
              className="inline-flex items-center gap-1 rounded-lg border border-kasa-border bg-kasa-surface px-2 py-1 text-[11px] font-semibold text-kasa-muted transition hover:border-kasa-danger/40 hover:text-kasa-danger"
            >
              <LogOut className="h-3 w-3" />
              <span>{navLabel("shell.auth.signOut")}</span>
            </button>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1 rounded-lg border border-kasa-border bg-kasa-surface px-2 py-1 text-[11px] font-semibold text-kasa-muted transition hover:border-kasa-accent hover:text-kasa-fg"
            >
              <LogIn className="h-3 w-3 text-kasa-accent" />
              <span>{navLabel("shell.auth.signIn")}</span>
            </Link>
          )}
        </div>

        <Link
          href="/launch"
          className="group flex items-center justify-between gap-2 rounded-xl border border-kasa-border bg-kasa-surface px-2.5 py-2 text-start transition-all hover:border-kasa-accent/45 hover:bg-kasa-panel"
        >
          <span className="flex items-center gap-2 min-w-0">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-kasa-accent-soft text-kasa-accent">
              <Rocket className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-semibold text-kasa-fg">
                {navLabel("shell.nav.launch")}
              </span>
              <span className="block truncate text-[10px] text-kasa-subtle">
                {navLabel("shell.nav.launchSub")}
              </span>
            </span>
          </span>
          <span className="rounded bg-kasa-panel px-1.5 py-0.5 font-mono text-[10px] font-semibold text-kasa-muted group-hover:text-kasa-accent">
            /launch
          </span>
        </Link>

        {!isCashier && (
          <Link
            href="/accounting"
            className={cn(
              "group block rounded-xl border p-2.5 transition-all",
              isAccountant
                ? "border-kasa-ledger/30 bg-kasa-ledger-soft/60 hover:border-kasa-ledger/50"
                : "border-kasa-border bg-kasa-panel/60 hover:border-kasa-accent/40"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-kasa-fg">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-kasa-accent" />
                <span className="truncate">{tr("shell.ledger.engine")}</span>
              </span>
              <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-kasa-accent" />
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-kasa-muted tabular-nums">
              <span className="truncate">{tr("shell.ledger.verified")}</span>
              <span className="font-mono text-[10px] text-kasa-subtle">
                {CURRENCY_META[currency]?.code ?? currency}
              </span>
            </div>
          </Link>
        )}

        <div className="flex items-center justify-between px-1 pt-0.5 text-[10px] text-kasa-subtle">
          <span>Aurex v1.0</span>
          <a
            href="https://kasaos.space"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium transition hover:text-kasa-accent"
          >
            {locale === "fa"
              ? "محصول کاسا"
              : locale === "ar"
              ? "من تطوير Kasa"
              : locale === "es"
              ? "por Kasa"
              : "by Kasa"}
          </a>
        </div>
      </div>
    </>
  );

  void allNavItems;

  return (
    <div className="min-h-screen bg-kasa-canvas text-kasa-fg">
      {/* Desktop Side Rail (Logical start-0 + border-e flips cleanly between LTR & RTL) */}
      <aside
        data-no-print="true"
        className="no-print hidden md:fixed md:inset-y-0 md:start-0 md:z-30 md:flex md:w-60 md:flex-col border-e border-kasa-border bg-kasa-surface select-none"
      >
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          data-no-print="true"
          className="no-print fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[84vw] flex-col border-e border-kasa-border bg-kasa-surface shadow-kasa-elevated">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation drawer"
              className="absolute top-3.5 end-3 z-20 flex h-7 w-7 items-center justify-center rounded-lg text-kasa-muted hover:bg-kasa-panel hover:text-kasa-fg"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent()}

            {/* Mobile Language Switcher inside Drawer */}
            <div className="border-t border-kasa-border px-3 py-2.5">
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-kasa-subtle">
                {tr("shell.language.label")}
              </div>
              <div className="grid grid-cols-4 gap-1 rounded-lg border border-kasa-border bg-kasa-panel p-0.5">
                {SUPPORTED_LOCALES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLocale(code)}
                    className={cn(
                      "rounded-md py-1 text-xs font-semibold uppercase transition-all",
                      locale === code
                        ? "bg-kasa-surface text-kasa-fg shadow-sm"
                        : "text-kasa-muted hover:text-kasa-fg"
                    )}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area (md:ps-60 offsets start edge logically for both LTR and RTL; print:ps-0 gives full paper width) */}
      <div className="flex min-h-screen flex-col md:ps-60 print:ps-0">
        {/* Compact 1-Line Sandbox Role-Switcher Bar (Rendered when demoMode === true) */}
        {demoMode && (
          <div
            data-no-print="true"
            className="no-print flex items-center justify-between gap-2 overflow-x-auto border-b border-kasa-border bg-zinc-950 px-3 py-1.5 text-[11px] text-zinc-200 whitespace-nowrap sm:px-6"
          >
            <div className="flex shrink-0 items-center gap-2">
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-1 font-semibold leading-none text-emerald-400 whitespace-nowrap">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
                <span>{navLabel("shell.sandbox.badge")}</span>
              </span>

              <span className="hidden shrink-0 leading-none text-zinc-400 whitespace-nowrap sm:inline">
                {navLabel("shell.sandbox.roleLabel")}
              </span>

              <div className="inline-flex shrink-0 items-center rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 whitespace-nowrap">
                {DEMO_ROLES.map((role) => {
                  const active = (user?.role ?? "OWNER") === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      disabled={switchingRole !== null}
                      onClick={() => void handleRoleSwitch(role)}
                      className={cn(
                        "shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-semibold leading-none transition",
                        active
                          ? role === "ACCOUNTANT"
                            ? "bg-indigo-500 text-white shadow-xs"
                            : role === "CASHIER"
                            ? "bg-sky-500 text-white shadow-xs"
                            : "bg-emerald-500 text-zinc-950 shadow-xs"
                          : "text-zinc-400 hover:text-white"
                      )}
                    >
                      {navLabel(`shell.role.${role}`)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
              {!isCashier ? (
                <Link
                  href="/settings#license"
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-bold leading-none uppercase tracking-wider whitespace-nowrap transition",
                    licenseTier !== "COMMUNITY"
                      ? "border-amber-400/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                      : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-emerald-500/50 hover:text-white"
                  )}
                >
                  <Crown className="h-3 w-3 shrink-0" />
                  <span>{licenseTier}</span>
                </Link>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-zinc-800 bg-zinc-900 px-2 py-1 text-[10px] font-bold leading-none uppercase tracking-wider text-zinc-400 whitespace-nowrap">
                  <Crown className="h-3 w-3 shrink-0" />
                  <span>{licenseTier}</span>
                </span>
              )}

              <Link
                href="/login"
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 font-medium leading-none text-zinc-300 whitespace-nowrap transition hover:border-zinc-600 hover:text-white"
              >
                <KeyRound className="h-3 w-3 shrink-0 text-emerald-400" />
                <span>{navLabel("shell.auth.pinLogin")}</span>
              </Link>
            </div>
          </div>
        )}

        {/* Crisp Sticky Top Bar */}
        <header
          data-no-print="true"
          className="no-print sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-kasa-border bg-kasa-surface/85 px-3 backdrop-blur-md sm:px-6"
        >
          {/* Start Cluster: Mobile Menu + Current Context Title + Mobile Omni Trigger */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={tr("shell.mobile.menu")}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-kasa-border bg-kasa-panel text-kasa-muted hover:text-kasa-fg md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate text-sm font-semibold leading-none tracking-tight text-kasa-fg whitespace-nowrap">
                {navLabel(activeNav.labelKey)}
              </span>
              <button
                type="button"
                onClick={() => setOmniOpen(true)}
                aria-label={tr("omni.title")}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-kasa-border bg-kasa-panel px-2 py-1.5 text-[11px] font-medium leading-none text-kasa-muted whitespace-nowrap hover:border-kasa-accent/40 hover:text-kasa-fg md:hidden"
              >
                <Command className="h-3 w-3 shrink-0 text-kasa-accent" />
                <span>Ctrl+K</span>
              </button>
            </div>
          </div>

          {/* End Cluster: Quick POS Pill, Dual-Lens Switch, 4-Locale Pill, 5-Currency Selector, Theme Toggle */}
          <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap sm:gap-2">
            {/* 1-Click Quick POS Sale Action (Visible on every route except /pos) */}
            {pathname !== "/pos" && !pathname.startsWith("/pos/") && (
              <Link
                href="/pos"
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-kasa-accent px-2.5 text-xs font-semibold leading-none text-white whitespace-nowrap shadow-xs transition hover:bg-kasa-accent-hover"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>{navLabel("shell.quickPos")}</span>
              </Link>
            )}

            {/* Signature Dual-Lens Segmented Switch */}
            {!isCashier && (
              <div
                role="group"
                aria-label="Dual-Lens View Switcher"
                className="inline-flex shrink-0 items-center rounded-lg border border-kasa-border bg-kasa-panel p-0.5 whitespace-nowrap"
              >
                <button
                  type="button"
                  onClick={() => setLens("OPERATOR")}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium leading-none whitespace-nowrap transition-all",
                    lens === "OPERATOR"
                      ? "bg-kasa-surface text-kasa-fg ring-1 ring-kasa-accent/45 shadow-[0_0_14px_rgba(16,185,129,0.22)]"
                      : "text-kasa-muted hover:text-kasa-fg"
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full transition-colors",
                      lens === "OPERATOR"
                        ? "bg-kasa-accent shadow-[0_0_6px_#10b981]"
                        : "bg-kasa-subtle/50"
                    )}
                  />
                  <span className="hidden whitespace-nowrap sm:inline">
                    {tr("shell.lens.operatorShort")}
                  </span>
                  <span className="sm:hidden">OP</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLens("ACCOUNTANT")}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium leading-none whitespace-nowrap transition-all",
                    lens === "ACCOUNTANT"
                      ? "bg-kasa-surface text-kasa-fg ring-1 ring-kasa-ledger/50 shadow-[0_0_14px_rgba(99,102,241,0.25)]"
                      : "text-kasa-muted hover:text-kasa-fg"
                  )}
                >
                  <Sparkles
                    className={cn(
                      "h-3 w-3 shrink-0 transition-colors",
                      lens === "ACCOUNTANT" ? "text-kasa-ledger" : "text-kasa-subtle"
                    )}
                  />
                  <span className="hidden whitespace-nowrap sm:inline">
                    {tr("shell.lens.accountantShort")}
                  </span>
                  <span className="sm:hidden">DR/CR</span>
                </button>
              </div>
            )}

            {/* 4-Language Pill Switcher: EN · FA · AR · ES */}
            <div
              role="group"
              aria-label={tr("shell.language.label")}
              className="hidden lg:inline-flex shrink-0 items-center rounded-lg border border-kasa-border bg-kasa-panel p-0.5 whitespace-nowrap"
            >
              {SUPPORTED_LOCALES.map((code: LocaleCode) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  className={cn(
                    "shrink-0 whitespace-nowrap rounded-md px-2 py-1.5 text-[11px] font-semibold leading-none uppercase tracking-wider transition-all",
                    locale === code
                      ? "bg-kasa-surface text-kasa-fg shadow-sm ring-1 ring-kasa-border-strong/50"
                      : "text-kasa-muted hover:text-kasa-fg"
                  )}
                >
                  {code}
                </button>
              ))}
            </div>

            {/* Compact Locale Selector on Tablet (sm..md) */}
            <select
              aria-label={tr("shell.language.label")}
              value={locale}
              onChange={(e) => setLocale(e.target.value as LocaleCode)}
              className="hidden sm:block lg:hidden h-8 shrink-0 whitespace-nowrap rounded-lg border border-kasa-border bg-kasa-panel px-2 text-xs font-semibold leading-none uppercase text-kasa-fg focus:outline-none focus:ring-2 focus:ring-kasa-accent/30"
            >
              {SUPPORTED_LOCALES.map((code) => (
                <option key={code} value={code}>
                  {code.toUpperCase()}
                </option>
              ))}
            </select>

            {/* 5-Currency Selector: USD $ · EUR € · GBP £ · AED · IRT */}
            <select
              aria-label={tr("shell.currency.label")}
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="h-8 shrink-0 whitespace-nowrap rounded-lg border border-kasa-border bg-kasa-panel px-2 text-xs font-semibold leading-none text-kasa-fg tabular-nums transition-colors hover:bg-kasa-panel-hover focus:outline-none focus:ring-2 focus:ring-kasa-accent/30"
            >
              {CURRENCY_OPTIONS.filter((opt) =>
                (SUPPORTED_CURRENCIES as readonly string[]).includes(opt.code)
              ).map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>

            {/* Light / Dark Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark" ? tr("common.lightMode") : tr("common.darkMode")
              }
              title={
                theme === "dark" ? tr("common.lightMode") : tr("common.darkMode")
              }
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-kasa-border bg-kasa-panel text-kasa-muted transition-colors hover:bg-kasa-panel-hover hover:text-kasa-fg focus:outline-none focus:ring-2 focus:ring-kasa-accent/30"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 w-full min-w-0 pb-16 md:pb-0 print:pb-0">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        data-no-print="true"
        className="no-print fixed inset-x-0 bottom-0 z-30 flex h-14 items-center justify-around border-t border-kasa-border bg-kasa-surface/95 px-1 backdrop-blur-md md:hidden"
      >
        {visibleMobileNav.map((item) => {
          const active = isRouteActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium transition-colors",
                active
                  ? isAccountant
                    ? "text-kasa-ledger"
                    : "text-kasa-accent"
                  : "text-kasa-muted hover:text-kasa-fg"
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="max-w-[64px] truncate">{navLabel(item.labelKey)}</span>
            </Link>
          );
        })}
      </nav>

      <Toaster
        richColors
        theme={theme}
        position={dir === "rtl" ? "bottom-left" : "bottom-right"}
      />
    </div>
  );
}
