-- «نوع فروش» (کالا / خدمات) شد «مرجع» (واحد فروش / واحد خدمات / واحد آموزش) و برای همهٔ فاکتورها، از جمله قدیمی‌ها، مقدار می‌گیرد.
ALTER TABLE sales ADD COLUMN IF NOT EXISTS ref_unit VARCHAR(10) NULL;
-- @allow-update
-- فاکتورهایی که «خدماتی» ثبت شده‌اند ← واحد خدمات، «کالایی» ← واحد فروش؛ فاکتورِ بدون نوع ذخیره‌شده (قدیمی/واردشده) با همان قاعدهٔ قبلی: فقط اگر همهٔ ردیف‌هایش محصولِ غیرانباری باشد ← واحد خدمات، وگرنه واحد فروش.
UPDATE sales s SET s.ref_unit = CASE
  WHEN s.is_service = 1 OR s.warranty = 1 THEN 'service'
  WHEN s.is_service = 0 THEN 'sales'
  WHEN s.doc_type = 'invoice' AND EXISTS (SELECT 1 FROM sale_items i WHERE i.sale_id = s.id)
       AND NOT EXISTS (SELECT 1 FROM sale_items i LEFT JOIN products p ON p.id = i.product_id WHERE i.sale_id = s.id AND (p.id IS NULL OR COALESCE(p.is_stock, 1) <> 0)) THEN 'service'
  ELSE 'sales' END
WHERE s.ref_unit IS NULL;
