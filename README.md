# Aurex v1.0 ⚡

**Fast as a register. True as a double-entry general ledger.**

*Open-Core Point of Sale, Shareable Client Invoice Portals & Real-Time Double-Entry Accounting in a Single Container — Engineered by [Kasa (`kasaos.space`)](https://kasaos.space).*

<p align="center">
  <a href="https://app.kasaos.space/launch"><strong>🚀 Live Interactive Sandbox (app.kasaos.space/launch)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://app.kasaos.space/p/kasa-pub-inv-1003"><strong>🧾 Sample Client Portal</strong></a>
  &nbsp;·&nbsp;
  <a href="https://kasaos.space"><strong>✨ Engineered by Kasa (kasaos.space)</strong></a>
</p>

[![License: MIT Core](https://img.shields.io/badge/License-MIT_Open--Core-10b981.svg)](./LICENSE)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-09090b?logo=next.js)](https://nextjs.org)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-5.8_Strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Prisma + SQLite](https://img.shields.io/badge/SQLite-Single--File_WAL-0f172a?logo=sqlite&logoColor=white)](https://www.prisma.io)
[![Double-Entry](https://img.shields.io/badge/Ledger-Strict_Dr_%3D%3D%3D_Cr-6366f1)](#14-account-perpetual-chart-of-accounts)
[![Fiscal Seal](https://img.shields.io/badge/Audit_Chain-SHA--256_Sealed-f59e0b)](#sha-256-tamper-evident-fiscal-hash-chain)
[![i18n LTR/RTL](https://img.shields.io/badge/Locales-EN_%C2%B7_FA_%C2%B7_AR_%C2%B7_ES-10b981)](#native-4-locale-ltrrtl--integer-minor-unit-currencies)
[![Docker 3100](https://img.shields.io/badge/Docker-Port_3100-2496ed?logo=docker&logoColor=white)](#30-second-quickstart)

<p align="center">
  <img src="./docs/assets/kasaos-demo.gif" alt="Aurex Live Demo — Ctrl+K OmniBar, Dual-Lens Double-Entry Ledger, Shareable Client Portal & Persian RTL" width="100%" />
</p>

| **`Ctrl+K` OmniBar & Flow Register (`/pos`)** | **Dual-Lens Outflows (`Dr === Cr` Accountant View)** |
| :---: | :---: |
| ![Ctrl+K OmniBar & Flow Register](./docs/assets/omnibar-pos.png) | ![Dual-Lens Outflows & Double-Entry Pills](./docs/assets/dual-lens-outflows.png) |
| **Shareable Client Invoice Portal (`/p/[token]`)** | **`SHA-256` Fiscal Hash Chain & Native `FA` RTL** |
| ![Shareable Client Invoice Portal](./docs/assets/client-portal.png) | ![SHA-256 Tamper-Evident Fiscal Chain in Persian RTL](./docs/assets/sha256-fiscal-rtl.png) |

---

## Why Aurex? Solving SMB Financial Split-Brain

Small shops, cafés, creative studios, repair labs, and bilingual trading businesses are stuck in **financial split-brain**:

- **The `$180/mo` SaaS Stitch-Up:** You pay `$49–$60/mo` for a fast counter register (like Square Plus), `$38–$140/mo` for accounting (like QuickBooks Online), and `$20/mo` for a brittle sync connector—only to watch partial refunds, proportional order discounts, COGS, and VAT drift out of balance at month-end.
- **The Clunky ERP Alternative:** Legacy ERPs keep bookkeepers happy, but require 14 form clicks just to sell an espresso, break on right-to-left (`RTL`) scripts, and cost thousands in consultant setup.

**Aurex v1.0** (by **Kasa**) eliminates the sync boundary completely. Every counter sale, `Ctrl+K` shorthand invoice, online client payment, stock purchase, operating expense, and partner equity draw writes directly to an **atomic, SHA-256-sealed double-entry general ledger**—while presenting founders with plain-English **Safe-to-Spend Cash** and accountants with instant **GAAP/IFRS financial statements**.

---

## Feature Matrix

| Capability | Architectural Guarantee |
| :--- | :--- |
| **Dual-Lens Financial UX** | Toggle live between **Operator Cash Pulse** (`Safe-to-Spend Cash = Liquid Cash − Protected Sales Tax Reserve − Customer Credits`) and **Accountant Double-Entry Ledger** (14-account Trial Balance, P&L, Balance Sheet `Assets === Liabilities + Equity`, and inline `Dr / Cr` postings). |
| **`<1ms` Deterministic `Ctrl+K` OmniBar** | Zero LLM latency, zero API calls, zero hallucinated unit prices. Type `+ 3x Espresso, 2x Flat White @Sarah -10% #card` to resolve SKUs, attach CRM contacts, allocate proportional integer discounts, and post a balanced invoice + journal entry in one keystroke. |
| **`SHA-256` Tamper-Evident Fiscal Chain** | Every `JournalEntry` hashes `prevHash \| entryNumber \| sourceType \| sourceId \| canonicalLines` from `GENESIS_KASA_FISCAL_SEAL_V1` → `chainHeadHash`. Out-of-band SQLite edits break the cryptographic seal immediately; export signed `.json` Fiscal Audit Certificates in 1 click. |
| **Minimalist Outflows & Partner Draws** | Unified 3-second recording flow for **Inventory Purchases** (auto-enables stock tracking, increments `stockQty`, updates unit `costMinor`, and splits Cash/Bank vs. `2000 Accounts Payable`), **Operating Expenses & Commissions** (`6000`), and **Partner / Owner Draws** (`3100`). |
| **Shareable Client Invoice Portal (`/p/[token]`)** | Standalone Stripe-grade payment portal with indicative 5-currency FX preview (`USD`, `EUR`, `GBP`, `AED`, `IRT`), 4-language switcher, PDF export, and 1-click payment settling `1200 Accounts Receivable` → `1010 Card & Bank Clearing`. |
| **3 Native Print Layouts** | Switch any invoice, quote, or POS ticket between **Editorial** (client-facing card), **Swiss Minimal A4**, and **80mm Thermal POS Receipt**. |
| **4-Locale Native `LTR/RTL` (`EN · FA · AR · ES`)** | Built 100% on CSS logical properties (`ps-`, `pe-`, `ms-`, `me-`, `border-s`, `text-start`). Includes offline bundled `Vazirmatn` typography and **Jalali Solar Hijri** (`fa-IR-u-ca-persian`) dates for Persian—zero external Google Fonts requests. |
| **Integer Minor-Unit Money Engine** | Zero IEEE-754 floating-point math anywhere. Exact minor-unit scaling (`100` for `USD`, `EUR`, `GBP`, `AED`; `1` for zero-decimal `IRT`) with deterministic remainder distribution across multi-tax return & discount lines. |
| **RBAC, Shift Z-Reports & CSV Migrator** | Role-based access (`OWNER`, `CASHIER`, `ACCOUNTANT`) with PIN/cookie sessions, cash drawer Z-Report variance checks, `>= 15%` discount fraud alerts, 60-second CSV import from **Square, QuickBooks & Zoho**, and 5 turnkey regional VAT presets. |

---

## 30-Second Quickstart

### Option A: Docker Compose (Recommended — Zero Dependencies)

Spins up Aurex on **port `3100`** with persistent SQLite storage (`/app/data/kasa.db`), automatic schema migration, and a realistic starter workspace on first boot:

```bash
git clone https://github.com/samanboss44-wq/kasa-os.git
cd kasa-os
docker compose up -d
```

Open:
- **Interactive Launch Sandbox & `Ctrl+K` Playground:** [`http://localhost:3100/launch`](http://localhost:3100/launch)
- **Live Operator / Accountant Workspace:** [`http://localhost:3100`](http://localhost:3100)
- **Sample Public Client Invoice Portal:** [`http://localhost:3100/p/kasa-pub-inv-1003`](http://localhost:3100/p/kasa-pub-inv-1003)

### Option B: Local Node.js Development (`Node 20+` & `pnpm`)

```bash
git clone https://github.com/samanboss44-wq/kasa-os.git
cd kasa-os
cp .env.example .env

pnpm install && pnpm db:push && pnpm db:seed && pnpm dev
```

#### Default Seeded Accounts (Sandbox / First Boot)

| Role | Email | Password | Quick POS PIN | Access Scope |
| :--- | :--- | :--- | :--- | :--- |
| **`OWNER`** | `owner@kasaos.dev` | `kasa1234` | `1111` | Full POS, Outflows/Partner Draws, Ledger, Settings & Licensing |
| **`CASHIER`** | `cashier@kasaos.dev` | `kasa1234` | `2222` | Flow Register POS (`/pos`), Invoices, Catalog & Contacts |
| **`ACCOUNTANT`** | `cpa@kasaos.dev` | `kasa1234` | `3333` | Double-Entry Ledger, Outflows, Z-Reports & SHA-256 Fiscal Audit Export |

> **Production Lockdown:** Before exposing a private business instance to the public internet, set `KASA_DEMO_MODE="false"`, `KASA_AUTH_STRICT="true"`, and a strong 32-byte `KASA_AUTH_SECRET` (`openssl rand -hex 32`), then rotate default credentials.

---

## Architecture & Engineering Deep Dive

```mermaid
flowchart LR
  subgraph UX["Dual-Lens Client Experience (LTR/RTL · Light/Dark)"]
    Omni["<1ms Ctrl+K OmniBar Parser"]
    POS["Flow Register (/pos) & Outflows"]
    Portal["Public Client Portal (/p/[token])"]
    Pulse["Operator Cash Pulse <-> Accountant Ledger"]
  end

  subgraph Core["Deterministic Financial Core (src/lib/*)"]
    Money["Integer Minor-Unit Money & Tax Engine"]
    Ledger["14-Account Double-Entry Validator (sum Dr === sum Cr)"]
    Seal["SHA-256 Tamper-Evident Fiscal Chain"]
  end

  subgraph Store["Single-File Persistence"]
    DB[("Prisma + SQLite (/app/data/kasa.db)")]
  end

  Omni --> POS
  Omni --> Money
  POS --> Money
  Portal --> Ledger
  Money --> Ledger
  Ledger --> Seal
  Seal --> DB
  DB --> Pulse
```

### `<1ms` Deterministic `Ctrl+K` Transaction Grammar

Press `Ctrl+K` (or `⌘K`) from any screen to issue balanced documents or navigate at keyboard speed without waiting on cloud AI calls:

```text
+ 3x Espresso, 2x Flat White @Sarah -10% #card
2*Laptop Stand, 1*USB Hub @Mateo #quote
+ 1x Ceramic Vessel = 145 @Layla #cash
```

Built-in workspace commands also execute instantaneously: `/pos`, `/accounting`, `lens accountant`, `lens operator`, `theme dark`, `lang fa`, `lang ar`, `lang es`.

### `SHA-256` Tamper-Evident Fiscal Hash Chain

Inspired by European fiscal cash-register standards (NF525 / Fiskaly), every journal entry commits to the immutable history before it:

$$\text{hash}_n = \text{SHA256}\left(\text{hash}_{n-1} \,\|\, \text{entryNumber}_n \,\|\, \text{sourceType}_n \,\|\, \text{sourceId}_n \,\|\, \text{canonicalLines}_n\right)$$

Any direct modification to historical amounts inside `kasa.db` immediately invalidates the chain head hash in `/onboarding` and `/api/moat/integrity`.

### 14-Account Perpetual Chart of Accounts

Every financial event enforces $\sum \text{Dr} \equiv \sum \text{Cr} > 0$ inside a single database transaction:

| Code | Account Name | Category | Normal | Automated Double-Entry Triggers |
| :--- | :--- | :--- | :--- | :--- |
| `1000` | Cash on Hand | `ASSET` | `Dr` | Cash POS tickets, AR cash receipts, cash purchases/expenses/draws |
| `1010` | Card & Bank Clearing | `ASSET` | `Dr` | Card POS tickets, `/p/[token]` portal payments, bank outflows/draws |
| `1200` | Accounts Receivable | `ASSET` | `Dr` | Unpaid/deposit B2B invoices, AR settlements, credit sales returns |
| `1300` | Inventory Asset | `ASSET` | `Dr` | Stock purchases (auto-increments `stockQty`), perpetual COGS & restocks |
| `2000` | Accounts Payable | `LIABILITY` | `Cr` | Credit/partial-paid vendor inventory purchases & supplier settlements |
| `2100` | Sales Tax Payable | `LIABILITY` | `Cr` | Output VAT/GST collected (locked out of *Safe-to-Spend Cash*), tax reversals |
| `2200` | Customer Credits | `LIABILITY` | `Cr` | Overpayments & store-credit return liabilities |
| `3000` | Owner Equity | `EQUITY` | `Cr` | Opening capital & retained period earnings |
| `3100` | Owner Draws | `EQUITY` | `Dr` | Partner & owner profit distributions (`Outflow: PARTNER_DRAW`) |
| `4000` | Sales Revenue | `REVENUE` | `Cr` | Net merchandise product revenue |
| `4100` | Service Revenue | `REVENUE` | `Cr` | Net studio, repair & consulting service revenue |
| `4900` | Sales Returns & Allowances | `REVENUE` | `Dr` | Contra-revenue postings on partial or full item returns |
| `5000` | Cost of Goods Sold | `EXPENSE` | `Dr` | Perpetual unit cost recognition on stock-tracked product sales |
| `6000` | Operating Expenses | `EXPENSE` | `Dr` | Commissions, rent, utilities, software & shop supplies (`Outflow: EXPENSE`) |

---

## 1-Click Cloud Self-Hosting

Because Aurex packages Next.js 15, Prisma, and single-file SQLite into one self-contained container on port `3100`, it runs effortlessly on a `$4–$6/mo` VPS or PaaS with zero external Postgres/Redis clusters to maintain.

### 1. Coolify (`coolify-compose.yml`)

Aurex ships with a native Coolify Compose template (`coolify-compose.yml`) pre-wired with automatic 64-char secret generation and healthchecks:

1. In Coolify, click **+ New Resource** → **Public Repository** (or **Docker Compose**).
2. Enter `https://github.com/samanboss44-wq/kasa-os` and set **Docker Compose Location** to `/coolify-compose.yml`.
3. Assign your custom domain (e.g., `https://pos.yourdomain.com` mapped to port `3100`) and click **Deploy**.
   - Coolify automatically provisions Let's Encrypt HTTPS, generates `KASA_AUTH_SECRET` & `KASA_LICENSE_SECRET`, mounts the persistent `kasa-data` volume at `/app/data`, and sets `KASA_DEMO_MODE=false` + `KASA_AUTH_STRICT=true`.

### 2. Railway (`railway.json`)

Aurex includes `railway.json` for zero-config Dockerfile builds and `/launch` health verification:

1. In Railway, click **New Project** → **Deploy from GitHub repo** → select your `kasa-os` fork/repository.
2. Right-click the deployed service → **Attach Volume** → set Mount Path to **`/app/data`** (persists `/app/data/kasa.db` across redeploys).
3. Under **Variables**, add:
   ```env
   PORT=3100
   DATABASE_URL=file:/app/data/kasa.db
   KASA_AUTH_SECRET=<output of openssl rand -hex 32>
   KASA_DEMO_MODE=false
   KASA_AUTH_STRICT=true
   ```
4. Under **Settings → Networking**, click **Generate Domain** on port `3100`.

### 3. Elestio (Managed Self-Hosting + Automated Backups)

1. In the Elestio Dashboard, choose **CI/CD** → **GitHub / Docker Compose** on any `$7+/mo` cloud VM (Hetzner / Netcup / DigitalOcean).
2. Point to `https://github.com/samanboss44-wq/kasa-os` using `docker-compose.yml`, target port **`3100`**, and add `KASA_AUTH_SECRET`, `KASA_DEMO_MODE=false`, and `KASA_AUTH_STRICT=true` in the `.env` editor.
3. Enable Elestio's automated daily volume snapshots on `/app/data` (or export portable JSON snapshots anytime from `/settings`).

---

## Environment Variables Reference

See [`.env.example`](./.env.example) for a ready-to-copy template:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | `file:./kasa.db` | SQLite database path (`file:/app/data/kasa.db` inside Docker). |
| `KASA_AUTH_SECRET` | *Required in prod* | HMAC-SHA256 secret signing `kasa_session` auth cookies. |
| `KASA_LICENSE_SECRET` | *Maintainer secret* | HMAC-SHA256 secret verifying/minting offline `AUREX-PRO-*` & `AUREX-AGENCY-*` keys (backwards-compatible with `KASA-*`). |
| `KASA_DEMO_MODE` | `false` (Docker) | When `"true"`, runs as a zero-signup public sandbox and auto-resets SQLite every 60 minutes. |
| `KASA_AUTH_STRICT` | `false` | When `"true"`, enforces authenticated `kasa_session` cookies on all non-public routes. |
| `NEXT_PUBLIC_CHECKOUT_PRO_URL` | `""` | Merchant-of-Record checkout URL for the `$199` Pro Lifetime tier. |
| `NEXT_PUBLIC_CHECKOUT_AGENCY_URL` | `""` | Merchant-of-Record checkout URL for the `$599` Agency 10-Workspace tier. |
| `NEXT_PUBLIC_CHECKOUT_CLOUD_URL` | `""` | Checkout URL for the `$24/mo` Managed Cloud plan. |
| `POLAR_WEBHOOK_SECRET` | `""` | Polar.sh webhook signing secret for `/api/webhooks/license` key issuance. |
| `PADDLE_WEBHOOK_SECRET` | `""` | Paddle webhook signing secret for `/api/webhooks/license` key issuance. |

---

## Open-Core Licensing & Commercial Editions

Aurex follows a transparent **Open-Core MIT** model: the entire POS, `Ctrl+K` OmniBar, Outflows/Partner Draws engine, 14-account double-entry ledger, and 4-locale RTL/LTR stack in this repository are **MIT-licensed** ([`LICENSE`](./LICENSE)) with 1-click JSON export and zero vendor lock-in.

Organizations and IT integrators who want turnkey commercial white-labeling and signed audit artifacts can activate an offline cryptographic license key (`AUREX-PRO-...` or `AUREX-AGENCY-...`) inside **`/settings`**—with **zero phone-home telemetry** required.

| Feature / Right | **Community** (Open-Core) | **Pro Self-Hosted** *(Most Popular)* | **Agency & Integrator** | **Aurex Cloud** |
| :--- | :---: | :---: | :---: | :---: |
| **Pricing** | **`$0` Forever** (MIT) | **`$199` One-Time** (Lifetime) | **`$599` One-Time** (Lifetime) | **`$24 / mo`** (`$228/yr`) |
| **Workspaces & Staff Seats** | 1 Workspace · Unlimited Seats | 1 Business · Unlimited Seats | **Up to 10 Client Businesses** | 1 Managed Workspace · Unlimited Seats |
| **Flow POS, `Ctrl+K` & 14-Account Ledger** | ✅ Included | ✅ Included | ✅ Included | ✅ Included |
| **Outflows, Auto-Stock Purchases & Partner Draws** | ✅ Included | ✅ Included | ✅ Included | ✅ Included |
| **4-Locale `LTR/RTL` (`EN · FA · AR · ES`) & 5 Currencies** | ✅ Included | ✅ Included | ✅ Included | ✅ Included |
| **Public Client Invoice Portal (`/p/[token]`)** | *Powered by Aurex · Kasa* badge | **White-Label** (Custom Brand, No Badge) | **Full White-Label** across 10 Clients | **Custom Domain** (`pay.brand.com`) |
| **Signed `SHA-256` Fiscal Audit Certificate (`.json`)** | Live Hash Verifier in UI | **Signed Downloadable Audit Certificate** | **Signed Certificates for All Clients** | **Signed Certificates + 7-Yr Archive** |
| **CSV Migrator (Square / QuickBooks / Zoho) & 5 Packs** | Starter Presets & Preview | **Unlimited Batch CSV Migrations** | **Unlimited Multi-Client Migrations** | **Unlimited + Concierge Onboarding** |
| **Hosting, SSL & Daily Encrypted Backups** | Self-Hosted (`Docker`) | Self-Hosted (`Docker` / `Coolify`) | Self-Hosted / Client VPS | **Fully Managed Zero-Ops Cloud** |

---

## Verification & CI Suite

Every push and pull request runs the full TypeScript and ledger invariant pipeline ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml)):

```bash
pnpm typecheck   # Strict TypeScript compiler check (0 errors)
pnpm test        # Vitest suite: integer money math, Dr===Cr invariants, outflows, RBAC & HMAC licenses
pnpm build       # Production Next.js 15 build verification
```

---

## Native 4-Locale Overview · راهنمای چندزبانه

- **🇮🇷 فارسی (`FA · RTL`):** سیستم‌عامل مالی و صندوق فروش هسته-باز با نمای دوگانهٔ مدیر/حسابدار، ثبت ۳ ثانیه‌ای خرید کالا (با افزایش خودکار موجودی)، هزینه‌ها و برداشت شرکا، نوار فرمان `Ctrl+K`، پرتال پرداخت مشتری (`/p/[token]`)، زنجیرهٔ هش مالیاتی `SHA-256`، فونت آفلاین وزیرمتن، تقویم شمسی و ارز تومان (`IRT`). راهنمای استقرار ابری و اتصال درگاه پرداخت: [`docs/DEPLOYMENT-AND-PAYMENTS.fa.md`](./docs/DEPLOYMENT-AND-PAYMENTS.fa.md).
- **🇦🇪 العربية (`AR · RTL`):** نظام نقاط بيع وفوترة ومحاسبة مزدوجة القيد مفتوح النواة (`Dr === Cr`) مع عدسة مزدوجة للتاجر والمحاسب، بوابة دفع تفاعلية للعملاء بخمس عملات (`AED`, `USD`, `EUR`, `GBP`, `IRT`)، ختم تدقيق ضريبي `SHA-256`، ودعم عربي أصيل بالاتجاه من اليمين إلى اليسار.
- **🇪🇸 Español (`ES · LTR`):** Plataforma *open-core* de TPV rápido, portal de facturación para clientes y contabilidad real por partida doble en un solo contenedor Docker (`SQLite`, puerto `3100`), con barra de comandos `Ctrl+K`, compras con stock automático, retiros de socios y sello fiscal criptográfico `SHA-256`.

---

## License

Released under the [MIT License](./LICENSE). Built with precision for independent merchants, studios, accountants, and self-hosters worldwide.
