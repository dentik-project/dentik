-- @allow-update
-- Phase 2d: warehouses and stock movements (Product › Movements). Additive only.
--  1) Warehouses. The first one, «انبار اصلی», is also where every existing purchase, sale and stock document is:
--     a NULL warehouse_id below means the main warehouse (the lowest id), so no existing row is touched.
CREATE TABLE IF NOT EXISTS warehouses (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  active      TINYINT(1)   NOT NULL DEFAULT 1,
  sort_order  INT          NOT NULL DEFAULT 0,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
INSERT INTO warehouses (name, sort_order) SELECT 'انبار اصلی', 1 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM warehouses);

--  2) Purchases and sales name their warehouse.
ALTER TABLE fin_purchases ADD COLUMN IF NOT EXISTS warehouse_id INT NULL;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS warehouse_id INT NULL;

--  3) Stock documents (fin_stock_adjust) become multi-line documents of five kinds:
--     opening (موجودی اول دوره), in (ورود), out (خروج, with a reason), transfer (انتقال), count (انبارگردانی).
--     Rows of one document share doc_no. Old 'adjust' rows stay as they are and keep reading as «اصلاح موجودی».
--     count rows keep the counted quantity and the system quantity at save time; qty holds the difference.
ALTER TABLE fin_stock_adjust ADD COLUMN IF NOT EXISTS doc_no INT NULL;
ALTER TABLE fin_stock_adjust ADD COLUMN IF NOT EXISTS warehouse_id INT NULL;
ALTER TABLE fin_stock_adjust ADD COLUMN IF NOT EXISTS to_warehouse_id INT NULL;
ALTER TABLE fin_stock_adjust ADD COLUMN IF NOT EXISTS reason VARCHAR(20) NULL;
ALTER TABLE fin_stock_adjust ADD COLUMN IF NOT EXISTS counted DECIMAL(14,2) NULL;
ALTER TABLE fin_stock_adjust ADD COLUMN IF NOT EXISTS system_qty DECIMAL(14,2) NULL;

--  4) Permissions: «ثبت گردش» covers opening / in / out / count (the old key, so existing grants keep working);
--     transfers get their own key, given to every role that can already record stock documents.
UPDATE app_permissions SET label = 'ثبت گردش انبار (موجودی اول دوره، ورود، خروج، انبارگردانی)' WHERE perm_key = 'purchasing__adjust';
INSERT INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode)
SELECT 'purchasing__transfer', 'انتقال بین انبارها', 'محصول', 3, 204, 'purchasing', 'deny' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM app_permissions WHERE perm_key = 'purchasing__transfer');
INSERT INTO role_permissions (role_id, page_id, allowed)
SELECT r.role_id, 'purchasing__transfer', r.allowed FROM role_permissions r
WHERE r.page_id = 'purchasing__adjust'
  AND NOT EXISTS (SELECT 1 FROM role_permissions x WHERE x.role_id = r.role_id AND x.page_id = 'purchasing__transfer');
