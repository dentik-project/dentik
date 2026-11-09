-- داشبوردهای تب‌های گزارش (انبار، خرید، صورت‌های مالی، عملکرد) حذف شدند و به‌صورت ویجت به داشبورد اصلی آمدند (0135).
-- هر نقش ویجت متناظر را می‌گیرد اگر داشبورد همان تب گزارش را داشت.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('dash.rdStock', 'ویجت خلاصهٔ موجودی کالا', 'داشبورد', 1, 1018, 'dash', 'deny', 2, NULL),
('dash.rdPurchase', 'ویجت خلاصهٔ خرید', 'داشبورد', 1, 1019, 'dash', 'deny', 2, NULL),
('dash.rdStatements', 'ویجت خلاصهٔ صورت‌های مالی', 'داشبورد', 1, 1020, 'dash', 'deny', 2, NULL),
('dash.rdPerf', 'ویجت عملکرد تسک‌ها و اهداف', 'داشبورد', 1, 1021, 'dash', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'dash.rdStock', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='repStock.dash' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'dash.rdPurchase', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='repPurchase.dash' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'dash.rdStatements', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='repStatements.dash' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'dash.rdPerf', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='repPerf.dash' AND p.allowed=1);
