-- Phase 3: multi-step processes run as stages. Steps run in order; a step marked parallel_prev = 1 runs at the same time
-- as the step before it (same stage), so a stage can hand tasks to several people at once (e.g. a campaign).
-- The next stage starts when every step of the current one is done. Each step's task carries case_type = 'run'
-- and case_id = the run (activity_logs.id).
ALTER TABLE activities ADD COLUMN IF NOT EXISTS parallel_prev TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE meeting_actions ADD INDEX IF NOT EXISTS idx_ma_case (case_type, case_id);
