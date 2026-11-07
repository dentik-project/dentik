-- Product units (عدد، جفت، دستگاه …): a small managed list + a unit on every product.
CREATE TABLE IF NOT EXISTS product_units (
  id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(30) NOT NULL, sort_order INT NOT NULL DEFAULT 0, UNIQUE KEY uq_pu_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT IGNORE INTO product_units (name, sort_order) VALUES ('عدد', 1), ('جفت', 2), ('دستگاه', 3), ('بسته', 4), ('کارتن', 5), ('متر', 6), ('کیلوگرم', 7), ('لیتر', 8);
ALTER TABLE products ADD COLUMN IF NOT EXISTS unit VARCHAR(30) NULL;
