-- Internal chat between users: direct and group conversations, read receipts, typing, presence, and short-lived file attachments
-- (a file is deleted from the server once every recipient has downloaded it, or after 7 days).
CREATE TABLE IF NOT EXISTS chat_conversations (
  id INT AUTO_INCREMENT PRIMARY KEY, type VARCHAR(10) NOT NULL DEFAULT 'direct', title VARCHAR(120) NULL, dkey VARCHAR(30) NULL,
  created_by INT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, last_msg_id INT NOT NULL DEFAULT 0, last_at DATETIME NULL,
  UNIQUE KEY uq_chat_dkey (dkey), KEY idx_chat_last (last_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS chat_members (
  conv_id INT NOT NULL, user_id INT NOT NULL, from_id INT NOT NULL DEFAULT 0, last_read_id INT NOT NULL DEFAULT 0, typing_at DATETIME NULL,
  joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, left_at DATETIME NULL, PRIMARY KEY (conv_id, user_id), KEY idx_chat_user (user_id, left_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS chat_messages (
  id INT AUTO_INCREMENT PRIMARY KEY, conv_id INT NOT NULL, user_id INT NOT NULL, kind VARCHAR(10) NOT NULL DEFAULT 'text', body TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, deleted_at DATETIME NULL, KEY idx_chat_conv (conv_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS chat_files (
  id INT AUTO_INCREMENT PRIMARY KEY, conv_id INT NOT NULL, message_id INT NOT NULL, uploader_id INT NOT NULL, orig_name VARCHAR(200) NOT NULL,
  stored_name VARCHAR(80) NOT NULL, size INT NOT NULL DEFAULT 0, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, deleted_at DATETIME NULL, KEY idx_chat_file_msg (message_id), KEY idx_chat_file_del (deleted_at, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS chat_file_downloads (
  file_id INT NOT NULL, user_id INT NOT NULL, at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (file_id, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS chat_presence (
  user_id INT NOT NULL PRIMARY KEY, last_seen DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
