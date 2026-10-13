-- 0039: a sale saved from «فاکتور خدمات» keeps that type even with accessory/part lines (is_service);
-- documents approved by the finance manager are locked (locked_at / locked_by): nobody can change or delete them until unlocked.
ALTER TABLE sales ADD COLUMN IF NOT EXISTS is_service TINYINT(1) NULL;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS locked_at DATETIME NULL;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS locked_by INT NULL;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS created_by INT NULL;
ALTER TABLE fin_purchases ADD COLUMN IF NOT EXISTS locked_at DATETIME NULL;
ALTER TABLE fin_purchases ADD COLUMN IF NOT EXISTS locked_by INT NULL;
ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS locked_at DATETIME NULL;
ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS locked_by INT NULL;
ALTER TABLE fin_journals ADD COLUMN IF NOT EXISTS locked_at DATETIME NULL;
ALTER TABLE fin_journals ADD COLUMN IF NOT EXISTS locked_by INT NULL;
ALTER TABLE fin_stock_adjust ADD COLUMN IF NOT EXISTS locked_at DATETIME NULL;
ALTER TABLE fin_stock_adjust ADD COLUMN IF NOT EXISTS locked_by INT NULL;
