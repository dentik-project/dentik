-- Cost centers are retired for now (0125): every cost center is deactivated and removed from documents; the UI no longer shows them.
-- Rows are kept (migrations never delete); the table is created lazily by api/finance.php, so each step is skipped when it does not exist.
-- @allow-update
SET @t := (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='cost_centers');
SET @q := IF(@t>0, 'UPDATE cost_centers SET active=0', 'SELECT 1');
PREPARE s1 FROM @q; EXECUTE s1; DEALLOCATE PREPARE s1;
SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='fin_transactions' AND COLUMN_NAME='cost_center_id');
SET @q := IF(@c>0, 'UPDATE fin_transactions SET cost_center_id=NULL', 'SELECT 1');
PREPARE s2 FROM @q; EXECUTE s2; DEALLOCATE PREPARE s2;
