-- تأیید حسابداری: مستقل از تأیید فاکتور/دریافت‌وپرداخت (فروش، خرید، سند حسابداری، سند انبار). دریافت/پرداخت از ستون reconciled استفاده می‌کند.
ALTER TABLE sales ADD COLUMN IF NOT EXISTS acct_ok_at DATETIME NULL;
ALTER TABLE fin_purchases ADD COLUMN IF NOT EXISTS acct_ok_at DATETIME NULL;
ALTER TABLE fin_journals ADD COLUMN IF NOT EXISTS acct_ok_at DATETIME NULL;
ALTER TABLE fin_stock_adjust ADD COLUMN IF NOT EXISTS acct_ok_at DATETIME NULL;
