# چک‌لیست ۵گامی انتشار تجاری `Aurex v1.0` (محصول تیم کاسا) در مارکت‌پلیس‌های ابری و درگاه‌های پرداخت

این راهنمای فشرده تمام مقادیر آمادهٔ کپی و جای‌گذاری را برای استقرار نسخهٔ زندهٔ `Aurex` در `https://app.kasaos.space` (متصل به وب‌سایت استودیو کاسا در `https://kasaos.space`)، فروش مستقیم بدون واسطه با کیف پول شخصی `SafePal` (`USDT / USDC`)، کسب سهم درآمد ۵۰٪ از قالب `Railway` و اتصال اختیاری به `Polar.sh` فراهم می‌کند.

---

## گام ۱: بالا آوردن نسخهٔ نمایشی عمومی (`Live Sandbox`) با پرداخت مستقیم آن‌چین

یک سرویس از مخزن `https://github.com/samanboss44-wq/kasa-os` روی سرور مجازی یا ابری خود مستقر کنید و دامنهٔ برنامه (`https://app.kasaos.space`) را به پورت `3100` متصل کنید:

```env
PORT=3100
DATABASE_URL=file:/app/data/kasa.db
KASA_PUBLIC_APP_URL=https://app.kasaos.space
KASA_DEMO_MODE=true
KASA_AUTH_STRICT=false
KASA_AUTH_SECRET=<خروجی دستور openssl rand -hex 32>
KASA_LICENSE_SECRET=<کلید خصوصی ۳۲بایتی امضای لایسنس AUREX-* — محرمانه نگه دارید>
KASA_DIRECT_USDT_ADDRESS=<آدرس کیف پول شخصی SafePal روی شبکهٔ TRC20>
KASA_DIRECT_EVM_ADDRESS=<آدرس کیف پول شخصی SafePal روی شبکه‌های Polygon / Arbitrum / BSC>
KASA_DIRECT_USDT_NETWORK="TRC20 · Polygon · Arbitrum · BEP20"
```

به محض تنظیم این دو آدرس، موتور تأیید آنی `/api/checkout/verify-tx` با کارمزد ۰٪ و بدون نیاز به هیچ درگاه واسطه یا `KYC` بانکی فعال می‌شود و کلیدهای معتبر `AUREX-PRO-...` و `AUREX-AGENCY-...` را در ۳ ثانیه صادر می‌کند.

---

## گام ۲: انتشار قالب یک‌کلیکی در `Railway` (۵۰٪ سهم درآمد ابری)

در پنل `Railway` به بخش `Account Settings -> Templates -> New Template` بروید، مخزن `samanboss44-wq/kasa-os` را انتخاب کنید و مقادیر زیر را دقیقاً وارد کنید:

| مقدار آمادهٔ کپی | فیلد قالب در `Railway` |
| ---: | ---: |
| `Aurex — Open-Core POS & Double-Entry Ledger` | `Template Name` |
| `Finance & Accounting` | `Category` |
| `/app/data` | `Volume Mount Path` |
| `/launch` | `Healthcheck Path` |
| `3100` | `Public Networking Port` |

متغیرهای محیطی قالب (`Template Variables`):

```env
PORT=3100
HOSTNAME=0.0.0.0
DATABASE_URL=file:/app/data/kasa.db
KASA_DEMO_MODE=false
KASA_AUTH_STRICT=true
KASA_AUTH_SECRET=${{secret(32)}}
KASA_LICENSE_SECRET=${{secret(32)}}
```

پس از تأیید قالب، لینک `Deploy on Railway` با کد معرف شما ساخته می‌شود و تا ۵۰٪ از هزینهٔ مصرف سرور هر کاربر به حساب شما واریز خواهد شد.

---

## گام ۳: اتصال اختیاری به درگاه‌های چندارزی (`OxaPay`) یا بین‌المللی (`Polar.sh`)

اگر علاوه بر پرداخت مستقیم آن‌چین `SafePal` بخواهید درگاه کارت بین‌المللی `Polar.sh` را نیز فعال کنید:

۱. در `https://polar.sh` با حساب گیت‌هاب `samanboss44-wq` وارد شوید و مخزن `samanboss44-wq/kasa-os` را متصل کنید.

۲. در بخش `Products` این سه محصول را بسازید و در بخش `Metadata` هر محصول کلید `kasa_tier` را ثبت کنید:

| متغیر محیطی زمان اجرا | متادیتای الزامی (`Metadata`) | قیمت و مدل فروش | عنوان محصول در `Polar.sh` |
| ---: | ---: | ---: | ---: |
| `KASA_CHECKOUT_PRO_URL` | `kasa_tier = PRO` | `$199` (یک‌بارپرداخت) | `Aurex Pro — Lifetime Self-Hosted License` |
| `KASA_CHECKOUT_AGENCY_URL` | `kasa_tier = AGENCY` | `$599` (یک‌بارپرداخت) | `Aurex Agency — 10-Workspace Integrator License` |
| `KASA_CHECKOUT_CLOUD_URL` | `kasa_tier = PRO` | `$24 / month` (`$228 / year`) | `Aurex Cloud — Managed Workspace` |

---

## گام ۴: فعال‌سازی وب‌هوک صدور خودکار کلید لایسنس آفلاین (`Webhook`)

۱. در پنل `Polar.sh` (یا `OxaPay` / `NOWPayments`) آدرس وب‌هوک را تنظیم کنید:

- **آدرس وب‌هوک (`Endpoint URL`):** `https://app.kasaos.space/api/webhooks/license`
- **رویدادهای انتخابی در `Polar.sh` (`Events`):** `order.created` و `subscription.active`

۲. کلید امضای وب‌هوک و لینک‌های خرید را در متغیرهای محیطی سرور قرار دهید:

```env
POLAR_WEBHOOK_SECRET=polar_whs_xxxxxxxxxxxxxxxxxxxxxxxx
KASA_CHECKOUT_PRO_URL=https://buy.polar.sh/polar_cl_xxxxx
KASA_CHECKOUT_AGENCY_URL=https://buy.polar.sh/polar_cl_yyyyy
KASA_CHECKOUT_CLOUD_URL=https://buy.polar.sh/polar_cl_zzzzz
```

از این لحظه با هر پرداخت موفق، کلید امضاشدهٔ `AUREX-PRO-...` یا `AUREX-AGENCY-...` بدون نیاز به دخالت انسانی با `KASA_LICENSE_SECRET` صادر می‌شود.

---

## گام ۵: ثبت در فهرست‌های متن‌باز و مارکت‌پلیس‌ها

با فعال بودن دامنهٔ استودیو (`https://kasaos.space`) و محیط زندهٔ محصول (`https://app.kasaos.space/launch`)، دو فایل آماده در همین پوشه را ارسال کنید:

- **ثبت در `awesome-selfhosted`:** طبق راهنمای [`distribution/awesome-selfhosted-pr.md`](./awesome-selfhosted-pr.md) فایل `software/aurex.yml` را در مخزن `awesome-selfhosted/awesome-selfhosted-data` با عنوان `Add Aurex` ارسال کنید.
- **ثبت در قالب‌های رسمی `Coolify`:** فایل [`distribution/coolify-template.yaml`](./coolify-template.yaml) را در مسیر `templates/compose/aurex.yaml` و آیکون [`distribution/aurex.svg`](./aurex.svg) را در مسیر `public/svgs/aurex.svg` مخزن `coollabsio/coolify` قرار دهید و `Pull Request` با عنوان `feat(templates): add Aurex` ارسال کنید.
