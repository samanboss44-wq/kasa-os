import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        kasa: {
          canvas: "var(--kasa-canvas)",
          surface: "var(--kasa-surface)",
          panel: "var(--kasa-panel)",
          "panel-hover": "var(--kasa-panel-hover)",
          border: "var(--kasa-border)",
          "border-strong": "var(--kasa-border-strong)",
          fg: "var(--kasa-fg)",
          muted: "var(--kasa-fg-muted)",
          subtle: "var(--kasa-fg-subtle)",
          accent: {
            DEFAULT: "#10b981",
            hover: "#059669",
            soft: "var(--kasa-accent-soft)",
            ring: "rgba(16, 185, 129, 0.28)",
          },
          ledger: {
            DEFAULT: "#6366f1",
            hover: "#4f46e5",
            soft: "var(--kasa-ledger-soft)",
            ring: "rgba(99, 102, 241, 0.28)",
          },
          success: "#10b981",
          warning: "#f59e0b",
          danger: "#ef4444",
          info: "#3b82f6",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Vazirmatn",
          "system-ui",
          "sans-serif",
        ],
        rtl: [
          "Vazirmatn",
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "system-ui",
          "sans-serif",
        ],
        mono: [
          "JetBrains Mono",
          "SFMono-Regular",
          "ui-monospace",
          "Menlo",
          "Consolas",
          "monospace",
        ],
      },
      boxShadow: {
        "kasa-card": "var(--kasa-shadow-card)",
        "kasa-elevated": "var(--kasa-shadow-elevated)",
        "kasa-omnibar": "var(--kasa-shadow-omnibar)",
      },
      borderRadius: {
        xl: "0.75rem",
        "2xl": "1rem",
      },
    },
  },
  plugins: [],
};

export default config;
