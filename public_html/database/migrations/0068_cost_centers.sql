-- @allow-update
-- Cost centers: a two-level tree (group > center) attached to payments, so the expense accounts (معین) stay few while «where / for what» is a separate dimension.
-- The marketing standard (ad types keep their 62xx codes) is untouched: each marketing cost center carries the same code and sits under the group «بازاریابی».
CREATE TABLE IF NOT EXISTS cost_centers (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  parent_id  INT NULL,
  code       VARCHAR(20) NULL,
  name       VARCHAR(150) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_cost_center_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS cost_center_id INT NULL;
INSERT IGNORE INTO cost_centers (parent_id, code, name, sort_order) VALUES (NULL, 'MKT', 'بازاریابی', 1);
INSERT IGNORE INTO cost_centers (parent_id, code, name, sort_order)
SELECT (SELECT id FROM cost_centers WHERE code='MKT'), x.code, x.name, x.so FROM (
  SELECT '6210' code, 'تبلیغات دیجیتال پولی (گوگل، شبکه‌های اجتماعی، بنر و نمایشی)' name, 1 so UNION ALL
  SELECT '6220', 'اینفلوئنسر و بلاگر', 2 UNION ALL
  SELECT '6230', 'سئو و رپورتاژ', 3 UNION ALL
  SELECT '6240', 'تولید محتوا (عکاسی، ویدئو، طراحی)', 4 UNION ALL
  SELECT '6250', 'تبلیغات محیطی و چاپی', 5 UNION ALL
  SELECT '6260', 'رویداد، نمایشگاه و حمایت مالی', 6 UNION ALL
  SELECT '6270', 'پیامک، ایمیل و بازاریابی مستقیم', 7 UNION ALL
  SELECT '6280', 'وب‌سایت و ابزارهای بازاریابی', 8 UNION ALL
  SELECT '6290', 'پروموشن، هدیه و وفاداری مشتری', 9 UNION ALL
  SELECT '6295', 'تحقیقات بازار و برندینگ', 10 UNION ALL
  SELECT '6299', 'سایر هزینه‌های بازاریابی', 11
) x;
-- The 62xx marketing expense accounts are retired (hidden from forms) as long as no document or budget uses them.
UPDATE fin_categories c SET c.active = 0
WHERE c.code IN ('6210','6220','6230','6240','6250','6260','6270','6280','6290','6295','6299')
  AND NOT EXISTS (SELECT 1 FROM fin_transactions t WHERE t.category_id = c.id)
  AND NOT EXISTS (SELECT 1 FROM fin_budgets b WHERE b.category_id = c.id);
