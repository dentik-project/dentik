-- «حسابداری › مغایرت»: فهرست سندهای نامتوازن و موارد مشکوک. هر نقشی که سند حسابداری را می‌دید، این بخش را هم می‌بیند.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('discrepancy', 'مغایرت‌ها', 'حسابداری', 13, 13990, NULL, 'deny', 2, 'حسابداری › مغایرت'),
('discrepancy.view', 'مشاهده', 'حسابداری', 13, 13991, 'discrepancy', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'discrepancy.view', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='journal.view' AND p.allowed=1);
-- «هزینه گارانتی» دیگر تفصیل شخص ندارد (نسخهٔ ۱۰۷)؛ علامت «تفصیل‌پذیر» که ۰۱۴۱ گذاشت برداشته می‌شود تا برای سندهای آن شخص خواسته نشود.
-- @allow-update
UPDATE fin_categories SET detail=NULL WHERE code='6120' AND name LIKE '%گارانتی%' AND detail=1;
