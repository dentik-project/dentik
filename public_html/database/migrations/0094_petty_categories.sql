-- Petty cash classification = one list only: the ledger sub-account (معین). Cost-center choice is removed from petty payments.
-- New sub-accounts: marketing (group 62): subscriptions, equipment (advertising 6210 and content 6240 already exist);
-- office/petty (group 61): the eight standard petty-cash headings. Existing rows are untouched.
INSERT IGNORE INTO fin_coa (code, name, level, sort_order) VALUES ('61', 'هزینه‌های عملیاتی', 2, 1), ('62', 'هزینه‌های فروش و بازاریابی', 2, 2);
INSERT INTO fin_categories (parent_id, name, type, code, ctrl, sys, sort_order, active)
SELECT NULL, x.name, 'expense', x.code, 0, 0, x.so, 1 FROM (
  SELECT '6281' code, 'خرید اشتراک (نرم‌افزار، ابزار و سرویس بازاریابی)' name, 6281 so UNION ALL
  SELECT '6282', 'خرید تجهیزات بازاریابی', 6282 UNION ALL
  SELECT '6151', 'استخدام و منابع انسانی (آگهی استخدام، شتاب‌دهی آگهی، خرید بانک رزومه)', 6151 UNION ALL
  SELECT '6152', 'ارتباطات و اینترنت (شارژ خطوط، بستهٔ اینترنت، قبض تلفن، مودم و VPN)', 6152 UNION ALL
  SELECT '6153', 'حمل‌ونقل و ارسال (اسنپ، پیک، تیپاکس، پست، وانت، ارسال دوچرخه و قطعه)', 6153 UNION ALL
  SELECT '6154', 'ملزومات خدمات و بسته‌بندی (اسپری، چسب برق، فوم، پیچ و مهره)', 6154 UNION ALL
  SELECT '6155', 'ملزومات اداری و چاپ (کاغذ، پاکت، ماژیک، لیبل، برچسب، بگ، چاپ)', 6155 UNION ALL
  SELECT '6156', 'نظافت و ملزومات مصرفی (مواد شوینده، نظافتچی، کیسه زباله، اسکاچ)', 6156 UNION ALL
  SELECT '6157', 'پذیرایی و غذا (ناهار، آب، قهوه، نسکافه، شیرینی)', 6157 UNION ALL
  SELECT '6158', 'تأسیسات و نگهداری محل (سرویس بهداشتی، لوله، داکت، تعمیرات)', 6158
) x WHERE NOT EXISTS (SELECT 1 FROM fin_categories c WHERE c.code = x.code);
