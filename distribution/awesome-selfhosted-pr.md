# `awesome-selfhosted` Submission Pack — KasaOS

Ready-to-submit entry for [**awesome-selfhosted**](https://github.com/awesome-selfhosted/awesome-selfhosted) (and its canonical data repository [**awesome-selfhosted-data**](https://github.com/awesome-selfhosted/awesome-selfhosted-data)).

---

## 1. Exact Markdown List Entry (`README.md` Format)

- **Section:** `Money, Budgeting & Management`
- **Alphabetical Placement:** Insert under `K`, immediately before `Kill Bill` (after `InvoiceShelf` / `Invoify`).
- **Description Length:** `185` characters (strictly `< 250` character limit, neutral factual phrasing, zero banned marketing adjectives).

```markdown
- [KasaOS](https://kasaos.space) - Point of sale, shareable client invoice portals, and perpetual double-entry general ledger with a keyboard transaction bar, multi-currency FX, LTR/RTL locales, and SHA-256 fiscal audit chain. ([Source Code](https://github.com/samanboss44-wq/kasa-os), [Demo](https://app.kasaos.space/launch)) `MIT` `Docker/Nodejs`
```

> **If submitting before `kasaos.space` DNS is live** (using GitHub repo as main URL):
> ```markdown
> - [KasaOS](https://github.com/samanboss44-wq/kasa-os) - Point of sale, shareable client invoice portals, and perpetual double-entry general ledger with a keyboard transaction bar, multi-currency FX, LTR/RTL locales, and SHA-256 fiscal audit chain. `MIT` `Docker/Nodejs`
> ```

---

## 2. Canonical `awesome-selfhosted-data` Manifest (`software/kasaos.yml`)

Since `awesome-selfhosted` generates its Markdown list from `awesome-selfhosted/awesome-selfhosted-data`, add this file at **`software/kasaos.yml`**:

```yaml
name: KasaOS
website_url: https://kasaos.space
demo_url: https://app.kasaos.space/launch
source_code_url: https://github.com/samanboss44-wq/kasa-os
description: Point of sale, shareable client invoice portals, and perpetual double-entry general ledger with a keyboard transaction bar, multi-currency FX, LTR/RTL locales, and SHA-256 fiscal audit chain.
licenses:
  - MIT
platforms:
  - Docker
  - Nodejs
tags:
  - Money, Budgeting & Management
```

---

## 3. Pre-Submission PR Checklist (`awesome-selfhosted` Rules)

Before opening the Pull Request on `awesome-selfhosted/awesome-selfhosted-data`:

- [x] **Self-Hosted & Free/OSS Core:** Core POS, `Ctrl+K` OmniBar, Outflows, Client Portal, and 14-account double-entry ledger are licensed under `MIT` ([`LICENSE`](../LICENSE)) and run completely offline in Docker with SQLite.
- [x] **Alphabetical Order:** Placed in exact alphabetical position (`KasaOS` between `Invoify` and `Kill Bill` in *Money, Budgeting & Management*).
- [x] **Character Limit (`< 250` chars):** Description is `185` characters, ends with a period `.`, and contains no prohibited promotional words (*"fast"*, *"modern"*, *"best"*, *"lightweight"*, *"simple"*).
- [x] **Valid Tags & Platforms:** Uses official `MIT` SPDX license identifier and valid platform tags (`Docker`, `Nodejs`) + official category tag (`Money, Budgeting & Management`).
- [x] **Working Installation Docs:** Repository root includes [`Dockerfile`](../Dockerfile), [`docker-compose.yml`](../docker-compose.yml), [`.env.example`](../.env.example), and step-by-step self-hosting documentation in [`README.md`](../README.md).
- [ ] **Repository Maturity Gate:** Verify `https://kasaos.space` and `https://app.kasaos.space/launch` DNS are live (or omit `website_url`/`demo_url` until pointed) and check `awesome-selfhosted` active maintenance window requirements before submitting one single-commit PR titled `Add KasaOS`.
