-- دسترسی‌های تازه (بازطراحی): هر بخش فقط یک بار، با فعالیت‌هایش (مشاهده/تیم/همه/ثبت/ویرایش/حذف/چاپ/PDF/اکسل/ورود اکسل و فعالیت‌های ویژه).
-- کلید: <بخش>.<فعالیت> — scheme=2. تیک هر نقش از روی دسترسی مؤثر فعلی‌اش پر می‌شود (دسترسی‌های قدیمی پاک نمی‌شوند).
-- ساخته‌شده از فهرست واحد بخش‌ها؛ دستی ویرایش نشود.
ALTER TABLE app_permissions ADD COLUMN IF NOT EXISTS scheme TINYINT NULL;
ALTER TABLE app_permissions ADD COLUMN IF NOT EXISTS note VARCHAR(255) NULL;

INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('dash', 'داشبورد', 'داشبورد', 1, 1000, NULL, 'deny', 2, 'داشبورد'),
('dash.view', 'مشاهده', 'داشبورد', 1, 1001, 'dash', 'deny', 2, NULL),
('dash.okr', 'ویجت پیشرفت اهداف', 'داشبورد', 1, 1002, 'dash', 'deny', 2, NULL),
('dash.meetList', 'ویجت جلسات اخیر', 'داشبورد', 1, 1003, 'dash', 'deny', 2, NULL),
('dash.kpiMgmt', 'ویجت شاخص‌های مدیریتی', 'داشبورد', 1, 1004, 'dash', 'deny', 2, NULL),
('dash.kpiMkt', 'ویجت شاخص‌های بازاریابی', 'داشبورد', 1, 1005, 'dash', 'deny', 2, NULL),
('dash.funnel', 'ویجت قیف فروش', 'داشبورد', 1, 1006, 'dash', 'deny', 2, NULL),
('dash.channels', 'ویجت کانال‌ها', 'داشبورد', 1, 1007, 'dash', 'deny', 2, NULL),
('dash.kpiSales', 'ویجت شاخص‌های فروش', 'داشبورد', 1, 1008, 'dash', 'deny', 2, NULL),
('dash.trend', 'ویجت روند فروش', 'داشبورد', 1, 1009, 'dash', 'deny', 2, NULL),
('dash.productShare', 'ویجت سهم محصولات', 'داشبورد', 1, 1010, 'dash', 'deny', 2, NULL),
('dash.topProducts', 'ویجت محصولات پرفروش', 'داشبورد', 1, 1011, 'dash', 'deny', 2, NULL),
('dash.sellers', 'ویجت فروشندگان', 'داشبورد', 1, 1012, 'dash', 'deny', 2, NULL),
('dash.saleList', 'ویجت آخرین فروش‌ها', 'داشبورد', 1, 1013, 'dash', 'deny', 2, NULL),
('dash.kpiHr', 'ویجت شاخص‌های منابع انسانی', 'داشبورد', 1, 1014, 'dash', 'deny', 2, NULL),
('dash.finCash', 'ویجت موجودی نقد', 'داشبورد', 1, 1015, 'dash', 'deny', 2, NULL),
('dash.finBudget', 'ویجت بودجه', 'داشبورد', 1, 1016, 'dash', 'deny', 2, NULL),
('dash.finUpcoming', 'ویجت سررسیدها', 'داشبورد', 1, 1017, 'dash', 'deny', 2, NULL),
('task', 'تسک', 'کارها', 2, 2000, NULL, 'deny', 2, 'کارها › تسک، تقویم؛ داشبورد؛ جلسه؛ هدف؛ پروفایل شخص'),
('task.view', 'مشاهدهٔ موارد خودش', 'کارها', 2, 2001, 'task', 'deny', 2, NULL),
('task.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'کارها', 2, 2002, 'task', 'deny', 2, NULL),
('task.all', 'مشاهدهٔ همه', 'کارها', 2, 2003, 'task', 'deny', 2, NULL),
('task.create', 'ثبت', 'کارها', 2, 2004, 'task', 'deny', 2, NULL),
('task.edit', 'ویرایش', 'کارها', 2, 2005, 'task', 'deny', 2, NULL),
('task.delete', 'حذف', 'کارها', 2, 2006, 'task', 'deny', 2, NULL),
('task.excel', 'خروجی اکسل', 'کارها', 2, 2007, 'task', 'deny', 2, NULL),
('task.status', 'تغییر وضعیت', 'کارها', 2, 2008, 'task', 'deny', 2, NULL),
('task.report', 'ثبت گزارش کار', 'کارها', 2, 2009, 'task', 'deny', 2, NULL),
('task.assign', 'ارجاع و واگذاری', 'کارها', 2, 2010, 'task', 'deny', 2, NULL),
('meeting', 'جلسه و صورت‌جلسه', 'کارها', 2, 2020, NULL, 'deny', 2, 'کارها › جلسه'),
('meeting.view', 'مشاهده', 'کارها', 2, 2021, 'meeting', 'deny', 2, NULL),
('meeting.create', 'ثبت', 'کارها', 2, 2022, 'meeting', 'deny', 2, NULL),
('meeting.edit', 'ویرایش', 'کارها', 2, 2023, 'meeting', 'deny', 2, NULL),
('meeting.delete', 'حذف', 'کارها', 2, 2024, 'meeting', 'deny', 2, NULL),
('meeting.print', 'چاپ', 'کارها', 2, 2025, 'meeting', 'deny', 2, NULL),
('meeting.pdf', 'خروجی PDF', 'کارها', 2, 2026, 'meeting', 'deny', 2, NULL),
('objective', 'هدف و نتیجهٔ کلیدی', 'کارها', 2, 2040, NULL, 'deny', 2, 'کارها › هدف؛ داشبورد'),
('objective.view', 'مشاهده', 'کارها', 2, 2041, 'objective', 'deny', 2, NULL),
('objective.create', 'ثبت', 'کارها', 2, 2042, 'objective', 'deny', 2, NULL),
('objective.edit', 'ویرایش', 'کارها', 2, 2043, 'objective', 'deny', 2, NULL),
('objective.delete', 'حذف', 'کارها', 2, 2044, 'objective', 'deny', 2, NULL),
('process', 'فرایند (تعریف و مراحل)', 'کارها', 2, 2060, NULL, 'deny', 2, 'کارها › فرایند'),
('process.view', 'مشاهده', 'کارها', 2, 2061, 'process', 'deny', 2, NULL),
('process.create', 'ثبت', 'کارها', 2, 2062, 'process', 'deny', 2, NULL),
('process.edit', 'ویرایش', 'کارها', 2, 2063, 'process', 'deny', 2, NULL),
('process.delete', 'حذف', 'کارها', 2, 2064, 'process', 'deny', 2, NULL),
('protocol', 'دستورالعمل', 'کارها', 2, 2080, NULL, 'deny', 2, 'کارها › فرایند › دستورالعمل؛ داخل هر مرحله'),
('protocol.view', 'مشاهده', 'کارها', 2, 2081, 'protocol', 'deny', 2, NULL),
('protocol.create', 'ثبت', 'کارها', 2, 2082, 'protocol', 'deny', 2, NULL),
('protocol.edit', 'ویرایش', 'کارها', 2, 2083, 'protocol', 'deny', 2, NULL),
('protocol.delete', 'حذف', 'کارها', 2, 2084, 'protocol', 'deny', 2, NULL),
('protocol.print', 'چاپ', 'کارها', 2, 2085, 'protocol', 'deny', 2, NULL),
('form', 'فرم', 'کارها', 2, 2100, NULL, 'deny', 2, 'کارها › فرایند › فرم؛ فرم‌های همهٔ بخش‌ها'),
('form.view', 'مشاهده', 'کارها', 2, 2101, 'form', 'deny', 2, NULL),
('form.create', 'ثبت', 'کارها', 2, 2102, 'form', 'deny', 2, NULL),
('form.edit', 'ویرایش', 'کارها', 2, 2103, 'form', 'deny', 2, NULL),
('form.delete', 'حذف', 'کارها', 2, 2104, 'form', 'deny', 2, NULL),
('checklist', 'چک‌لیست', 'کارها', 2, 2120, NULL, 'deny', 2, 'کارها › فرایند › چک‌لیست'),
('checklist.view', 'مشاهده', 'کارها', 2, 2121, 'checklist', 'deny', 2, NULL),
('checklist.create', 'ثبت', 'کارها', 2, 2122, 'checklist', 'deny', 2, NULL),
('checklist.edit', 'ویرایش', 'کارها', 2, 2123, 'checklist', 'deny', 2, NULL),
('checklist.delete', 'حذف', 'کارها', 2, 2124, 'checklist', 'deny', 2, NULL),
('run', 'اجرای فرایند', 'کارها', 2, 2140, NULL, 'deny', 2, 'کارها › فرایند › اجرا'),
('run.view', 'مشاهدهٔ موارد خودش', 'کارها', 2, 2141, 'run', 'deny', 2, NULL),
('run.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'کارها', 2, 2142, 'run', 'deny', 2, NULL),
('run.all', 'مشاهدهٔ همه', 'کارها', 2, 2143, 'run', 'deny', 2, NULL),
('run.create', 'ثبت', 'کارها', 2, 2144, 'run', 'deny', 2, NULL),
('run.edit', 'ویرایش', 'کارها', 2, 2145, 'run', 'deny', 2, NULL),
('run.delete', 'حذف', 'کارها', 2, 2146, 'run', 'deny', 2, NULL),
('run.print', 'چاپ', 'کارها', 2, 2147, 'run', 'deny', 2, NULL),
('run.refer', 'ارجاع مرحله به‌صورت تسک', 'کارها', 2, 2148, 'run', 'deny', 2, NULL),
('lead', 'لید', 'شخص', 3, 3000, NULL, 'deny', 2, 'شخص › لید'),
('lead.view', 'مشاهدهٔ موارد خودش', 'شخص', 3, 3001, 'lead', 'deny', 2, NULL),
('lead.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'شخص', 3, 3002, 'lead', 'deny', 2, NULL),
('lead.all', 'مشاهدهٔ همه', 'شخص', 3, 3003, 'lead', 'deny', 2, NULL),
('lead.create', 'ثبت', 'شخص', 3, 3004, 'lead', 'deny', 2, NULL),
('lead.edit', 'ویرایش', 'شخص', 3, 3005, 'lead', 'deny', 2, NULL),
('lead.delete', 'حذف', 'شخص', 3, 3006, 'lead', 'deny', 2, NULL),
('lead.excel', 'خروجی اکسل', 'شخص', 3, 3007, 'lead', 'deny', 2, NULL),
('lead.import', 'ورود از اکسل', 'شخص', 3, 3008, 'lead', 'deny', 2, NULL),
('lead.merge', 'ادغام تکراری‌ها', 'شخص', 3, 3009, 'lead', 'deny', 2, NULL),
('customer', 'مشتری', 'شخص', 3, 3020, NULL, 'deny', 2, 'شخص › مشتری؛ انتخاب مشتری در فاکتور و فرم‌ها'),
('customer.view', 'مشاهدهٔ موارد خودش', 'شخص', 3, 3021, 'customer', 'deny', 2, NULL),
('customer.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'شخص', 3, 3022, 'customer', 'deny', 2, NULL),
('customer.all', 'مشاهدهٔ همه', 'شخص', 3, 3023, 'customer', 'deny', 2, NULL),
('customer.create', 'ثبت', 'شخص', 3, 3024, 'customer', 'deny', 2, NULL),
('customer.edit', 'ویرایش', 'شخص', 3, 3025, 'customer', 'deny', 2, NULL),
('customer.delete', 'حذف', 'شخص', 3, 3026, 'customer', 'deny', 2, NULL),
('customer.excel', 'خروجی اکسل', 'شخص', 3, 3027, 'customer', 'deny', 2, NULL),
('customer.import', 'ورود از اکسل', 'شخص', 3, 3028, 'customer', 'deny', 2, NULL),
('customer.merge', 'ادغام تکراری‌ها', 'شخص', 3, 3029, 'customer', 'deny', 2, NULL),
('supplier', 'تأمین‌کننده', 'شخص', 3, 3040, NULL, 'deny', 2, 'شخص › تأمین‌کننده؛ انتخاب تأمین‌کننده در فاکتور خرید'),
('supplier.view', 'مشاهدهٔ موارد خودش', 'شخص', 3, 3041, 'supplier', 'deny', 2, NULL),
('supplier.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'شخص', 3, 3042, 'supplier', 'deny', 2, NULL),
('supplier.all', 'مشاهدهٔ همه', 'شخص', 3, 3043, 'supplier', 'deny', 2, NULL),
('supplier.create', 'ثبت', 'شخص', 3, 3044, 'supplier', 'deny', 2, NULL),
('supplier.edit', 'ویرایش', 'شخص', 3, 3045, 'supplier', 'deny', 2, NULL),
('supplier.delete', 'حذف', 'شخص', 3, 3046, 'supplier', 'deny', 2, NULL),
('supplier.excel', 'خروجی اکسل', 'شخص', 3, 3047, 'supplier', 'deny', 2, NULL),
('supplier.import', 'ورود از اکسل', 'شخص', 3, 3048, 'supplier', 'deny', 2, NULL),
('supplier.merge', 'ادغام تکراری‌ها', 'شخص', 3, 3049, 'supplier', 'deny', 2, NULL),
('opportunity', 'فرصت فروش', 'ارتباط مشتری', 4, 4000, NULL, 'deny', 2, 'ارتباط مشتری › فرصت؛ پروفایل شخص'),
('opportunity.view', 'مشاهدهٔ موارد خودش', 'ارتباط مشتری', 4, 4001, 'opportunity', 'deny', 2, NULL),
('opportunity.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'ارتباط مشتری', 4, 4002, 'opportunity', 'deny', 2, NULL),
('opportunity.all', 'مشاهدهٔ همه', 'ارتباط مشتری', 4, 4003, 'opportunity', 'deny', 2, NULL),
('opportunity.create', 'ثبت', 'ارتباط مشتری', 4, 4004, 'opportunity', 'deny', 2, NULL),
('opportunity.edit', 'ویرایش', 'ارتباط مشتری', 4, 4005, 'opportunity', 'deny', 2, NULL),
('opportunity.delete', 'حذف', 'ارتباط مشتری', 4, 4006, 'opportunity', 'deny', 2, NULL),
('opportunity.excel', 'خروجی اکسل', 'ارتباط مشتری', 4, 4007, 'opportunity', 'deny', 2, NULL),
('crmAction', 'اقدام (تماس، پیگیری، مراجعه، هپی کال)', 'ارتباط مشتری', 4, 4020, NULL, 'deny', 2, 'ارتباط مشتری › اقدام، هپی کال؛ داخل فرصت'),
('crmAction.view', 'مشاهدهٔ موارد خودش', 'ارتباط مشتری', 4, 4021, 'crmAction', 'deny', 2, NULL),
('crmAction.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'ارتباط مشتری', 4, 4022, 'crmAction', 'deny', 2, NULL),
('crmAction.all', 'مشاهدهٔ همه', 'ارتباط مشتری', 4, 4023, 'crmAction', 'deny', 2, NULL),
('crmAction.create', 'ثبت', 'ارتباط مشتری', 4, 4024, 'crmAction', 'deny', 2, NULL),
('crmAction.edit', 'ویرایش', 'ارتباط مشتری', 4, 4025, 'crmAction', 'deny', 2, NULL),
('crmAction.delete', 'حذف', 'ارتباط مشتری', 4, 4026, 'crmAction', 'deny', 2, NULL),
('crmAction.excel', 'خروجی اکسل', 'ارتباط مشتری', 4, 4027, 'crmAction', 'deny', 2, NULL),
('note', 'یادداشت', 'ارتباط مشتری', 4, 4040, NULL, 'deny', 2, 'ارتباط مشتری › یادداشت؛ داخل فرصت و شخص'),
('note.view', 'مشاهدهٔ موارد خودش', 'ارتباط مشتری', 4, 4041, 'note', 'deny', 2, NULL),
('note.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'ارتباط مشتری', 4, 4042, 'note', 'deny', 2, NULL),
('note.all', 'مشاهدهٔ همه', 'ارتباط مشتری', 4, 4043, 'note', 'deny', 2, NULL),
('note.create', 'ثبت', 'ارتباط مشتری', 4, 4044, 'note', 'deny', 2, NULL),
('note.edit', 'ویرایش', 'ارتباط مشتری', 4, 4045, 'note', 'deny', 2, NULL),
('note.delete', 'حذف', 'ارتباط مشتری', 4, 4046, 'note', 'deny', 2, NULL),
('survey', 'نظرسنجی', 'ارتباط مشتری', 4, 4060, NULL, 'deny', 2, 'ارتباط مشتری › نظرسنجی؛ ستون و دکمهٔ نظرسنجی فاکتور'),
('survey.view', 'مشاهدهٔ موارد خودش', 'ارتباط مشتری', 4, 4061, 'survey', 'deny', 2, NULL),
('survey.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'ارتباط مشتری', 4, 4062, 'survey', 'deny', 2, NULL),
('survey.all', 'مشاهدهٔ همه', 'ارتباط مشتری', 4, 4063, 'survey', 'deny', 2, NULL),
('survey.create', 'ثبت', 'ارتباط مشتری', 4, 4064, 'survey', 'deny', 2, NULL),
('survey.edit', 'ویرایش', 'ارتباط مشتری', 4, 4065, 'survey', 'deny', 2, NULL),
('survey.delete', 'حذف', 'ارتباط مشتری', 4, 4066, 'survey', 'deny', 2, NULL),
('survey.excel', 'خروجی اکسل', 'ارتباط مشتری', 4, 4067, 'survey', 'deny', 2, NULL),
('campaign', 'کمپین', 'بازاریابی', 5, 5000, NULL, 'deny', 2, 'بازاریابی › کمپین'),
('campaign.view', 'مشاهده', 'بازاریابی', 5, 5001, 'campaign', 'deny', 2, NULL),
('campaign.create', 'ثبت', 'بازاریابی', 5, 5002, 'campaign', 'deny', 2, NULL),
('campaign.edit', 'ویرایش', 'بازاریابی', 5, 5003, 'campaign', 'deny', 2, NULL),
('campaign.delete', 'حذف', 'بازاریابی', 5, 5004, 'campaign', 'deny', 2, NULL),
('ad', 'تبلیغ', 'بازاریابی', 5, 5020, NULL, 'deny', 2, 'بازاریابی › تبلیغات؛ داشبورد'),
('ad.view', 'مشاهده', 'بازاریابی', 5, 5021, 'ad', 'deny', 2, NULL),
('ad.create', 'ثبت', 'بازاریابی', 5, 5022, 'ad', 'deny', 2, NULL),
('ad.edit', 'ویرایش', 'بازاریابی', 5, 5023, 'ad', 'deny', 2, NULL),
('ad.delete', 'حذف', 'بازاریابی', 5, 5024, 'ad', 'deny', 2, NULL),
('ad.excel', 'خروجی اکسل', 'بازاریابی', 5, 5025, 'ad', 'deny', 2, NULL),
('ad.import', 'ورود از اکسل', 'بازاریابی', 5, 5026, 'ad', 'deny', 2, NULL),
('channel', 'کانال بازاریابی', 'بازاریابی', 5, 5040, NULL, 'deny', 2, 'بازاریابی › کانال؛ تنظیمات › کانال‌ها'),
('channel.view', 'مشاهده', 'بازاریابی', 5, 5041, 'channel', 'deny', 2, NULL),
('channel.create', 'ثبت', 'بازاریابی', 5, 5042, 'channel', 'deny', 2, NULL),
('channel.edit', 'ویرایش', 'بازاریابی', 5, 5043, 'channel', 'deny', 2, NULL),
('channel.delete', 'حذف', 'بازاریابی', 5, 5044, 'channel', 'deny', 2, NULL),
('channel.excel', 'خروجی اکسل', 'بازاریابی', 5, 5045, 'channel', 'deny', 2, NULL),
('channel.import', 'ورود از اکسل', 'بازاریابی', 5, 5046, 'channel', 'deny', 2, NULL),
('channel.stats', 'ثبت آمار کانال', 'بازاریابی', 5, 5047, 'channel', 'deny', 2, NULL),
('brand', 'برندبوک و تقسیم‌بندی مشتری', 'بازاریابی', 5, 5060, NULL, 'deny', 2, 'بازاریابی › برندینگ'),
('brand.view', 'مشاهده', 'بازاریابی', 5, 5061, 'brand', 'deny', 2, NULL),
('brand.edit', 'ویرایش', 'بازاریابی', 5, 5062, 'brand', 'deny', 2, NULL),
('mktSettings', 'تنظیمات بازاریابی (روش تبلیغ، منبع آشنایی، دلایل از دست رفتن)', 'بازاریابی', 5, 5080, NULL, 'deny', 2, 'تنظیمات › ارتباط مشتری و بازاریابی؛ تنظیمات فرصت'),
('mktSettings.view', 'مشاهده', 'بازاریابی', 5, 5081, 'mktSettings', 'deny', 2, NULL),
('mktSettings.edit', 'ویرایش', 'بازاریابی', 5, 5082, 'mktSettings', 'deny', 2, NULL),
('siteChat', 'گفتگوی آنلاین سایت', 'ارتباطات', 6, 6000, NULL, 'deny', 2, 'ارتباطات › سایت › گفتگوها'),
('siteChat.view', 'مشاهده', 'ارتباطات', 6, 6001, 'siteChat', 'deny', 2, NULL),
('siteChat.reply', 'پاسخ به گفتگو', 'ارتباطات', 6, 6002, 'siteChat', 'deny', 2, NULL),
('siteChat.lead', 'تبدیل گفتگو به فرصت', 'ارتباطات', 6, 6003, 'siteChat', 'deny', 2, NULL),
('siteForm', 'فرم‌های سایت', 'ارتباطات', 6, 6020, NULL, 'deny', 2, 'ارتباطات › سایت › فرم‌ها'),
('siteForm.view', 'مشاهده', 'ارتباطات', 6, 6021, 'siteForm', 'deny', 2, NULL),
('siteForm.excel', 'خروجی اکسل', 'ارتباطات', 6, 6022, 'siteForm', 'deny', 2, NULL),
('siteSettings', 'تنظیمات و نصب سایت', 'ارتباطات', 6, 6040, NULL, 'deny', 2, 'ارتباطات › سایت › تنظیمات؛ تنظیمات › ارتباطات'),
('siteSettings.view', 'مشاهده', 'ارتباطات', 6, 6041, 'siteSettings', 'deny', 2, NULL),
('siteSettings.edit', 'ویرایش', 'ارتباطات', 6, 6042, 'siteSettings', 'deny', 2, NULL),
('smsMessage', 'پیامک', 'ارتباطات', 6, 6060, NULL, 'deny', 2, 'ارتباطات › پیامک؛ پروفایل شخص'),
('smsMessage.view', 'مشاهده', 'ارتباطات', 6, 6061, 'smsMessage', 'deny', 2, NULL),
('smsMessage.send', 'ارسال پیامک (گروهی و تکی)', 'ارتباطات', 6, 6062, 'smsMessage', 'deny', 2, NULL),
('smsMessage.birthday', 'تبریک تولد (متن و ارسال)', 'ارتباطات', 6, 6063, 'smsMessage', 'deny', 2, NULL),
('smsSettings', 'تنظیمات پنل پیامک', 'ارتباطات', 6, 6080, NULL, 'deny', 2, 'ارتباطات › پیامک › تنظیمات؛ تنظیمات › ارتباطات'),
('smsSettings.view', 'مشاهده', 'ارتباطات', 6, 6081, 'smsSettings', 'deny', 2, NULL),
('smsSettings.edit', 'ویرایش', 'ارتباطات', 6, 6082, 'smsSettings', 'deny', 2, NULL),
('proforma', 'پیش‌فاکتور', 'فروش', 7, 7000, NULL, 'deny', 2, 'فروش › پیش‌فاکتور؛ پروفایل شخص'),
('proforma.view', 'مشاهدهٔ موارد خودش', 'فروش', 7, 7001, 'proforma', 'deny', 2, NULL),
('proforma.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'فروش', 7, 7002, 'proforma', 'deny', 2, NULL),
('proforma.all', 'مشاهدهٔ همه', 'فروش', 7, 7003, 'proforma', 'deny', 2, NULL),
('proforma.create', 'ثبت', 'فروش', 7, 7004, 'proforma', 'deny', 2, NULL),
('proforma.edit', 'ویرایش', 'فروش', 7, 7005, 'proforma', 'deny', 2, NULL),
('proforma.delete', 'حذف', 'فروش', 7, 7006, 'proforma', 'deny', 2, NULL),
('proforma.print', 'چاپ', 'فروش', 7, 7007, 'proforma', 'deny', 2, NULL),
('proforma.pdf', 'خروجی PDF', 'فروش', 7, 7008, 'proforma', 'deny', 2, NULL),
('proforma.excel', 'خروجی اکسل', 'فروش', 7, 7009, 'proforma', 'deny', 2, NULL),
('proforma.convert', 'تبدیل به فاکتور فروش', 'فروش', 7, 7010, 'proforma', 'deny', 2, NULL),
('saleInvoice', 'فاکتور فروش', 'فروش', 7, 7020, NULL, 'deny', 2, 'فروش › فاکتور فروش؛ پروفایل شخص؛ فرصت'),
('saleInvoice.view', 'مشاهدهٔ موارد خودش', 'فروش', 7, 7021, 'saleInvoice', 'deny', 2, NULL),
('saleInvoice.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'فروش', 7, 7022, 'saleInvoice', 'deny', 2, NULL),
('saleInvoice.all', 'مشاهدهٔ همه', 'فروش', 7, 7023, 'saleInvoice', 'deny', 2, NULL),
('saleInvoice.create', 'ثبت', 'فروش', 7, 7024, 'saleInvoice', 'deny', 2, NULL),
('saleInvoice.edit', 'ویرایش', 'فروش', 7, 7025, 'saleInvoice', 'deny', 2, NULL),
('saleInvoice.delete', 'حذف', 'فروش', 7, 7026, 'saleInvoice', 'deny', 2, NULL),
('saleInvoice.print', 'چاپ', 'فروش', 7, 7027, 'saleInvoice', 'deny', 2, NULL),
('saleInvoice.pdf', 'خروجی PDF', 'فروش', 7, 7028, 'saleInvoice', 'deny', 2, NULL),
('saleInvoice.excel', 'خروجی اکسل', 'فروش', 7, 7029, 'saleInvoice', 'deny', 2, NULL),
('saleReturn', 'برگشت از فروش', 'فروش', 7, 7040, NULL, 'deny', 2, 'فروش › برگشت از فروش'),
('saleReturn.view', 'مشاهدهٔ موارد خودش', 'فروش', 7, 7041, 'saleReturn', 'deny', 2, NULL),
('saleReturn.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'فروش', 7, 7042, 'saleReturn', 'deny', 2, NULL),
('saleReturn.all', 'مشاهدهٔ همه', 'فروش', 7, 7043, 'saleReturn', 'deny', 2, NULL),
('saleReturn.create', 'ثبت', 'فروش', 7, 7044, 'saleReturn', 'deny', 2, NULL),
('saleReturn.edit', 'ویرایش', 'فروش', 7, 7045, 'saleReturn', 'deny', 2, NULL),
('saleReturn.delete', 'حذف', 'فروش', 7, 7046, 'saleReturn', 'deny', 2, NULL),
('saleReturn.print', 'چاپ', 'فروش', 7, 7047, 'saleReturn', 'deny', 2, NULL),
('saleReturn.pdf', 'خروجی PDF', 'فروش', 7, 7048, 'saleReturn', 'deny', 2, NULL),
('saleReturn.excel', 'خروجی اکسل', 'فروش', 7, 7049, 'saleReturn', 'deny', 2, NULL),
('invoiceTemplate', 'قالب و تنظیمات چاپ فاکتور', 'فروش', 7, 7060, NULL, 'deny', 2, 'پنجرهٔ چاپ همهٔ فاکتورها'),
('invoiceTemplate.view', 'مشاهده', 'فروش', 7, 7061, 'invoiceTemplate', 'deny', 2, NULL),
('invoiceTemplate.edit', 'ویرایش', 'فروش', 7, 7062, 'invoiceTemplate', 'deny', 2, NULL),
('warranty', 'گارانتی', 'فروش', 7, 7080, NULL, 'deny', 2, 'خدمات › گارانتی؛ انتخاب گارانتی در ردیف فاکتور؛ چاپ فاکتور'),
('warranty.view', 'مشاهده', 'فروش', 7, 7081, 'warranty', 'deny', 2, NULL),
('warranty.create', 'ثبت', 'فروش', 7, 7082, 'warranty', 'deny', 2, NULL),
('warranty.edit', 'ویرایش', 'فروش', 7, 7083, 'warranty', 'deny', 2, NULL),
('warranty.delete', 'حذف', 'فروش', 7, 7084, 'warranty', 'deny', 2, NULL),
('serviceForm', 'فرم خدمات', 'خدمات', 8, 8000, NULL, 'deny', 2, 'خدمات › فرم خدمات؛ پروفایل شخص'),
('serviceForm.view', 'مشاهدهٔ موارد خودش', 'خدمات', 8, 8001, 'serviceForm', 'deny', 2, NULL),
('serviceForm.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'خدمات', 8, 8002, 'serviceForm', 'deny', 2, NULL),
('serviceForm.all', 'مشاهدهٔ همه', 'خدمات', 8, 8003, 'serviceForm', 'deny', 2, NULL),
('serviceForm.create', 'ثبت', 'خدمات', 8, 8004, 'serviceForm', 'deny', 2, NULL),
('serviceForm.edit', 'ویرایش', 'خدمات', 8, 8005, 'serviceForm', 'deny', 2, NULL),
('serviceForm.delete', 'حذف', 'خدمات', 8, 8006, 'serviceForm', 'deny', 2, NULL),
('serviceForm.print', 'چاپ', 'خدمات', 8, 8007, 'serviceForm', 'deny', 2, NULL),
('serviceInvoice', 'فاکتور خدمات', 'خدمات', 8, 8020, NULL, 'deny', 2, 'خدمات › فاکتور خدمات؛ زیر فرم خدمات'),
('serviceInvoice.view', 'مشاهدهٔ موارد خودش', 'خدمات', 8, 8021, 'serviceInvoice', 'deny', 2, NULL),
('serviceInvoice.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'خدمات', 8, 8022, 'serviceInvoice', 'deny', 2, NULL),
('serviceInvoice.all', 'مشاهدهٔ همه', 'خدمات', 8, 8023, 'serviceInvoice', 'deny', 2, NULL),
('serviceInvoice.create', 'ثبت', 'خدمات', 8, 8024, 'serviceInvoice', 'deny', 2, NULL),
('serviceInvoice.edit', 'ویرایش', 'خدمات', 8, 8025, 'serviceInvoice', 'deny', 2, NULL),
('serviceInvoice.delete', 'حذف', 'خدمات', 8, 8026, 'serviceInvoice', 'deny', 2, NULL),
('serviceInvoice.print', 'چاپ', 'خدمات', 8, 8027, 'serviceInvoice', 'deny', 2, NULL),
('serviceInvoice.pdf', 'خروجی PDF', 'خدمات', 8, 8028, 'serviceInvoice', 'deny', 2, NULL),
('serviceInvoice.excel', 'خروجی اکسل', 'خدمات', 8, 8029, 'serviceInvoice', 'deny', 2, NULL),
('purchaseInvoice', 'فاکتور خرید', 'خرید', 9, 9000, NULL, 'deny', 2, 'خرید › فاکتور خرید؛ پروفایل شخص'),
('purchaseInvoice.view', 'مشاهدهٔ موارد خودش', 'خرید', 9, 9001, 'purchaseInvoice', 'deny', 2, NULL),
('purchaseInvoice.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'خرید', 9, 9002, 'purchaseInvoice', 'deny', 2, NULL),
('purchaseInvoice.all', 'مشاهدهٔ همه', 'خرید', 9, 9003, 'purchaseInvoice', 'deny', 2, NULL),
('purchaseInvoice.create', 'ثبت', 'خرید', 9, 9004, 'purchaseInvoice', 'deny', 2, NULL),
('purchaseInvoice.edit', 'ویرایش', 'خرید', 9, 9005, 'purchaseInvoice', 'deny', 2, NULL),
('purchaseInvoice.delete', 'حذف', 'خرید', 9, 9006, 'purchaseInvoice', 'deny', 2, NULL),
('purchaseInvoice.print', 'چاپ', 'خرید', 9, 9007, 'purchaseInvoice', 'deny', 2, NULL),
('purchaseInvoice.pdf', 'خروجی PDF', 'خرید', 9, 9008, 'purchaseInvoice', 'deny', 2, NULL),
('purchaseInvoice.excel', 'خروجی اکسل', 'خرید', 9, 9009, 'purchaseInvoice', 'deny', 2, NULL),
('purchaseReturn', 'برگشت از خرید', 'خرید', 9, 9020, NULL, 'deny', 2, 'خرید › برگشت از خرید'),
('purchaseReturn.view', 'مشاهدهٔ موارد خودش', 'خرید', 9, 9021, 'purchaseReturn', 'deny', 2, NULL),
('purchaseReturn.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'خرید', 9, 9022, 'purchaseReturn', 'deny', 2, NULL),
('purchaseReturn.all', 'مشاهدهٔ همه', 'خرید', 9, 9023, 'purchaseReturn', 'deny', 2, NULL),
('purchaseReturn.create', 'ثبت', 'خرید', 9, 9024, 'purchaseReturn', 'deny', 2, NULL),
('purchaseReturn.edit', 'ویرایش', 'خرید', 9, 9025, 'purchaseReturn', 'deny', 2, NULL),
('purchaseReturn.delete', 'حذف', 'خرید', 9, 9026, 'purchaseReturn', 'deny', 2, NULL),
('purchaseReturn.print', 'چاپ', 'خرید', 9, 9027, 'purchaseReturn', 'deny', 2, NULL),
('purchaseReturn.pdf', 'خروجی PDF', 'خرید', 9, 9028, 'purchaseReturn', 'deny', 2, NULL),
('purchaseReturn.excel', 'خروجی اکسل', 'خرید', 9, 9029, 'purchaseReturn', 'deny', 2, NULL),
('purchasePlan', 'برنامهٔ خرید', 'خرید', 9, 9040, NULL, 'deny', 2, 'خرید › برنامهٔ خرید'),
('purchasePlan.view', 'مشاهده', 'خرید', 9, 9041, 'purchasePlan', 'deny', 2, NULL),
('purchasePlan.edit', 'ویرایش', 'خرید', 9, 9042, 'purchasePlan', 'deny', 2, NULL),
('stockIn', 'سند ورود به انبار', 'انبار', 10, 10000, NULL, 'deny', 2, 'انبار › سند انبار؛ ورود از فاکتور خرید'),
('stockIn.view', 'مشاهدهٔ موارد خودش', 'انبار', 10, 10001, 'stockIn', 'deny', 2, NULL),
('stockIn.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'انبار', 10, 10002, 'stockIn', 'deny', 2, NULL),
('stockIn.all', 'مشاهدهٔ همه', 'انبار', 10, 10003, 'stockIn', 'deny', 2, NULL),
('stockIn.create', 'ثبت', 'انبار', 10, 10004, 'stockIn', 'deny', 2, NULL),
('stockIn.edit', 'ویرایش', 'انبار', 10, 10005, 'stockIn', 'deny', 2, NULL),
('stockIn.delete', 'حذف', 'انبار', 10, 10006, 'stockIn', 'deny', 2, NULL),
('stockIn.print', 'چاپ', 'انبار', 10, 10007, 'stockIn', 'deny', 2, NULL),
('stockIn.excel', 'خروجی اکسل', 'انبار', 10, 10008, 'stockIn', 'deny', 2, NULL),
('stockOut', 'سند خروج از انبار (حواله)', 'انبار', 10, 10020, NULL, 'deny', 2, 'انبار › سند انبار؛ حواله از فاکتور فروش و فرم خدمات'),
('stockOut.view', 'مشاهدهٔ موارد خودش', 'انبار', 10, 10021, 'stockOut', 'deny', 2, NULL),
('stockOut.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'انبار', 10, 10022, 'stockOut', 'deny', 2, NULL),
('stockOut.all', 'مشاهدهٔ همه', 'انبار', 10, 10023, 'stockOut', 'deny', 2, NULL),
('stockOut.create', 'ثبت', 'انبار', 10, 10024, 'stockOut', 'deny', 2, NULL),
('stockOut.edit', 'ویرایش', 'انبار', 10, 10025, 'stockOut', 'deny', 2, NULL),
('stockOut.delete', 'حذف', 'انبار', 10, 10026, 'stockOut', 'deny', 2, NULL),
('stockOut.print', 'چاپ', 'انبار', 10, 10027, 'stockOut', 'deny', 2, NULL),
('stockOut.excel', 'خروجی اکسل', 'انبار', 10, 10028, 'stockOut', 'deny', 2, NULL),
('stockOpening', 'موجودی اول دوره', 'انبار', 10, 10040, NULL, 'deny', 2, 'انبار › سند انبار'),
('stockOpening.view', 'مشاهدهٔ موارد خودش', 'انبار', 10, 10041, 'stockOpening', 'deny', 2, NULL),
('stockOpening.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'انبار', 10, 10042, 'stockOpening', 'deny', 2, NULL),
('stockOpening.all', 'مشاهدهٔ همه', 'انبار', 10, 10043, 'stockOpening', 'deny', 2, NULL),
('stockOpening.create', 'ثبت', 'انبار', 10, 10044, 'stockOpening', 'deny', 2, NULL),
('stockOpening.edit', 'ویرایش', 'انبار', 10, 10045, 'stockOpening', 'deny', 2, NULL),
('stockOpening.delete', 'حذف', 'انبار', 10, 10046, 'stockOpening', 'deny', 2, NULL),
('stockOpening.print', 'چاپ', 'انبار', 10, 10047, 'stockOpening', 'deny', 2, NULL),
('stockOpening.excel', 'خروجی اکسل', 'انبار', 10, 10048, 'stockOpening', 'deny', 2, NULL),
('stockCount', 'انبارگردانی', 'انبار', 10, 10060, NULL, 'deny', 2, 'انبار › سند انبار؛ گزارش مغایرت انبارگردانی'),
('stockCount.view', 'مشاهدهٔ موارد خودش', 'انبار', 10, 10061, 'stockCount', 'deny', 2, NULL),
('stockCount.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'انبار', 10, 10062, 'stockCount', 'deny', 2, NULL),
('stockCount.all', 'مشاهدهٔ همه', 'انبار', 10, 10063, 'stockCount', 'deny', 2, NULL),
('stockCount.create', 'ثبت', 'انبار', 10, 10064, 'stockCount', 'deny', 2, NULL),
('stockCount.edit', 'ویرایش', 'انبار', 10, 10065, 'stockCount', 'deny', 2, NULL),
('stockCount.delete', 'حذف', 'انبار', 10, 10066, 'stockCount', 'deny', 2, NULL),
('stockCount.print', 'چاپ', 'انبار', 10, 10067, 'stockCount', 'deny', 2, NULL),
('stockCount.excel', 'خروجی اکسل', 'انبار', 10, 10068, 'stockCount', 'deny', 2, NULL),
('stockTransfer', 'انتقال بین انبارها', 'انبار', 10, 10080, NULL, 'deny', 2, 'انبار › سند انبار (انتقال)'),
('stockTransfer.view', 'مشاهدهٔ موارد خودش', 'انبار', 10, 10081, 'stockTransfer', 'deny', 2, NULL),
('stockTransfer.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'انبار', 10, 10082, 'stockTransfer', 'deny', 2, NULL),
('stockTransfer.all', 'مشاهدهٔ همه', 'انبار', 10, 10083, 'stockTransfer', 'deny', 2, NULL),
('stockTransfer.create', 'ثبت', 'انبار', 10, 10084, 'stockTransfer', 'deny', 2, NULL),
('stockTransfer.edit', 'ویرایش', 'انبار', 10, 10085, 'stockTransfer', 'deny', 2, NULL),
('stockTransfer.delete', 'حذف', 'انبار', 10, 10086, 'stockTransfer', 'deny', 2, NULL),
('stockTransfer.print', 'چاپ', 'انبار', 10, 10087, 'stockTransfer', 'deny', 2, NULL),
('stock', 'موجودی، گردش و کاردکس کالا', 'انبار', 10, 10100, NULL, 'deny', 2, 'انبار › گردش کالا، کاردکس'),
('stock.view', 'مشاهده', 'انبار', 10, 10101, 'stock', 'deny', 2, NULL),
('stock.excel', 'خروجی اکسل', 'انبار', 10, 10102, 'stock', 'deny', 2, NULL),
('warehouse', 'تعریف انبار', 'انبار', 10, 10120, NULL, 'deny', 2, 'انبار › انبار؛ تنظیمات › انبار'),
('warehouse.view', 'مشاهده', 'انبار', 10, 10121, 'warehouse', 'deny', 2, NULL),
('warehouse.create', 'ثبت', 'انبار', 10, 10122, 'warehouse', 'deny', 2, NULL),
('warehouse.edit', 'ویرایش', 'انبار', 10, 10123, 'warehouse', 'deny', 2, NULL),
('warehouse.delete', 'حذف', 'انبار', 10, 10124, 'warehouse', 'deny', 2, NULL),
('asset', 'اموال (دارایی ثابت)', 'انبار', 10, 10140, NULL, 'deny', 2, 'انبار › اموال'),
('asset.view', 'مشاهده', 'انبار', 10, 10141, 'asset', 'deny', 2, NULL),
('asset.create', 'ثبت', 'انبار', 10, 10142, 'asset', 'deny', 2, NULL),
('asset.edit', 'ویرایش', 'انبار', 10, 10143, 'asset', 'deny', 2, NULL),
('asset.delete', 'حذف', 'انبار', 10, 10144, 'asset', 'deny', 2, NULL),
('asset.excel', 'خروجی اکسل', 'انبار', 10, 10145, 'asset', 'deny', 2, NULL),
('asset.valuation', 'کاهش ارزش، تجدید ارزیابی و واگذاری', 'انبار', 10, 10146, 'asset', 'deny', 2, NULL),
('product', 'کالا و خدمت', 'محصول', 11, 11000, NULL, 'deny', 2, 'محصول › کالا، خدمات؛ انتخاب کالا در همهٔ فرم‌ها'),
('product.view', 'مشاهده', 'محصول', 11, 11001, 'product', 'deny', 2, NULL),
('product.create', 'ثبت', 'محصول', 11, 11002, 'product', 'deny', 2, NULL),
('product.edit', 'ویرایش', 'محصول', 11, 11003, 'product', 'deny', 2, NULL),
('product.delete', 'حذف', 'محصول', 11, 11004, 'product', 'deny', 2, NULL),
('product.excel', 'خروجی اکسل', 'محصول', 11, 11005, 'product', 'deny', 2, NULL),
('product.import', 'ورود از اکسل', 'محصول', 11, 11006, 'product', 'deny', 2, NULL),
('product.price', 'تغییر گروهی قیمت', 'محصول', 11, 11007, 'product', 'deny', 2, NULL),
('product.cost', 'مشاهدهٔ بهای تمام‌شده، ارزش موجودی و سود (در همهٔ صفحه‌ها و گزارش‌ها)', 'محصول', 11, 11008, 'product', 'deny', 2, NULL),
('productCategory', 'دسته‌بندی کالا', 'محصول', 11, 11020, NULL, 'deny', 2, 'محصول › دسته‌بندی'),
('productCategory.view', 'مشاهده', 'محصول', 11, 11021, 'productCategory', 'deny', 2, NULL),
('productCategory.create', 'ثبت', 'محصول', 11, 11022, 'productCategory', 'deny', 2, NULL),
('productCategory.edit', 'ویرایش', 'محصول', 11, 11023, 'productCategory', 'deny', 2, NULL),
('productCategory.delete', 'حذف', 'محصول', 11, 11024, 'productCategory', 'deny', 2, NULL),
('serial', 'سریال کالا', 'محصول', 11, 11040, NULL, 'deny', 2, 'محصول › سریال؛ ستون سریال در فاکتور و سند انبار'),
('serial.view', 'مشاهده', 'محصول', 11, 11041, 'serial', 'deny', 2, NULL),
('serial.excel', 'خروجی اکسل', 'محصول', 11, 11042, 'serial', 'deny', 2, NULL),
('serial.import', 'ورود از اکسل', 'محصول', 11, 11043, 'serial', 'deny', 2, NULL),
('receipt', 'دریافت', 'مالی', 12, 12000, NULL, 'deny', 2, 'مالی › دریافت؛ زیر فاکتور فروش و فرم خدمات؛ پروفایل شخص'),
('receipt.view', 'مشاهدهٔ موارد خودش', 'مالی', 12, 12001, 'receipt', 'deny', 2, NULL),
('receipt.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'مالی', 12, 12002, 'receipt', 'deny', 2, NULL),
('receipt.all', 'مشاهدهٔ همه', 'مالی', 12, 12003, 'receipt', 'deny', 2, NULL),
('receipt.create', 'ثبت', 'مالی', 12, 12004, 'receipt', 'deny', 2, NULL),
('receipt.edit', 'ویرایش', 'مالی', 12, 12005, 'receipt', 'deny', 2, NULL),
('receipt.delete', 'حذف', 'مالی', 12, 12006, 'receipt', 'deny', 2, NULL),
('receipt.print', 'چاپ', 'مالی', 12, 12007, 'receipt', 'deny', 2, NULL),
('receipt.pdf', 'خروجی PDF', 'مالی', 12, 12008, 'receipt', 'deny', 2, NULL),
('receipt.excel', 'خروجی اکسل', 'مالی', 12, 12009, 'receipt', 'deny', 2, NULL),
('payment', 'پرداخت', 'مالی', 12, 12020, NULL, 'deny', 2, 'مالی › پرداخت؛ زیر فاکتور خرید؛ پروفایل شخص'),
('payment.view', 'مشاهدهٔ موارد خودش', 'مالی', 12, 12021, 'payment', 'deny', 2, NULL),
('payment.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'مالی', 12, 12022, 'payment', 'deny', 2, NULL),
('payment.all', 'مشاهدهٔ همه', 'مالی', 12, 12023, 'payment', 'deny', 2, NULL),
('payment.create', 'ثبت', 'مالی', 12, 12024, 'payment', 'deny', 2, NULL),
('payment.edit', 'ویرایش', 'مالی', 12, 12025, 'payment', 'deny', 2, NULL),
('payment.delete', 'حذف', 'مالی', 12, 12026, 'payment', 'deny', 2, NULL),
('payment.print', 'چاپ', 'مالی', 12, 12027, 'payment', 'deny', 2, NULL),
('payment.pdf', 'خروجی PDF', 'مالی', 12, 12028, 'payment', 'deny', 2, NULL),
('payment.excel', 'خروجی اکسل', 'مالی', 12, 12029, 'payment', 'deny', 2, NULL),
('payment.overbudget', 'پرداخت بیش از بودجه در سرفصل کنترلی', 'مالی', 12, 12030, 'payment', 'deny', 2, NULL),
('transfer', 'انتقال وجه بین حساب‌ها', 'مالی', 12, 12040, NULL, 'deny', 2, 'مالی › انتقال'),
('transfer.view', 'مشاهدهٔ موارد خودش', 'مالی', 12, 12041, 'transfer', 'deny', 2, NULL),
('transfer.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'مالی', 12, 12042, 'transfer', 'deny', 2, NULL),
('transfer.all', 'مشاهدهٔ همه', 'مالی', 12, 12043, 'transfer', 'deny', 2, NULL),
('transfer.create', 'ثبت', 'مالی', 12, 12044, 'transfer', 'deny', 2, NULL),
('transfer.edit', 'ویرایش', 'مالی', 12, 12045, 'transfer', 'deny', 2, NULL),
('transfer.delete', 'حذف', 'مالی', 12, 12046, 'transfer', 'deny', 2, NULL),
('transfer.print', 'چاپ', 'مالی', 12, 12047, 'transfer', 'deny', 2, NULL),
('cheque', 'چک', 'مالی', 12, 12060, NULL, 'deny', 2, 'مالی › چک'),
('cheque.view', 'مشاهدهٔ موارد خودش', 'مالی', 12, 12061, 'cheque', 'deny', 2, NULL),
('cheque.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'مالی', 12, 12062, 'cheque', 'deny', 2, NULL),
('cheque.all', 'مشاهدهٔ همه', 'مالی', 12, 12063, 'cheque', 'deny', 2, NULL),
('cheque.excel', 'خروجی اکسل', 'مالی', 12, 12064, 'cheque', 'deny', 2, NULL),
('cheque.status', 'تغییر وضعیت چک (پاس، برگشت، خرج)', 'مالی', 12, 12065, 'cheque', 'deny', 2, NULL),
('finAccount', 'حساب بانک و صندوق', 'مالی', 12, 12080, NULL, 'deny', 2, 'مالی › حساب'),
('finAccount.view', 'مشاهده', 'مالی', 12, 12081, 'finAccount', 'deny', 2, NULL),
('finAccount.create', 'ثبت', 'مالی', 12, 12082, 'finAccount', 'deny', 2, NULL),
('finAccount.edit', 'ویرایش', 'مالی', 12, 12083, 'finAccount', 'deny', 2, NULL),
('finAccount.delete', 'حذف', 'مالی', 12, 12084, 'finAccount', 'deny', 2, NULL),
('finCategory', 'سرفصل دریافت و پرداخت', 'مالی', 12, 12100, NULL, 'deny', 2, 'مالی › حساب؛ حسابداری › درخت حساب'),
('finCategory.view', 'مشاهده', 'مالی', 12, 12101, 'finCategory', 'deny', 2, NULL),
('finCategory.create', 'ثبت', 'مالی', 12, 12102, 'finCategory', 'deny', 2, NULL),
('finCategory.edit', 'ویرایش', 'مالی', 12, 12103, 'finCategory', 'deny', 2, NULL),
('finCategory.delete', 'حذف', 'مالی', 12, 12104, 'finCategory', 'deny', 2, NULL),
('budget', 'بودجه', 'مالی', 12, 12120, NULL, 'deny', 2, 'مالی › بودجه'),
('budget.view', 'مشاهده', 'مالی', 12, 12121, 'budget', 'deny', 2, NULL),
('budget.edit', 'ویرایش', 'مالی', 12, 12122, 'budget', 'deny', 2, NULL),
('finScope', 'دامنهٔ مالی', 'مالی', 12, 12140, NULL, 'deny', 2, 'همهٔ صفحه‌های مالی و حسابداری'),
('finScope.allUnits', 'همهٔ واحدها (بدون آن فقط حساب‌ها و بودجهٔ واحد خود)', 'مالی', 12, 12141, 'finScope', 'deny', 2, NULL),
('finScope.others', 'ویرایش و حذف اسناد مالی دیگران', 'مالی', 12, 12142, 'finScope', 'deny', 2, NULL),
('journal', 'سند حسابداری دستی', 'حسابداری', 13, 13000, NULL, 'deny', 2, 'حسابداری › سند حسابداری'),
('journal.view', 'مشاهدهٔ موارد خودش', 'حسابداری', 13, 13001, 'journal', 'deny', 2, NULL),
('journal.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'حسابداری', 13, 13002, 'journal', 'deny', 2, NULL),
('journal.all', 'مشاهدهٔ همه', 'حسابداری', 13, 13003, 'journal', 'deny', 2, NULL),
('journal.create', 'ثبت', 'حسابداری', 13, 13004, 'journal', 'deny', 2, NULL),
('journal.edit', 'ویرایش', 'حسابداری', 13, 13005, 'journal', 'deny', 2, NULL),
('journal.delete', 'حذف', 'حسابداری', 13, 13006, 'journal', 'deny', 2, NULL),
('journal.print', 'چاپ', 'حسابداری', 13, 13007, 'journal', 'deny', 2, NULL),
('journal.excel', 'خروجی اکسل', 'حسابداری', 13, 13008, 'journal', 'deny', 2, NULL),
('coa', 'درخت حساب‌ها', 'حسابداری', 13, 13020, NULL, 'deny', 2, 'حسابداری › درخت حساب'),
('coa.view', 'مشاهده', 'حسابداری', 13, 13021, 'coa', 'deny', 2, NULL),
('coa.edit', 'ویرایش', 'حسابداری', 13, 13022, 'coa', 'deny', 2, NULL),
('approval', 'تأیید و قفل اسناد', 'حسابداری', 13, 13040, NULL, 'deny', 2, 'حسابداری › تأیید اسناد'),
('approval.view', 'مشاهده', 'حسابداری', 13, 13041, 'approval', 'deny', 2, NULL),
('approval.reconcile', 'تطبیق بانکی', 'حسابداری', 13, 13042, 'approval', 'deny', 2, NULL),
('approval.lock', 'قفل و باز کردن قفل اسناد', 'حسابداری', 13, 13043, 'approval', 'deny', 2, NULL),
('payroll', 'حقوق و دستمزد', 'حسابداری', 13, 13060, NULL, 'deny', 2, 'حسابداری › حقوق؛ فیش حقوقی؛ هزینهٔ نیرو در گزارش‌ها'),
('payroll.view', 'مشاهده', 'حسابداری', 13, 13061, 'payroll', 'deny', 2, NULL),
('payroll.edit', 'ویرایش', 'حسابداری', 13, 13062, 'payroll', 'deny', 2, NULL),
('payroll.print', 'چاپ', 'حسابداری', 13, 13063, 'payroll', 'deny', 2, NULL),
('payroll.approve', 'تأیید حقوق ماه', 'حسابداری', 13, 13064, 'payroll', 'deny', 2, NULL),
('finSettings', 'تنظیمات مالی (سال مالی، مالیات، تاریخ قفل، روش بها)', 'حسابداری', 13, 13080, NULL, 'deny', 2, 'تنظیمات › حسابداری'),
('finSettings.view', 'مشاهده', 'حسابداری', 13, 13081, 'finSettings', 'deny', 2, NULL),
('finSettings.edit', 'ویرایش', 'حسابداری', 13, 13082, 'finSettings', 'deny', 2, NULL),
('attendance', 'حضور و غیاب', 'منابع انسانی', 14, 14000, NULL, 'deny', 2, 'منابع انسانی › حضور و غیاب'),
('attendance.view', 'مشاهدهٔ موارد خودش', 'منابع انسانی', 14, 14001, 'attendance', 'deny', 2, NULL),
('attendance.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'منابع انسانی', 14, 14002, 'attendance', 'deny', 2, NULL),
('attendance.all', 'مشاهدهٔ همه', 'منابع انسانی', 14, 14003, 'attendance', 'deny', 2, NULL),
('attendance.create', 'ثبت', 'منابع انسانی', 14, 14004, 'attendance', 'deny', 2, NULL),
('attendance.edit', 'ویرایش', 'منابع انسانی', 14, 14005, 'attendance', 'deny', 2, NULL),
('attendance.delete', 'حذف', 'منابع انسانی', 14, 14006, 'attendance', 'deny', 2, NULL),
('attendance.excel', 'خروجی اکسل', 'منابع انسانی', 14, 14007, 'attendance', 'deny', 2, NULL),
('attendance.import', 'ورود از اکسل', 'منابع انسانی', 14, 14008, 'attendance', 'deny', 2, NULL),
('shift', 'شیفت و تقویم کاری', 'منابع انسانی', 14, 14020, NULL, 'deny', 2, 'منابع انسانی › شیفت'),
('shift.view', 'مشاهده', 'منابع انسانی', 14, 14021, 'shift', 'deny', 2, NULL),
('shift.create', 'ثبت', 'منابع انسانی', 14, 14022, 'shift', 'deny', 2, NULL),
('shift.edit', 'ویرایش', 'منابع انسانی', 14, 14023, 'shift', 'deny', 2, NULL),
('shift.delete', 'حذف', 'منابع انسانی', 14, 14024, 'shift', 'deny', 2, NULL),
('leave', 'مرخصی', 'منابع انسانی', 14, 14040, NULL, 'deny', 2, 'منابع انسانی › مرخصی؛ کارتابل تأیید'),
('leave.view', 'مشاهدهٔ موارد خودش', 'منابع انسانی', 14, 14041, 'leave', 'deny', 2, NULL),
('leave.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'منابع انسانی', 14, 14042, 'leave', 'deny', 2, NULL),
('leave.all', 'مشاهدهٔ همه', 'منابع انسانی', 14, 14043, 'leave', 'deny', 2, NULL),
('leave.create', 'ثبت', 'منابع انسانی', 14, 14044, 'leave', 'deny', 2, NULL),
('leave.edit', 'ویرایش', 'منابع انسانی', 14, 14045, 'leave', 'deny', 2, NULL),
('leave.delete', 'حذف', 'منابع انسانی', 14, 14046, 'leave', 'deny', 2, NULL),
('leave.approve', 'تأیید و رد', 'منابع انسانی', 14, 14047, 'leave', 'deny', 2, NULL),
('advance', 'مساعده', 'منابع انسانی', 14, 14060, NULL, 'deny', 2, 'منابع انسانی › مساعده؛ کارتابل تأیید'),
('advance.view', 'مشاهدهٔ موارد خودش', 'منابع انسانی', 14, 14061, 'advance', 'deny', 2, NULL),
('advance.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'منابع انسانی', 14, 14062, 'advance', 'deny', 2, NULL),
('advance.all', 'مشاهدهٔ همه', 'منابع انسانی', 14, 14063, 'advance', 'deny', 2, NULL),
('advance.create', 'ثبت', 'منابع انسانی', 14, 14064, 'advance', 'deny', 2, NULL),
('advance.edit', 'ویرایش', 'منابع انسانی', 14, 14065, 'advance', 'deny', 2, NULL),
('advance.delete', 'حذف', 'منابع انسانی', 14, 14066, 'advance', 'deny', 2, NULL),
('advance.approve', 'تأیید و رد', 'منابع انسانی', 14, 14067, 'advance', 'deny', 2, NULL),
('bonus', 'پاداش خلق ارزش', 'منابع انسانی', 14, 14080, NULL, 'deny', 2, 'منابع انسانی › پاداش'),
('bonus.view', 'مشاهده', 'منابع انسانی', 14, 14081, 'bonus', 'deny', 2, NULL),
('bonus.create', 'ثبت', 'منابع انسانی', 14, 14082, 'bonus', 'deny', 2, NULL),
('bonus.edit', 'ویرایش', 'منابع انسانی', 14, 14083, 'bonus', 'deny', 2, NULL),
('bonus.delete', 'حذف', 'منابع انسانی', 14, 14084, 'bonus', 'deny', 2, NULL),
('bonus.approve', 'تأیید دوره', 'منابع انسانی', 14, 14085, 'bonus', 'deny', 2, NULL),
('employee', 'کارمند', 'منابع انسانی', 14, 14100, NULL, 'deny', 2, 'منابع انسانی › کارمند؛ شخص › کارمند'),
('employee.view', 'مشاهدهٔ موارد خودش', 'منابع انسانی', 14, 14101, 'employee', 'deny', 2, NULL),
('employee.team', 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'منابع انسانی', 14, 14102, 'employee', 'deny', 2, NULL),
('employee.all', 'مشاهدهٔ همه', 'منابع انسانی', 14, 14103, 'employee', 'deny', 2, NULL),
('employee.create', 'ثبت', 'منابع انسانی', 14, 14104, 'employee', 'deny', 2, NULL),
('employee.edit', 'ویرایش', 'منابع انسانی', 14, 14105, 'employee', 'deny', 2, NULL),
('employee.delete', 'حذف', 'منابع انسانی', 14, 14106, 'employee', 'deny', 2, NULL),
('position', 'سمت و چارت سازمانی', 'منابع انسانی', 14, 14120, NULL, 'deny', 2, 'منابع انسانی › سمت، چارت'),
('position.view', 'مشاهده', 'منابع انسانی', 14, 14121, 'position', 'deny', 2, NULL),
('position.create', 'ثبت', 'منابع انسانی', 14, 14122, 'position', 'deny', 2, NULL),
('position.edit', 'ویرایش', 'منابع انسانی', 14, 14123, 'position', 'deny', 2, NULL),
('position.delete', 'حذف', 'منابع انسانی', 14, 14124, 'position', 'deny', 2, NULL),
('resume', 'بانک رزومه', 'منابع انسانی', 14, 14140, NULL, 'deny', 2, 'منابع انسانی › بانک رزومه؛ فرایند ارزیابی داوطلب'),
('resume.view', 'مشاهده', 'منابع انسانی', 14, 14141, 'resume', 'deny', 2, NULL),
('resume.create', 'ثبت', 'منابع انسانی', 14, 14142, 'resume', 'deny', 2, NULL),
('resume.edit', 'ویرایش', 'منابع انسانی', 14, 14143, 'resume', 'deny', 2, NULL),
('resume.delete', 'حذف', 'منابع انسانی', 14, 14144, 'resume', 'deny', 2, NULL),
('hrSettings', 'تنظیمات منابع انسانی', 'منابع انسانی', 14, 14160, NULL, 'deny', 2, 'منابع انسانی › تنظیمات؛ تنظیمات › منابع انسانی'),
('hrSettings.view', 'مشاهده', 'منابع انسانی', 14, 14161, 'hrSettings', 'deny', 2, NULL),
('hrSettings.edit', 'ویرایش', 'منابع انسانی', 14, 14162, 'hrSettings', 'deny', 2, NULL),
('ticket', 'تیکت (همهٔ تیکت‌ها)', 'تیکت', 15, 15000, NULL, 'deny', 2, 'تیکت — ثبت تیکت و دیدن تیکت‌های خود همیشه آزاد است'),
('ticket.view', 'مشاهده', 'تیکت', 15, 15001, 'ticket', 'deny', 2, NULL),
('ticket.delete', 'حذف', 'تیکت', 15, 15002, 'ticket', 'deny', 2, NULL),
('ticket.status', 'تغییر وضعیت و پاسخ', 'تیکت', 15, 15003, 'ticket', 'deny', 2, NULL),
('report', 'گزارش‌ها', 'گزارش', 16, 16000, NULL, 'deny', 2, 'گزارش'),
('report.excel', 'خروجی اکسل', 'گزارش', 16, 16001, 'report', 'deny', 2, NULL),
('report.pdf', 'خروجی PDF', 'گزارش', 16, 16002, 'report', 'deny', 2, NULL),
('report.perf', 'گزارش کارها', 'گزارش', 16, 16003, 'report', 'deny', 2, NULL),
('report.crm', 'گزارش ارتباط مشتری', 'گزارش', 16, 16004, 'report', 'deny', 2, NULL),
('report.site', 'گزارش ارتباطات', 'گزارش', 16, 16005, 'report', 'deny', 2, NULL),
('report.mkt', 'گزارش بازاریابی', 'گزارش', 16, 16006, 'report', 'deny', 2, NULL),
('report.sales', 'گزارش فروش', 'گزارش', 16, 16007, 'report', 'deny', 2, NULL),
('report.services', 'گزارش خدمات', 'گزارش', 16, 16008, 'report', 'deny', 2, NULL),
('report.purchase', 'گزارش خرید', 'گزارش', 16, 16009, 'report', 'deny', 2, NULL),
('report.stock', 'گزارش انبار', 'گزارش', 16, 16010, 'report', 'deny', 2, NULL),
('report.treasury', 'گزارش مالی', 'گزارش', 16, 16011, 'report', 'deny', 2, NULL),
('report.statements', 'گزارش حسابداری', 'گزارش', 16, 16012, 'report', 'deny', 2, NULL),
('report.hr', 'گزارش منابع انسانی', 'گزارش', 16, 16013, 'report', 'deny', 2, NULL),
('company', 'اطلاعات شرکت', 'تنظیمات', 17, 17000, NULL, 'deny', 2, 'تنظیمات › عمومی'),
('company.view', 'مشاهده', 'تنظیمات', 17, 17001, 'company', 'deny', 2, NULL),
('company.edit', 'ویرایش', 'تنظیمات', 17, 17002, 'company', 'deny', 2, NULL),
('businessUnit', 'واحدهای سازمان', 'تنظیمات', 17, 17020, NULL, 'deny', 2, 'تنظیمات › عمومی › واحدها'),
('businessUnit.view', 'مشاهده', 'تنظیمات', 17, 17021, 'businessUnit', 'deny', 2, NULL),
('businessUnit.create', 'ثبت', 'تنظیمات', 17, 17022, 'businessUnit', 'deny', 2, NULL),
('businessUnit.edit', 'ویرایش', 'تنظیمات', 17, 17023, 'businessUnit', 'deny', 2, NULL),
('businessUnit.delete', 'حذف', 'تنظیمات', 17, 17024, 'businessUnit', 'deny', 2, NULL),
('calendarSettings', 'تقویم‌ها و تعطیلات', 'تنظیمات', 17, 17040, NULL, 'deny', 2, 'تنظیمات › عمومی › تقویم‌ها'),
('calendarSettings.view', 'مشاهده', 'تنظیمات', 17, 17041, 'calendarSettings', 'deny', 2, NULL),
('calendarSettings.edit', 'ویرایش', 'تنظیمات', 17, 17042, 'calendarSettings', 'deny', 2, NULL),
('user', 'کاربر', 'تنظیمات', 17, 17060, NULL, 'deny', 2, 'تنظیمات › کاربرها'),
('user.view', 'مشاهده', 'تنظیمات', 17, 17061, 'user', 'deny', 2, NULL),
('user.create', 'ثبت', 'تنظیمات', 17, 17062, 'user', 'deny', 2, NULL),
('user.edit', 'ویرایش', 'تنظیمات', 17, 17063, 'user', 'deny', 2, NULL),
('user.delete', 'حذف', 'تنظیمات', 17, 17064, 'user', 'deny', 2, NULL),
('user.status', 'فعال و غیرفعال کردن', 'تنظیمات', 17, 17065, 'user', 'deny', 2, NULL),
('role', 'نقش و دسترسی', 'تنظیمات', 17, 17080, NULL, 'deny', 2, 'تنظیمات › نقش‌ها'),
('role.view', 'مشاهده', 'تنظیمات', 17, 17081, 'role', 'deny', 2, NULL),
('role.create', 'ثبت', 'تنظیمات', 17, 17082, 'role', 'deny', 2, NULL),
('role.edit', 'ویرایش', 'تنظیمات', 17, 17083, 'role', 'deny', 2, NULL),
('role.delete', 'حذف', 'تنظیمات', 17, 17084, 'role', 'deny', 2, NULL),
('role.permissions', 'تنظیم دسترسی نقش‌ها', 'تنظیمات', 17, 17085, 'role', 'deny', 2, NULL),
('role.preview', 'مشاهدهٔ نرم‌افزار به‌جای یک کاربر', 'تنظیمات', 17, 17086, 'role', 'deny', 2, NULL),
('audit', 'تاریخچهٔ تغییرات', 'تنظیمات', 17, 17100, NULL, 'deny', 2, 'تنظیمات › تاریخچه؛ «سوابق» هر سند'),
('audit.view', 'مشاهده', 'تنظیمات', 17, 17101, 'audit', 'deny', 2, NULL),
('system', 'منوها، جدول‌ها و تست سرعت', 'تنظیمات', 17, 17120, NULL, 'deny', 2, 'تنظیمات › سیستم (دیتابیس فقط مدیر سیستم)'),
('system.view', 'مشاهده', 'تنظیمات', 17, 17121, 'system', 'deny', 2, NULL),
('system.edit', 'ویرایش', 'تنظیمات', 17, 17122, 'system', 'deny', 2, NULL);

-- @allow-update (کلیدهای ویجت داشبورد که از قبل بودند جزو ساختار تازه می‌شوند؛ و اصلاح عنوان خراب «تأیید و قفل اسناد»)
UPDATE app_permissions SET scheme=2, parent_key='dash', grp='داشبورد', grp_order=1 WHERE perm_key IN ('dash.okr', 'dash.meetList', 'dash.kpiMgmt', 'dash.kpiMkt', 'dash.funnel', 'dash.channels', 'dash.kpiSales', 'dash.trend', 'dash.productShare', 'dash.topProducts', 'dash.sellers', 'dash.saleList', 'dash.kpiHr', 'dash.finCash', 'dash.finBudget', 'dash.finUpcoming');
UPDATE app_permissions SET label='تأیید و قفل اسناد (و باز کردن قفل)' WHERE perm_key='finance__lock';

-- تیک‌های هر نقش از روی دسترسی فعلی (مدیر سیستم همه را دارد و ردیف نمی‌خواهد)
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'dash.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='myMeetingActions' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'task.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='myMeetingActions' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'task.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin__subs' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'task.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin__viewall' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'task.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin__add' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='myMeetingActions__add' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetings__addaction' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='okr__addaction' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'task.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'task.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'task.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='myMeetingActions' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'task.status', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin__status' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='myMeetingActions__status' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetings__status' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'task.report', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin__report' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='myMeetingActions__report' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetings__report' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'task.assign', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin__viewall' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin__edit' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'meeting.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'meeting.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetings__add' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'meeting.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetings__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'meeting.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetings__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'meeting.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'meeting.pdf', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'objective.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='okr' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'objective.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='okr__addobj' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='okr__addkr' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'objective.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='okr__editobj' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='okr__editkr' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'objective.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='okr__deleteobj' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='okr__deletekr' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'process.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'process.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__add' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__addstep' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'process.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'process.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'protocol.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'protocol.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__protocol' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'protocol.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__protocol' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'protocol.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__protocol' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'protocol.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'form.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activityForms' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'form.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__protocol' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activityForms' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'form.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__protocol' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activityForms' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'form.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__protocol' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activityForms' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'checklist.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'checklist.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__protocol' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'checklist.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__protocol' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'checklist.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__protocol' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'run.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'run.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'run.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'run.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'run.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'run.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__rundelete' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'run.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'run.refer', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__refer' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'lead.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@person.lead' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'lead.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@person.lead' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'lead.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@person.lead' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'lead.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__add' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'lead.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'lead.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'lead.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@person.lead' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'lead.import', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__add' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'lead.merge', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'customer.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@person.customer' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'customer.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@person.customer' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'customer.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@person.customer' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'customer.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__add' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__add' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'customer.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'customer.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'customer.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@person.customer' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'customer.import', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__add' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'customer.merge', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'supplier.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@person.supplier' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'supplier.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@person.supplier' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'supplier.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@person.supplier' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'supplier.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__add' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'supplier.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__edit' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'supplier.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'supplier.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@person.supplier' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'supplier.import', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__add' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'supplier.merge', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'opportunity.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'opportunity.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'opportunity.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'opportunity.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__leads' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'opportunity.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__leads' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'opportunity.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__leads' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'opportunity.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'crmAction.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'crmAction.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'crmAction.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'crmAction.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__leads' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'crmAction.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__leads' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'crmAction.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__leads' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'crmAction.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'note.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'note.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'note.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'note.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__leads' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'note.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__leads' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'note.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__leads' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'survey.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='surveys' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'survey.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='surveys' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'survey.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='surveys' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'survey.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='surveys' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'survey.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='surveys' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'survey.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__rundelete' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'survey.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='surveys' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'campaign.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'campaign.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='campaigns' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'campaign.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'campaign.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__rundelete' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'ad.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'ad.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='ads__add' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers__addad' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'ad.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='ads__edit' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers__editad' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'ad.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='ads__delete' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers__deletead' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'ad.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers__addownload' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'ad.import', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers__adupload' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'channel.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='mktChannelsAdmin' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'channel.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers__channelmgmt' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='mktChannelsAdmin' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'channel.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers__channelmgmt' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='mktChannelsAdmin' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'channel.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers__channelmgmt' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='mktChannelsAdmin' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'channel.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers__chdownload' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'channel.import', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers__chupload' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'channel.stats', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers__channelstats' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers__chupload' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'brand.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='brandingSegmentation' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'brand.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='brandingSegmentation' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'mktSettings.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='adTypesSettings' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'mktSettings.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='adTypesSettings' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'siteChat.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='site' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='site__chat' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'siteChat.reply', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='site__chat' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'siteChat.lead', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='site__chat' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'siteForm.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='site' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'siteForm.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='site' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'siteSettings.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='site' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'siteSettings.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='site__settings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'smsMessage.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sms' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sms__send' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'smsMessage.send', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sms__send' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'smsMessage.birthday', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sms__send' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'smsSettings.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sms__settings' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='settingsCompany' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'smsSettings.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sms__settings' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='settingsCompany' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'proforma.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@sale.proforma' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'proforma.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@sale.proforma' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'proforma.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@sale.proforma' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'proforma.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__add' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'proforma.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'proforma.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'proforma.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'proforma.pdf', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'proforma.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'proforma.convert', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__add' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleInvoice.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@sale.sales' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleInvoice.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@sale.sales' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleInvoice.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@sale.sales' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleInvoice.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__add' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='persons__purchase' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleInvoice.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleInvoice.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleInvoice.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleInvoice.pdf', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleInvoice.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleReturn.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@sale.returns' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleReturn.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@sale.returns' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleReturn.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@sale.returns' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleReturn.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__add' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleReturn.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleReturn.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleReturn.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleReturn.pdf', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'saleReturn.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'invoiceTemplate.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'invoiceTemplate.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__invoicetpl' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='settingsCompany' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'warranty.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'warranty.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__warranty' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'warranty.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__warranty' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'warranty.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__warranty' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceForm.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='services' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceForm.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='services' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceForm.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='services' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceForm.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='services' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceForm.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='services' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceForm.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__rundelete' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceForm.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='services' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceInvoice.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@svc.invoices' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceInvoice.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@svc.invoices' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceInvoice.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@svc.invoices' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceInvoice.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__add' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceInvoice.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceInvoice.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceInvoice.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceInvoice.pdf', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serviceInvoice.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseInvoice.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@product.purchases' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseInvoice.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@product.purchases' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseInvoice.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@product.purchases' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseInvoice.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseInvoice.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseInvoice.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseInvoice.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseInvoice.pdf', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseInvoice.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseReturn.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@product.returns' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseReturn.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@product.returns' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseReturn.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@product.returns' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseReturn.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseReturn.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseReturn.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseReturn.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseReturn.pdf', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchaseReturn.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchasePlan.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@product.plan' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'purchasePlan.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockIn.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockIn.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockIn.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockIn.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockIn.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockIn.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockIn.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockIn.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOut.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOut.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOut.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOut.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__add' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOut.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOut.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOut.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOut.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOpening.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOpening.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOpening.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOpening.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOpening.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__cost' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOpening.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOpening.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockOpening.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockCount.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockCount.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockCount.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockCount.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockCount.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockCount.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockCount.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockCount.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockTransfer.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockTransfer.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockTransfer.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@goods.docs' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockTransfer.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__transfer' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockTransfer.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__transfer' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockTransfer.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__transfer' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stockTransfer.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stock.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'stock.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'warehouse.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'warehouse.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'warehouse.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'warehouse.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'asset.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__assets' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'asset.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__assets' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'asset.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__assets' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'asset.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__assets' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'asset.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__assets' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'asset.valuation', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__assets' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'product.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'product.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products__add' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales__add' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'product.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'product.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products__delete' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'product.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'product.import', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products__add' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'product.price', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'product.cost', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__cost' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'productCategory.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'productCategory.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products__add' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'productCategory.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'productCategory.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serial.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serial.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'serial.import', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing__adjust' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'receipt.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@finance.receipts' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'receipt.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@finance.receipts' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'receipt.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@finance.receipts' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'receipt.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'receipt.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'receipt.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'receipt.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'receipt.pdf', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'receipt.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'payment.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@finance.payments' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'payment.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@finance.payments' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'payment.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@finance.payments' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'payment.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'payment.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'payment.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'payment.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'payment.pdf', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'payment.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'payment.overbudget', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__overbudget' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'transfer.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@finance.transfers' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'transfer.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@finance.transfers' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'transfer.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@finance.transfers' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'transfer.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'transfer.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'transfer.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'transfer.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'cheque.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@finance.cheques' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'cheque.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@finance.cheques' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'cheque.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@finance.cheques' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'cheque.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'cheque.status', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__record' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'finAccount.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@finance.accounts' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'finAccount.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__settings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'finAccount.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__settings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'finAccount.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__settings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'finCategory.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'finCategory.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__settings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'finCategory.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__settings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'finCategory.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__settings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'budget.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@finance.budget' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'budget.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__budget' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'finScope.allUnits', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__allunits' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'finScope.others', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__edit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'journal.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__allunits' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@acct.journal' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'journal.team', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__allunits' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@acct.journal' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'journal.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__allunits' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@acct.journal' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'journal.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__settings' AND p.allowed=1) AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__allunits' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'journal.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__settings' AND p.allowed=1) AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__allunits' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'journal.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__settings' AND p.allowed=1) AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__allunits' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'journal.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__allunits' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'journal.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__allunits' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'coa.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@acct.coa' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'coa.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__settings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'approval.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__settings' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__lock' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'approval.reconcile', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__settings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'approval.lock', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__lock' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'payroll.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'payroll.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'payroll.print', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'payroll.approve', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'finSettings.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__settings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'finSettings.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__settings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'attendance.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'attendance.team', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'attendance.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__approve' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'attendance.create', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'attendance.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'attendance.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'attendance.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'attendance.import', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'shift.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'shift.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'shift.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'shift.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'leave.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'leave.team', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'leave.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__approve' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'leave.create', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'leave.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'leave.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'leave.approve', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'advance.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'advance.team', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'advance.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__approve' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'advance.create', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'advance.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'advance.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'advance.approve', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'bonus.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'bonus.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'bonus.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'bonus.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'bonus.approve', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'employee.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'employee.team', 1 FROM roles r WHERE r.id<>'admin' AND ((1=1));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'employee.all', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__approve' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'employee.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'employee.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'employee.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'position.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'position.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'position.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'position.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'resume.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__resumes' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'resume.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__resumes' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'resume.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__resumes' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'resume.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__resumes' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'hrSettings.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'hrSettings.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__manage' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'ticket.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='feedbackAdmin' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'ticket.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='feedbackAdmin__status' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'ticket.status', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='feedbackAdmin__status' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.perf', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.perf' AND p.allowed=1))) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.perf' AND p.allowed=1))) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='okr' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.perf' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.crm', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.crm' AND p.allowed=1))) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.crm' AND p.allowed=1))) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='surveys' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.crm' AND p.allowed=1))) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='ads' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.crm' AND p.allowed=1))) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customerReports' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.crm' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.site', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='site' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.site' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.mkt', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.mkt' AND p.allowed=1))) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='ads' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.mkt' AND p.allowed=1))) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.mkt' AND p.allowed=1))) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customerReports' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.mkt' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.sales', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.sales' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.services', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.services' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.purchase', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.purchase' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.stock', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.stock' AND p.allowed=1))) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.stock' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.treasury', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__allunits' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.treasury' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.statements', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1) AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance__allunits' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.statements' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.hr', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1) AND (NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@tabs' AND p.allowed=1) OR EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='@reports.hr' AND p.allowed=1))));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.excel', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='okr' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='ads' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customerReports' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='surveys' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='site' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.pdf', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='meetingActionsAdmin' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activities' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='okr' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='marketingLab' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='ads' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customers' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='customerReports' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='surveys' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='sales' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='purchasing' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='products' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='finance' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='hr__payroll' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='site' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'company.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='settingsCompany' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'company.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='settingsCompany' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'businessUnit.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='businessUnits' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'businessUnit.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='businessUnits' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'businessUnit.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='businessUnits' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'businessUnit.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='businessUnits' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'calendarSettings.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='settingsCalendar' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'calendarSettings.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='settingsCalendar' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'user.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='users' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'user.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='users__adduser' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'user.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='users__edituser' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'user.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='users__deleteuser' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'user.status', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='users__userstatus' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'role.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='roles' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'role.create', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='users__addrole' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'role.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='users__editrole' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'role.delete', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='users__deleterole' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'role.permissions', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='users__permissions' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'role.preview', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='users__permissions' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'audit.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='activityAudit' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'system.view', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='menuSettings' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='tablesSettings' AND p.allowed=1)));
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'system.edit', 1 FROM roles r WHERE r.id<>'admin' AND ((EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='menuSettings' AND p.allowed=1)) OR (EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='tablesSettings' AND p.allowed=1)));
