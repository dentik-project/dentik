-- «فرم‌ساز» دسترسی مستقل گرفت (مشاهده / ساخت / ویرایش / حذف)؛ قبلاً فقط به «تنظیمات و نصب سایت» و «فرم‌های سایت» وابسته بود و در فرم دسترسی‌ها نبود.
-- هر نقش همان چیزی را می‌گیرد که تا امروز می‌توانست: دیدن = تنظیمات سایت یا فرم‌های سایت را می‌دید؛ ساخت/ویرایش/حذف = «ویرایش تنظیمات سایت» را داشت.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('formBuilder', 'فرم‌ساز', 'ارتباطات', 6, 6045, NULL, 'deny', 2, 'تنظیمات › ارتباط › فرم‌ساز'),
('formBuilder.view', 'مشاهده', 'ارتباطات', 6, 6046, 'formBuilder', 'deny', 2, NULL),
('formBuilder.create', 'ساخت فرم', 'ارتباطات', 6, 6047, 'formBuilder', 'deny', 2, NULL),
('formBuilder.edit', 'ویرایش', 'ارتباطات', 6, 6048, 'formBuilder', 'deny', 2, NULL),
('formBuilder.delete', 'حذف', 'ارتباطات', 6, 6049, 'formBuilder', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'formBuilder.view', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id IN ('siteSettings.view','siteForm.view') AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'formBuilder.create', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='siteSettings.edit' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'formBuilder.edit', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='siteSettings.edit' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'formBuilder.delete', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='siteSettings.edit' AND p.allowed=1);
