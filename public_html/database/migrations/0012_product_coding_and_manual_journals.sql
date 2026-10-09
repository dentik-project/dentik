-- @allow-update
-- 1) Product categories get a code, in this order: 1 e-bikes, 2 e-scooters, 3 e-motorcycles, 4 accessories, 5 spare parts;
--    any other category gets the next number. «اکسسوری» is renamed to «لوازم جانبی» (with its products) and the two missing
--    categories are added. Nothing is deleted.
ALTER TABLE product_categories ADD COLUMN IF NOT EXISTS code VARCHAR(10) NULL;
UPDATE products SET category = 'لوازم جانبی'
  WHERE category = 'اکسسوری' AND NOT EXISTS (SELECT 1 FROM (SELECT name FROM product_categories) x WHERE x.name = 'لوازم جانبی');
UPDATE product_categories SET name = 'لوازم جانبی'
  WHERE name = 'اکسسوری' AND NOT EXISTS (SELECT 1 FROM (SELECT name FROM product_categories) x WHERE x.name = 'لوازم جانبی');
INSERT INTO product_categories (name) SELECT 'موتور برقی' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM product_categories WHERE name = 'موتور برقی');
INSERT INTO product_categories (name) SELECT 'لوازم یدکی' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM product_categories WHERE name = 'لوازم یدکی');
UPDATE product_categories SET code = CASE name WHEN 'دوچرخه برقی' THEN '1' WHEN 'اسکوتر برقی' THEN '2' WHEN 'موتور برقی' THEN '3' WHEN 'لوازم جانبی' THEN '4' WHEN 'لوازم یدکی' THEN '5' END
  WHERE code IS NULL AND name IN ('دوچرخه برقی', 'اسکوتر برقی', 'موتور برقی', 'لوازم جانبی', 'لوازم یدکی');
UPDATE product_categories c JOIN (SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS n FROM product_categories WHERE code IS NULL) x ON x.id = c.id
  SET c.code = CAST(5 + x.n AS CHAR);

-- 2) Product codes = category code + 4-digit serial (bikes 10001, 10002, …; accessories 40001, …). The previous code is kept in old_code.
ALTER TABLE products ADD COLUMN IF NOT EXISTS old_code VARCHAR(50) NULL;
UPDATE products SET old_code = code WHERE old_code IS NULL AND code IS NOT NULL AND code <> '';
UPDATE products p JOIN (
    SELECT p2.id, CONCAT(c.code, LPAD(ROW_NUMBER() OVER (PARTITION BY p2.category ORDER BY (p2.code IS NULL OR p2.code = ''), p2.code, p2.id), 4, '0')) AS nc
    FROM products p2 JOIN product_categories c ON c.name = p2.category WHERE c.code IS NOT NULL
  ) x ON x.id = p.id
  SET p.code = x.nc;

-- 3) Manual journal vouchers (سند دستی): a header and balanced lines; the general ledger reads them next to the automatic documents.
CREATE TABLE IF NOT EXISTS fin_journals (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  doc_no      INT          NOT NULL DEFAULT 0,
  year        VARCHAR(10)  NOT NULL,
  month       VARCHAR(20)  NOT NULL,
  day         VARCHAR(5)   NOT NULL,
  date_key    INT          NOT NULL DEFAULT 0,
  description VARCHAR(255) NULL,
  created_by  INT          NULL,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
CREATE TABLE IF NOT EXISTS fin_journal_lines (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  journal_id  INT          NOT NULL,
  code        VARCHAR(10)  NOT NULL,
  name        VARCHAR(160) NOT NULL,
  person_id   INT          NULL,
  unit_id     INT          NULL,
  debit       BIGINT       NOT NULL DEFAULT 0,
  credit      BIGINT       NOT NULL DEFAULT 0,
  note        VARCHAR(255) NULL,
  KEY idx_fjl_journal (journal_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
