-- دو گزارش بدون کلید دسترسی مانده بودند: «مالی › مرور اشخاص» و «انبار › کاردکس» (در بخش دسترسی‌ها نبودند، پس با تفکیک دسترسی گزارش‌ها برای هیچ نقشی باز نمی‌شدند).
-- کلیدها اضافه می‌شوند و به نقش‌هایی که کل بخش (گزارش‌های مالی / انبار) را دارند داده می‌شوند.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('repTreasury.personItems', 'مرور اشخاص', 'گزارش', 16, 16609, 'repTreasury', 'deny', 2, NULL),
('repStock.cardex', 'کاردکس', 'گزارش', 16, 16510, 'repStock', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repTreasury.personItems', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.treasury' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStock.cardex', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.stock' AND p.allowed=1);
