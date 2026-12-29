# راهنمای عملیاتی استقرار ابری، اتصال درگاه پرداخت و انتشار جهانی `KasaOS v1.0`

این راهنما نقشهٔ اجرایی گام‌به‌گام برای راه‌اندازی نسخهٔ دموی عمومی، فروش خودکار لایسنس‌های دلاری (`Pro $199` و `Agency $599`)، صدور آفلاین کلید لایسنس برای مشتریان مستقیم، و ثبت `KasaOS` در کانال‌های بین‌المللی بدون نیاز به تیم فروش است.

---

## بخش الف: اتصال درگاه پرداخت دلاری (`Polar.sh` یا `Paddle`) و صدور کلید لایسنس

معماری لایسنس در `KasaOS` بر پایهٔ امضای رمزنگاری‌شدهٔ آفلاین (`HMAC-SHA256`) کار می‌کند. بنابراین هم می‌توانید فروش را ۱۰۰٪ خودکار از طریق وب‌هوک درگاه‌های بین‌المللی انجام دهید و هم در ۳ ثانیه از روی ترمینال خودتان برای مشتریان مستقیم (تتر، حواله یا فروش سازمانی) کلید معتبر صادر کنید.

### ۱. تولید کلید امضای خصوصی (`KASA_LICENSE_SECRET`)

ابتدا یک کلید تصادفی ۳۲ بایتی بسازید و آن را در جای امن نگه دارید. این کلید باید هم روی سرور فروش/وب‌هوک شما و هم هنگام صدور آفلاین یکسان باشد:

```bash
openssl rand -hex 32
```

مقدار خروجی را در متغیر محیطی `KASA_LICENSE_SECRET` قرار دهید.

### ۲. اتصال خودکار `Polar.sh` یا `Paddle` به وب‌هوک `/api/webhooks/license`

پلتفرم‌های `Polar.sh` (مخصوص محصولات متن‌باز و توسعه‌دهندگان) و `Paddle` در نقش «فروشندهٔ رسمی ثبت‌شده» (`Merchant of Record`) عمل می‌کنند؛ یعنی مالیات بر ارزش افزودهٔ اروپا، آمریکا و امارات را خودشان محاسبه و تسویه می‌کنند.

1. **ساخت محصولات در پنل درگاه:**
   - محصول اول: **`KasaOS Pro — Lifetime Self-Hosted`** با قیمت یک‌بار پرداخت `199$` (در بخش `Metadata` مقدار `{"tier": "PRO"}` را ثبت کنید).
   - محصول دوم: **`KasaOS Agency — 10-Client White-Label`** با قیمت یک‌بار پرداخت `599$` (در بخش `Metadata` مقدار `{"tier": "AGENCY"}` را ثبت کنید).
   - محصول سوم (اختیاری): **`KasaOS Cloud`** با اشتراک ماهانه `24$` (`228$` سالانه).
2. **قرار دادن لینک‌های خرید در متغیرهای محیطی سرور:**
   ```env
   NEXT_PUBLIC_CHECKOUT_PRO_URL="https://buy.polar.sh/polar_cl_xxxxx_pro"
   NEXT_PUBLIC_CHECKOUT_AGENCY_URL="https://buy.polar.sh/polar_cl_xxxxx_agency"
   NEXT_PUBLIC_CHECKOUT_CLOUD_URL="https://buy.polar.sh/polar_cl_xxxxx_cloud"
   ```
3. **تنظیم وب‌هوک صدور خودکار کلید:**
   - در پنل `Polar.sh` یا `Paddle` یک `Webhook Endpoint` به آدرس زیر بسازید:
     ```text
     https://demo.yourdomain.com/api/webhooks/license
     ```
   - رویداد پرداخت موفق (`order.created` / `checkout.succeeded` در `Polar.sh` یا `transaction.completed` در `Paddle`) را تیک بزنید.
   - رمز امضای وب‌هوک را کپی کنید و در متغیر `POLAR_WEBHOOK_SECRET` (یا `PADDLE_WEBHOOK_SECRET`) قرار دهید. به محض پرداخت مشتری، وب‌هوک امضای درگاه را راستی‌آزمایی می‌کند و کلید امضاشدهٔ `KASA-PRO-...` یا `KASA-AGENCY-...` را برمی‌گرداند.

### ۳. صدور آفلاین کلید لایسنس در ۳ ثانیه (بدون نیاز به درگاه)

هر زمان مشتری هزینهٔ لایسنس را مستقیم (رمزارز، تتر، حوالهٔ بانکی یا قرارداد استودیو سامان) پرداخت کرد، در پوشهٔ `kasa-os` دستور زیر را اجرا کنید:

```bash
# صدور لایسنس دائمی Pro (۱۹۹ دلار)
KASA_LICENSE_SECRET="کلید-خصوصی-شما" node scripts/generate-license.mjs \
  --tier PRO \
  --email "buyer@company.com" \
  --org "Atelier Coffee Dubai"

# صدور لایسنس آژانسی تا ۱۰ سازمان (۵۹۹ دلار)
KASA_LICENSE_SECRET="کلید-خصوصی-شما" node scripts/generate-license.mjs \
  --tier AGENCY \
  --email "partner@it-agency.ae" \
  --org "Gulf POS Integrators"
```

کلید خروجی (با پیشوند `KASA-PRO-` یا `KASA-AGENCY-`) را برای مشتری بفرستید. مشتری آن را در صفحهٔ `/settings` کپی و فعال می‌کند؛ بلافاصله نشان `Powered by KasaOS` از پرتال `/p/[token]` حذف می‌شود و گواهی رسمی امضاشدهٔ حسابرسی `SHA-256` فعال می‌گردد.

---

## بخش ب: استقرار ۳ دقیقه‌ای دموی عمومی خودبازنشانی‌شونده (`KASA_DEMO_MODE=true`)

برای اینکه بازدیدکنندگان `Show HN`، `Product Hunt` و سایت شخصی استودیو سامان بدون ثبت‌نام وارد محصول شوند و با `Ctrl+K` فاکتور صادر کنند — بدون آنکه دیتابیس دمو خراب بماند — یک نمونهٔ عمومی در حالت `KASA_DEMO_MODE="true"` بالا بیاورید.

### گام ۱: انتشار مخزن در گیت‌هاب

پوشهٔ `kasa-os` را در یک مخزن عمومی مستقل (مثلاً `https://github.com/samanboss44-wq/kasa-os`) پوش کنید و تگ رسمی `v1.0.0` بزنید:

```bash
cd kasa-os
git init
git add .
git commit -m "feat: KasaOS v1.0 open-core POS, client portal & double-entry ledger"
git branch -M main
git remote add origin https://github.com/samanboss44-wq/kasa-os.git
git push -u origin main
git tag v1.0.0
git push origin v1.0.0
```

*(به لطف `.github/workflows/ci.yml`، گیت‌هاب اکشنز بلافاصله تست‌های حسابداری، تایپ‌اسکریپت و بیلد را اجرا می‌کند و تیک سبز CI کنار مخزن نمایش داده می‌شود.)*

### گام ۲: بالا آوردن دموی زنده در ۳ دقیقه (روی `Coolify` یا `Railway` یا هر VPS لینوکسی)

روی یک سرور ابری سبک (`4$` تا `6$` در ماه مانند `Hetzner CX22` یا حساب `Railway`):

```bash
git clone https://github.com/samanboss44-wq/kasa-os.git
cd kasa-os
```

فایل `.env` را دقیقاً با مقادیر زیر بسازید و دستور `docker compose up -d --build` را بزنید:

```env
PORT=3100
DATABASE_URL="file:/app/data/kasa.db"
KASA_AUTH_SECRET="یک-رشته-تصادفی-۶۴-کاراکتری-برای-کوکی"
KASA_LICENSE_SECRET="کلید-خصوصی-امضای-لایسنس-شما"
KASA_DEMO_MODE="true"
KASA_AUTH_STRICT="false"
NEXT_PUBLIC_CHECKOUT_PRO_URL="https://buy.polar.sh/..."
NEXT_PUBLIC_CHECKOUT_AGENCY_URL="https://buy.polar.sh/..."
NEXT_PUBLIC_CHECKOUT_CLOUD_URL="https://buy.polar.sh/..."
```

**رفتار هوشمند سرور در این حالت:**
1. بازدیدکننده بدون نیاز به لاگین وارد `/launch`، `/pos`، `/accounting` و `/p/kasa-pub-inv-1003` می‌شود و می‌تواند بین نقش‌های `OWNER`، `CASHIER` و `ACCOUNTANT` جابه‌جا شود.
2. ماژول نگهبان دمو (`demo-guard.ts`) هر ۶۰ دقیقه به‌صورت خودکار دیتابیس `SQLite` را به داده‌های تمیز و استاندارد بازنشانی می‌کند تا زنجیرهٔ هش `SHA-256` و تراز آزمایشی همیشه سالم بماند.

> **تفاوت با نصب خصوصی مشتریان:** در سرور واقعی یک فروشگاه (یا در `coolify-compose.yml`) حتماً `KASA_DEMO_MODE="false"` و `KASA_AUTH_STRICT="true"` تنظیم می‌شود تا داده‌ها هرگز بازنشانی نشوند و ورود بدون رمز عبور مسدود باشد.

---

## بخش ج: چک‌لیست ثبت در کاتالوگ‌های ابری و موج انتشار جهانی

پس از فعال شدن دامنهٔ زندهٔ دمو (و قرار دادن لینک واقعی به جای `https://kasaos.dev` در فایل `docs/LAUNCH-KIT.md`)، به ترتیب زیر اقدام کنید:

| مرحله | کانال انتشار | اقدام دقیق اجرایی | فایل یا لینک مرجع در پروژه |
|---:|---:|---:|---:|
| ۱ | **`Railway` Template** | در پنل `Railway` پروژهٔ ساخته‌شده از مخزن `kasa-os` را به `Template` عمومی تبدیل کنید (با مسیر Volume روی `/app/data`)؛ لینک همکار فروش `Railway` درصدی از هزینهٔ هاست هر کاربر را به حساب شما واریز می‌کند. | `railway.json` |
| ۲ | **`Coolify` Catalog** | یک Pull Request به مخزن `coolifyio/coolify` بزنید و محتوای `coolify-compose.yml` را در مسیر `templates/compose/kasa-os.yaml` به همراه لوگوی SVG ثبت کنید تا `KasaOS` وارد فهرست نصب یک‌کلیکی هزاران سرور `Coolify` شود. | `coolify-compose.yml` |
| ۳ | **`Awesome-Selfhosted`** | پس از گذشت حدود ۳۰ روز از اولین تگ رسمی `v1.0.0`، یک Pull Request به مخزن `awesome-selfhosted/awesome-selfhosted` در بخش `Money, Budgeting & Management` ارسال کنید (مجوز `MIT` در فایل `LICENSE` و `Dockerfile` آمادهٔ پذیرش است). | `LICENSE` و `Dockerfile` |
| ۴ | **`Show HN` (Hacker News)** | روز سه‌شنبه، چهارشنبه یا پنج‌شنبه بین ساعت ۱۶:۰۰ تا ۱۷:۳۰ به وقت تهران (`08:30–10:00 ET`) عنوان ۷۸ کاراکتری و کامنت فنی آماده را منتشر کنید و لینک اصلی را به `/launch` بدهید. | بخش ۱ فایل `docs/LAUNCH-KIT.md` |
| ۵ | **`r/selfhosted` & `r/smallbusiness`** | ۲۴ ساعت پس از `Show HN`، پست فنی داکرمحور را در `r/selfhosted` و پست مقایسهٔ هزینهٔ سه ساله را در `r/smallbusiness` منتشر کنید. | بخش ۳ فایل `docs/LAUNCH-KIT.md` |
| ۶ | **`Product Hunt`** | ساعت `12:01 AM PST` روز سه‌شنبه یا چهارشنبه با ۶ اسلاید گالری، کد تخفیف ۵۰ دلاری `PHLAUNCH50` (لایسنس `Pro` با قیمت `149$`) و کامنت اول سازنده لانچ کنید. | بخش ۲ فایل `docs/LAUNCH-KIT.md` |
