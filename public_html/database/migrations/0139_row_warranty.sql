-- گارانتی روی هر ردیف فاکتور (به‌جای کل فاکتور): ردیف «مشمول گارانتی» در فاکتور خدمات مبلغش صفر می‌شود و هزینه‌اش به‌صورت یک سند پرداخت با سرفصل «هزینه گارانتی» ثبت می‌شود.
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS warranty_cover TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS warranty_acc INT NULL;
ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS warranty_sale_id INT NULL;
ALTER TABLE fin_transactions ADD INDEX IF NOT EXISTS idx_fin_warranty_sale (warranty_sale_id);
-- سرفصل هزینه (معین ۶۱۲۰) اگر هنوز نبود
INSERT INTO fin_categories (name, type, code, sort_order, active)
SELECT 'هزینه گارانتی', 'expense', '6120', 6120, 1 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM fin_categories WHERE name LIKE '%گارانتی%' AND type='expense');
