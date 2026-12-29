# DYS GROUP — وب‌سایت گروه و API

سایت شرکتی دو‌زبانه (فارسی/انگلیسی) گروه DYS به‌همراه یک Cloudflare Worker برای فرم تماس، مدیریت محتوا (اخبار/پروژه‌ها/شرکت‌ها)، آمار بازدید ناشناس و پنل مدیریت.

## ساختار

| مسیر | توضیح |
| --- | --- |
| `index.html`، `pages/` | سایت فارسی (HTML ایستا؛ هدر/فوتر و لیست محتوا با `assets/js/site.js`) |
| `en/` | سایت انگلیسی (`assets/js/en.js`) |
| `admin/` | پنل مدیریت (`https://dysgroup.ir/admin/`) |
| `assets/` | CSS، JS و تصاویر مشترک (`analytics.js` شمارنده بازدید) |
| `worker/` | Cloudflare Worker + D1 (`api.dysgroup.ir`) |
| `404.html`، `robots.txt`، `sitemap.xml`، `CNAME` | فایل‌های GitHub Pages برای دامنه `dysgroup.ir` |
| `.github/workflows/deploy-dysgroup-api.yml` | استقرار خودکار ورکر هنگام تغییر `worker/**` |

## معماری

- **سایت ایستا:** روی GitHub Pages با دامنه `dysgroup.ir` (`CNAME`). نیازی به بیلد ندارد.
- **API:** ورکر `dysgroup-api` در `worker/src/index.js` که روی `https://api.dysgroup.ir` قرار دارد و از D1 (`dysgroup-content`) استفاده می‌کند.
- **جدول‌ها:** `contact_messages`، `content_items`، `admin_sessions`، `rate_limits`، `analytics_daily`، `analytics_visits`، `analytics_site_visitors`، `analytics_dim`، `analytics_titles` (مایگریشن‌ها در `worker/migrations/`).

### مسیرهای API

| متد و مسیر | توضیح |
| --- | --- |
| `GET /api/health` | سلامت سرویس و اتصال دیتابیس |
| `POST /api/contact` | ثبت پیام تماس (اعتبارسنجی، هانی‌پات، محدودیت ۵ پیام در ۱۵ دقیقه) |
| `POST /api/hit` | ثبت بازدید ناشناس (بدون کوکی/IP خام؛ ربات‌ها، DNT و GPC شمرده نمی‌شوند) |
| `GET /api/content?type=news\|project\|company&lang=fa\|en&limit=12` | فهرست محتوای منتشرشده |
| `GET /api/content/item?id=...&lang=fa\|en` | جزئیات یک محتوای منتشرشده (در صورت ارسال `lang`، فقط همان زبان) |
| `POST /api/admin/login`، `POST /api/admin/logout`، `GET /api/admin/me` | ورود/خروج مدیر با کوکی HttpOnly |
| `GET/POST/PUT/DELETE /api/admin/content...` | مدیریت محتوا |
| `GET /api/admin/contacts`، `PATCH /api/admin/contacts/:id` | صندوق پیام‌ها |
| `GET /api/admin/stats?days=7&host=all` | آمار بازدید (بازدید، بازدیدکننده روزانه یکتا، صفحه‌ها، منابع ورود، کشور، دستگاه) |

## استقرار

### ۱) سایت ایستا
فایل‌های ریشه (به‌جز `worker/` و `.github/`) روی شاخه `main` قرار دارند و GitHub Pages آن‌ها را با دامنه `dysgroup.ir` منتشر می‌کند. تغییر در فایل‌های HTML/JS/CSS مستقیماً همین سایت را به‌روز می‌کند.

### ۲) ورکر و D1
- سکرت‌های مخزن GitHub (`Settings → Secrets and variables → Actions`): `CLOUDFLARE_API_TOKEN` و `CLOUDFLARE_ACCOUNT_ID`.
- با هر push روی `worker/**`، ورک‌فلو `deploy-dysgroup-api.yml` اول مایگریشن‌های D1 را اعمال و بعد ورکر را مستقر می‌کند. اجرای دستی هم از تب Actions (`workflow_dispatch`) ممکن است.
- دامنه `api.dysgroup.ir` در `worker/wrangler.toml` به‌صورت Custom Domain تعریف شده است (`routes = [{ pattern = "api.dysgroup.ir", custom_domain = true }]`)؛ پس هنگام استقرار با `wrangler deploy` (همان ورک‌فلو)، اتصال دامنه و گواهی TLS هم خودکار بررسی/برقرار می‌شود. شرط آن این است که زون `dysgroup.ir` در همان حساب Cloudflare باشد و توکن `CLOUDFLARE_API_TOKEN` مجوز ویرایش Workers و DNS زون را داشته باشد.
- متغیرها در `worker/wrangler.toml`:
  - `ALLOWED_ORIGINS`: مبدأهای مجاز سایت/پنل (`https://dysgroup.ir,https://www.dysgroup.ir`)
  - `ANALYTICS_ORIGINS`: سایت‌های دیگری که اجازه ارسال آمار دارند
- سکرت‌های Worker (از داشبورد Cloudflare یا `npx wrangler secret put <NAME> --config worker/wrangler.toml`):
  - `ADMIN_PASSWORD` (الزامی برای پنل مدیریت)
  - `ANALYTICS_SALT` (اختیاری؛ برای هش روزانه بازدیدکننده)
  - `RESEND_API_KEY`، `NOTIFY_EMAIL`، `NOTIFY_FROM` (اختیاری؛ برای ایمیل شدن پیام‌های تماس)

### اجرای محلی ورکر
```bash
cd worker
npm install            # فقط برای نصب wrangler به‌صورت محلی (اختیاری)
npx wrangler d1 migrations apply dysgroup-content --local --config wrangler.toml
npx wrangler dev --config wrangler.toml --var ADMIN_PASSWORD:test-password
```
سایت ایستا را می‌توان با `python3 -m http.server 8080` در ریشه اجرا کرد؛ برای تست محلی آدرس API در فایل‌های JS ثابت است (`https://api.dysgroup.ir`).

## تست‌ها
```bash
node --test worker/test.mjs
```
تست‌ها بدون وابستگی خارجی و با SQLite داخلی Node (نسخه ۲۲٫۵ به بالا) اجرا می‌شوند و ورود مدیر، CSRF، مدیریت محتوا، فیلتر زبان، فرم تماس، محدودیت نرخ، آمار بازدید و پاک‌سازی رکوردهای قدیمی را پوشش می‌دهند.

## نکات امنیتی و رفتاری
- ورود مدیر با کوکی `HttpOnly; Secure; SameSite=Strict` و نشست ۱۲ ساعته؛ همه نوشتن‌های `/api/admin/*` علاوه بر نشست، مبدأ `Origin` را هم بررسی می‌کنند.
- پاسخ‌های JSON با `Cache-Control: no-store` و `X-Content-Type-Options: nosniff` ارسال می‌شوند؛ بدنه درخواست‌های JSON بیش از ۶۴KB رد می‌شود.
- همه محتوای پویا در سایت و پنل قبل از درج در HTML escape می‌شود؛ متن کامل محتوا به‌صورت متن ساده نمایش داده می‌شود.
- صفحه پنل مدیریت با CSP محدود شده و در `robots.txt` از خزش خارج است.
- بازدیدکنندگان www و دامنه اصلی در آمار یک سایت حساب می‌شوند؛ روزها بر اساس ساعت تهران محاسبه می‌شود.
- ورودی تاریخ‌های نمایشی در سایت فارسی خورشیدی و در سایت انگلیسی میلادی نمایش داده می‌شود.
- فونت Vazirmatn (نسخه متغیر، وزن‌های ۱۰۰ تا ۹۰۰) به‌صورت محلی در `assets/fonts/` قرار دارد و از Google Fonts یا هیچ منبع خارجی دیگری بارگذاری نمی‌شود؛ سایت بدون وابستگی به سرویس‌های خارجی کار می‌کند. فایل‌های فونت: `Vazirmatn-arabic.woff2` (حروف فارسی/عربی) و `Vazirmatn-latin.woff2` (حروف لاتین) با توزیع وزن‌ها؛ مجوز SIL OFL 1.1 در `assets/fonts/OFL.txt`.
