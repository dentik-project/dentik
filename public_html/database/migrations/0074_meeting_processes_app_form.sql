-- @allow-update
-- Meeting processes (titles starting with «جلسه») open the meeting form; only rows that have no custom form yet are touched.
UPDATE activities SET app_form='meeting' WHERE app_form IS NULL AND form_id IS NULL AND (title='جلسه' OR (parent_id IS NULL AND title LIKE 'جلسه%'));
