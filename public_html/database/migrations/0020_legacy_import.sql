-- Data from the old accounting software («تنظیمات › دیتابیس › ورود اطلاعات نرم‌افزار قبلی»). Only new columns; nothing is changed.
-- legacy = 1: the document came from the old software. Its accounting is the old software's own voucher (a fin_journals row with
-- legacy = 1), so DENTIK does not build a second entry from the document. legacy_ref = its number in the old software.
ALTER TABLE customers ADD COLUMN IF NOT EXISTS legacy_code VARCHAR(20) NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS legacy_code VARCHAR(20) NULL;
ALTER TABLE fin_accounts ADD COLUMN IF NOT EXISTS legacy_code VARCHAR(20) NULL;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS legacy TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS legacy_ref VARCHAR(20) NULL;
-- amount received in the old software (toman); the invoice's paid / remaining is shown from it
ALTER TABLE sales ADD COLUMN IF NOT EXISTS legacy_paid BIGINT NULL;
ALTER TABLE fin_purchases ADD COLUMN IF NOT EXISTS legacy TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE fin_purchases ADD COLUMN IF NOT EXISTS legacy_ref VARCHAR(20) NULL;
ALTER TABLE fin_purchases ADD COLUMN IF NOT EXISTS legacy_paid BIGINT NULL;
ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS legacy TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS legacy_ref VARCHAR(20) NULL;
ALTER TABLE fin_stock_adjust ADD COLUMN IF NOT EXISTS legacy TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE fin_stock_adjust ADD COLUMN IF NOT EXISTS legacy_ref VARCHAR(20) NULL;
ALTER TABLE fin_journals ADD COLUMN IF NOT EXISTS legacy TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE fin_journals ADD COLUMN IF NOT EXISTS legacy_ref VARCHAR(20) NULL;
-- the old description when it is longer than «description» (255)
ALTER TABLE fin_journals ADD COLUMN IF NOT EXISTS legacy_desc TEXT NULL;
-- exact rial amount of a voucher line from the old software (DENTIK amounts are toman)
ALTER TABLE fin_journal_lines ADD COLUMN IF NOT EXISTS debit_rial BIGINT NULL;
ALTER TABLE fin_journal_lines ADD COLUMN IF NOT EXISTS credit_rial BIGINT NULL;
CREATE INDEX IF NOT EXISTS idx_customers_legacy ON customers (legacy_code);
CREATE INDEX IF NOT EXISTS idx_products_legacy ON products (legacy_code);
