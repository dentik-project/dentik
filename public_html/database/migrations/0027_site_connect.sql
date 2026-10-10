-- Website connection (منوی «سایت»): online chat answered from DENTIK, the consultation form and the chat's contact form (both become
-- leads / opportunities), and visit statistics from the site's pages. The site talks to site.php (public, no login) with its site key;
-- settings (site key, allowed domains, widget texts) live in app_settings 'site'. IPs are kept only as a salted hash.
CREATE TABLE IF NOT EXISTS site_chats (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  visitor          CHAR(32)     NOT NULL,
  name             VARCHAR(150) NULL,
  mobile           VARCHAR(20)  NULL,
  customer_id      INT          NULL,
  lead_id          INT          NULL,
  status           VARCHAR(10)  NOT NULL DEFAULT 'open',
  assigned_user_id INT          NULL,
  page             VARCHAR(255) NULL,
  referrer         VARCHAR(255) NULL,
  device           VARCHAR(10)  NULL,
  ip_hash          CHAR(16)     NULL,
  unread_agent     INT          NOT NULL DEFAULT 0,
  unread_visitor   INT          NOT NULL DEFAULT 0,
  last_at          DATETIME     NULL,
  created_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_site_chat_visitor (visitor),
  KEY idx_site_chat_last (last_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
CREATE TABLE IF NOT EXISTS site_chat_messages (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  chat_id    INT         NOT NULL,
  sender     VARCHAR(8)  NOT NULL,
  user_id    INT         NULL,
  kind       VARCHAR(12) NOT NULL DEFAULT 'text',
  text       TEXT        NULL,
  created_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_site_msg_chat (chat_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
CREATE TABLE IF NOT EXISTS site_forms (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  kind        VARCHAR(10)  NOT NULL,
  name        VARCHAR(150) NULL,
  mobile      VARCHAR(20)  NOT NULL,
  product     VARCHAR(150) NULL,
  page        VARCHAR(255) NULL,
  chat_id     INT          NULL,
  customer_id INT          NULL,
  lead_id     INT          NULL,
  ip_hash     CHAR(16)     NULL,
  day_key     INT          NOT NULL DEFAULT 0,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_site_forms_day (day_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
-- visits: daily totals only (page, source, device), and one row per visitor per day for unique-visitor counts
CREATE TABLE IF NOT EXISTS site_visits_daily (
  day_key INT          NOT NULL,
  path    VARCHAR(191) NOT NULL,
  source  VARCHAR(100) NOT NULL,
  device  VARCHAR(10)  NOT NULL,
  views   INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (day_key, path, source, device)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
CREATE TABLE IF NOT EXISTS site_visitors_daily (
  day_key INT      NOT NULL,
  vhash   CHAR(16) NOT NULL,
  source  VARCHAR(100) NULL,
  PRIMARY KEY (day_key, vhash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
-- where an opportunity came from in more detail than its channel (e.g. «سایت - فرم مشاوره», «سایت - چت آنلاین»)
ALTER TABLE mk_leads ADD COLUMN IF NOT EXISTS source_detail VARCHAR(60) NULL;
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode) VALUES
('site', 'سایت (گفتگو، فرم‌ها و گزارش سایت)', 'سایت', 9, 800, NULL, 'deny'),
('site__chat', 'پاسخ به گفتگوی آنلاین', 'سایت', 9, 801, 'site', 'deny'),
('site__settings', 'تنظیمات و نصب روی سایت', 'سایت', 9, 802, 'site', 'deny');
