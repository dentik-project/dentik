-- مهلت هر مرحلهٔ فرایند: چند روز بعد از شروع اجرا (تاریخ انجامِ همان مرحله در هر اجرا خودکار پر می‌شود)
ALTER TABLE activities ADD COLUMN IF NOT EXISTS due_days INT NULL;

-- مشاهدهٔ تسک‌های زیرمجموعه (طبق چارت سازمانی منابع انسانی)
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode) VALUES
('meetingActionsAdmin__subs', 'مشاهدهٔ تسک‌های زیرمجموعه', 'عملکرد', 2, 120, 'meetingActionsAdmin', 'deny');
