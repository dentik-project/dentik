-- @allow-update
-- 1) Services (products with is_stock = 0) get their own code range: 9 + a 4-digit serial (90001, 90002, …);
--    their previous code stays in old_code. Goods keep the category codes of 0012.
UPDATE products SET old_code = code WHERE is_stock = 0 AND old_code IS NULL AND code IS NOT NULL AND code <> '';
UPDATE products p JOIN (SELECT id, CONCAT('9', LPAD(ROW_NUMBER() OVER (ORDER BY id), 4, '0')) AS nc FROM products WHERE is_stock = 0) x ON x.id = p.id
  SET p.code = x.nc;
-- 2) The warehouses a stocked item is kept in (comma-separated warehouse ids; empty = all).
ALTER TABLE products ADD COLUMN IF NOT EXISTS warehouse_ids VARCHAR(255) NULL;
-- 3) A stock document (حواله) can name its related invoice: 's:<sale id>' or 'p:<purchase id>'. Reference only, no stock effect.
ALTER TABLE fin_stock_adjust ADD COLUMN IF NOT EXISTS ref_doc VARCHAR(20) NULL;
