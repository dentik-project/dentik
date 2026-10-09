-- Purchase planning (برنامهٔ خرید): per stocked item, the safety (minimum) stock, the average lead time in days
-- (order → arrival in the warehouse), the minimum order quantity / pack multiple and the usual supplier.
-- The monthly plan (order-up-to level − stock on hand) is computed in the app; nothing else is stored.
ALTER TABLE products ADD COLUMN IF NOT EXISTS min_stock DECIMAL(14,3) NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS lead_days INT NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS min_order DECIMAL(14,3) NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS supplier_id INT NULL;
