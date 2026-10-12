-- 0036: hourly leave as a time range on one day: start and end time (HH:MM). Hours are end − start.
ALTER TABLE hr_leaves ADD COLUMN IF NOT EXISTS from_time VARCHAR(5) NULL;
ALTER TABLE hr_leaves ADD COLUMN IF NOT EXISTS to_time VARCHAR(5) NULL;
