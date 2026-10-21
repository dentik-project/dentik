-- «مشاهدهٔ همهٔ ارجاع‌ها» (عملیات › ارجاع › همه): only the key is registered; roles that already see all tasks keep seeing all referrals.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('task.referralAll', 'مشاهدهٔ همهٔ ارجاع‌ها', 'کارها', 2, 2011, 'task', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'task.referralAll', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='task.all' AND p.allowed=1);
