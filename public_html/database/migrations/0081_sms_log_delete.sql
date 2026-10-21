-- SMS send-report rows can be deleted by roles that get this key; only the key is registered (the permissions editor grants it).
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('smsMessage.delete', 'حذف', 'ارتباطات', 6, 6064, 'smsMessage', 'deny', 2, NULL);
