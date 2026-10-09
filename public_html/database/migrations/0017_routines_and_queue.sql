-- Phase 2: scheduled single-step jobs (کار دوره‌ای) and «کارهای من» with assignment by org-chart position.
-- A routine is an active top-level activity with no steps and a schedule (daily / weekly / monthly / yearly / once);
-- the server creates one task (meeting_actions, origin activity_process) on each due date.
-- 1) Who does it: a position in the org chart (hr_positions) — its holder, or a shared queue when it has several.
ALTER TABLE activities ADD COLUMN IF NOT EXISTS position_id INT NULL;
-- Due dates before this date key are never created (set the first time the routine runs, so nothing floods in).
ALTER TABLE activities ADD COLUMN IF NOT EXISTS routine_from_key INT NULL;
-- 2) A task for a position: queue_position_id = that position. While nobody has taken it, queued = 1 (owner_user_id then holds
--    one of the position's holders only because the column must name a user); «برمی‌دارم» sets the owner and queued = 0.
ALTER TABLE meeting_actions ADD COLUMN IF NOT EXISTS queue_position_id INT NULL;
ALTER TABLE meeting_actions ADD COLUMN IF NOT EXISTS queued TINYINT(1) NOT NULL DEFAULT 0;
-- Rejecting a task needs a reason (the task closes with it).
ALTER TABLE meeting_actions ADD COLUMN IF NOT EXISTS reject_reason TEXT NULL;
-- The record a task belongs to (e.g. sale 12) — its owner is the first choice for assignment (used by processes, phase 3).
ALTER TABLE meeting_actions ADD COLUMN IF NOT EXISTS case_type VARCHAR(20) NULL;
ALTER TABLE meeting_actions ADD COLUMN IF NOT EXISTS case_id INT NULL;
ALTER TABLE meeting_actions ADD INDEX IF NOT EXISTS idx_ma_source_date (source_activity_id, sch_year, sch_month, sch_day);
