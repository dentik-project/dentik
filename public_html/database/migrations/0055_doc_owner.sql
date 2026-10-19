-- کارشناس مربوط به سند (انتخابی)؛ ثبت‌کننده (created_by) و زمان ثبت (created_at) همیشه خودکار از سیستم می‌آیند
ALTER TABLE fin_purchases     ADD COLUMN IF NOT EXISTS owner_user_id INT NULL;
ALTER TABLE fin_transactions  ADD COLUMN IF NOT EXISTS owner_user_id INT NULL;
ALTER TABLE fin_journals      ADD COLUMN IF NOT EXISTS owner_user_id INT NULL;
ALTER TABLE fin_stock_adjust  ADD COLUMN IF NOT EXISTS owner_user_id INT NULL;
