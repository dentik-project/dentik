-- Duplicate person profiles (0114): profiles of the same person (same name after normalising ي/ی, ك/ک, spaces and ZWNJ, same type)
-- are merged into the oldest one. A duplicate is merged only when its phone and national id do not conflict with the kept profile
-- (so two real people with the same name stay separate). Documents, payments, journal lines, leads, notes, ... move onto the kept
-- profile, duplicates are only marked merged_into (nothing is deleted) and the kept profile gets missing phone / national id.
-- @allow-update

CREATE TABLE IF NOT EXISTS person_merge_map (dup_id INT NOT NULL PRIMARY KEY, keep_id INT NOT NULL, merged_at DATETIME DEFAULT CURRENT_TIMESTAMP);

INSERT IGNORE INTO person_merge_map (dup_id, keep_id)
SELECT d.id, k.id FROM (
  SELECT c.id, c.person_type, c.phone, c.national_id, REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(TRIM(c.name)),'ي','ی'),'ك','ک'),' ',''),'‌',''),'‏',''),'-','') AS nn FROM customers c WHERE c.merged_into IS NULL AND TRIM(COALESCE(c.name,''))<>''
) d JOIN (
  SELECT MIN(c.id) AS id, c.person_type, REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(TRIM(c.name)),'ي','ی'),'ك','ک'),' ',''),'‌',''),'‏',''),'-','') AS nn FROM customers c WHERE c.merged_into IS NULL AND TRIM(COALESCE(c.name,''))<>'' GROUP BY c.person_type, nn HAVING COUNT(*)>1
) k ON k.nn=d.nn AND k.person_type<=>d.person_type AND k.id<>d.id
JOIN customers kc ON kc.id=k.id
WHERE (COALESCE(d.phone,'')='' OR COALESCE(kc.phone,'')='' OR d.phone=kc.phone)
  AND (COALESCE(d.national_id,'')='' OR COALESCE(kc.national_id,'')='' OR d.national_id=kc.national_id);

UPDATE fin_purchases x JOIN person_merge_map m ON x.supplier_id=m.dup_id SET x.supplier_id=m.keep_id;
UPDATE fin_transactions x JOIN person_merge_map m ON x.person_id=m.dup_id SET x.person_id=m.keep_id;
UPDATE fin_journal_lines x JOIN person_merge_map m ON x.person_id=m.dup_id SET x.person_id=m.keep_id;
UPDATE products x JOIN person_merge_map m ON x.supplier_id=m.dup_id SET x.supplier_id=m.keep_id;
UPDATE sales x JOIN person_merge_map m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE product_serial_moves x JOIN person_merge_map m ON x.party_id=m.dup_id SET x.party_id=m.keep_id;
UPDATE mk_leads x JOIN person_merge_map m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE mk_attribution x JOIN person_merge_map m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE customer_purchases x JOIN person_merge_map m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE site_chats x JOIN person_merge_map m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE site_forms x JOIN person_merge_map m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE sms_log x JOIN person_merge_map m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE hr_employees x JOIN person_merge_map m ON x.person_id=m.dup_id SET x.person_id=m.keep_id;
UPDATE customers x JOIN person_merge_map m ON x.referrer_id=m.dup_id SET x.referrer_id=m.keep_id;
UPDATE notes x JOIN person_merge_map m ON x.entity_id=m.dup_id SET x.entity_id=m.keep_id WHERE x.entity_type='person';
UPDATE IGNORE customer_segment_members x JOIN person_merge_map m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE IGNORE supplier_profiles x JOIN person_merge_map m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE customers t JOIN person_merge_map m ON t.id=m.keep_id JOIN customers s ON s.id=m.dup_id SET t.phone=s.phone WHERE COALESCE(t.phone,'')='' AND COALESCE(s.phone,'')<>'';
UPDATE customers t JOIN person_merge_map m ON t.id=m.keep_id JOIN customers s ON s.id=m.dup_id SET t.national_id=s.national_id WHERE COALESCE(t.national_id,'')='' AND COALESCE(s.national_id,'')<>'';
UPDATE customers s JOIN person_merge_map m ON s.id=m.dup_id SET s.merged_into=m.keep_id;
