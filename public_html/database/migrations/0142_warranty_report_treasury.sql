-- «گردش گارانتی» گزارش مستقل در «مالی» شد (قبلاً حالتی از «سود کالا» بود)؛ دسترسی‌اش repTreasury.warranty است و هر نقشی که «گردش هزینه» یا آن حالت را داشت می‌گیرد.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('repTreasury.warranty', 'گردش گارانتی', 'گزارش', 16, 16618, 'repTreasury', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repTreasury.warranty', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id IN ('repTreasury.expenses','repProduct.warranty') AND p.allowed=1);
-- @allow-update
UPDATE app_permissions SET active=0 WHERE perm_key='repProduct.warranty';
