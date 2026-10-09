-- Human resources (منابع انسانی). New tables only; nothing existing changes.
--  Positions form the org chart: each has a parent position (the manager), a unit and a role; a user placed on a
--  position gets that role, and requests (leave, advance) go to the holder of the parent position.
CREATE TABLE IF NOT EXISTS hr_positions (
  id INT AUTO_INCREMENT PRIMARY KEY, title VARCHAR(120) NOT NULL, parent_id INT NULL, unit_id INT NULL, role_id VARCHAR(30) NULL,
  sort_order INT NOT NULL DEFAULT 0, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
--  Employee file; person_id = the person (customers row, type «employee»), user_id = the software user. salary = monthly net amount.
CREATE TABLE IF NOT EXISTS hr_employees (
  id INT AUTO_INCREMENT PRIMARY KEY, person_id INT NULL, user_id INT NULL, full_name VARCHAR(150) NOT NULL, position_id INT NULL,
  national_id VARCHAR(20) NULL, phone VARCHAR(30) NULL, hire_year VARCHAR(10) NULL, hire_month VARCHAR(20) NULL, hire_day VARCHAR(5) NULL,
  contract_type VARCHAR(20) NOT NULL DEFAULT 'full', contract_end_year VARCHAR(10) NULL, contract_end_month VARCHAR(20) NULL, contract_end_day VARCHAR(5) NULL,
  salary BIGINT NOT NULL DEFAULT 0, commission_pct DECIMAL(6,2) NOT NULL DEFAULT 0, bank_account VARCHAR(60) NULL, insurance_no VARCHAR(40) NULL,
  active TINYINT(1) NOT NULL DEFAULT 1, note TEXT NULL, file_path VARCHAR(255) NULL, file_name VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, KEY idx_hr_emp_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
CREATE TABLE IF NOT EXISTS hr_attendance (
  id INT AUTO_INCREMENT PRIMARY KEY, employee_id INT NOT NULL, year VARCHAR(10) NOT NULL, month VARCHAR(20) NOT NULL, day VARCHAR(5) NOT NULL,
  date_key INT NOT NULL, time_in VARCHAR(5) NULL, time_out VARCHAR(5) NULL, kind VARCHAR(12) NOT NULL DEFAULT 'present', note VARCHAR(255) NULL,
  created_by INT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY uq_hr_att (employee_id, date_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
CREATE TABLE IF NOT EXISTS hr_leaves (
  id INT AUTO_INCREMENT PRIMARY KEY, employee_id INT NOT NULL, kind VARCHAR(12) NOT NULL DEFAULT 'annual',
  from_year VARCHAR(10) NOT NULL, from_month VARCHAR(20) NOT NULL, from_day VARCHAR(5) NOT NULL, from_key INT NOT NULL,
  to_year VARCHAR(10) NOT NULL, to_month VARCHAR(20) NOT NULL, to_day VARCHAR(5) NOT NULL, to_key INT NOT NULL,
  days DECIMAL(6,2) NOT NULL DEFAULT 0, hours DECIMAL(6,2) NOT NULL DEFAULT 0, status VARCHAR(12) NOT NULL DEFAULT 'pending',
  approver_id INT NULL, note VARCHAR(255) NULL, created_by INT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
--  Advance (مساعده): paid from «تراکنش› پرداخت» with the account «مساعدهٔ کارکنان»; installments come off the payroll from the start month.
CREATE TABLE IF NOT EXISTS hr_advances (
  id INT AUTO_INCREMENT PRIMARY KEY, employee_id INT NOT NULL, amount BIGINT NOT NULL, installments INT NOT NULL DEFAULT 1,
  year VARCHAR(10) NOT NULL, month VARCHAR(20) NOT NULL, status VARCHAR(12) NOT NULL DEFAULT 'pending', approver_id INT NULL,
  note VARCHAR(255) NULL, created_by INT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
--  Monthly payroll: net salary + sales commission + value-creation bonus − advance installment = net. Approved months post to the ledger.
CREATE TABLE IF NOT EXISTS hr_payroll (
  id INT AUTO_INCREMENT PRIMARY KEY, year VARCHAR(10) NOT NULL, month VARCHAR(20) NOT NULL, date_key INT NOT NULL, employee_id INT NOT NULL,
  salary BIGINT NOT NULL DEFAULT 0, commission BIGINT NOT NULL DEFAULT 0, bonus BIGINT NOT NULL DEFAULT 0, advance BIGINT NOT NULL DEFAULT 0,
  net BIGINT NOT NULL DEFAULT 0, approved TINYINT(1) NOT NULL DEFAULT 0, note VARCHAR(255) NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_hr_pay (year, month, employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
--  Value-creation bonus: a pool per period shared by score (weights per metric).
CREATE TABLE IF NOT EXISTS hr_bonus_periods (
  id INT AUTO_INCREMENT PRIMARY KEY, title VARCHAR(120) NOT NULL, year VARCHAR(10) NOT NULL, from_month VARCHAR(20) NOT NULL, to_month VARCHAR(20) NOT NULL,
  pool BIGINT NOT NULL DEFAULT 0, weights TEXT NULL, approved TINYINT(1) NOT NULL DEFAULT 0, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
CREATE TABLE IF NOT EXISTS hr_bonus (
  id INT AUTO_INCREMENT PRIMARY KEY, period_id INT NOT NULL, employee_id INT NOT NULL, metrics TEXT NULL, manager_score INT NULL,
  score DECIMAL(6,2) NOT NULL DEFAULT 0, amount BIGINT NOT NULL DEFAULT 0, UNIQUE KEY uq_hr_bonus (period_id, employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
CREATE TABLE IF NOT EXISTS hr_settings ( k VARCHAR(40) NOT NULL PRIMARY KEY, v TEXT NULL ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
INSERT IGNORE INTO hr_settings (k, v) VALUES ('leavePerMonth', '2.5'), ('workStart', '08:00'), ('workEnd', '17:00'),
  ('bonusWeights', '{"tasks":25,"okr":20,"sales":25,"satisfaction":10,"manager":20}');

-- Accounts used by the payroll documents (added only when the code is free).
INSERT INTO fin_categories (name, type, code, active, sort_order) SELECT 'پورسانت فروش', 'expense', '6111', 1, 111 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM fin_categories WHERE code = '6111');
INSERT INTO fin_categories (name, type, code, active, sort_order) SELECT 'پاداش خلق ارزش', 'expense', '6112', 1, 112 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM fin_categories WHERE code = '6112');
INSERT INTO fin_categories (name, type, code, active, sort_order) SELECT 'مساعدهٔ کارکنان', 'balance', '1170', 1, 13 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM fin_categories WHERE code = '1170');

-- Permissions: the HR menu, managing files and the chart, payroll (salaries, commission, bonus), approving everyone's requests.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode) VALUES
('hr', 'منابع انسانی (حضور، مرخصی و مساعدهٔ زیرمجموعه)', 'منابع انسانی', 9, 100, NULL, 'deny'),
('hr__manage', 'مدیریت کارکنان، چارت سازمانی و تنظیمات', 'منابع انسانی', 9, 101, 'hr', 'deny'),
('hr__payroll', 'حقوق، پورسانت و پاداش', 'منابع انسانی', 9, 102, 'hr', 'deny'),
('hr__approve', 'تأیید درخواست‌های همهٔ کارکنان', 'منابع انسانی', 9, 103, 'hr', 'deny');
