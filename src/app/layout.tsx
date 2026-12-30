import type { Metadata } from "next";
import "./globals.css";
import { KasaProvider } from "@/components/KasaProvider";
import { AppShell } from "@/components/AppShell";
import { OmniBar } from "@/components/OmniBar";

export const metadata: Metadata = {
  title: "Aurex — Modern Commerce & Double-Entry Operating System",
  description:
    "Aurex v1.0 by Kasa — Open-core international Point of Sale, Natural Transaction OmniBar, Shareable Client Invoice Portal, and Real Double-Entry Ledger Engine.",
};

const ZERO_FLICKER_INIT_SCRIPT = `
(function() {
  try {
    var theme = localStorage.getItem("kasa_theme_v1");
    var isDark = theme === "dark" || (!theme && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    var root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
      root.style.colorScheme = "dark";
    } else {
      root.classList.remove("dark");
      root.style.colorScheme = "light";
    }
    var locale = localStorage.getItem("kasa_locale_v1");
    if (locale === "fa" || locale === "ar" || locale === "es" || locale === "en") {
      root.lang = locale;
      root.dir = (locale === "fa" || locale === "ar") ? "rtl" : "ltr";
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          href="/fonts/Estedad-Variable.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <script
          dangerouslySetInnerHTML={{ __html: ZERO_FLICKER_INIT_SCRIPT }}
        />
      </head>
      <body className="min-h-screen bg-kasa-canvas text-kasa-fg antialiased">
        <KasaProvider>
          <AppShell>{children}</AppShell>
          <OmniBar />
        </KasaProvider>
      </body>
    </html>
  );
}
