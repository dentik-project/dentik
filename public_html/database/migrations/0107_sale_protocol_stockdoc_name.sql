-- @allow-update
-- «حواله انبار» is now «سند انبار» in the sale form; the sale protocol uses the same name.
UPDATE protocols SET prev_body = body, body = REPLACE(body, 'حواله انبار', 'سند انبار'), updated_at = NOW() WHERE form_key = 'sale' AND body LIKE '%حواله انبار%';
