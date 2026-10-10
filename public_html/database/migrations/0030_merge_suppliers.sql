-- Supplier profiles that are one supplier (0030), as the user listed them: their documents (purchases, payments and receipts,
-- voucher lines, …) move onto one profile, the other profiles are marked merged (merged_into) — nothing is deleted — and the kept
-- profile gets the name the user wrote. Profiles are found by their code in the old software (legacy_code), which is the same on
-- every copy of the database; a profile that is not there is skipped. The previous names stay in the profile's note.
-- @allow-update

-- کاسول - نقیان
SET @t := (SELECT id FROM customers WHERE person_type='supplier' AND merged_into IS NULL AND legacy_code='201194' ORDER BY id LIMIT 1);
SET @s0 := (SELECT id FROM customers WHERE person_type='supplier' AND merged_into IS NULL AND legacy_code='201216' ORDER BY id LIMIT 1);
SET @old := (SELECT GROUP_CONCAT(DISTINCT name ORDER BY id SEPARATOR '، ') FROM customers WHERE id IN (@t, @s0));
UPDATE fin_purchases SET supplier_id=@t WHERE @t IS NOT NULL AND supplier_id IN (@s0);
UPDATE fin_transactions SET person_id=@t WHERE @t IS NOT NULL AND person_id IN (@s0);
UPDATE fin_journal_lines SET person_id=@t WHERE @t IS NOT NULL AND person_id IN (@s0);
UPDATE products SET supplier_id=@t WHERE @t IS NOT NULL AND supplier_id IN (@s0);
UPDATE sales SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE product_serial_moves SET party_id=@t WHERE @t IS NOT NULL AND party_id IN (@s0);
UPDATE mk_leads SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE mk_attribution SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE customer_purchases SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE site_chats SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE site_forms SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE sms_log SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE hr_employees SET person_id=@t WHERE @t IS NOT NULL AND person_id IN (@s0);
UPDATE customers SET referrer_id=@t WHERE @t IS NOT NULL AND referrer_id IN (@s0);
UPDATE notes SET entity_id=@t WHERE @t IS NOT NULL AND entity_id IN (@s0) AND entity_type='person';
UPDATE IGNORE customer_segment_members SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE IGNORE supplier_profiles SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE customers t JOIN customers s ON s.id IN (@s0) SET t.phone=s.phone WHERE t.id=@t AND COALESCE(t.phone,'')='' AND COALESCE(s.phone,'')<>'';
UPDATE customers t JOIN customers s ON s.id IN (@s0) SET t.national_id=s.national_id WHERE t.id=@t AND COALESCE(t.national_id,'')='' AND COALESCE(s.national_id,'')<>'';
UPDATE customers SET merged_into=@t WHERE @t IS NOT NULL AND id IN (@s0);
UPDATE customers SET name='کاسول - نقیان', company='کاسول', note=TRIM(CONCAT(COALESCE(note,''), IF(COALESCE(note,'')='', '', '\n'), 'نام‌های قبلی: ', @old)) WHERE id=@t AND name<>'کاسول - نقیان';

-- لیان موتور - احسان جباری
SET @t := (SELECT id FROM customers WHERE person_type='supplier' AND merged_into IS NULL AND legacy_code='201120' ORDER BY id LIMIT 1);
SET @s0 := (SELECT id FROM customers WHERE person_type='supplier' AND merged_into IS NULL AND legacy_code='201119' ORDER BY id LIMIT 1);
SET @s1 := (SELECT id FROM customers WHERE person_type='supplier' AND merged_into IS NULL AND legacy_code='201123' ORDER BY id LIMIT 1);
SET @old := (SELECT GROUP_CONCAT(DISTINCT name ORDER BY id SEPARATOR '، ') FROM customers WHERE id IN (@t, @s0, @s1));
UPDATE fin_purchases SET supplier_id=@t WHERE @t IS NOT NULL AND supplier_id IN (@s0, @s1);
UPDATE fin_transactions SET person_id=@t WHERE @t IS NOT NULL AND person_id IN (@s0, @s1);
UPDATE fin_journal_lines SET person_id=@t WHERE @t IS NOT NULL AND person_id IN (@s0, @s1);
UPDATE products SET supplier_id=@t WHERE @t IS NOT NULL AND supplier_id IN (@s0, @s1);
UPDATE sales SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0, @s1);
UPDATE product_serial_moves SET party_id=@t WHERE @t IS NOT NULL AND party_id IN (@s0, @s1);
UPDATE mk_leads SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0, @s1);
UPDATE mk_attribution SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0, @s1);
UPDATE customer_purchases SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0, @s1);
UPDATE site_chats SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0, @s1);
UPDATE site_forms SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0, @s1);
UPDATE sms_log SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0, @s1);
UPDATE hr_employees SET person_id=@t WHERE @t IS NOT NULL AND person_id IN (@s0, @s1);
UPDATE customers SET referrer_id=@t WHERE @t IS NOT NULL AND referrer_id IN (@s0, @s1);
UPDATE notes SET entity_id=@t WHERE @t IS NOT NULL AND entity_id IN (@s0, @s1) AND entity_type='person';
UPDATE IGNORE customer_segment_members SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0, @s1);
UPDATE IGNORE supplier_profiles SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0, @s1);
UPDATE customers t JOIN customers s ON s.id IN (@s0, @s1) SET t.phone=s.phone WHERE t.id=@t AND COALESCE(t.phone,'')='' AND COALESCE(s.phone,'')<>'';
UPDATE customers t JOIN customers s ON s.id IN (@s0, @s1) SET t.national_id=s.national_id WHERE t.id=@t AND COALESCE(t.national_id,'')='' AND COALESCE(s.national_id,'')<>'';
UPDATE customers SET merged_into=@t WHERE @t IS NOT NULL AND id IN (@s0, @s1);
UPDATE customers SET name='لیان موتور - احسان جباری', company='لیان موتور', note=TRIM(CONCAT(COALESCE(note,''), IF(COALESCE(note,'')='', '', '\n'), 'نام‌های قبلی: ', @old)) WHERE id=@t AND name<>'لیان موتور - احسان جباری';

-- گیتا باتری - محسن خاکپور
SET @t := (SELECT id FROM customers WHERE person_type='supplier' AND merged_into IS NULL AND legacy_code='201002' ORDER BY id LIMIT 1);
SET @s0 := (SELECT id FROM customers WHERE person_type='supplier' AND merged_into IS NULL AND legacy_code='201112' ORDER BY id LIMIT 1);
SET @old := (SELECT GROUP_CONCAT(DISTINCT name ORDER BY id SEPARATOR '، ') FROM customers WHERE id IN (@t, @s0));
UPDATE fin_purchases SET supplier_id=@t WHERE @t IS NOT NULL AND supplier_id IN (@s0);
UPDATE fin_transactions SET person_id=@t WHERE @t IS NOT NULL AND person_id IN (@s0);
UPDATE fin_journal_lines SET person_id=@t WHERE @t IS NOT NULL AND person_id IN (@s0);
UPDATE products SET supplier_id=@t WHERE @t IS NOT NULL AND supplier_id IN (@s0);
UPDATE sales SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE product_serial_moves SET party_id=@t WHERE @t IS NOT NULL AND party_id IN (@s0);
UPDATE mk_leads SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE mk_attribution SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE customer_purchases SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE site_chats SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE site_forms SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE sms_log SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE hr_employees SET person_id=@t WHERE @t IS NOT NULL AND person_id IN (@s0);
UPDATE customers SET referrer_id=@t WHERE @t IS NOT NULL AND referrer_id IN (@s0);
UPDATE notes SET entity_id=@t WHERE @t IS NOT NULL AND entity_id IN (@s0) AND entity_type='person';
UPDATE IGNORE customer_segment_members SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE IGNORE supplier_profiles SET customer_id=@t WHERE @t IS NOT NULL AND customer_id IN (@s0);
UPDATE customers t JOIN customers s ON s.id IN (@s0) SET t.phone=s.phone WHERE t.id=@t AND COALESCE(t.phone,'')='' AND COALESCE(s.phone,'')<>'';
UPDATE customers t JOIN customers s ON s.id IN (@s0) SET t.national_id=s.national_id WHERE t.id=@t AND COALESCE(t.national_id,'')='' AND COALESCE(s.national_id,'')<>'';
UPDATE customers SET merged_into=@t WHERE @t IS NOT NULL AND id IN (@s0);
UPDATE customers SET name='گیتا باتری - محسن خاکپور', company='گیتا باتری', note=TRIM(CONCAT(COALESCE(note,''), IF(COALESCE(note,'')='', '', '\n'), 'نام‌های قبلی: ', @old)) WHERE id=@t AND name<>'گیتا باتری - محسن خاکپور';

-- بیزینس کوچینگ - محمد جوادی
SET @t := (SELECT id FROM customers WHERE person_type='supplier' AND merged_into IS NULL AND legacy_code='201048' ORDER BY id LIMIT 1);
SET @old := (SELECT GROUP_CONCAT(DISTINCT name ORDER BY id SEPARATOR '، ') FROM customers WHERE id IN (@t));
UPDATE customers SET name='بیزینس کوچینگ - محمد جوادی', company='بیزینس کوچینگ', note=TRIM(CONCAT(COALESCE(note,''), IF(COALESCE(note,'')='', '', '\n'), 'نام‌های قبلی: ', @old)) WHERE id=@t AND name<>'بیزینس کوچینگ - محمد جوادی';

-- فلش - افسر طلا
SET @t := (SELECT id FROM customers WHERE person_type='supplier' AND merged_into IS NULL AND legacy_code='30009' ORDER BY id LIMIT 1);
SET @old := (SELECT GROUP_CONCAT(DISTINCT name ORDER BY id SEPARATOR '، ') FROM customers WHERE id IN (@t));
UPDATE customers SET name='فلش - افسر طلا', company='فلش', note=TRIM(CONCAT(COALESCE(note,''), IF(COALESCE(note,'')='', '', '\n'), 'نام‌های قبلی: ', @old)) WHERE id=@t AND name<>'فلش - افسر طلا';

-- دیاکو - مصطفی پور
SET @t := (SELECT id FROM customers WHERE person_type='supplier' AND merged_into IS NULL AND legacy_code='30004' ORDER BY id LIMIT 1);
SET @old := (SELECT GROUP_CONCAT(DISTINCT name ORDER BY id SEPARATOR '، ') FROM customers WHERE id IN (@t));
UPDATE customers SET name='دیاکو - مصطفی پور', company='دیاکو', note=TRIM(CONCAT(COALESCE(note,''), IF(COALESCE(note,'')='', '', '\n'), 'نام‌های قبلی: ', @old)) WHERE id=@t AND name<>'دیاکو - مصطفی پور';
