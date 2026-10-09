-- @allow-update
-- Menu rework: the Roles page groups permissions the way the new menu does, and «بازخوردها» is called «تیکت».
-- Labels and group names only; no permission key or grant changes.
UPDATE app_permissions SET label = 'تیکت' WHERE perm_key = 'feedbackAdmin';
UPDATE app_permissions SET label = 'تغییر وضعیت تیکت' WHERE perm_key = 'feedbackAdmin__status';
UPDATE app_permissions SET label = 'اشخاص (لید، مشتری، تأمین‌کننده، کارمند)' WHERE perm_key = 'persons';
-- groups, in menu order
UPDATE app_permissions SET grp = 'مدیریت', grp_order = 3 WHERE perm_key IN ('okr','meetings','activities','activityForms','processes') OR parent_key IN ('okr','meetings','activities','activityForms','processes');
UPDATE app_permissions SET grp = 'شخص', grp_order = 4 WHERE perm_key = 'persons' OR parent_key = 'persons';
UPDATE app_permissions SET grp = 'محصول و خرید', grp_order = 5 WHERE perm_key IN ('products','purchasing') OR parent_key IN ('products','purchasing');
UPDATE app_permissions SET grp_order = 6 WHERE grp = 'فروش';
UPDATE app_permissions SET grp_order = 7 WHERE grp = 'بازاریابی';
UPDATE app_permissions SET grp_order = 8 WHERE grp = 'مالی';
UPDATE app_permissions SET grp_order = 9 WHERE grp = 'گزارش‌ها';
UPDATE app_permissions SET grp = 'تیکت', grp_order = 10 WHERE grp = 'بازخوردها';
UPDATE app_permissions SET grp_order = 11 WHERE grp = 'تنظیمات';
