-- Permission for HR › قطع همکاری (runs of the «پایان همکاری» process). Roles that can already see employee files keep access.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('termination', 'قطع همکاری', 'منابع انسانی', 14, 14340, NULL, 'deny', 2, 'منابع انسانی › قطع همکاری؛ اجرای فرایند پایان همکاری'),
('termination.view', 'مشاهده', 'منابع انسانی', 14, 14341, 'termination', 'deny', 2, NULL),
('termination.create', 'ثبت', 'منابع انسانی', 14, 14342, 'termination', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'termination.view', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='employee.view' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'termination.create', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='employee.edit' AND p.allowed=1);
