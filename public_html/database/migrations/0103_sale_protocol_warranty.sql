-- @allow-update
-- Sale invoice protocol: «نوع فروش» (کالا / خدمات / گارانتی) and a mandatory note about choosing the warranty type so warranty costs are posted to the accounting documents automatically.
-- updated_at is bumped so every user sees the green «پروتکل آپدیت شده» marker until they confirm.
UPDATE protocols SET
  body = REPLACE(REPLACE(body,
    '<li><b>نوع:</b> «فروش» برای کالا، «خدمات» برای فاکتور خدمات، «گارانتی» برای هزینهٔ گارانتی شرکت (بدهی مشتری نمی‌شود).</li>',
    '<li><b>نوع فروش:</b> «کالا» برای فروش کالا، «خدمات» برای فاکتور خدمات، «گارانتی» برای هزینهٔ گارانتی شرکت (بدهی مشتری نمی‌شود).</li>'),
    '<li><b>تخفیف و مالیات:</b>',
    '<li><b>گارانتی (مهم):</b> برای خدمات و کالاهایی که شامل گارانتی هستند حتماً از تب «گارانتی» پایین فرم، <b>نوع گارانتی</b> را انتخاب کنید تا هزینه‌ها به‌صورت خودکار در اسناد حسابداری ثبت شود.</li><li><b>تخفیف و مالیات:</b>'),
  updated_at = NOW()
WHERE form_key = 'sale' AND body NOT LIKE '%گارانتی (مهم)%';
