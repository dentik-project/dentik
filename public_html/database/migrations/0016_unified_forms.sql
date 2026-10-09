-- @allow-update
-- Unified forms (phase 1): every form — the software's own (sale, task, …) and the ones built in the processes — carries
-- its own guide (protocol), checklist and extra fields. form_links is the per-form record of those; nothing is removed.
-- 1) Review info per form (ISO 9001 document control): version and last review.
ALTER TABLE form_links ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1;
ALTER TABLE form_links ADD COLUMN IF NOT EXISTS reviewed_at VARCHAR(20) NULL;
ALTER TABLE form_links ADD COLUMN IF NOT EXISTS reviewed_by INT NULL;
-- Where a form created by this migration came from (an activity or a stand-alone protocol).
ALTER TABLE custom_forms ADD COLUMN IF NOT EXISTS src_activity_id INT NULL;
ALTER TABLE custom_forms ADD COLUMN IF NOT EXISTS src_protocol_id INT NULL;

-- 2) An activity that already has a form: its protocol / checklist move onto that form (kept on the activity too).
INSERT INTO form_links (form_key, protocol_id, checklist_id)
  SELECT CONCAT('cf:', a.form_id), MAX(a.protocol_id), MAX(a.checklist_id) FROM activities a
  WHERE a.form_id IS NOT NULL AND a.form_id <> 0 AND (a.protocol_id IS NOT NULL OR a.checklist_id IS NOT NULL) GROUP BY a.form_id
  ON DUPLICATE KEY UPDATE protocol_id = COALESCE(form_links.protocol_id, VALUES(protocol_id)), checklist_id = COALESCE(form_links.checklist_id, VALUES(checklist_id));

-- 3) The software's meeting form shows the meeting protocol, when one exists and the form has none yet.
INSERT INTO form_links (form_key, protocol_id)
  SELECT 'meeting', MIN(p.id) FROM protocols p WHERE p.title = 'برگزاری جلسه' HAVING MIN(p.id) IS NOT NULL
  ON DUPLICATE KEY UPDATE protocol_id = COALESCE(form_links.protocol_id, VALUES(protocol_id));

-- 4) An activity with a protocol or checklist but no form gets a form of its own (same title, the activity's own fields).
INSERT INTO custom_forms (title, fields, src_activity_id)
  SELECT a.title, COALESCE(NULLIF(NULLIF(a.form_fields, ''), 'null'), '[]'), a.id FROM activities a
  WHERE (a.form_id IS NULL OR a.form_id = 0) AND (a.protocol_id IS NOT NULL OR a.checklist_id IS NOT NULL)
    AND NOT EXISTS (SELECT 1 FROM custom_forms c WHERE c.src_activity_id = a.id)
    -- whose protocol already belongs to a software form (e.g. «ثبت فروش» → the sale form, meetings → the meeting form): that form is used later
    AND NOT EXISTS (SELECT 1 FROM form_links l WHERE l.protocol_id = a.protocol_id AND l.form_key NOT LIKE 'cf:%');
UPDATE activities a JOIN custom_forms c ON c.src_activity_id = a.id SET a.form_id = c.id WHERE a.form_id IS NULL OR a.form_id = 0;
INSERT INTO form_links (form_key, protocol_id, checklist_id)
  SELECT CONCAT('cf:', c.id), a.protocol_id, a.checklist_id FROM custom_forms c JOIN activities a ON a.id = c.src_activity_id
  ON DUPLICATE KEY UPDATE protocol_id = COALESCE(form_links.protocol_id, VALUES(protocol_id)), checklist_id = COALESCE(form_links.checklist_id, VALUES(checklist_id));

-- 5) A protocol used nowhere becomes a guide-only form of the same name, so the bank has no orphans.
INSERT INTO custom_forms (title, fields, src_protocol_id)
  SELECT p.title, '[]', p.id FROM protocols p
  WHERE NOT EXISTS (SELECT 1 FROM activities a WHERE a.protocol_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM form_links l WHERE l.protocol_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM custom_forms c WHERE c.src_protocol_id = p.id);
INSERT INTO form_links (form_key, protocol_id)
  SELECT CONCAT('cf:', c.id), c.src_protocol_id FROM custom_forms c WHERE c.src_protocol_id IS NOT NULL
  ON DUPLICATE KEY UPDATE protocol_id = COALESCE(form_links.protocol_id, VALUES(protocol_id));
