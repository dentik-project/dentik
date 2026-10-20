-- Task notes (the task form's note box): who wrote it and when. Existing rows keep NULL (their date stays in year/month/day).
ALTER TABLE meeting_action_logs ADD COLUMN IF NOT EXISTS user_id INT NULL;
ALTER TABLE meeting_action_logs ADD COLUMN IF NOT EXISTS created_at DATETIME NULL;
