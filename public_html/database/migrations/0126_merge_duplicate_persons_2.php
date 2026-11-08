<?php
// Duplicate persons, round 2 (0126): the same person registered twice with a different type (e.g. «old customer» + «lead with acquaintance date»)
// or with a phone written differently. Same normalised name among customer/lead profiles; merged only when phones (last 10 digits) and national ids
// do not conflict. Documents move onto the oldest profile; duplicates are only marked merged_into (nothing is deleted).
return function (PDO $pdo) {
    $sql = <<<'SQLEOF'
-- Duplicate persons, round 2 (0126): the same person registered twice with a different type (e.g. «old customer» + «lead with acquaintance date»)
-- or with a phone written differently. Same normalised name (ي/ی, ك/ک, spaces, ZWNJ) among customer/lead profiles; merged only when the phones
-- (compared by their last 10 digits, Persian/Arabic digits normalised) and national ids do not conflict. Everything moves onto the oldest
-- profile, duplicates are marked merged_into (nothing is deleted), the kept profile gets the missing phone / national id / entry date / city / channel,
-- and becomes «customer» if any of the merged profiles was a customer or has a sale.
-- @allow-update

CREATE TABLE IF NOT EXISTS person_merge_map2 (dup_id INT NOT NULL PRIMARY KEY, keep_id INT NOT NULL, merged_at DATETIME DEFAULT CURRENT_TIMESTAMP);

INSERT IGNORE INTO person_merge_map2 (dup_id, keep_id)
SELECT d.id, k.id FROM (
  SELECT c.id, RIGHT(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(c.phone,''),'۰','0'),'۱','1'),'۲','2'),'۳','3'),'۴','4'),'۵','5'),'۶','6'),'۷','7'),'۸','8'),'۹','9'),'٠','0'),'١','1'),'٢','2'),'٣','3'),'٤','4'),'٥','5'),'٦','6'),'٧','7'),'٨','8'),'٩','9'),' ',''),'-',''),'+',''),'(',''),')',''),'‌',''),10) AS pk, c.national_id, REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(TRIM(c.name)),'ي','ی'),'ك','ک'),' ',''),'‌',''),'‏',''),'‍',''),'-',''),'.','') AS nn FROM customers c
  WHERE c.merged_into IS NULL AND TRIM(COALESCE(c.name,''))<>'' AND (c.person_type IS NULL OR c.person_type IN ('','customer','lead'))
) d JOIN (
  SELECT MIN(c.id) AS id, REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(TRIM(c.name)),'ي','ی'),'ك','ک'),' ',''),'‌',''),'‏',''),'‍',''),'-',''),'.','') AS nn FROM customers c
  WHERE c.merged_into IS NULL AND TRIM(COALESCE(c.name,''))<>'' AND (c.person_type IS NULL OR c.person_type IN ('','customer','lead')) GROUP BY nn HAVING COUNT(*)>1
) k ON k.nn=d.nn AND k.id<>d.id
JOIN customers kc ON kc.id=k.id
WHERE (d.pk='' OR RIGHT(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(kc.phone,''),'۰','0'),'۱','1'),'۲','2'),'۳','3'),'۴','4'),'۵','5'),'۶','6'),'۷','7'),'۸','8'),'۹','9'),'٠','0'),'١','1'),'٢','2'),'٣','3'),'٤','4'),'٥','5'),'٦','6'),'٧','7'),'٨','8'),'٩','9'),' ',''),'-',''),'+',''),'(',''),')',''),'‌',''),10)='' OR d.pk=RIGHT(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(kc.phone,''),'۰','0'),'۱','1'),'۲','2'),'۳','3'),'۴','4'),'۵','5'),'۶','6'),'۷','7'),'۸','8'),'۹','9'),'٠','0'),'١','1'),'٢','2'),'٣','3'),'٤','4'),'٥','5'),'٦','6'),'٧','7'),'٨','8'),'٩','9'),' ',''),'-',''),'+',''),'(',''),')',''),'‌',''),10))
  AND (COALESCE(d.national_id,'')='' OR COALESCE(kc.national_id,'')='' OR d.national_id=kc.national_id);

UPDATE fin_purchases x JOIN person_merge_map2 m ON x.supplier_id=m.dup_id SET x.supplier_id=m.keep_id;
UPDATE fin_transactions x JOIN person_merge_map2 m ON x.person_id=m.dup_id SET x.person_id=m.keep_id;
UPDATE fin_journal_lines x JOIN person_merge_map2 m ON x.person_id=m.dup_id SET x.person_id=m.keep_id;
UPDATE products x JOIN person_merge_map2 m ON x.supplier_id=m.dup_id SET x.supplier_id=m.keep_id;
UPDATE sales x JOIN person_merge_map2 m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE product_serial_moves x JOIN person_merge_map2 m ON x.party_id=m.dup_id SET x.party_id=m.keep_id;
UPDATE mk_leads x JOIN person_merge_map2 m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE mk_attribution x JOIN person_merge_map2 m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE customer_purchases x JOIN person_merge_map2 m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE site_chats x JOIN person_merge_map2 m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE site_forms x JOIN person_merge_map2 m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE sms_log x JOIN person_merge_map2 m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE hr_employees x JOIN person_merge_map2 m ON x.person_id=m.dup_id SET x.person_id=m.keep_id;
UPDATE customers x JOIN person_merge_map2 m ON x.referrer_id=m.dup_id SET x.referrer_id=m.keep_id;
UPDATE notes x JOIN person_merge_map2 m ON x.entity_id=m.dup_id SET x.entity_id=m.keep_id WHERE x.entity_type='person';
UPDATE IGNORE customer_segment_members x JOIN person_merge_map2 m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE IGNORE supplier_profiles x JOIN person_merge_map2 m ON x.customer_id=m.dup_id SET x.customer_id=m.keep_id;
UPDATE customers t JOIN person_merge_map2 m ON t.id=m.keep_id JOIN customers s ON s.id=m.dup_id SET t.phone=s.phone WHERE COALESCE(t.phone,'')='' AND COALESCE(s.phone,'')<>'';
UPDATE customers t JOIN person_merge_map2 m ON t.id=m.keep_id JOIN customers s ON s.id=m.dup_id SET t.national_id=s.national_id WHERE COALESCE(t.national_id,'')='' AND COALESCE(s.national_id,'')<>'';
UPDATE customers t JOIN person_merge_map2 m ON t.id=m.keep_id JOIN customers s ON s.id=m.dup_id SET t.city=s.city WHERE COALESCE(t.city,'')='' AND COALESCE(s.city,'')<>'';
UPDATE customers t JOIN person_merge_map2 m ON t.id=m.keep_id JOIN customers s ON s.id=m.dup_id SET t.channel_id=s.channel_id WHERE t.channel_id IS NULL AND s.channel_id IS NOT NULL;
UPDATE customers t JOIN person_merge_map2 m ON t.id=m.keep_id JOIN customers s ON s.id=m.dup_id SET t.acq_year=s.acq_year, t.acq_month=s.acq_month, t.acq_day=s.acq_day WHERE COALESCE(t.acq_year,'')='' AND COALESCE(s.acq_year,'')<>'';
UPDATE customers t JOIN person_merge_map2 m ON t.id=m.keep_id JOIN customers s ON s.id=m.dup_id SET t.entry_year=s.entry_year, t.entry_month=s.entry_month, t.entry_day=s.entry_day WHERE COALESCE(t.entry_year,'')='' AND COALESCE(s.entry_year,'')<>'';
UPDATE customers t JOIN person_merge_map2 m ON t.id=m.keep_id JOIN customers s ON s.id=m.dup_id SET t.person_type='customer' WHERE s.person_type='customer' AND (t.person_type IS NULL OR t.person_type IN ('','lead'));
UPDATE customers t JOIN person_merge_map2 m ON t.id=m.keep_id SET t.person_type='customer' WHERE (t.person_type IS NULL OR t.person_type IN ('','lead')) AND EXISTS (SELECT 1 FROM sales sx WHERE sx.customer_id=t.id);
UPDATE customers s JOIN person_merge_map2 m ON s.id=m.dup_id SET s.merged_into=m.keep_id;

SQLEOF;
    $pdo->exec('SET SESSION group_concat_max_len = 1000000');
    foreach (dk_split_sql($sql) as $stmt) $pdo->exec($stmt);
    $n = (int)$pdo->query("SELECT COUNT(*) FROM person_merge_map2")->fetchColumn();
    echo "duplicate persons merged: $n";
};
