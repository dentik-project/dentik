-- @allow-update
-- Petty cash permissions become standard (view = own account, view all, create, edit, delete); the two earlier keys (settle, manage) are retired from the editor.
-- Each petty account can be limited to some ledger groups / accounts (fin_accounts.cat_codes = comma separated code prefixes).
ALTER TABLE fin_accounts ADD COLUMN IF NOT EXISTS cat_codes VARCHAR(500) NULL;
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('petty.all', 'مشاهدهٔ همهٔ تنخواه‌ها', 'مالی', 12, 12155, 'petty', 'deny', 2, NULL),
('petty.edit', 'ویرایش', 'مالی', 12, 12156, 'petty', 'deny', 2, NULL),
('petty.delete', 'حذف', 'مالی', 12, 12157, 'petty', 'deny', 2, NULL);
UPDATE app_permissions SET label='مشاهده (تنخواهِ خودش)' WHERE perm_key='petty.view';
UPDATE app_permissions SET label='ثبت دریافت و پرداخت' WHERE perm_key='petty.create';
UPDATE app_permissions SET active=0 WHERE perm_key IN ('petty.settle', 'petty.manage');
