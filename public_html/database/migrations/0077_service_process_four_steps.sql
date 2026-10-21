-- @allow-update
-- Services process: 4 steps instead of 7 — پذیرش کالا و عیب‌یابی / انجام خدمات و تست / فاکتور و تسویه / تحویل کالا. The three merged-away steps are
-- switched off (active=0, nothing is deleted; runs already finished keep their data) and the step checklists are cleared for now.
SET @p := (SELECT id FROM activities WHERE parent_id IS NULL AND (system_key='services' OR title='خدمات پس از فروش') ORDER BY (system_key='services') DESC, id LIMIT 1);
UPDATE activities SET title='پذیرش کالا و عیب‌یابی' WHERE parent_id=@p AND title='پذیرش کالا';
UPDATE activities SET title='انجام خدمات و تست' WHERE parent_id=@p AND title='انجام خدمات';
UPDATE activities SET title='فاکتور و تسویه' WHERE parent_id=@p AND title='صدور فاکتور';
UPDATE activities SET active=0 WHERE parent_id=@p AND title IN ('عیب‌یابی و برآورد هزینه', 'کنترل کیفیت و تست نهایی', 'تسویه مالی');
UPDATE activities SET checklist='[]', checklist_id=NULL WHERE parent_id=@p;
