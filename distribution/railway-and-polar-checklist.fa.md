# چک‌لیست ۵گامی انتشار تجاری `KasaOS` در `Railway` و `Polar.sh`

این راهنمای فشرده تمام مقادیر آمادهٔ کپی و جای‌گذاری را برای فعال‌سازی درآمد دلاری از قالب `Railway` (با ۵۰٪ سهم درآمد ماهانه) و فروش خودکار لایسنس در `Polar.sh` فراهم می‌کند.

---

## گام ۱: بالا آوردن نسخهٔ نمایشی عمومی (`Live Sandbox`)

یک سرویس از مخزن `https://github.com/samanboss44-wq/kasa-os` روی سرور ابری خود مستقر کنید و دامنهٔ اصلی (برای نمونه `app.kasaos.space`) را به پورت `3100` متصل کنید:

```env
PORT=3100
DATABASE_URL=file:/app/data/kasa.db
KASA_DEMO_MODE=true
KASA_AUTH_STRICT=false
KASA_AUTH_SECRET=<خروجی دستور openssl rand -hex 32>
KASA_LICENSE_SECRET=<کلید خصوصی ۳۲بایتی امضای لایسنس — محرمانه نگه دارید>
```

---

## گام ۲: انتشار قالب یک‌کلیکی در `Railway` (۵۰٪ سهم درآمد ابری)

در پنل `Railway` به بخش `Account Settings -> Templates -> New Template` بروید، مخزن `samanboss44-wq/kasa-os` را انتخاب کنید و مقادیر زیر را دقیقاً وارد کنید:

| مقدار آمادهٔ کپی | فیلد قالب در `Railway` |
| ---: | ---: |
| `KasaOS — Open-Core POS & Double-Entry Ledger` | `Template Name` |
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

پس از تایید قالب، لینک `Deploy on Railway` با کد معرف شما ساخته می‌شود و تا ۵۰٪ از هزینهٔ مصرف سرور هر کاربر به حساب شما واریز خواهد شد.

---

## گام ۳: اتصال مخزن گیت‌هاب به `Polar.sh` و تعریف ۳ محصول

۱. در `https://polar.sh` با حساب گیت‌هاب `samanboss44-wq` وارد شوید و مخزن `samanboss44-wq/kasa-os` را متصل کنید.

۲. در بخش `Products` این سه محصول را بسازید و در بخش `Metadata` هر محصول کلید `kasa_tier` را ثبت کنید:

| لینک پرداخت خروجی | متادیتای الزامی (`Metadata`) | قیمت و مدل فروش | عنوان محصول در `Polar.sh` |
| ---: | ---: | ---: | ---: |
| `NEXT_PUBLIC_CHECKOUT_PRO_URL` | `kasa_tier = PRO` | `$199` (یک‌بارپرداخت) | `KasaOS Pro — Lifetime Self-Hosted License` |
| `NEXT_PUBLIC_CHECKOUT_AGENCY_URL` | `kasa_tier = AGENCY` | `$599` (یک‌بارپرداخت) | `KasaOS Agency — 10-Workspace Integrator License` |
| `NEXT_PUBLIC_CHECKOUT_CLOUD_URL` | `kasa_tier = PRO` | `$24 / month` (`$228 / year`) | `KasaOS Cloud — Managed Workspace` |

---

## گام ۴: فعال‌سازی صدور خودکار کلید لایسنس آفلاین (`Webhook`)

۱. در پنل `Polar.sh` به مسیر `Settings -> Webhooks -> Add Endpoint` بروید:

- **آدرس وب‌هوک (`Endpoint URL`):** `https://app.kasaos.space/api/webhooks/license`
- **رویدادهای انتخابی (`Events`):** `order.created` و `subscription.active`

۲. کلید امضای وب‌هوک را کپی کنید و همراه با سه لینک خرید گام ۳ در متغیرهای محیطی سرور اصلی قرار دهید:

```env
POLAR_WEBHOOK_SECRET=polar_whs_xxxxxxxxxxxxxxxxxxxxxxxx
NEXT_PUBLIC_CHECKOUT_PRO_URL=https://buy.polar.sh/polar_cl_xxxxx
NEXT_PUBLIC_CHECKOUT_AGENCY_URL=https://buy.polar.sh/polar_cl_yyyyy
NEXT_PUBLIC_CHECKOUT_CLOUD_URL=https://buy.polar.sh/polar_cl_zzzzz
```

از این لحظه با هر پرداخت موفق، کلید امضاشدهٔ `KASA-PRO-...` یا `KASA-AGENCY-...` بدون نیاز به دخالت انسانی با `KASA_LICENSE_SECRET` صادر می‌شود.

---

## گام ۵: ثبت در فهرست‌های متن‌باز و مارکت‌پلیس‌ها

به محض فعال شدن دامنهٔ عمومی، دو فایل آماده در همین پوشه را ارسال کنید:

- **ثبت در `awesome-selfhosted`:** طبق راهنمای [`distribution/awesome-selfhosted-pr.md`](./awesome-selfhosted-pr.md) یک `Pull Request` تک‌کامیت با عنوان `Add KasaOS` روی مخزن `awesome-selfhosted/awesome-selfhosted-data` باز کنید.
- **ثبت در قالب‌های رسمی `Coolify`:** فایل [`distribution/coolify-template.yaml`](./coolify-template.yaml) را در مسیر `templates/compose/kasaos.yaml` مخزن `coollabsio/coolify` قرار دهید و `Pull Request` ارسال کنید.
