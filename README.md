# Dentik

نرم‌افزار مدیریت کسب‌وکار دنتیک: PHP و JavaScript ساده، روی هاست cPanel، بدون build.

## ساختار

```
public_html/                 همان چیزی که روی هاست در public_html است
├─ index.php                 کل رابط کاربری (یک صفحه)
├─ api.php                   کل API: api.php?action=...
├─ dentik.css, dentik.png
├─ config.example.php        نمونهٔ config.php — config.php واقعی فقط روی سرور است و در گیت نمی‌آید
└─ database/                 دسترسی وب بسته (.htaccess)
   ├─ lib.php                موتور بکاپ و migration
   ├─ migrate.php            همان موتور از خط فرمان
   ├─ schema-baseline.sql    ساختار دیتابیس پیش از migration ۰۰۰۱ (فقط برای مرجع)
   └─ migrations/            فایل‌های NNNN_name.sql به ترتیب شماره
      └─ legacy/             اسکریپت‌های یک‌بارمصرف قدیمی
```

## تغییر دیتابیس: قانون‌ها

- هر تغییر یک فایل تازه در `public_html/database/migrations/` است: `0003_short_name.sql`. فایلی که اجرا شده هرگز ویرایش نمی‌شود؛ اصلاح = فایل بعدی.
- **فقط اضافه کردن.** موتور پیش از اجرا هر فایلی را که `DROP`، `DELETE`، `TRUNCATE`، `RENAME`، `REPLACE` یا `ALTER … MODIFY/CHANGE` داشته باشد رد می‌کند. `UPDATE` فقط با علامت `-- @allow-update` در خود فایل (برای پر کردن ستون تازه از داده‌های موجود).
- دستورها را تکرارپذیر بنویسید: `CREATE TABLE IF NOT EXISTS`، `ADD COLUMN IF NOT EXISTS`.
- هر اجرا اول بکاپ کامل می‌گیرد، بعد اجرا می‌کند، بعد تعداد ردیف همهٔ جدول‌ها را با قبل مقایسه می‌کند.

## اجرا روی هاست

**از داخل نرم‌افزار (پیشنهادی):** تنظیمات › دیتابیس (فقط نقش مدیر) → «بکاپ و اعمال تغییرها».

**از خط فرمان (اگر هاست Terminal دارد):**

```
php public_html/database/migrate.php status
php public_html/database/migrate.php backup
php public_html/database/migrate.php run
```

بکاپ‌ها در `/home/<حساب>/backups/` (بیرون از public_html) ذخیره می‌شوند و ۱۰ بکاپ آخر نگه داشته می‌شود. مسیر دیگر: `define('BACKUP_DIR', '/path');` در config.php.

بازیابی بکاپ در یک دیتابیس **خالی**:

```
gunzip < dentik-YYYYMMDD-HHMMSS-reason.sql.gz | mysql -u USER -p DBNAME
```

## انتشار یک تغییر

1. تغییر روی یک شاخهٔ جدا ساخته و روی کپی محلی (PHP + MariaDB با بکاپ) تست می‌شود.
2. بعد از تأیید، فایل‌های تغییرکرده از `public_html/` روی هاست می‌روند (File Manager یا Git Version Control در cPanel). `config.php` روی سرور دست نمی‌خورد.
3. اگر migration تازه هست: تنظیمات › دیتابیس → «بکاپ و اعمال».

## دسترسی‌ها

فهرست همهٔ دسترسی‌ها در جدول `app_permissions` است (migration 0004). صفحهٔ «تنظیمات › نقش‌ها» جدول دسترسی‌ها را از همین فهرست می‌سازد و سرور هم با همین فهرست تصمیم می‌گیرد.

- کلیدها همان کلیدهای قبلی‌اند (`sales`، `sales__add`، …) و عوض نمی‌شوند؛ تغییر نام صفحه فقط `label` را عوض می‌کند.
- امکان تازه = یک migration که یک ردیف به `app_permissions` اضافه می‌کند (`parent_key` = کلید صفحه):
  - `default_mode = 'inherit'`: هر نقشی که صفحه را می‌بیند این امکان را هم دارد، تا وقتی مدیر صریحاً خاموشش کند.
  - `default_mode = 'deny'`: برای امکانات حساس (حذف، مالی)؛ تا مدیر روشنش نکند بسته است.

## منو

منوی اصلی و تب‌های هر بخش در `app/10a_domains.js` تعریف شده‌اند (`DOMAINS`). آدرس‌ها و نام‌های قدیمی صفحه‌ها (`LEGACY_PAGES`) خودکار به تب تازه‌شان می‌روند.
