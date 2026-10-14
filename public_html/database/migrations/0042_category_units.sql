-- سرفصل‌های هر واحد: سرفصلی که برای واحدهایی تعیین شود، در فرم دریافت/پرداختِ کاربران آن واحد (بدون دسترسی همهٔ واحدها) نشان داده می‌شود؛
-- اگر برای واحد کاربر هیچ سرفصلی تعیین نشده باشد، همهٔ سرفصل‌ها مثل قبل دیده می‌شوند. (فقط ستون تازه؛ چیزی حذف نمی‌شود)
ALTER TABLE fin_categories ADD COLUMN IF NOT EXISTS unit_ids VARCHAR(255) NULL;
-- @allow-update (فقط ستون تازهٔ سرفصل‌های بازاریابی ۶۲xx را با واحد «بازاریابی» پر می‌کند، اگر چنین واحدی باشد)
UPDATE fin_categories SET unit_ids = (SELECT CAST(MIN(b.id) AS CHAR) FROM business_units b WHERE b.name LIKE '%بازاریابی%')
WHERE unit_ids IS NULL AND code LIKE '62%' AND EXISTS (SELECT 1 FROM business_units b WHERE b.name LIKE '%بازاریابی%');
