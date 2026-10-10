-- Shifts per person (0028). New tables and one new column only; nothing existing changes.
--  An employee's shift on a day is now, in order:
--   1) a change for that person on that day (hr_emp_shift_days)
--   2) the unit calendar of 0026 (hr_shift_days: the unit's day, then «every unit»)
--   3) official holiday (hr_holidays): closed = day off for everyone; open = only shifts marked on_holiday work, the rest are off
--   4) the person's weekly pattern (hr_emp_week); alt_shift_id + anchor_key = every other week: the week of anchor_key (and every
--      second week from it) uses shift_id, the weeks between use alt_shift_id
--   5) the position's fixed shift, then the general working hours of HR settings.
ALTER TABLE hr_shifts ADD COLUMN IF NOT EXISTS on_holiday TINYINT(1) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS hr_emp_week (
  employee_id  INT     NOT NULL,
  wd           TINYINT NOT NULL,          -- 0 = شنبه … 6 = جمعه
  shift_id     INT     NOT NULL,
  alt_shift_id INT     NULL,
  anchor_key   INT     NULL,
  PRIMARY KEY (employee_id, wd)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS hr_emp_shift_days (
  employee_id INT NOT NULL,
  date_key    INT NOT NULL,
  shift_id    INT NOT NULL,
  PRIMARY KEY (employee_id, date_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS hr_holidays (
  date_key INT          NOT NULL PRIMARY KEY,
  title    VARCHAR(120) NOT NULL DEFAULT 'تعطیل رسمی',
  is_open  TINYINT(1)   NOT NULL DEFAULT 0   -- 1 = شرکت باز است (فقط شیفت‌های «در تعطیلات کار می‌کند»)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- The company's shifts (only those not already defined with the same title)
INSERT INTO hr_shifts (title, start_time, end_time, grace_min, is_off, color, sort_order, on_holiday)
SELECT * FROM (SELECT 'شیفت فروش' t, '11:00' s, '20:00' e, 0 g, 0 o, '#2F80ED' c, 1 so, 1 h) x WHERE NOT EXISTS (SELECT 1 FROM hr_shifts WHERE title='شیفت فروش');
INSERT INTO hr_shifts (title, start_time, end_time, grace_min, is_off, color, sort_order, on_holiday)
SELECT * FROM (SELECT 'شیفت اداری' t, '09:00' s, '18:00' e, 0 g, 0 o, '#27AE60' c, 2 so, 0 h) x WHERE NOT EXISTS (SELECT 1 FROM hr_shifts WHERE title='شیفت اداری');
INSERT INTO hr_shifts (title, start_time, end_time, grace_min, is_off, color, sort_order, on_holiday)
SELECT * FROM (SELECT 'شیفت اداری پنجشنبه‌ها' t, '09:00' s, '14:00' e, 0 g, 0 o, '#9B51E0' c, 3 so, 0 h) x WHERE NOT EXISTS (SELECT 1 FROM hr_shifts WHERE title='شیفت اداری پنجشنبه‌ها');
INSERT INTO hr_shifts (title, start_time, end_time, grace_min, is_off, color, sort_order, on_holiday)
SELECT * FROM (SELECT 'تعطیل (آف)' t, NULL s, NULL e, 0 g, 1 o, '#EB5757' c, 9 so, 0 h) x WHERE NOT EXISTS (SELECT 1 FROM hr_shifts WHERE title='تعطیل (آف)');
