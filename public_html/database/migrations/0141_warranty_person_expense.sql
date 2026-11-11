-- هزینهٔ گارانتی ردیف «مشمول گارانتی» پرداخت نیست؛ هزینه است (بهای تمام‌شده) با تفصیلی شخصِ تعمیرکار.
ALTER TABLE sales ADD COLUMN IF NOT EXISTS warranty_person INT NULL;
-- @allow-update
UPDATE fin_categories SET detail=1 WHERE code='6120' AND name LIKE '%گارانتی%' AND detail IS NULL;
-- «سود کالا › گارانتی» (هزینهٔ گارانتی به تفکیک کالا و شخص): هر نقش که «سود کالا» را داشت می‌بیند
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('repProduct.warranty', 'سود کالا › هزینه گارانتی', 'گزارش', 16, 16808, 'repProduct', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repProduct.warranty', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='repProduct.profit' AND p.allowed=1);
