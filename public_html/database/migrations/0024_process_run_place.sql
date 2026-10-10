-- @allow-update
-- Where a process is worked: 'tasks' = each step becomes a task in its owner's task list (as before);
-- 'page' = only on the process's own page (list / kanban), no tasks. Processes with their own run page start as 'page'.
ALTER TABLE activities ADD COLUMN IF NOT EXISTS run_place VARCHAR(10) NOT NULL DEFAULT 'tasks';
UPDATE activities SET run_place='page' WHERE parent_id IS NULL AND type='process'
  AND (system_key IN ('services', 'campaigns', 'surveys') OR title LIKE '%خدمات پس از فروش%' OR title LIKE '%کمپین%' OR title LIKE '%نظرسنجی%');
