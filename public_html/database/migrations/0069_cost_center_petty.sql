-- @allow-update
-- A cost center (or a whole group) can be tied to a petty-cash fund: petty payments for those centers are booked from that fund.
ALTER TABLE cost_centers ADD COLUMN IF NOT EXISTS petty_account_id INT NULL;
-- Marketing group → the marketing petty fund, but only when exactly one petty fund has «بازاریابی» in its name (otherwise link it in settings).
UPDATE cost_centers SET petty_account_id = (SELECT id FROM fin_accounts WHERE kind='petty' AND name LIKE '%بازاریابی%' LIMIT 1)
WHERE code='MKT' AND petty_account_id IS NULL AND (SELECT COUNT(*) FROM fin_accounts WHERE kind='petty' AND name LIKE '%بازاریابی%')=1;
