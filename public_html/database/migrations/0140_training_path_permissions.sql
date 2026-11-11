-- «طراحی مسیر آموزش» (آموزش › تب جدید): برای هر سمت مشخص می‌شود چه موضوع‌هایی با چه ترتیبی طی شود.
-- مشاهده = کسی که دوره‌های آموزشی یا سمت‌ها را می‌دید؛ ویرایش = کسی که سمت را ویرایش می‌کرد (قبلاً مسیر فقط از فرم سمت قابل ویرایش بود).
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('trainingPath', 'طراحی مسیر آموزش', 'منابع انسانی', 14, 14340, NULL, 'deny', 2, 'آموزش › طراحی مسیر آموزش'),
('trainingPath.view', 'مشاهده', 'منابع انسانی', 14, 14341, 'trainingPath', 'deny', 2, NULL),
('trainingPath.edit', 'ویرایش مسیر', 'منابع انسانی', 14, 14342, 'trainingPath', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'trainingPath.view', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id IN ('trainingCourse.view','position.view') AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'trainingPath.edit', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='position.edit' AND p.allowed=1);
