-- Task notes can be deleted from the notes list; the row stays (soft delete) so the task history still shows it.
ALTER TABLE meeting_action_logs ADD COLUMN IF NOT EXISTS deleted_at DATETIME NULL;
ALTER TABLE meeting_action_logs ADD COLUMN IF NOT EXISTS deleted_by INT NULL;
