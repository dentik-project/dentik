-- 0049: (1) SMS sign-in codes — repeated here because 0048 went out before this table was added to it.
CREATE TABLE IF NOT EXISTS login_otps (
  mobile VARCHAR(15) NOT NULL PRIMARY KEY,
  code_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  tries TINYINT NOT NULL DEFAULT 0,
  sent_at DATETIME NOT NULL,
  sends_hour TINYINT NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- (2) Incremental sync of the people list: the app keeps a local copy and only downloads rows changed since its last visit.
ALTER TABLE customers ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;
ALTER TABLE customers ADD INDEX IF NOT EXISTS customers_updated (updated_at);

-- (3) Error log: browser errors and server failures, one row per distinct error per day with a repeat counter.
CREATE TABLE IF NOT EXISTS app_errors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sig CHAR(32) NOT NULL,
  kind VARCHAR(10) NOT NULL DEFAULT 'js',
  message VARCHAR(500) NOT NULL DEFAULT '',
  detail TEXT NULL,
  url VARCHAR(255) NOT NULL DEFAULT '',
  user_id INT NULL,
  n INT NOT NULL DEFAULT 1,
  first_at DATETIME NOT NULL,
  last_at DATETIME NOT NULL,
  UNIQUE KEY sig (sig),
  KEY last_at (last_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- (4) Dashboard widget «نمای مدیرعامل» (CEO view) and its weekly SMS summary: a new permission, off for every role except system admin.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('dash.ceo', 'ویجت نمای مدیرعامل', 'داشبورد', 1, 1001, 'dash', 'deny', 2, NULL);
