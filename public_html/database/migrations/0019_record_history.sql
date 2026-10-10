-- Record history: every save/delete in the audit log also records which record it was and what was submitted,
-- so each form can show «who changed what, when» (the history icon in the form header). Nothing existing changes.
ALTER TABLE activity_audit_log ADD COLUMN IF NOT EXISTS entity VARCHAR(40) NULL;
ALTER TABLE activity_audit_log ADD COLUMN IF NOT EXISTS record_id VARCHAR(40) NULL;
ALTER TABLE activity_audit_log ADD COLUMN IF NOT EXISTS snapshot MEDIUMTEXT NULL;
ALTER TABLE activity_audit_log ADD INDEX IF NOT EXISTS idx_audit_record (entity, record_id);
