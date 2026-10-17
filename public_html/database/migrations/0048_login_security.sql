-- Login security (0048): failed sign-in attempts are recorded (phone/username and a salted hash of the IP — never the IP
-- itself) so repeated wrong passwords lock that account or that address for a while.
CREATE TABLE IF NOT EXISTS login_attempts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  uname VARCHAR(60) NOT NULL DEFAULT '',
  ip_hash CHAR(16) NOT NULL DEFAULT '',
  ok TINYINT(1) NOT NULL DEFAULT 0,
  at DATETIME NOT NULL,
  KEY uname_at (uname, at),
  KEY ip_at (ip_hash, at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Sign-in with an SMS code: one pending code per phone (only its hash is stored), valid two minutes, five tries.
CREATE TABLE IF NOT EXISTS login_otps (
  mobile VARCHAR(15) NOT NULL PRIMARY KEY,
  code_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  tries TINYINT NOT NULL DEFAULT 0,
  sent_at DATETIME NOT NULL,
  sends_hour TINYINT NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
