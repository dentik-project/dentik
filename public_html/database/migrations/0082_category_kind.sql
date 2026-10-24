-- @allow-update
-- Product categories belong to a product type: 'stock' (کالا), 'service' (خدمات) or 'both' (kept for categories used by both types / unused ones until they are split).
ALTER TABLE product_categories ADD COLUMN IF NOT EXISTS kind VARCHAR(10) NOT NULL DEFAULT 'both';
UPDATE product_categories c SET c.kind='service'
  WHERE EXISTS (SELECT 1 FROM products p WHERE p.category=c.name AND p.is_stock=0)
    AND NOT EXISTS (SELECT 1 FROM products p WHERE p.category=c.name AND p.is_stock=1);
UPDATE product_categories c SET c.kind='stock'
  WHERE EXISTS (SELECT 1 FROM products p WHERE p.category=c.name AND p.is_stock=1)
    AND NOT EXISTS (SELECT 1 FROM products p WHERE p.category=c.name AND p.is_stock=0);
