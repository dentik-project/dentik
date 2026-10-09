-- Phase 2e: «نظرسنجی مشتری» — a one-step process of the main engine (Sales › Surveys), filled in by the sales expert after a call.
-- Additive only: one form, one call script (protocol), the process and its single step, and the «نظرسنجی‌ها» permission.
-- Every insert checks first, so running twice adds nothing.

--  1) The form. Field ids are fixed (svScore, svNps, …): the Surveys tab reads the scores by these ids.
INSERT INTO custom_forms (title, fields)
SELECT 'فرم نظرسنجی مشتری', '[{"id":"svCustomer","label":"مشتری","type":"select","required":true,"options":[],"size":"full","optionsSource":"customers","selectAll":false,"multi":false},{"id":"svSale","label":"فاکتور فروش","type":"select","required":false,"options":[],"size":"full","optionsSource":"saleInvoices","selectAll":false,"multi":false},{"id":"svScore","label":"رضایت کلی (۱ تا ۵)","type":"select","required":true,"options":["۱","۲","۳","۴","۵"],"size":"full","optionsSource":"","selectAll":false,"multi":false},{"id":"svNps","label":"احتمال معرفی ما به دیگران (۰ تا ۱۰)","type":"select","required":true,"options":["۰","۱","۲","۳","۴","۵","۶","۷","۸","۹","۱۰"],"size":"full","optionsSource":"","selectAll":false,"multi":false},{"id":"svGood","label":"چه چیزی خوب بود","type":"long_text","required":false,"options":[],"size":"full"},{"id":"svBetter","label":"چه چیزی باید بهتر شود","type":"long_text","required":false,"options":[],"size":"full"},{"id":"svFollow","label":"نیاز به پیگیری","type":"boolean","required":false,"options":[],"size":"full"}]' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM custom_forms WHERE title = 'فرم نظرسنجی مشتری');

--  2) The call script shown next to the form.
INSERT INTO protocols (title, body)
SELECT 'نظرسنجی مشتری', '<ul><li>خودتان را معرفی کنید و بپرسید آیا الان زمان مناسبی برای چند سؤال کوتاه دربارهٔ خریدشان است.</li><li>رضایت کلی را از ۱ تا ۵ بپرسید.</li><li>بپرسید چقدر احتمال دارد ما را به دوستانشان معرفی کنند (۰ تا ۱۰).</li><li>بپرسید چه چیزی خوب بود و چه چیزی باید بهتر شود و پاسخ را با کلمات خود مشتری بنویسید.</li><li>اگر مشکلی مانده، «نیاز به پیگیری» را بزنید و به مشتری بگویید چه کسی و کِی پیگیری می‌کند.</li><li>از وقتی که گذاشتند تشکر کنید.</li></ul>' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM protocols WHERE title = 'نظرسنجی مشتری');

--  3) The process (system_key 'surveys') and its one step.
INSERT INTO activities (parent_id, department, title, purpose, type, run_mode, exec_mode, active, advance_mode, system_key)
SELECT NULL, 'فروش', 'نظرسنجی مشتری', 'سنجش رضایت مشتری پس از خرید', 'process', 'unified', 'parallel', 1, 'manual', 'surveys' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM activities WHERE parent_id IS NULL AND system_key = 'surveys');

INSERT INTO activities (parent_id, department, title, purpose, type, run_mode, exec_mode, active, advance_mode, step_order, form_id, protocol_id)
SELECT p.id, 'فروش', 'نظرسنجی', '', 'activity', 'staged', 'parallel', 1, 'manual', 1,
       (SELECT MIN(id) FROM custom_forms WHERE title = 'فرم نظرسنجی مشتری'), (SELECT MIN(id) FROM protocols WHERE title = 'نظرسنجی مشتری')
FROM activities p
WHERE p.parent_id IS NULL AND p.system_key = 'surveys'
  AND NOT EXISTS (SELECT 1 FROM activities c WHERE c.parent_id = p.id);

--  4) Permission «نظرسنجی‌ها», given to every role that can see «فروش‌ها».
INSERT INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode)
SELECT 'surveys', 'نظرسنجی‌ها', 'فروش', 5, 400, NULL, 'deny' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM app_permissions WHERE perm_key = 'surveys');
INSERT INTO role_permissions (role_id, page_id, allowed)
SELECT r.role_id, 'surveys', r.allowed FROM role_permissions r
WHERE r.page_id = 'sales'
  AND NOT EXISTS (SELECT 1 FROM role_permissions x WHERE x.role_id = r.role_id AND x.page_id = 'surveys');
