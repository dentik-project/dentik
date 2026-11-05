-- Permission rows for «کسب‌وکارها»: switching business from the menu selector, and managing businesses in Settings.
-- Existing roles keep today's behaviour (everyone may switch among the businesses they already have); managing stays admin-only unless granted.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('business', 'کسب‌وکارها', 'تنظیمات', 17, 17015, NULL, 'deny', 2, 'انتخابگر کسب‌وکار در منو و تنظیمات › کسب‌وکارها'),
('business.view', 'تغییر کسب‌وکار از منو', 'تنظیمات', 17, 17016, 'business', 'deny', 2, NULL),
('business.manage', 'مدیریت کسب‌وکارها (تنظیمات)', 'تنظیمات', 17, 17017, 'business', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'business.view', 1 FROM roles r WHERE r.id<>'admin';
