-- 0037: stay signed in on a device (web app on the phone): a long-lived cookie «selector:validator»; only the SHA-256 of the validator
-- is stored. Signing out, changing the password or deactivating the user ends it.
CREATE TABLE IF NOT EXISTS user_remember_tokens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  selector VARCHAR(24) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_used_at DATETIME NULL,
  expires_at DATETIME NOT NULL,
  UNIQUE KEY selector (selector),
  KEY user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
