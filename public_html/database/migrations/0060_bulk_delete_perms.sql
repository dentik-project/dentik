-- New permissions: bulk delete (leads, opportunities, actions, notes) and deleting site chats.
-- Only the keys are registered: admin has them, other roles get them from the permissions editor.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('lead.bulkDelete', 'حذف گروهی', 'شخص', 3, 3010, 'lead', 'deny', 2, NULL),
('opportunity.bulkDelete', 'حذف گروهی', 'ارتباط مشتری', 4, 4008, 'opportunity', 'deny', 2, NULL),
('crmAction.bulkDelete', 'حذف گروهی', 'ارتباط مشتری', 4, 4028, 'crmAction', 'deny', 2, NULL),
('note.bulkDelete', 'حذف گروهی', 'ارتباط مشتری', 4, 4047, 'note', 'deny', 2, NULL),
('siteChat.delete', 'حذف گفتگو', 'ارتباطات', 6, 6004, 'siteChat', 'deny', 2, NULL);
