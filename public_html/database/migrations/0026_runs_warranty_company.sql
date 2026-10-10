-- @allow-update
-- 1) Deleting a process run (campaign, service, survey, …): its own permission (before, any logged-in user could, but no page offered it).
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode) VALUES
('activities__rundelete', 'حذف اجرای فرایند (کمپین، خدمات، نظرسنجی، …)', 'عملکرد', 2, 404, 'activities', 'deny');

-- 2) When a protocol was written and last changed (and by whom), for «تازه‌ترین پروتکل‌ها». Earlier protocols get their dates from the
--    record history (activity_audit_log, kept since 0019); a protocol with no saved history stays without a date.
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS created_at DATETIME NULL;
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS updated_at DATETIME NULL;
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS updated_by INT NULL;
UPDATE protocols p JOIN (SELECT record_id, MIN(created_at) c, MAX(created_at) u, SUBSTRING_INDEX(GROUP_CONCAT(user_id ORDER BY created_at DESC), ',', 1) b
    FROM activity_audit_log WHERE action='protocols_save' AND record_id IS NOT NULL GROUP BY record_id) a ON a.record_id = CAST(p.id AS CHAR)
  SET p.created_at = IFNULL(p.created_at, a.c), p.updated_at = IFNULL(p.updated_at, a.u), p.updated_by = IFNULL(p.updated_by, a.b);
