"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Delete,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useKasa, type RoleCode } from "@/components/KasaProvider";
import type { LocaleCode } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface LoginCopy {
  backToWorkspace: string;
  title: string;
  subtitle: string;
  tabPin: string;
  tabEmail: string;
  pinPrompt: string;
  clearBtn: string;
  unlockPinBtn: string;
  emailLabel: string;
  passwordLabel: string;
  signInBtn: string;
  signingIn: string;
  sandboxTitle: string;
  roleOwner: string;
  roleCashier: string;
  roleAccountant: string;
  invalidError: string;
  welcomeToast: string;
}

const LOGIN_COPY: Record<LocaleCode, LoginCopy> = {
  en: {
    backToWorkspace: "Back to Workspace",
    title: "Sign in to Aurex",
    subtitle: "Operator POS PIN pad or workspace email & password",
    tabPin: "Quick PIN Pad",
    tabEmail: "Email & Password",
    pinPrompt: "Enter 4-digit staff PIN",
    clearBtn: "Clear",
    unlockPinBtn: "Unlock Terminal",
    emailLabel: "Work Email",
    passwordLabel: "Password",
    signInBtn: "Sign In",
    signingIn: "Verifying...",
    sandboxTitle: "1-Tap Sandbox Quick-Fill",
    roleOwner: "Owner",
    roleCashier: "Cashier",
    roleAccountant: "Accountant",
    invalidError: "Invalid credentials or PIN code.",
    welcomeToast: "Signed in as",
  },
  fa: {
    backToWorkspace: "بازگشت به محیط کاری",
    title: "ورود به سیستم آئورکس — Aurex",
    subtitle: "ورود سریع صندوقدار با رمز ۴ رقمی یا ایمیل و گذرواژه",
    tabPin: "پین‌کد سریع",
    tabEmail: "ایمیل و رمز عبور",
    pinPrompt: "پین ۴ رقمی پرسنل را وارد کنید",
    clearBtn: "پاک",
    unlockPinBtn: "بازگشایی پایانه",
    emailLabel: "ایمیل سازمانی",
    passwordLabel: "رمز عبور",
    signInBtn: "ورود به حساب",
    signingIn: "در حال بررسی...",
    sandboxTitle: "ورود ۱-کلیکی نسخه آزمایشی",
    roleOwner: "مدیر",
    roleCashier: "صندوقدار",
    roleAccountant: "حسابدار",
    invalidError: "ایمیل، رمز عبور یا کد پین نادرست است.",
    welcomeToast: "ورود موفق با نقش",
  },
  ar: {
    backToWorkspace: "العودة لمساحة العمل",
    title: "تسجيل الدخول إلى أوركس — Aurex",
    subtitle: "لوحة رمز PIN السريع أو البريد الإلكتروني وكلمة المرور",
    tabPin: "رمز PIN السريع",
    tabEmail: "البريد وكلمة المرور",
    pinPrompt: "أدخل رمز PIN المكون من 4 أرقام",
    clearBtn: "مسح",
    unlockPinBtn: "فتح نقطة البيع",
    emailLabel: "البريد الإلكتروني",
    passwordLabel: "كلمة المرور",
    signInBtn: "تسجيل الدخول",
    signingIn: "جارٍ التحقق...",
    sandboxTitle: "تعبئة فورية للوضع التجريبي",
    roleOwner: "المالك",
    roleCashier: "الكاشير",
    roleAccountant: "المحاسب",
    invalidError: "بيانات الدخول أو رمز PIN غير صحيح.",
    welcomeToast: "تم تسجيل الدخول باسم",
  },
  es: {
    backToWorkspace: "Volver al Espacio",
    title: "Iniciar sesión en Aurex",
    subtitle: "Teclado PIN rápido de TPV o correo y contraseña",
    tabPin: "Teclado PIN",
    tabEmail: "Email y Clave",
    pinPrompt: "Introduce tu PIN de 4 dígitos",
    clearBtn: "Borrar",
    unlockPinBtn: "Desbloquear TPV",
    emailLabel: "Correo Electrónico",
    passwordLabel: "Contraseña",
    signInBtn: "Iniciar Sesión",
    signingIn: "Verificando...",
    sandboxTitle: "Acceso Rápido Sandbox (1 Clic)",
    roleOwner: "Propietario",
    roleCashier: "Cajero",
    roleAccountant: "Contable",
    invalidError: "Credenciales o código PIN inválidos.",
    welcomeToast: "Sesión iniciada como",
  },
};

const DEMO_ACCOUNTS: Array<{
  role: RoleCode;
  email: string;
  password: string;
  pin: string;
  badgeColor: string;
}> = [
  {
    role: "OWNER",
    email: "owner@kasaos.dev",
    password: "kasa1234",
    pin: "1111",
    badgeColor: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
  {
    role: "CASHIER",
    email: "cashier@kasaos.dev",
    password: "kasa1234",
    pin: "2222",
    badgeColor: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-400",
  },
  {
    role: "ACCOUNTANT",
    email: "cpa@kasaos.dev",
    password: "kasa1234",
    pin: "3333",
    badgeColor: "border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { locale, workspaceName, demoMode, refreshAuth, setLens } = useKasa();
  const copy = LOGIN_COPY[locale] ?? LOGIN_COPY.en;

  const [mode, setMode] = useState<"PIN" | "EMAIL">("PIN");
  const [pin, setPin] = useState<string>("");
  const [email, setEmail] = useState<string>("owner@kasaos.dev");
  const [password, setPassword] = useState<string>("kasa1234");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const submitLogin = useCallback(
    async (payload: { email?: string; password?: string; pinCode?: string }) => {
      if (submitting) return;
      setSubmitting(true);
      setError(null);
      try {
        const res = await fetch("/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "LOGIN",
            ...payload,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.user) {
          setError(data?.error || copy.invalidError);
          if (payload.pinCode) {
            setPin("");
          }
          return;
        }

        const role = data.user.role as RoleCode;
        setLens(role === "ACCOUNTANT" ? "ACCOUNTANT" : "OPERATOR");
        await refreshAuth();
        toast.success(`${copy.welcomeToast} ${data.user.name}`);
        router.push(role === "CASHIER" ? "/pos" : "/");
      } catch {
        setError(copy.invalidError);
      } finally {
        setSubmitting(false);
      }
    },
    [submitting, copy.invalidError, copy.welcomeToast, setLens, refreshAuth, router]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (submitting) return;
      setError(null);
      setPin((prev) => {
        if (prev.length >= 4) return prev;
        const next = `${prev}${digit}`;
        if (next.length === 4) {
          setTimeout(() => {
            void submitLogin({ pinCode: next });
          }, 80);
        }
        return next;
      });
    },
    [submitting, submitLogin]
  );

  // Physical keyboard support when PIN tab is active
  useEffect(() => {
    if (mode !== "PIN") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= "0" && e.key <= "9") {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        setPin((prev) => prev.slice(0, -1));
      } else if (e.key === "Escape") {
        setPin("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, handleDigit]);

  const handleQuickFill = (acct: (typeof DEMO_ACCOUNTS)[number]) => {
    setError(null);
    setEmail(acct.email);
    setPassword(acct.password);
    if (mode === "PIN") {
      setPin(acct.pin);
      void submitLogin({ pinCode: acct.pin });
    } else {
      void submitLogin({ email: acct.email, password: acct.password });
    }
  };

  const roleLabel = (role: RoleCode) =>
    role === "CASHIER"
      ? copy.roleCashier
      : role === "ACCOUNTANT"
      ? copy.roleAccountant
      : copy.roleOwner;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-kasa-canvas px-4 py-10 text-kasa-fg">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-96 bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(16,185,129,0.15),transparent)]"
      />

      <div className="relative z-10 w-full max-w-md space-y-5">
        {/* Top Back Link */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-kasa-muted transition hover:text-kasa-fg"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{copy.backToWorkspace}</span>
          </Link>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-kasa-subtle">
            <ShieldCheck className="h-3.5 w-3.5 text-kasa-accent" />
            <span>PBKDF2 · HMAC-SHA256</span>
          </span>
        </div>

        {/* Login Card */}
        <div className="kasa-card overflow-hidden p-6 sm:p-7 space-y-5">
          {/* Brand Header */}
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-white shadow-sm">
              <span className="text-sm font-bold">A</span>
              <span className="absolute -top-0.5 -end-0.5 h-2.5 w-2.5 rounded-full bg-kasa-accent ring-2 ring-kasa-surface" />
            </div>
            <div className="text-start">
              <h1 className="text-lg font-bold tracking-tight text-kasa-fg">
                {copy.title}
              </h1>
              <p className="text-xs text-kasa-muted">
                {workspaceName} · {copy.subtitle}
              </p>
            </div>
          </div>

          {/* Mode Tabs: Quick PIN Pad | Email & Password */}
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-kasa-border bg-kasa-panel p-1">
            <button
              type="button"
              onClick={() => {
                setMode("PIN");
                setError(null);
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition",
                mode === "PIN"
                  ? "bg-kasa-surface text-kasa-fg shadow-xs ring-1 ring-kasa-border-strong/50"
                  : "text-kasa-muted hover:text-kasa-fg"
              )}
            >
              <KeyRound className="h-3.5 w-3.5 text-kasa-accent" />
              <span>{copy.tabPin}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("EMAIL");
                setError(null);
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition",
                mode === "EMAIL"
                  ? "bg-kasa-surface text-kasa-fg shadow-xs ring-1 ring-kasa-border-strong/50"
                  : "text-kasa-muted hover:text-kasa-fg"
              )}
            >
              <Mail className="h-3.5 w-3.5 text-kasa-ledger" />
              <span>{copy.tabEmail}</span>
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          {/* TAB 1: QUICK PIN PAD */}
          {mode === "PIN" ? (
            <div className="space-y-4">
              <div className="text-center space-y-2.5">
                <p className="text-xs font-medium text-kasa-muted">
                  {copy.pinPrompt}
                </p>
                <div
                  dir="ltr"
                  className="flex items-center justify-center gap-3 py-1"
                >
                  {[0, 1, 2, 3].map((idx) => {
                    const filled = idx < pin.length;
                    return (
                      <div
                        key={idx}
                        className={cn(
                          "flex h-11 w-11 items-center justify-center rounded-xl border text-lg font-bold transition-all",
                          filled
                            ? "border-kasa-accent bg-kasa-accent-soft text-kasa-accent scale-105"
                            : "border-kasa-border bg-kasa-panel/60 text-kasa-subtle"
                        )}
                      >
                        {filled ? "●" : ""}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div dir="ltr" className="grid grid-cols-3 gap-2">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDigit(d)}
                    className="flex h-12 items-center justify-center rounded-xl border border-kasa-border bg-kasa-surface font-mono text-base font-bold text-kasa-fg shadow-2xs transition hover:border-kasa-accent hover:bg-kasa-panel active:scale-95 disabled:opacity-50"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setPin("")}
                  className="flex h-12 items-center justify-center rounded-xl border border-kasa-border bg-kasa-panel text-xs font-semibold text-kasa-muted transition hover:text-kasa-fg"
                >
                  {copy.clearBtn}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDigit("0")}
                  className="flex h-12 items-center justify-center rounded-xl border border-kasa-border bg-kasa-surface font-mono text-base font-bold text-kasa-fg shadow-2xs transition hover:border-kasa-accent hover:bg-kasa-panel active:scale-95 disabled:opacity-50"
                >
                  0
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setPin((prev) => prev.slice(0, -1))}
                  aria-label="Backspace"
                  className="flex h-12 items-center justify-center rounded-xl border border-kasa-border bg-kasa-panel text-kasa-muted transition hover:text-kasa-fg"
                >
                  <Delete className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={submitting || pin.length < 4}
                onClick={() => void submitLogin({ pinCode: pin })}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-kasa-accent px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover disabled:opacity-50"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{submitting ? copy.signingIn : copy.unlockPinBtn}</span>
              </button>
            </div>
          ) : (
            /* TAB 2: EMAIL + PASSWORD */
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitLogin({ email: email.trim(), password });
              }}
              className="space-y-4 text-xs"
            >
              <div className="text-start">
                <label className="mb-1 block font-medium text-kasa-muted">
                  {copy.emailLabel}
                </label>
                <input
                  type="email"
                  dir="ltr"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@kasaos.dev"
                  className="w-full rounded-xl border border-kasa-border bg-kasa-surface px-3.5 py-2.5 font-mono text-xs text-kasa-fg focus:border-kasa-accent focus:outline-none"
                />
              </div>

              <div className="text-start">
                <label className="mb-1 block font-medium text-kasa-muted">
                  {copy.passwordLabel}
                </label>
                <input
                  type="password"
                  dir="ltr"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-kasa-border bg-kasa-surface px-3.5 py-2.5 font-mono text-xs text-kasa-fg focus:border-kasa-accent focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-kasa-accent px-4 py-3 text-xs font-semibold text-white shadow-sm transition hover:bg-kasa-accent-hover disabled:opacity-50"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{submitting ? copy.signingIn : copy.signInBtn}</span>
              </button>
            </form>
          )}

          {/* 1-Tap Demo Quick-Fill Pills (shown when demoMode is active) */}
          {demoMode && (
            <div className="space-y-2.5 border-t border-kasa-border pt-4">
              <div className="flex items-center justify-between text-[11px] font-semibold text-kasa-muted">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5 text-kasa-accent" />
                  <span>{copy.sandboxTitle}</span>
                </span>
                <span className="font-mono text-[10px] text-kasa-subtle">
                  pw: kasa1234
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.role}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleQuickFill(acct)}
                    className={cn(
                      "flex flex-col items-center justify-center gap-0.5 rounded-xl border px-2 py-2 text-center transition hover:opacity-90 disabled:opacity-50",
                      acct.badgeColor
                    )}
                  >
                    <span className="text-xs font-bold">
                      {roleLabel(acct.role)}
                    </span>
                    <span className="font-mono text-[10px] opacity-85">
                      PIN {acct.pin}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
