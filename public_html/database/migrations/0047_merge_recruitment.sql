-- One recruitment process (0047): «ارزیابی داوطلب» was a separate process next to «درخواست و جذب نیرو». Its steps move under
-- the recruitment process, after the CV review and before «بستن موقعیت»; the recruitment process is renamed «جذب و استخدام نیرو»
-- and the now-empty candidate process is deactivated (kept, so its past runs stay readable). Nothing is removed. Skipped when
-- either process is missing.
-- @allow-update
SET @r := (SELECT id FROM activities WHERE parent_id IS NULL AND title='درخواست و جذب نیرو' ORDER BY id LIMIT 1);
SET @c := (SELECT id FROM activities WHERE parent_id IS NULL AND title='ارزیابی داوطلب' ORDER BY id LIMIT 1);
SET @ok := (@r IS NOT NULL AND @c IS NOT NULL);
UPDATE activities SET step_order=100 WHERE @ok AND parent_id=@r AND title='بستن موقعیت';
UPDATE activities SET step_order=10 + COALESCE(step_order,0), parent_id=@r WHERE @ok AND parent_id=@c;
UPDATE activities SET title='جذب و استخدام نیرو' WHERE @ok AND id=@r;
UPDATE activities SET active=0 WHERE @ok AND id=@c;
UPDATE activities SET title='تأیید استخدام' WHERE @ok AND parent_id=@r AND title='تأیید مدیریت' AND step_order>10 AND step_order<100;

-- شخص › کارمند gets its own permission (it was open to anyone who could see customers). Roles that see all employee
-- records in HR keep the tab.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('personEmployee', 'کارمند', 'شخص', 3, 3060, NULL, 'deny', 2, 'شخص › کارمند'),
('personEmployee.view', 'مشاهدهٔ موارد خودش', 'شخص', 3, 3061, 'personEmployee', 'deny', 2, NULL),
('personEmployee.all', 'مشاهدهٔ همه', 'شخص', 3, 3063, 'personEmployee', 'deny', 2, NULL),
('personEmployee.excel', 'خروجی اکسل', 'شخص', 3, 3067, 'personEmployee', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'personEmployee.view', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='employee.all' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'personEmployee.all', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='employee.all' AND p.allowed=1);
