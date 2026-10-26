-- Ticket priority: low / medium / high, chosen by the user who files the ticket (default medium)
ALTER TABLE feedback ADD COLUMN IF NOT EXISTS priority VARCHAR(10) NOT NULL DEFAULT 'medium';
