-- اموال (دارایی‌های ثابت مشهود — IAS 16 / IAS 36): ثبت دارایی با سریال، محل و تحویل‌گیرنده؛
-- استهلاک ماهانه، کاهش ارزش، تجدید ارزیابی و واگذاری در دفتر کل (محاسبه در برنامه، مثل حقوق).
CREATE TABLE IF NOT EXISTS fin_assets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(30) NULL, name VARCHAR(160) NOT NULL, category VARCHAR(80) NULL, serial VARCHAR(80) NULL,
  location VARCHAR(120) NULL, custodian_user_id INT NULL, unit_id INT NULL,
  acq_year VARCHAR(10) NOT NULL, acq_month VARCHAR(20) NOT NULL, acq_day VARCHAR(5) NOT NULL, acq_key INT NOT NULL,
  cost BIGINT NOT NULL DEFAULT 0, residual BIGINT NOT NULL DEFAULT 0, life_months INT NOT NULL DEFAULT 60,
  method VARCHAR(10) NOT NULL DEFAULT 'sl',
  funding VARCHAR(10) NOT NULL DEFAULT 'cash', account_id INT NULL, supplier_id INT NULL, opening_acc_dep BIGINT NOT NULL DEFAULT 0,
  status VARCHAR(12) NOT NULL DEFAULT 'active',
  disp_year VARCHAR(10) NULL, disp_month VARCHAR(20) NULL, disp_day VARCHAR(5) NULL, disp_key INT NULL,
  disp_amount BIGINT NOT NULL DEFAULT 0, disp_account_id INT NULL, disp_note VARCHAR(255) NULL,
  note TEXT NULL, created_by INT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_fin_assets_serial (serial)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- رویدادهای ارزش: کاهش ارزش (impair) و تجدید ارزیابی (reval، مثبت یا منفی)
CREATE TABLE IF NOT EXISTS fin_asset_events (
  id INT AUTO_INCREMENT PRIMARY KEY, asset_id INT NOT NULL, kind VARCHAR(10) NOT NULL,
  year VARCHAR(10) NOT NULL, month VARCHAR(20) NOT NULL, day VARCHAR(5) NOT NULL, date_key INT NOT NULL,
  amount BIGINT NOT NULL DEFAULT 0, note VARCHAR(255) NULL, created_by INT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_fin_asset_events_asset (asset_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT IGNORE INTO fin_coa (code, name, level, sort_order) VALUES ('33', 'مازاد تجدید ارزیابی', 2, 3);

INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode) VALUES
('purchasing__assets', 'مدیریت اموال (دارایی‌های ثابت)', 'محصول', 3, 206, 'purchasing', 'deny');

-- بانک رزومه (منابع انسانی): داوطلبان استخدام‌نشده برای همان یا موقعیت دیگر
CREATE TABLE IF NOT EXISTS hr_resumes (
  id INT AUTO_INCREMENT PRIMARY KEY, full_name VARCHAR(150) NOT NULL, phone VARCHAR(30) NULL, email VARCHAR(120) NULL,
  position_title VARCHAR(150) NULL, position_id INT NULL, source VARCHAR(80) NULL, run_id INT NULL,
  score VARCHAR(20) NULL, status VARCHAR(20) NOT NULL DEFAULT 'bank', note TEXT NULL,
  file_path VARCHAR(255) NULL, file_name VARCHAR(255) NULL,
  created_by INT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_hr_resumes_run (run_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode) VALUES
('hr__resumes', 'بانک رزومه', 'منابع انسانی', 9, 140, 'hr', 'deny');
