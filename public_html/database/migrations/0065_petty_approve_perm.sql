-- New permission: approving petty cash entries (receipts / payments on petty accounts), given to the manager.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('petty.approve', 'تأیید / عدم تأیید', 'مالی', 12, 12158, 'petty', 'deny', 2, NULL);
