# KasaOS — Zero-Human Launch & Distribution Kit 🚀

Ready-to-publish English copy for launching and distributing **KasaOS** across high-signal technical, founder, and SMB channels with **zero ad spend** and **zero sales calls**.

> **Official Production URLs:** Primary CTAs point directly to `https://app.kasaos.space/launch` (interactive `Ctrl+K` sandbox + ROI calculator), `https://app.kasaos.space/p/kasa-pub-inv-1003` (live public client invoice portal), and `https://github.com/samanboss44-wq/kasa-os` with **no signup wall**.

---

## 1. Hacker News (`Show HN`) Launch Post

*Best posted Tuesday–Thursday between 08:30–10:00 ET. Lead with architecture, invariants, and a zero-signup live link — zero marketing fluff.*

### Title (78 chars — under HN's 80-char limit)
```text
Show HN: KasaOS – Open-core POS and double-entry ledger with Ctrl+K and SQLite
```

### Text / First Comment Body
```text
Hi HN,

I built KasaOS because almost every small shop, studio, and bilingual trading business I worked with was stuck in the same split-brain trap: paying $95–$190/mo for a fast register (like Square Plus) bolted onto an accounting suite (like QuickBooks Online) via brittle sync connectors—only to watch partial returns, proportional order discounts, and VAT drift out of balance at month-end.

Live zero-signup sandbox: https://app.kasaos.space/launch
Live client invoice portal example: https://app.kasaos.space/p/kasa-pub-inv-1003
Repo (Docker + Next.js 15 + Prisma + SQLite): https://github.com/samanboss44-wq/kasa-os

What makes it technically different from typical POS or invoicing CRUD apps:

1. Dual-Lens UX over a strict 12-account perpetual ledger:
   - There is only one source of truth: an atomic GAAP/IFRS double-entry journal (`sum(Dr) === sum(Cr) > 0`).
   - Flipping to "Operator Lens" translates those journal balances into plain operational metrics—most notably Safe-to-Spend Cash (`Liquid Cash - Sales Tax Payable Reserve - Customer Credits`).
   - Flipping to "Accountant Lens" exposes the live Trial Balance, Balance Sheet (`Assets === Liabilities + Equity`), perpetual COGS postings, and inline `Dr / Cr` lines on every ticket and return.

2. Deterministic `Ctrl+K` transaction grammar (no LLM latency or hallucinated totals):
   - Typing `+ 3x Espresso, 2x Flat White @Sarah -10% #card` resolves catalog SKUs, attaches the CRM contact, allocates the 10% discount proportionally across taxable/exempt lines in integer minor units, and posts a balanced invoice + journal entry in one keystroke.

3. Tamper-evident SHA-256 fiscal hash chain (`src/lib/crypto-seal.ts`):
   - Every `JournalEntry` hashes `prevHash | entryNumber | sourceType | sourceId | canonicalLines` starting from a genesis seal. Any out-of-band SQLite row mutation immediately breaks the chain head hash in `/onboarding`, and accountants can export a signed JSON fiscal audit certificate.

4. True minor-unit multi-currency & native logical-CSS LTR/RTL:
   - Zero IEEE-754 floating-point math anywhere in pricing, tax, or FX previews (`USD`, `EUR`, `GBP`, `AED` at factor 100; zero-decimal `IRT` at factor 1).
   - Native `EN`, `FA` (with Jalali Solar Hijri calendar + offline Vazirmatn variable font), `AR`, and `ES` built strictly on CSS logical properties so RTL mirrors cleanly without layout hacks, including 80mm thermal receipt printing.

5. 1-command self-hosting & migration:
   - `docker compose up -d` spins up the whole app + persistent SQLite on port 3100.
   - Includes a smart header-mapping CSV migrator for Square, QuickBooks, and Zoho exports plus 5 turnkey industry tax/catalog presets.

I’d especially love feedback from accountants, retail operators, and anyone who has built fiscal/ledger engines on edge cases you’ve hit in production.
```

### Quick HN Comment Battlecard (If Asked)
- **"Why SQLite instead of Postgres?"** — A single SMB does `50–2,000` transactions/day (`<50 MB/year` of ledger rows). SQLite in WAL mode handles thousands of reads/sec on a `$5` VPS with zero ops, single-file atomic backups, and sub-millisecond local joins—while Prisma keeps a Postgres swap trivial for multi-node cloud clusters.
- **"Why deterministic parsing instead of AI in `Ctrl+K`?"** — At a busy checkout counter, waiting `1.8s` for an LLM API call (or risking a hallucinated unit price) is unacceptable. Our parser runs locally in `<1ms`, works offline, and previews exact integer totals on every keystroke.

---

## 2. Product Hunt Launch Kit

*Schedule for `12:01 AM PST` Tuesday or Wednesday. Direct the main product link to `https://app.kasaos.space/launch`.*

### Core Listing Fields
- **Product Name:** `KasaOS`
- **Tagline (58 chars):** `Fast as a register. True as a double-entry general ledger.`
- **Topics / Categories:** `Fintech`, `Accounting`, `SaaS`, `Open Source`, `Small Business`
- **Short Description (255 chars):**
  `KasaOS unifies high-speed POS, Stripe-style shareable client invoice portals, and strict real-time double-entry accounting (Dr === Cr) in one open-core workspace—with a Ctrl+K transaction OmniBar, SHA-256 fiscal seal, 4 languages (LTR/RTL), and Docker.`

### Gallery Carousel Headlines (6 Slides)
1. **Slide 1 (Hero — Dual-Lens Split):** *Stop paying $150/mo for a register and a ledger that never match. Meet KasaOS.*
2. **Slide 2 (`Ctrl+K` OmniBar Live):** *Type `+ 3x Espresso @Sarah -10% #card` → Balanced invoice & journal entry in 4 seconds.*
3. **Slide 3 (`Operator` ↔ `Accountant` Lens):** *One toggle: "Safe-to-Spend Cash" for founders. Trial Balance & `Dr === Cr` for CPAs.*
4. **Slide 4 (Public Client Portal `/p/[token]`):** *Shareable Stripe-grade invoice links with live 5-currency FX preview & 1-click Pay Now.*
5. **Slide 5 (SHA-256 Fiscal Seal & 1-Click Migration):** *Tamper-evident cryptographic audit chain + 60-second CSV switch from Square & QuickBooks.*
6. **Slide 6 (Global & Self-Hostable):** *Native English, Persian, Arabic & Spanish (LTR/RTL) · 80mm Thermal Print · `docker compose up -d`.*

### Maker's First Comment
```text
Hey Product Hunt! 👋

If you run a café, studio, repair lab, agency, or retail shop, you know the pain of "financial split-brain":
- Your POS is fast, so your staff loves it—but your accountant hates the messy month-end CSV exports.
- Traditional ERPs keep accountants happy—but take 14 clicks just to sell a cup of coffee, and cost $1,500+/yr in per-seat SaaS rent.

We built **KasaOS** so you never have to choose between checkout speed and accounting truth.

⚡ **Try the 10-Second Challenge (No signup required):**
1. Open **https://app.kasaos.space/launch**
2. Type `+ 2x Pour Over, 1x Notebook @Sarah -10% #card` directly into the hero OmniBar (or press `Ctrl+K` / `⌘K` inside the live app).
3. Flip the top-bar toggle from **Operator Lens** (which shows your real *Safe-to-Spend Cash* after setting aside collected sales tax) to **Accountant Lens** (to inspect the live `Dr === Cr` Trial Balance, perpetual COGS, and SHA-256 cryptographic hash chain).

🛠️ **What ships out of the box today:**
- **Flow Register POS + Editorial Invoicing** with 3 print themes (*Editorial*, *Swiss Minimal A4*, and *80mm Thermal Receipt*)
- **Standalone Client Payment Portal (`/p/[token]`)** with live multi-currency preview (`USD`, `EUR`, `GBP`, `AED`, `IRT`) & instant AR settlement
- **Shift Z-Report Drawer Reconciliation** & anti-fraud discount/override audit trail
- **1-Click Migration Studio (`/onboarding`)**: Import items & contacts from QuickBooks, Square, or Zoho CSVs + 5 turnkey industry packs
- **Native 4-Locale LTR/RTL (`EN · FA · AR · ES`)** & 1-command self-hosting (`docker compose up -d` on port `3100`)

🎁 **Product Hunt Launch Deal:**
- **Open-Core Community Edition:** `$0` forever on GitHub.
- **Pro Self-Hosted Lifetime License:** Use code **`PHLAUNCH50`** at checkout for **$50 off** (`$149` one-time instead of `$199` — zero monthly SaaS tax, lifetime updates, custom portal branding, and signed SHA-256 fiscal audit certificates).
- **KasaOS Cloud:** First 2 months free on annual managed hosting.

I’m here all day answering every question—tell me what stack you currently use for invoicing/POS and what drives you crazy about it!
```

---

## 3. Reddit Launch Posts

### A. `r/selfhosted` Post (Technical, Zero Hype, Docker-First)

**Title:**
```text
I built KasaOS — a self-hosted POS, client invoice portal & double-entry accounting system in a single container (Next.js + SQLite, port 3100, LTR/RTL)
```

**Body:**
```text
Hey r/selfhosted,

Over the past months I’ve been building **KasaOS**, an open-core Point of Sale, invoicing portal, and real-time double-entry accounting suite designed specifically so small shops, freelancers, and homelabbers don't need a 6-container ERP monster just to issue receipts, track inventory, and keep balanced books.

### Why another invoicing/accounting app?
I love tools like Invoice Ninja and Akaunting, and full ERPs like Odoo have their place—but I wanted something that combined:
1. **A keyboard-first register & `Ctrl+K` OmniBar** (`+ 2x Screen Repair, 1x USB-C Cable @Mateo -10% #card`) for rapid counter or studio checkout.
2. **Real perpetual double-entry accounting under the hood** (`sum(Dr) === sum(Cr)` enforced atomically on every sale, partial multi-item return, COGS depletion, and expense) with a single toggle between **Operator View** (*Safe-to-Spend Cash after tax reserve*) and **Accountant View** (*12-account Trial Balance, P&L, Balance Sheet*).
3. **Cryptographic ledger integrity:** Every journal entry is linked in a SHA-256 hash chain (`GENESIS_KASA_FISCAL_SEAL_V1` → `chainHeadHash`) so you can verify zero database tampering at tax time.
4. **Single-file SQLite persistence + 1-click JSON export:** Backups are literally copying `/app/data/kasa.db` or clicking Export JSON in `/settings`.

### What's included
- **POS Register** with held tickets, auto-pricing on first sale, bulk `%` category price adjustments, and **80mm thermal receipt** / A4 Minimal / Editorial print layouts.
- **Public Client Portal (`/p/[token]`)** — standalone URL without the admin sidebar where clients can preview indicative FX (`USD`, `EUR`, `GBP`, `AED`, `IRT`), print PDF, and settle invoices.
- **Shift Z-Report** cash drawer variance check & anti-fraud audit log.
- **CSV Migrator** for Square, QuickBooks, Zoho Books & Excel + 5 industry starter packs.
- **Full Light/Dark mode & native LTR/RTL** (`English`, `Persian` w/ Jalali dates + offline bundled Vazirmatn font, `Arabic`, `Spanish` — zero external Google Fonts pings).

### Deploy in 30 seconds (`docker-compose.yml`)

```yaml
services:
  kasa-os:
    image: ghcr.io/samanboss44-wq/kasa-os:latest # or build locally from repo
    container_name: kasa-os
    restart: unless-stopped
    ports:
      - "3100:3100"
    environment:
      NODE_ENV: production
      PORT: "3100"
      DATABASE_URL: "file:/app/data/kasa.db"
    volumes:
      - kasa_data:/app/data

volumes:
  kasa_data:
```

- **Live sandbox (no login required, resets periodically):** https://app.kasaos.space/launch
- **GitHub Repository:** https://github.com/samanboss44-wq/kasa-os

Happy to take feature requests—especially around Coolify/Unraid templates, additional local VAT presets, or hardware barcode/printer workflows!
```

---

### B. `r/smallbusiness` Value-First Post (Anti-SaaS-Tax Angle)

**Title:**
```text
QuickBooks Plus ($140/mo) + Square Plus ($49/mo) hit $2,268/yr for our workflow, so we built a unified register + double-entry ledger with a "Safe-to-Spend Cash" view
```

**Body:**
```text
One of the quietest margin killers for a 1–5 person shop or studio right now is software creep:
- $49–$60/mo for a register that actually tracks stock
- $38–$140/mo for accounting software
- $20/mo for a connector plugin that still breaks every time you issue a partial refund on a discounted ticket.

Worst of all, most shop owners still look at their bank balance on the 25th of the month and accidentally spend cash that actually belongs to collected Sales Tax / VAT or customer store credits.

We built **KasaOS** to solve two specific headaches:
1. **"How much cash can I actually spend today?"** — Our default *Operator Lens* automatically subtracts collected Sales Tax Payable and Customer Credits from your liquid cash/bank balance so you see your real **Safe-to-Spend Cash** in plain English. When your bookkeeper logs in, they flip one switch to *Accountant Lens* and get a strict balanced Trial Balance, P&L, Balance Sheet, and Shift Z-Report.
2. **No eternal $180/mo SaaS rent** — There’s a free open-core version you (or your IT guy) can host forever, a **$199 one-time lifetime license**, or a simple **$24/mo managed cloud** plan, plus a 1-click CSV importer for Square and QuickBooks items/customers.

If anyone wants to poke around a live demo shop without entering an email address: https://app.kasaos.space/launch — would love honest feedback from café, retail, repair, or agency owners on what report you check most at closing time.
```

---

## 4. Five 30-Second Faceless Short-Form Video Scripts

*Format: `1080×1920` (9:16 vertical) or `1080×1350` (4:5 for X & LinkedIn). Record at `2×` DPI in Dark Mode (`#09090b`) with crisp mechanical keyboard typing audio + subtle bass pulse. Zero face cam or voiceover required—use high-contrast kinetic captions.*

### Script 1: "The 4-Second Invoice (`Ctrl+K` Magic)"
- **Target Hook:** Founders, freelancers, café & studio operators on X / Shorts / Reels.
- **0:00–0:04 (Hook):** Tight zoom on `Ctrl+K` badge glowing Emerald.
  - *On-Screen Text:* `Still clicking 14 boxes in QuickBooks to send 1 invoice? Watch this.`
- **0:04–0:13 (Action):** Press `Ctrl+K`. Type at brisk speed: `+ 3x Espresso, 1x Pour Over @Sarah -10% #card`
  - *Visual:* Show live OmniBar preview card resolving catalog prices, `Sarah Jenkins`, `-10%` proportional discount, and exact tax in real time.
  - *On-Screen Text:* `Natural shorthand. Zero AI lag. Exact integer math.`
- **0:13–0:21 (Payoff 1):** Hit `Enter`. Cut to the issued invoice switching cleanly from **Editorial** view to **80mm Thermal Receipt**.
  - *On-Screen Text:* `Receipt printed. Inventory updated.`
- **0:21–0:27 (Payoff 2):** Click `Operator` → `Accountant Lens` (`#6366f1` Indigo). Zoom onto the green **`Dr === Cr ✓`** banner and balanced journal lines (`1010 Bank`, `4000 Revenue`, `2100 Tax`, `5000 COGS`).
  - *On-Screen Text:* `And your General Ledger balanced itself automatically.`
- **0:27–0:30 (CTA):** Show `/launch` URL + Docker badge.
  - *On-Screen Text:* `KasaOS — Open-Core POS & Ledger. Try live (no login) → app.kasaos.space/launch`

---

### Script 2: "The $5,000 SaaS Tax vs. $199 Once"
- **Target Hook:** Bootstrapped SMB owners & indie hackers tired of subscription fatigue.
- **0:00–0:05 (Hook):** Screen recording of the **3-Year ROI Calculator** on `/launch`. Drag the sliders to `2 Registers` and `300 Invoices/mo`.
  - *On-Screen Text:* `Square Plus + QuickBooks Plus over 3 years: $6,804.`
- **0:05–0:12 (Contrast):** Highlight the KasaOS Pro card right next to it: **`$199 One-Time`** (Savings counter flashes **`$6,605 Saved`**).
  - *On-Screen Text:* `KasaOS Pro Self-Hosted: $199. Once. Own your financial OS.`
- **0:12–0:20 (Switch Proof):** Cut to `/onboarding` → click **"Load Sample QuickBooks CSV"** → **"Preview Mapping"** (`Detected: QuickBooks`) → **"Import Now"**.
  - *On-Screen Text:* `Migrate your items & customers from Square or QuickBooks in 60 seconds.`
- **0:20–0:27 (Feature Sweep):** Quick 2-second cuts: Flow Register `/pos` → Public Client Portal `/p/kasa-pub-inv-1003` → `docker compose up -d`.
  - *On-Screen Text:* `POS + Client Payment Portal + Double-Entry Accounting.`
- **0:27–0:30 (CTA):**
  - *On-Screen Text:* `Calculate your savings live → app.kasaos.space/launch`

---

### Script 3: "Why You Can't Vibe-Code Your Accounting in ChatGPT"
- **Target Hook:** Viral developer / founder debate topic on X, LinkedIn, and YouTube Shorts.
- **0:00–0:05 (Hook):** Type `0.1 + 0.2` in browser console (`0.30000000000000004`), then smash-cut to KasaOS `/onboarding` Fiscal Chain Verifier.
  - *On-Screen Text:* `"I'll just build my own accounting app with AI in 2 hours." Good luck at tax audit time.`
- **0:05–0:13 (Moat 1 — Partial Return Math):** Open `INV-1002` in KasaOS → click **Partial Return** → return `1` discounted item with restock checked.
  - *On-Screen Text:* `What happens when a customer returns 1 item from a discounted multi-tax order?`
- **0:13–0:20 (Moat 2 — Reversing Journal):** Zoom into the auto-generated reversing journal entry (`4900 Returns`, `2100 VAT Reversal`, `1300 Stock Restock`, `5000 COGS Reversal`) — **`Dr === Cr ✓`**.
  - *On-Screen Text:* `KasaOS reverses revenue, VAT, stock & COGS in integer minor units.`
- **0:20–0:27 (Moat 3 — SHA-256 Fiscal Seal):** Show `/onboarding` visual hash chain (`prevHash → hash`) and click **"Download Signed Fiscal Audit Certificate (.json)"**.
  - *On-Screen Text:* `Sealed with a tamper-evident SHA-256 cryptographic fiscal chain.`
- **0:27–0:30 (CTA):**
  - *On-Screen Text:* `Don't gamble with tax math. Run KasaOS free on Docker → app.kasaos.space`

---

### Script 4: "One Click: English LTR to Persian & Arabic RTL + 5 Currencies"
- **Target Hook:** MENA founders (Dubai, Riyadh, Istanbul), international agencies, and diaspora merchants (huge underserved niche with massive shareability).
- **0:00–0:05 (Hook):** Dashboard open in English (`EN`). Click `FA` in the top bar.
  - *On-Screen Text:* `Watch an entire POS & accounting OS mirror into true RTL in 1 click.`
- **0:05–0:13 (Visual Flip):** Instant layout mirror: sidebar snaps cleanly to the right edge, Vazirmatn typography loads offline, dates flip to **Jalali Solar Hijri (`۱۴۰۴`)**, and currency renders cleanly. Flip to **`AR` (Arabic)** + `AED` with `UAE VAT 5%`.
  - *On-Screen Text:* `English · العربية · فارسی · Español — zero broken tables.`
- **0:13–0:22 (Client Portal FX):** Open `/p/kasa-pub-inv-1003` (Public Client Portal). Tap the live FX pills: `USD` → `EUR` → `AED` → `GBP` → `IRT`, then click **"Pay Now"** → green **Verified Paid Receipt**.
  - *On-Screen Text:* `Send bilingual invoices clients can preview in 5 currencies & pay in 1 click.`
- **0:22–0:27 (Industry Preset):** Flash `/onboarding` → click **`MENA Retail & Wholesale (AED · VAT 5%)`** preset.
  - *On-Screen Text:* `Preloaded with regional VAT & industry catalogs.`
- **0:27–0:30 (CTA):**
  - *On-Screen Text:* `Test all 4 languages live → app.kasaos.space/launch`

---

### Script 5: "Stop Spending Your Tax Money by Mistake (`Safe-to-Spend Cash`)"
- **Target Hook:** Non-technical business owners on Instagram Reels, TikTok, and LinkedIn.
- **0:00–0:05 (Hook):** Zoom onto a bank balance number vs. KasaOS **Safe-to-Spend Cash** hero card (`$10,929.20`) with the emerald/amber reserve breakdown bar underneath.
  - *On-Screen Text:* `Your bank balance is lying to you.`
- **0:05–0:14 (Explanation):** Pan across the reserve bar on the KasaOS Dashboard: `Liquid Cash` minus `Protected Sales Tax Reserve` minus `Customer Credits` = **`Safe-to-Spend Cash`**.
  - *On-Screen Text:* `Every sale you make includes tax money that isn't yours. KasaOS locks it aside automatically.`
- **0:14–0:22 (Shift Close & Anti-Fraud):** Cut to `/accounting` → **Shift Z-Report** tab (enter physical drawer cash count → `$0.00` variance green badge) → **Anti-Fraud Audit Trail** tab flagging a `>= 15%` manual discount warning.
  - *On-Screen Text:* `Plus 30-second cash drawer Z-Reports & instant staff discount alerts.`
- **0:22–0:27 (Accountant Handoff):** Toggle `Accountant Lens` on.
  - *On-Screen Text:* `Plain answers for you. Clean GAAP financial statements for your CPA.`
- **0:27–0:30 (CTA):**
  - *On-Screen Text:* `Start free or $24/mo Cloud → app.kasaos.space/launch`

---

## 5. Merchant-of-Record Tier Descriptions (Paddle / Polar / LemonSqueezy)

*Copy-paste directly into your Paddle, Polar.sh, or LemonSqueezy product checkout pages.*

### Tier 1: Community Open-Core — `$0` (GitHub / Docker Direct)
- **Subtitle:** *Full single-workspace POS, OmniBar & 12-account double-entry ledger for self-hosters and solo makers.*
- **Highlights:**
  - Flow Register POS (`/pos`), Editorial/Minimal/80mm Thermal receipts & `Ctrl+K` Transaction OmniBar
  - Real-time `Operator` ↔ `Accountant` Dual-Lens ledger (`Dr === Cr` enforced)
  - Public Client Invoice Portal (`/p/[token]`) with *Powered by KasaOS* badge
  - Native 4-language LTR/RTL (`EN`, `FA`, `AR`, `ES`) & 5-currency integer minor-unit engine
  - 1-command `docker compose up -d` deployment with local SQLite ownership & 1-click JSON export
- **CTA Button:** `Deploy Free via Docker / GitHub`

---

### Tier 2: KasaOS Pro (Self-Hosted Lifetime License) — `$199` One-Time *(Most Popular)*
- **Checkout Product Title:** `KasaOS Pro — Lifetime Self-Hosted Commercial License`
- **Checkout Subtitle:** *Pay once, own your financial operating system forever. Replace $1,800+/yr in POS & accounting SaaS subscriptions.*
- **Sales Copy / Description:**
  Run KasaOS commercially on your own VPS, local store server, Coolify, or Railway instance with zero recurring subscription fees. Includes white-label client payment portals, unlimited competitor CSV migrations, downloadable cryptographic fiscal audit certificates, and lifetime software updates.
- **Included Features (Checkout Bullets):**
  - ✅ **One-Time Payment, Zero SaaS Rent:** Commercial license for 1 business entity (unlimited staff seats, unlimited invoices & POS tickets)
  - ✅ **Custom-Branded Client Portal (`/p/[token]`):** Remove *"Powered by KasaOS"* branding and present your own studio or store identity on every invoice & receipt
  - ✅ **Signed SHA-256 Fiscal Audit Certificates:** Export verifiable cryptographic hash-chain ledger manifests (`.json`) for accountants and tax audits
  - ✅ **Unlimited 1-Click Migration & 5 Industry Packs:** Full CSV batch import from QuickBooks, Square, Zoho Books & Excel + turnkey regional VAT presets
  - ✅ **Advanced Shift Z-Reports & Anti-Fraud Audit Logs:** Track drawer variances, high-discount warnings (`>= 15%`), and bulk price adjustments
  - ✅ **Lifetime Core & Security Releases** + priority GitHub issue triage
- **Risk-Reversal Guarantee:** *30-Day No-Questions-Asked Refund Guarantee — test the live migration with your real CSVs risk-free.*

---

### Tier 3: KasaOS Agency & Integrator Edition — `$599` One-Time
- **Checkout Product Title:** `KasaOS Agency — Multi-Client Commercial & White-Label License (Up to 10 Workspaces)`
- **Checkout Subtitle:** *Built for IT consultants, freelance bookkeepers, and POS hardware integrators deploying KasaOS for local businesses.*
- **Included Features (Checkout Bullets):**
  - ✅ **Deploy for Up to 10 Client Businesses** (`$59.90` effective lifetime cost per client—charge your own setup and monthly maintenance retainer!)
  - ✅ **Full White-Label Client Portals & Thermal Receipts** across all client deployments
  - ✅ **All Pro Features Unlocked:** Signed SHA-256 Fiscal Audit Certificates, QuickBooks/Square CSV Migrator, and 5 Industry Vertical Packs
  - ✅ **30% Automated Partner Affiliate Tier Unlocked:** Earn `$59.70` per additional Pro referral or `30%` recurring commission on KasaOS Cloud referrals
  - ✅ **Direct Maintainer Architecture Channel** & multi-tenant Docker Compose deployment scripts

---

### Tier 4: KasaOS Cloud (Managed Zero-Ops SaaS) — `$24 / month` *(or `$228 / year` — Save 20%)*
- **Checkout Product Title:** `KasaOS Cloud — Fully Managed POS, Invoicing & Accounting Workspace`
- **Checkout Subtitle:** *All the power of KasaOS Pro with zero servers to manage. Instant HTTPS, automated daily encrypted backups, and zero-downtime updates.*
- **Included Features (Checkout Bullets):**
  - ✅ **Instant Turnkey Cloud Workspace:** Live in 15 seconds—no Docker, Linux, or server maintenance required
  - ✅ **Custom Branded Domain (`pay.yourbusiness.com`)** for your shareable `/p/[token]` client invoice & payment portal
  - ✅ **Automated Encrypted Daily Backups** with 1-click full SQLite/JSON snapshot download anytime (zero vendor lock-in!)
  - ✅ **Every Pro Feature Included:** Dual-Lens Ledger, `Ctrl+K` OmniBar, Signed SHA-256 Fiscal Certificates, CSV Migrator, 4-Language LTR/RTL & 80mm Thermal Printing
  - ✅ **Unlimited Staff Cashiers & Accountant Collaborator Access** (no per-seat tax as you grow!)

---

### Affiliate Hub Recruitment Blurb (30% Commission — Paste into Affiliate Portal)
```text
Earn 30% helping small businesses escape the $150/mo POS + QuickBooks trap.

Refer shops, cafés, agencies, or self-hosters to KasaOS and earn:
• $59.70 instant commission on every $199 KasaOS Pro license
• $179.70 instant commission on every $599 KasaOS Agency license
• 30% recurring monthly commission on every $24/mo KasaOS Cloud subscriber

Why it converts: Visitors test the Ctrl+K OmniBar and 3-year ROI calculator live on /launch with zero signup friction, and accountants love receiving clean, balanced Trial Balances sealed with SHA-256 integrity.
```
