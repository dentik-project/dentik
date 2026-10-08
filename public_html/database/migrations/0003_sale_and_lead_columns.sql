-- The rest of the columns api.php used to probe for (sale discount/tax modes, opportunity kind).
-- Already present on production (see schema-baseline.sql), so a no-op there.
ALTER TABLE sales    ADD COLUMN IF NOT EXISTS discount_mode VARCHAR(10) NULL DEFAULT NULL;
ALTER TABLE sales    ADD COLUMN IF NOT EXISTS tax_mode      VARCHAR(10) NULL DEFAULT NULL;
ALTER TABLE mk_leads ADD COLUMN IF NOT EXISTS opp_kind      VARCHAR(10) NOT NULL DEFAULT 'new';
