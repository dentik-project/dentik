-- 1) Document types. A sale is an invoice (فاکتور), a pro forma (پیش‌فاکتور) or a return (برگشت از فروش);
--    a purchase is an invoice or a return (برگشت از خرید). Existing rows stay invoices (the default).
--    Return rows keep negative quantities, so stock, totals and the ledger net out by themselves;
--    ref_id points to the original invoice. Pro formas have no stock, ledger or report effect.
ALTER TABLE sales ADD COLUMN IF NOT EXISTS doc_type VARCHAR(10) NOT NULL DEFAULT 'invoice';
ALTER TABLE sales ADD COLUMN IF NOT EXISTS ref_id INT NULL;
ALTER TABLE fin_purchases ADD COLUMN IF NOT EXISTS doc_type VARCHAR(10) NOT NULL DEFAULT 'invoice';
ALTER TABLE fin_purchases ADD COLUMN IF NOT EXISTS ref_id INT NULL;

-- 2) Chart of accounts, three levels: group (1 digit) › general ledger account (2 digits) › subsidiary account (4 digits).
--    This table holds the first two levels; the subsidiary accounts are the existing categories (fin_categories) and the
--    system accounts, placed under a general account by the first two digits of their code. Nothing existing changes.
CREATE TABLE IF NOT EXISTS fin_coa (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(10)  NOT NULL,
  name        VARCHAR(120) NOT NULL,
  level       TINYINT      NOT NULL DEFAULT 1,
  sort_order  INT          NOT NULL DEFAULT 0,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_fin_coa_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
INSERT IGNORE INTO fin_coa (code, name, level, sort_order) VALUES
  ('1', 'دارایی‌ها', 1, 1), ('11', 'دارایی‌های جاری', 2, 1), ('12', 'دارایی‌های غیرجاری', 2, 2),
  ('2', 'بدهی‌ها', 1, 2), ('21', 'بدهی‌های جاری', 2, 1), ('22', 'بدهی‌های غیرجاری', 2, 2),
  ('3', 'حقوق صاحبان سرمایه', 1, 3), ('31', 'سرمایه و آورده', 2, 1),
  ('4', 'درآمدها', 1, 4), ('41', 'درآمدهای عملیاتی', 2, 1), ('49', 'سایر درآمدها', 2, 2),
  ('5', 'بهای تمام‌شده', 1, 5), ('51', 'بهای تمام‌شدهٔ فروش و انبار', 2, 1),
  ('6', 'هزینه‌ها', 1, 6), ('61', 'هزینه‌های عملیاتی', 2, 1), ('69', 'سایر هزینه‌ها', 2, 2);
