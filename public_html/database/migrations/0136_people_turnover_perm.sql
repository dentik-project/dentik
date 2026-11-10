-- «مرور اشخاص» در «گردش اشخاص» ادغام شد: نقشی که یکی از این دو گزارش را داشت، گزارش ادغام‌شده را هم می‌بیند.
-- @allow-update
UPDATE app_permissions SET label='گردش اشخاص' WHERE perm_key='repTreasury.debtors';
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repTreasury.debtors', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='repTreasury.personItems' AND p.allowed=1);
