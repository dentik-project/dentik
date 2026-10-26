-- Multi-business: each business is its own database. The existing database is business 1 («دنرو», is_default); other businesses are rows here
-- (connection details; the password is stored encrypted). Remember-me tokens remember which business and which accounts they belong to.
CREATE TABLE IF NOT EXISTS businesses (
  id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(150) NOT NULL, slug VARCHAR(60) NOT NULL DEFAULT '',
  db_host VARCHAR(120) NOT NULL DEFAULT '', db_name VARCHAR(120) NOT NULL DEFAULT '', db_user VARCHAR(120) NOT NULL DEFAULT '', db_pass TEXT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0, active TINYINT(1) NOT NULL DEFAULT 1, sort_order INT NOT NULL DEFAULT 0,
  created_by INT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT INTO businesses (id, name, slug, is_default, active, sort_order) SELECT 1, 'دنرو', 'denro', 1, 1, 0 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM businesses WHERE id = 1);
ALTER TABLE user_remember_tokens ADD COLUMN IF NOT EXISTS biz_id INT NOT NULL DEFAULT 1;
ALTER TABLE user_remember_tokens ADD COLUMN IF NOT EXISTS accts VARCHAR(500) NULL;
