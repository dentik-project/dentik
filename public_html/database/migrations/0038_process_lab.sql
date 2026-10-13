-- 0038: «فرایند (آزمایشی)» — a small, separate process system next to the old one (Kar › آزمایشی).
-- bpm_templates: a process (steps with instructions, checklist, form fields and outcomes) or a note of principles (kind='note'), all in one JSON body.
-- bpm_runs: one run of a process (a position, a candidate, a new colleague …): its current step and what was recorded in each step.
CREATE TABLE IF NOT EXISTS bpm_templates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  kind VARCHAR(10) NOT NULL DEFAULT 'process',
  title VARCHAR(200) NOT NULL,
  category VARCHAR(80) NULL,
  body LONGTEXT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_by INT NULL,
  updated_by INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  KEY kind (kind)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS bpm_runs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  template_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'active',
  step_id VARCHAR(40) NULL,
  parent_id INT NULL,
  assignee INT NULL,
  body LONGTEXT NULL,
  created_by INT NULL,
  updated_by INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  KEY template_id (template_id),
  KEY status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
