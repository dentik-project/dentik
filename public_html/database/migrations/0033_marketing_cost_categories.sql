-- Standard marketing cost categories (0033). New rows and one new column only; nothing existing is changed or removed.
-- @allow-update (only fills the new ad_types.category column of existing rows)
--  Accounting: a new general account «62 هزینه‌های فروش و بازاریابی» with standard sub-accounts (paid digital, influencer, SEO,
--  content, outdoor & print, events, direct/SMS, website & martech, promotions & loyalty, research & brand, other).
--  Old documents keep their old accounts (6132 «هزینه آگهی و تبلیغات», 6133 …); new marketing payments use the 62xx accounts.
--  Marketing: every «روش تبلیغ» (ad_types) belongs to one category (ad_types.category = the 62xx code); standard methods are added.
INSERT IGNORE INTO fin_coa (code, name, level, sort_order) VALUES ('62', 'هزینه‌های فروش و بازاریابی', 2, 2);

INSERT INTO fin_categories (parent_id, name, type, code, ctrl, sys, sort_order, active)
SELECT NULL, x.name, 'expense', x.code, 0, 0, x.so, 1 FROM (
  SELECT '6210' code, 'تبلیغات دیجیتال پولی (گوگل، شبکه‌های اجتماعی، بنر و نمایشی)' name, 621 so UNION ALL
  SELECT '6220', 'اینفلوئنسر و بلاگر', 622 UNION ALL
  SELECT '6230', 'سئو و رپورتاژ', 623 UNION ALL
  SELECT '6240', 'تولید محتوا (عکاسی، ویدئو، طراحی)', 624 UNION ALL
  SELECT '6250', 'تبلیغات محیطی و چاپی', 625 UNION ALL
  SELECT '6260', 'رویداد، نمایشگاه و حمایت مالی', 626 UNION ALL
  SELECT '6270', 'پیامک، ایمیل و بازاریابی مستقیم', 627 UNION ALL
  SELECT '6280', 'وب‌سایت و ابزارهای بازاریابی', 628 UNION ALL
  SELECT '6290', 'پروموشن، هدیه و وفاداری مشتری', 629 UNION ALL
  SELECT '6295', 'تحقیقات بازار و برندینگ', 630 UNION ALL
  SELECT '6299', 'سایر هزینه‌های بازاریابی', 631
) x WHERE NOT EXISTS (SELECT 1 FROM fin_categories c WHERE c.code = x.code);

ALTER TABLE ad_types ADD COLUMN IF NOT EXISTS category VARCHAR(10) NULL;
-- روش‌های موجود (فقط ستون تازه پر می‌شود)
UPDATE ad_types SET category = CASE name
  WHEN 'گوگل ادز' THEN '6210' WHEN 'بنر' THEN '6210'
  WHEN 'پست تبلیغاتی' THEN '6220' WHEN 'استوری' THEN '6220'
  WHEN 'بک لینک رپورتاژ' THEN '6230'
  WHEN 'بیلبورد' THEN '6250'
  WHEN 'ایونت' THEN '6260' WHEN 'کانتر حضوری' THEN '6260'
  WHEN 'تکنیکال سایت' THEN '6280'
  ELSE '6299' END
WHERE category IS NULL;
-- روش‌های استاندارد تازه
INSERT INTO ad_types (name, sort_order, category)
SELECT x.name, x.so, x.cat FROM (
  SELECT 'تبلیغات اینستاگرام (Ads)' name, 11 so, '6210' cat UNION ALL
  SELECT 'تبلیغات نمایشی و همسان (یکتانت و …)', 12, '6210' UNION ALL
  SELECT 'سئو (داخلی و فنی)', 13, '6230' UNION ALL
  SELECT 'عکاسی و ویدئو', 14, '6240' UNION ALL
  SELECT 'طراحی گرافیک', 15, '6240' UNION ALL
  SELECT 'تولید محتوای شبکه‌های اجتماعی', 16, '6240' UNION ALL
  SELECT 'بنر و تبلیغات شهری', 17, '6250' UNION ALL
  SELECT 'چاپ (کاتالوگ، بروشور، کارت)', 18, '6250' UNION ALL
  SELECT 'نمایشگاه', 19, '6260' UNION ALL
  SELECT 'حمایت مالی (اسپانسری)', 20, '6260' UNION ALL
  SELECT 'پیامک تبلیغاتی', 21, '6270' UNION ALL
  SELECT 'ایمیل مارکتینگ', 22, '6270' UNION ALL
  SELECT 'هاست، دامنه و نرم‌افزار بازاریابی', 23, '6280' UNION ALL
  SELECT 'هدیه و تخفیف مشتری', 24, '6290' UNION ALL
  SELECT 'تحقیقات بازار و نظرسنجی', 25, '6295' UNION ALL
  SELECT 'طراحی هویت برند', 26, '6295'
) x WHERE NOT EXISTS (SELECT 1 FROM ad_types t WHERE t.name = x.name);
