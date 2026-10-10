-- @allow-update
-- 1) Persons with no type yet: they are customers (there are no leads in the data; a lead is set on purpose from now on).
-- 2) Company name of a person (suppliers above all). The old software wrote a supplier as «company - contact»: the company goes to
--    «company», the contact person stays the name. Only rows that have no company yet are touched.
ALTER TABLE customers ADD COLUMN IF NOT EXISTS company VARCHAR(150) NULL;
UPDATE customers SET person_type='customer' WHERE person_type IS NULL OR person_type='';
UPDATE customers SET company='فروشگاه ثامن', name='ابراهیم بهادری' WHERE legacy_code='30001' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='توسن محرکه', name='عرب' WHERE legacy_code='30002' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='صبا دوچرخ', name='بهنام چرخ' WHERE legacy_code='30003' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='دیاکو', name='مصطفی پور - یوسف سعیدی' WHERE legacy_code='30004' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='شیائومی ایران', name='امیررضا پرندیان' WHERE legacy_code='30005' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='لنکلیسی', name='متین مصطفی پور' WHERE legacy_code='30006' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='کی ام کالا', name='محمد احمدیان' WHERE legacy_code='30007' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='اکای', name='مهتاب شاهی' WHERE legacy_code='30008' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='فلش', name='افسر طلا - علیرضا نصیرزاده' WHERE legacy_code='30009' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='جاینت', name='نوید نیک بخت' WHERE legacy_code='30010' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='گیتا باتری', name='محسن خاکپور' WHERE legacy_code='201002' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='دفتر میلان', name='روح الله گشانی' WHERE legacy_code='201049' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='شوروم میلان', name='کیان کمال فر' WHERE legacy_code='201050' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='فروشگاه فرج', name='اسماعیل محرمی' WHERE legacy_code='201110' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='گیتا', name='پک باطری' WHERE legacy_code='201112' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='F1', name='احسان جباری' WHERE legacy_code='201120' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='ENGWE' WHERE legacy_code='201161' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='COSWHEEL' WHERE legacy_code='201162' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='کاسویل', name='نقیان' WHERE legacy_code='201194' AND merged_into IS NULL AND (company IS NULL OR company='');
UPDATE customers SET company='تعمیرات', name='علی ولیوند' WHERE legacy_code='201244' AND merged_into IS NULL AND (company IS NULL OR company='');
-- «شرکت X» written as the name: X is the company
UPDATE customers SET company=TRIM(SUBSTRING(name, 5)) WHERE person_type='supplier' AND (company IS NULL OR company='') AND name LIKE 'شرکت %';
