-- @allow-update
-- Opportunity stages (مشاوره، پیگیری، مراجعه، اطلاع‌رسانی، فروش، نظرسنجی، هپی‌کال) and a status beside them (open / won / lost).
-- «پیگیری اول، دوم، …» is one stage «پیگیری» with a counter (follow_n, counted by itself from the done follow-up actions)
-- and a «بلندمدت» flag. Old stages: new → مشاوره; contacted, qualified → پیگیری; proposal → مراجعه; won → فروش (won); lost → lost.
-- legacy_ref / legacy_owner / legacy_user: data brought from Didar (its code, and the name of a former staff member who is not a user).
ALTER TABLE mk_leads ADD COLUMN IF NOT EXISTS status VARCHAR(10) NOT NULL DEFAULT 'open';
ALTER TABLE mk_leads ADD COLUMN IF NOT EXISTS follow_n INT NOT NULL DEFAULT 0;
ALTER TABLE mk_leads ADD COLUMN IF NOT EXISTS follow_long TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE mk_leads ADD COLUMN IF NOT EXISTS close_year VARCHAR(10) NULL;
ALTER TABLE mk_leads ADD COLUMN IF NOT EXISTS close_month VARCHAR(20) NULL;
ALTER TABLE mk_leads ADD COLUMN IF NOT EXISTS close_day VARCHAR(10) NULL;
ALTER TABLE mk_leads ADD COLUMN IF NOT EXISTS interest VARCHAR(150) NULL;
ALTER TABLE mk_leads ADD COLUMN IF NOT EXISTS legacy_ref VARCHAR(20) NULL;
ALTER TABLE mk_leads ADD COLUMN IF NOT EXISTS legacy_owner VARCHAR(100) NULL;
ALTER TABLE mk_interactions ADD COLUMN IF NOT EXISTS legacy_ref VARCHAR(20) NULL;
ALTER TABLE mk_interactions ADD COLUMN IF NOT EXISTS legacy_user VARCHAR(100) NULL;
ALTER TABLE notes ADD COLUMN IF NOT EXISTS legacy_ref VARCHAR(20) NULL;
ALTER TABLE notes ADD COLUMN IF NOT EXISTS legacy_user VARCHAR(100) NULL;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS didar_ref VARCHAR(20) NULL;
CREATE INDEX IF NOT EXISTS idx_customers_didar ON customers (didar_ref);
CREATE INDEX IF NOT EXISTS idx_mk_leads_legacy ON mk_leads (legacy_ref);
CREATE INDEX IF NOT EXISTS idx_mk_leads_status ON mk_leads (status);
CREATE INDEX IF NOT EXISTS idx_mk_int_done ON mk_interactions (done);
CREATE INDEX IF NOT EXISTS idx_mk_int_legacy ON mk_interactions (legacy_ref);
CREATE INDEX IF NOT EXISTS idx_notes_legacy ON notes (legacy_ref);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers (phone);
UPDATE mk_leads SET status='won', stage='sale' WHERE stage='won';
UPDATE mk_leads SET status='lost', stage='consult' WHERE stage='lost';
UPDATE mk_leads SET stage='consult' WHERE stage='new';
UPDATE mk_leads SET stage='follow' WHERE stage IN ('contacted','qualified');
UPDATE mk_leads SET stage='visit' WHERE stage='proposal';
