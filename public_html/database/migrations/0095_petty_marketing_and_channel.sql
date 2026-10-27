-- Petty cash: the marketing sub-accounts the user chose (advertising 6210, content 6240) were retired by 0068; bring them back so a petty fund can offer them.
-- @allow-update
UPDATE fin_categories SET active = 1 WHERE code IN ('6210', '6240');
-- @allow-update
UPDATE fin_categories SET name = 'تبلیغات (گوگل، شبکه‌های اجتماعی، بنر، محیطی و چاپی)' WHERE code = '6210' AND name LIKE 'تبلیغات دیجیتال پولی%';
-- New acquisition channel (شیوهٔ آشنایی): ownership transfer.
INSERT INTO mkt_channels (name, is_acquisition, sort_order)
SELECT 'انتقال مالکیت', 1, 100 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM mkt_channels WHERE TRIM(name) = 'انتقال مالکیت');
