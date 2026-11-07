-- Ticket attachments: files on the ticket itself and on every reply (JSON list of {path,name}).
ALTER TABLE feedback ADD COLUMN IF NOT EXISTS files TEXT NULL;
ALTER TABLE feedback_msgs ADD COLUMN IF NOT EXISTS files TEXT NULL;
