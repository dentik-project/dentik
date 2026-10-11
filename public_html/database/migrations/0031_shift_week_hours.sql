-- Shift hours per weekday (0031). One new column only; nothing existing changes.
--  hr_shifts.week_hours: JSON array of 7 items, 0 = شنبه … 6 = جمعه; each item is {"s":"09:00","e":"18:00"} or null (day off).
--  Empty = the shift's start_time/end_time on every day, as before.
ALTER TABLE hr_shifts ADD COLUMN IF NOT EXISTS week_hours VARCHAR(400) NULL;
