-- Training (آموزش): courses → chapters → lessons, chapter exams (question bank), per-employee progress, exam attempts and practical submissions.
CREATE TABLE IF NOT EXISTS trn_courses (
  id INT AUTO_INCREMENT PRIMARY KEY, title VARCHAR(200) NOT NULL, description TEXT NULL, position_ids VARCHAR(255) NOT NULL DEFAULT '',
  prereq_id INT NULL, sort_order INT NOT NULL DEFAULT 0, active TINYINT(1) NOT NULL DEFAULT 1, created_by INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS trn_chapters (
  id INT AUTO_INCREMENT PRIMARY KEY, course_id INT NOT NULL, title VARCHAR(200) NOT NULL, sort_order INT NOT NULL DEFAULT 0,
  pass_pct TINYINT NOT NULL DEFAULT 80, max_attempts TINYINT NOT NULL DEFAULT 3, exam_count TINYINT NOT NULL DEFAULT 5, questions MEDIUMTEXT NULL,
  KEY idx_trn_ch_course (course_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS trn_lessons (
  id INT AUTO_INCREMENT PRIMARY KEY, chapter_id INT NOT NULL, title VARCHAR(200) NOT NULL, body MEDIUMTEXT NULL, links TEXT NULL,
  practice MEDIUMTEXT NULL, task_text TEXT NULL, sort_order INT NOT NULL DEFAULT 0, KEY idx_trn_ls_ch (chapter_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS trn_progress (
  user_id INT NOT NULL, lesson_id INT NOT NULL, done_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (user_id, lesson_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS trn_attempts (
  id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, chapter_id INT NOT NULL, score TINYINT NOT NULL DEFAULT 0, passed TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, KEY idx_trn_at (user_id, chapter_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS trn_submissions (
  id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, lesson_id INT NOT NULL, text TEXT NULL, status VARCHAR(10) NOT NULL DEFAULT 'pending',
  reviewer_id INT NULL, note TEXT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewed_at TIMESTAMP NULL, KEY idx_trn_sub (user_id, lesson_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
