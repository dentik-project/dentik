-- Customer experience canvas (Branding > تجربه مشتری): three rows (before / during / after), each with touchpoint, pain and proposed experience.
CREATE TABLE IF NOT EXISTS cx_canvas (
  phase      VARCHAR(10) NOT NULL PRIMARY KEY,
  touchpoint TEXT NULL,
  pain       TEXT NULL,
  proposal   TEXT NULL,
  updated_by INT NULL,
  updated_at DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
INSERT IGNORE INTO cx_canvas (phase) VALUES ('before'), ('during'), ('after');
