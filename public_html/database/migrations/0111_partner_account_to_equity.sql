-- @allow-update
-- The personal bank account of the partner «میلاد ابراهیمی» (holder name contains «ابراهیمی», name contains «بهرود») was only a pass-through.
-- Receipts/payments of that account are re-posted to the sub-ledger «واریز و برداشت شرکا» with the person «میلاد ابراهیمی» as the detail account;
-- transfers into the account become payments (from the source account), transfers out become receipts (into the destination account);
-- then the account is deactivated so nothing else references it. Every statement is guarded: if the account, category or person is not found nothing changes.
UPDATE fin_transactions SET
  category_id = (SELECT id FROM fin_categories WHERE name LIKE '%واریز و برداشت شرکا%' ORDER BY (parent_id IS NOT NULL) DESC, id LIMIT 1),
  person_id   = (SELECT id FROM customers WHERE name LIKE '%میلاد%ابراهیمی%' AND merged_into IS NULL ORDER BY id LIMIT 1)
WHERE kind IN ('receipt','payment')
  AND account_id IN (SELECT id FROM fin_accounts WHERE name LIKE '%بهرود%' AND (name LIKE '%ابراهیمی%' OR holder_name LIKE '%ابراهیمی%'))
  AND EXISTS (SELECT 1 FROM fin_categories WHERE name LIKE '%واریز و برداشت شرکا%')
  AND EXISTS (SELECT 1 FROM customers WHERE name LIKE '%میلاد%ابراهیمی%' AND merged_into IS NULL);

UPDATE fin_transactions SET
  kind = 'payment', to_account_id = NULL,
  category_id = (SELECT id FROM fin_categories WHERE name LIKE '%واریز و برداشت شرکا%' ORDER BY (parent_id IS NOT NULL) DESC, id LIMIT 1),
  person_id   = (SELECT id FROM customers WHERE name LIKE '%میلاد%ابراهیمی%' AND merged_into IS NULL ORDER BY id LIMIT 1)
WHERE kind = 'transfer'
  AND to_account_id IN (SELECT id FROM fin_accounts WHERE name LIKE '%بهرود%' AND (name LIKE '%ابراهیمی%' OR holder_name LIKE '%ابراهیمی%'))
  AND EXISTS (SELECT 1 FROM fin_categories WHERE name LIKE '%واریز و برداشت شرکا%')
  AND EXISTS (SELECT 1 FROM customers WHERE name LIKE '%میلاد%ابراهیمی%' AND merged_into IS NULL);

UPDATE fin_transactions SET
  kind = 'receipt', account_id = to_account_id, to_account_id = NULL,
  category_id = (SELECT id FROM fin_categories WHERE name LIKE '%واریز و برداشت شرکا%' ORDER BY (parent_id IS NOT NULL) DESC, id LIMIT 1),
  person_id   = (SELECT id FROM customers WHERE name LIKE '%میلاد%ابراهیمی%' AND merged_into IS NULL ORDER BY id LIMIT 1)
WHERE kind = 'transfer' AND to_account_id IS NOT NULL
  AND account_id IN (SELECT id FROM fin_accounts WHERE name LIKE '%بهرود%' AND (name LIKE '%ابراهیمی%' OR holder_name LIKE '%ابراهیمی%'))
  AND EXISTS (SELECT 1 FROM fin_categories WHERE name LIKE '%واریز و برداشت شرکا%')
  AND EXISTS (SELECT 1 FROM customers WHERE name LIKE '%میلاد%ابراهیمی%' AND merged_into IS NULL);

UPDATE fin_accounts SET active = 0
WHERE name LIKE '%بهرود%' AND (name LIKE '%ابراهیمی%' OR holder_name LIKE '%ابراهیمی%')
  AND EXISTS (SELECT 1 FROM fin_categories WHERE name LIKE '%واریز و برداشت شرکا%')
  AND EXISTS (SELECT 1 FROM customers WHERE name LIKE '%میلاد%ابراهیمی%' AND merged_into IS NULL);
