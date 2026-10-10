-- @allow-update
-- Employee record by the usual HR structure (personal / job / employment / pay / system access). Only new columns.
ALTER TABLE hr_employees ADD COLUMN IF NOT EXISTS emp_code VARCHAR(20) NULL;
ALTER TABLE hr_employees ADD COLUMN IF NOT EXISTS email VARCHAR(120) NULL;
ALTER TABLE hr_employees ADD COLUMN IF NOT EXISTS birth_year VARCHAR(10) NULL;
ALTER TABLE hr_employees ADD COLUMN IF NOT EXISTS birth_month VARCHAR(20) NULL;
ALTER TABLE hr_employees ADD COLUMN IF NOT EXISTS birth_day VARCHAR(5) NULL;
ALTER TABLE hr_employees ADD COLUMN IF NOT EXISTS address TEXT NULL;
ALTER TABLE hr_employees ADD COLUMN IF NOT EXISTS emergency_contact VARCHAR(150) NULL;
-- محل کار: onsite حضوری، remote دورکار، hybrid ترکیبی
ALTER TABLE hr_employees ADD COLUMN IF NOT EXISTS work_mode VARCHAR(10) NOT NULL DEFAULT 'onsite';
-- وضعیت همکاری: active در حال همکاری، probation دورهٔ آزمایشی، leave مرخصی، terminated قطع همکاری
ALTER TABLE hr_employees ADD COLUMN IF NOT EXISTS status VARCHAR(12) NOT NULL DEFAULT 'active';
ALTER TABLE hr_employees ADD COLUMN IF NOT EXISTS left_year VARCHAR(10) NULL;
ALTER TABLE hr_employees ADD COLUMN IF NOT EXISTS left_month VARCHAR(20) NULL;
ALTER TABLE hr_employees ADD COLUMN IF NOT EXISTS left_day VARCHAR(5) NULL;
ALTER TABLE hr_employees ADD COLUMN IF NOT EXISTS left_reason VARCHAR(255) NULL;
UPDATE hr_employees SET status='terminated' WHERE active=0 AND status='active';
-- a person merged into another (duplicate): its documents moved to that person; the row stays, hidden from the lists
ALTER TABLE customers ADD COLUMN IF NOT EXISTS merged_into INT NULL;
