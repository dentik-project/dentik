-- @allow-update
-- Keep the previous text of a protocol so the green «updated» marker can highlight only the sentences that changed.
-- Also corrects the sale-protocol warranty note: warranty cost is posted automatically when the sale type is «گارانتی» (not from the warranty tab).
ALTER TABLE protocols ADD COLUMN IF NOT EXISTS prev_body MEDIUMTEXT NULL;
UPDATE protocols SET prev_body = REPLACE(REPLACE(body,
    '<li><b>گارانتی (مهم):</b> برای خدمات و کالاهایی که شامل گارانتی هستند حتماً از تب «گارانتی» پایین فرم، <b>نوع گارانتی</b> را انتخاب کنید تا هزینه‌ها به‌صورت خودکار در اسناد حسابداری ثبت شود.</li>', ''),
    '<li><b>نوع فروش:</b> «کالا» برای فروش کالا،', '<li><b>نوع:</b> «فروش» برای کالا،')
  WHERE form_key = 'sale' AND prev_body IS NULL;
UPDATE protocols SET
  body = REPLACE(body,
    '<li><b>گارانتی (مهم):</b> برای خدمات و کالاهایی که شامل گارانتی هستند حتماً از تب «گارانتی» پایین فرم، <b>نوع گارانتی</b> را انتخاب کنید تا هزینه‌ها به‌صورت خودکار در اسناد حسابداری ثبت شود.</li>',
    '<li><b>گارانتی (مهم):</b> برای خدمات و کالاهایی که شامل گارانتی هستند، حتماً «نوع فروش» را روی <b>«گارانتی»</b> بگذارید تا هزینه‌ها به‌صورت خودکار در اسناد حسابداری ثبت شود.</li>'),
  updated_at = NOW()
WHERE form_key = 'sale' AND body LIKE '%از تب «گارانتی» پایین فرم%';
