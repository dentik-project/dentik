-- @allow-update
-- 1) Deleting a process run (campaign, service, survey, …): its own permission (before, any logged-in user could, but no page offered it).
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode) VALUES
('activities__rundelete', 'حذف اجرای فرایند (کمپین، خدمات، نظرسنجی، …)', 'عملکرد', 2, 404, 'activities', 'deny');

-- 2) When a protocol was written and last changed (and by whom), for «تازه‌ترین پروتکل‌ها». Earlier protocols get their dates from the
--    record history (activity_audit_log, kept since 0019); a protocol with no saved history stays without a date.
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS created_at DATETIME NULL;
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS updated_at DATETIME NULL;
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS updated_by INT NULL;
UPDATE protocols p JOIN (SELECT record_id, MIN(created_at) c, MAX(created_at) u, SUBSTRING_INDEX(GROUP_CONCAT(user_id ORDER BY created_at DESC), ',', 1) b
    FROM activity_audit_log WHERE action='protocols_save' AND record_id IS NOT NULL GROUP BY record_id) a ON a.record_id = CAST(p.id AS CHAR)
  SET p.created_at = IFNULL(p.created_at, a.c), p.updated_at = IFNULL(p.updated_at, a.u), p.updated_by = IFNULL(p.updated_by, a.b);

-- 3) Settings stored as key → JSON (company info for invoices: «حقیقی» and «حقوقی»; SMS panel; birthday message). Only admins / the
--    permission below change them; the SMS key is never sent back to the browser.
CREATE TABLE IF NOT EXISTS app_settings (
  k          VARCHAR(60) NOT NULL PRIMARY KEY,
  v          MEDIUMTEXT  NULL,
  updated_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by INT         NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 4) Warranties: the kinds of warranty (title, months, terms printed for the customer, categories it is suggested for); each sold line
--    can carry one (sale_items.warranty_id); it runs from the invoice date for «months». print_meta: the seller / buyer details of
--    the last print of an invoice (edited in the print dialog), so a reprint looks the same.
CREATE TABLE IF NOT EXISTS warranties (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  title      VARCHAR(150) NOT NULL,
  months     INT          NOT NULL DEFAULT 12,
  terms      MEDIUMTEXT   NULL,
  categories VARCHAR(500) NULL,
  active     TINYINT(1)   NOT NULL DEFAULT 1,
  sort_order INT          NOT NULL DEFAULT 0,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS warranty_id INT NULL;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS print_meta TEXT NULL;
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode) VALUES
('sales__warranty', 'تعریف گارانتی‌ها', 'فروش', 5, 205, 'sales', 'deny'),
('settingsCompany', 'اطلاعات شرکت و پنل پیامک', 'تنظیمات', 9, 720, NULL, 'deny');

-- 5) Shifts: kinds of shift (hours, minutes of grace, or a day off); a default shift per position; and a calendar that sets the shift of
--    a business unit on a given day (unit 0 = every unit). An employee's shift on a day: that unit's day → every unit's day →
--    the position's shift → the general working hours of HR settings. ip_in / ip_out: where the employee clocked in / out from.
CREATE TABLE IF NOT EXISTS hr_shifts (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  title      VARCHAR(80) NOT NULL,
  start_time VARCHAR(5)  NULL,
  end_time   VARCHAR(5)  NULL,
  grace_min  INT         NOT NULL DEFAULT 0,
  is_off     TINYINT(1)  NOT NULL DEFAULT 0,
  color      VARCHAR(10) NULL,
  sort_order INT         NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
CREATE TABLE IF NOT EXISTS hr_shift_days (
  unit_id  INT NOT NULL DEFAULT 0,
  date_key INT NOT NULL,
  shift_id INT NOT NULL,
  PRIMARY KEY (unit_id, date_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
ALTER TABLE hr_positions ADD COLUMN IF NOT EXISTS shift_id INT NULL;
ALTER TABLE hr_attendance ADD COLUMN IF NOT EXISTS ip_in VARCHAR(45) NULL;
ALTER TABLE hr_attendance ADD COLUMN IF NOT EXISTS ip_out VARCHAR(45) NULL;

-- 6) Serial numbers: a product marked «سریال‌دار» gets one row per unit (product_serials); every entry / exit of a serial is a move
--    with the document it belongs to (ref: p:<purchase>, pr:<purchase return>, m:<year>-<doc no> for a stock document, s:<sale>,
--    sr:<sale return>). Its status is the direction of its latest move. A serial sold that was never entered (stock from before) is
--    created at the sale.
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_serial TINYINT(1) NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS product_serials (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  product_id   INT          NOT NULL,
  serial       VARCHAR(100) NOT NULL,
  status       VARCHAR(4)   NOT NULL DEFAULT 'in',
  warehouse_id INT          NULL,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_product_serial (product_id, serial),
  KEY idx_serial (serial)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
CREATE TABLE IF NOT EXISTS product_serial_moves (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  serial_id  INT         NOT NULL,
  dir        VARCHAR(4)  NOT NULL,
  ref        VARCHAR(30) NOT NULL,
  date_key   INT         NOT NULL DEFAULT 0,
  party_id   INT         NULL,
  created_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_serial_move (serial_id),
  KEY idx_serial_ref (ref)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 7) SMS log (sms.ir): every message sent by DENTIK (birthday greetings, tests) with its result.
CREATE TABLE IF NOT EXISTS sms_log (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  kind         VARCHAR(20)  NOT NULL,
  customer_id  INT          NULL,
  mobile       VARCHAR(20)  NOT NULL,
  text         TEXT         NULL,
  status       VARCHAR(10)  NOT NULL,
  provider_ref VARCHAR(60)  NULL,
  error        VARCHAR(255) NULL,
  jyear        INT          NOT NULL DEFAULT 0,
  date_key     INT          NOT NULL DEFAULT 0,
  created_by   INT          NULL,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_sms_kind (kind, jyear),
  KEY idx_sms_customer (customer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 8) Supplier bank: everything about a supplier beyond the basic person record (brands, categories, contact, bank account, payment
--    terms, lead time, rating, …) as JSON, one row per supplier (customers.id).
CREATE TABLE IF NOT EXISTS supplier_profiles (
  customer_id INT        NOT NULL PRIMARY KEY,
  data        MEDIUMTEXT NULL,
  updated_at  TIMESTAMP  NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by  INT        NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
