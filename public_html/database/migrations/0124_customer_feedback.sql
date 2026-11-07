-- ماژول مستقل «بازخورد» (بازاریابی): دلیل انتخاب محصول و دلیل انتخاب ما. از فاکتور فروش/خدمات یا دستی ثبت می‌شود.
CREATE TABLE IF NOT EXISTS customer_feedback (
  id INT AUTO_INCREMENT PRIMARY KEY,
  source VARCHAR(20) NOT NULL DEFAULT 'manual', source_id INT NULL,
  customer_id INT NULL, year VARCHAR(8) NULL, month VARCHAR(20) NULL, day VARCHAR(4) NULL,
  product_reason TEXT NULL, why_us_reason TEXT NULL, note TEXT NULL,
  created_by INT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_cfb_source (source, source_id), KEY idx_cfb_customer (customer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
-- بازخوردهای قبلیِ فاکتورهای فروش به جدول جدید منتقل می‌شوند (ستون‌های قبلی روی فاکتور دست‌نخورده می‌مانند)
INSERT INTO customer_feedback (source, source_id, customer_id, year, month, day, product_reason, why_us_reason, created_by)
SELECT 'sale', s.id, s.customer_id, s.year, s.month, s.day, s.product_reason, s.why_us_reason, s.owner_user_id
FROM sales s
WHERE (COALESCE(s.product_reason,'')<>'' OR COALESCE(s.why_us_reason,'')<>'')
  AND NOT EXISTS (SELECT 1 FROM customer_feedback f WHERE f.source='sale' AND f.source_id=s.id);
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('cfeedback', 'بازخورد مشتری', 'بازاریابی', 5, 5090, NULL, 'deny', 2, 'بازاریابی › بازخورد؛ دلیل انتخاب محصول و ما'),
('cfeedback.view', 'مشاهده', 'بازاریابی', 5, 5091, 'cfeedback', 'deny', 2, NULL),
('cfeedback.create', 'ثبت', 'بازاریابی', 5, 5092, 'cfeedback', 'deny', 2, NULL),
('cfeedback.edit', 'ویرایش', 'بازاریابی', 5, 5093, 'cfeedback', 'deny', 2, NULL),
('cfeedback.delete', 'حذف', 'بازاریابی', 5, 5094, 'cfeedback', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'cfeedback.view', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='channel.view' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'cfeedback.create', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='channel.create' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'cfeedback.edit', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='channel.edit' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'cfeedback.delete', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='channel.delete' AND p.allowed=1);
