-- Columns that api.php still probes with SHOW COLUMNS (from the old one-off .sql files).
-- They already exist on production (see schema-baseline.sql), so this is a no-op there; it guarantees them everywhere
-- else so phase 1 can drop the runtime probes.
ALTER TABLE customers  ADD COLUMN IF NOT EXISTS person_type  VARCHAR(20)   NULL DEFAULT NULL;
ALTER TABLE customers  ADD COLUMN IF NOT EXISTS referrer_id  INT(11)       NULL DEFAULT NULL;
ALTER TABLE activities ADD COLUMN IF NOT EXISTS checklist_id INT(11)       NULL DEFAULT NULL;
ALTER TABLE activities ADD COLUMN IF NOT EXISTS form_id      INT(11)       NULL DEFAULT NULL;
ALTER TABLE sales      ADD COLUMN IF NOT EXISTS invoice_no   INT(11)       NULL DEFAULT NULL;
ALTER TABLE sales      ADD COLUMN IF NOT EXISTS note         TEXT          NULL DEFAULT NULL;
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS discount     DECIMAL(18,2) NOT NULL DEFAULT 0.00;
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS tax          DECIMAL(18,2) NOT NULL DEFAULT 0.00;
ALTER TABLE mk_leads   ADD COLUMN IF NOT EXISTS product_ids  VARCHAR(255)  NULL DEFAULT NULL;
