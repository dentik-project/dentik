-- محل استقرار هر سریال (مثلاً «اتاق ۳ — مطب دکتر …») + مجوز ویرایش سریال
ALTER TABLE product_serials ADD COLUMN IF NOT EXISTS location VARCHAR(190) NULL;
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('serial.edit', 'ویرایش (محل استقرار و توضیحات)', 'محصول', 11, 11044, 'serial', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serial.edit', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='serial.import' AND p.allowed=1);
