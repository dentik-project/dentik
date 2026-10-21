-- A process step can open one of the software's own forms (e.g. the meeting form) instead of a custom form: activities.app_form holds its key.
ALTER TABLE activities ADD COLUMN IF NOT EXISTS app_form VARCHAR(30) NULL;
