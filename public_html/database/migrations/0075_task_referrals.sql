-- Referral of a task to another person: when someone defines a task for someone else, or later changes its owner. Feeds the «تسک‌های ارجاع‌شده» report and the task history.
CREATE TABLE IF NOT EXISTS task_referrals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  action_id INT NOT NULL,
  from_user_id INT NULL,
  to_user_id INT NOT NULL,
  by_user_id INT NULL,
  kind VARCHAR(10) NOT NULL DEFAULT 'change',
  note VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_tr_action (action_id), KEY idx_tr_to (to_user_id), KEY idx_tr_from (from_user_id)
);
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('repPerf.referrals', 'تسک‌های ارجاع‌شده', 'گزارش', 16, 16107, 'repPerf', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPerf.referrals', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='repPerf.tasks' AND p.allowed=1);
