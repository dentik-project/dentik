-- «پیامک» menu (0029): group SMS to customers chosen by category, birthday greetings, send log and panel settings.
-- One new column (sms_log.batch: messages of one group send share it) and permissions only; nothing existing changes.
ALTER TABLE sms_log ADD COLUMN IF NOT EXISTS batch VARCHAR(20) NULL;
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode) VALUES
('sms', 'پیامک (تبریک تولد و گزارش ارسال‌ها)', 'پیامک', 9, 850, NULL, 'deny'),
('sms__send', 'ارسال پیامک گروهی و تغییر متن تبریک', 'پیامک', 9, 851, 'sms', 'deny'),
('sms__settings', 'تنظیمات پنل پیامک', 'پیامک', 9, 852, 'sms', 'deny');
