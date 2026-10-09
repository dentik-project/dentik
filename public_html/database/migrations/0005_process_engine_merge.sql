-- @allow-update
-- Phase 2b: one process engine.
--  1) Each multi-step process chooses how a run moves to its next step:
--     'manual' = someone ticks the step (how every process works today, so it is the default for all of them)
--     'auto'   = the step counts as done as soon as all its fields are filled and its checklist is complete.
ALTER TABLE activities ADD COLUMN IF NOT EXISTS advance_mode VARCHAR(10) NOT NULL DEFAULT 'manual';

--  2) The old engine (processes / process_runs / process_run_steps and its 13 step rows in meeting_actions) stays
--     untouched as an archive: its 5 runs are untouched test runs and its step lists are older drafts of the
--     processes already in use. Its permission leaves the Roles page (the row and every grant stay in the database).
ALTER TABLE app_permissions ADD COLUMN IF NOT EXISTS active TINYINT(1) NOT NULL DEFAULT 1;
UPDATE app_permissions SET active = 0 WHERE perm_key = 'processes' OR parent_key = 'processes';

--  3) «وفادارسازی» existed only in the old engine: it becomes a process of the main engine, without steps yet.
INSERT INTO activities (parent_id, department, title, purpose, type, run_mode, exec_mode, active, advance_mode)
SELECT NULL, 'فروش', 'وفادارسازی', '', 'process', 'staged', 'parallel', 1, 'manual'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM activities WHERE parent_id IS NULL AND title = 'وفادارسازی');
