-- سیستم آموزش مستقل (منوی «آموزش»): مسیر ← ماژول ← درس؛ هر ماژول شش ایستگاه دارد:
-- یاد بگیر ← تمرین کن ← بازتاب بنویس ← سنجش کتبی ← (سنجش عملی) ← بازخورد کوچینگ. مرور فاصله‌دار (۳ و ۳۰ روز) و پروفایل رشد (۸ محور، سه منبع).
-- جدول‌های قدیمی trn_* دست نمی‌خورند.
CREATE TABLE IF NOT EXISTS trn_modules (
  id INT AUTO_INCREMENT PRIMARY KEY, title VARCHAR(200) NOT NULL, kind VARCHAR(12) NOT NULL DEFAULT 'skill', summary TEXT NULL,
  lessons MEDIUMTEXT NULL, practice_title VARCHAR(200) NULL, practice_text TEXT NULL, practice_days TINYINT NOT NULL DEFAULT 3,
  questions MEDIUMTEXT NULL, pass_pct TINYINT NOT NULL DEFAULT 70, max_attempts TINYINT NOT NULL DEFAULT 2, exam_count TINYINT NOT NULL DEFAULT 5,
  practical TINYINT(1) NOT NULL DEFAULT 0, checklist TEXT NULL, coaching TINYINT(1) NOT NULL DEFAULT 1, minutes SMALLINT NOT NULL DEFAULT 30,
  active TINYINT(1) NOT NULL DEFAULT 1, created_by INT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS trn_paths (
  id INT AUTO_INCREMENT PRIMARY KEY, title VARCHAR(200) NOT NULL, description TEXT NULL, kind VARCHAR(8) NOT NULL DEFAULT 'role',
  position_ids VARCHAR(255) NOT NULL DEFAULT '', active TINYINT(1) NOT NULL DEFAULT 1, sort_order INT NOT NULL DEFAULT 0, created_by INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS trn_path_modules (
  path_id INT NOT NULL, module_id INT NOT NULL, sort_order INT NOT NULL DEFAULT 0, PRIMARY KEY (path_id, module_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS trn_assign (
  id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, path_id INT NULL, module_id INT NULL, source VARCHAR(8) NOT NULL DEFAULT 'role',
  due_date DATE NULL, status VARCHAR(8) NOT NULL DEFAULT 'active', started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, done_at TIMESTAMP NULL, created_by INT NULL,
  KEY idx_trn_as_user (user_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS trn_mod_prog (
  id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, module_id INT NOT NULL,
  learn_at DATETIME NULL, practice_text TEXT NULL, practice_at DATETIME NULL, practice_status VARCHAR(10) NULL, practice_by INT NULL, practice_note TEXT NULL,
  reflect TEXT NULL, reflect_at DATETIME NULL, exam_attempts TINYINT NOT NULL DEFAULT 0, exam_best TINYINT NULL, exam_passed_at DATETIME NULL,
  prac_status VARCHAR(10) NULL, prac_by INT NULL, prac_checks TEXT NULL, prac_level TINYINT NULL, prac_note TEXT NULL, prac_at DATETIME NULL,
  coach_self TEXT NULL, coach_self_at DATETIME NULL, coach_sup TEXT NULL, coach_by INT NULL, coach_sup_at DATETIME NULL, done_at DATETIME NULL,
  UNIQUE KEY uq_trn_mp (user_id, module_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS trn_recall (
  id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, module_id INT NOT NULL, stage SMALLINT NOT NULL, score TINYINT NULL, taken_at DATETIME NULL,
  UNIQUE KEY uq_trn_rc (user_id, module_id, stage)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS trn_growth (
  id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, source VARCHAR(10) NOT NULL, rater_id INT NULL, scores TEXT NULL, note TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, KEY idx_trn_gr (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
