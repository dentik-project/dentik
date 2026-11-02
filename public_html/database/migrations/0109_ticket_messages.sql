-- Two-way tickets: every reply (support or the requester) is a row in feedback_msgs. Ticket statuses gain 'waiting_user' (منتظر پاسخ کاربر) and 'user_replied' (پاسخ کاربر) — feedback.status is VARCHAR so no change needed.
CREATE TABLE IF NOT EXISTS feedback_msgs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  feedback_id INT NOT NULL,
  user_id INT NULL,
  is_staff TINYINT(1) NOT NULL DEFAULT 0,
  body TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_fbm_ticket (feedback_id, id)
) DEFAULT CHARSET=utf8mb4;
