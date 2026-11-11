# Generate: python3 tools/permissions/gen_migration.py tools/permissions public_html/database/migrations/<NNNN>_permissions.sql
# DENTIK permission catalog v2 — the single source for migration 0043 and the review page.
# Each entity: key, title, actions, specials, used_in, table, owner (scoped entities only), map {action: rule}.
# Standard actions: view (own items for scoped entities), team, all, create, edit, delete, print, pdf, excel, import.
# Rule DSL (old effective access): terms joined by '|', atoms joined by '&'; 'ALL' = every role.
#   atom 'key'      -> role has old key
#   atom '@d.t'     -> role has no per-tab rows, or has tab @d.t
#   atom '@d.t:cap' -> role has no per-tab rows, or has tab-cap @d.t:cap
STD = ['view', 'team', 'all', 'create', 'edit', 'delete', 'print', 'pdf', 'excel', 'import']
STD_L = {'view': 'مشاهده', 'team': 'تیم', 'all': 'همه', 'create': 'ثبت', 'edit': 'ویرایش', 'delete': 'حذف', 'print': 'چاپ', 'pdf': 'PDF', 'excel': 'خروجی اکسل', 'import': 'ورود از اکسل'}
STD_FULL = {'view': 'مشاهده', 'team': 'مشاهدهٔ تیم (خودش و زیرمجموعه)', 'all': 'مشاهدهٔ همه', 'create': 'ثبت', 'edit': 'ویرایش', 'delete': 'حذف', 'print': 'چاپ', 'pdf': 'خروجی PDF', 'excel': 'خروجی اکسل', 'import': 'ورود از اکسل'}
HRALL = 'hr__manage|hr__payroll|hr__approve'

def E(key, title, acts, used, table, mp, specials=(), owner=None):
    return dict(key=key, title=title, acts=acts.split(), specials=list(specials), used=used, table=table, map=mp, owner=owner)

def scoped(view, team=None, all_=None):
    return {'view': view, 'team': team or view, 'all': all_ or view}

M = [
 ('داشبورد', [
  E('dash', 'داشبورد', 'view', 'داشبورد', '—', {'view': 'myMeetingActions'},
    [('okr', 'ویجت پیشرفت اهداف'), ('meetList', 'ویجت جلسات اخیر'), ('kpiMgmt', 'ویجت شاخص‌های مدیریتی'), ('kpiMkt', 'ویجت شاخص‌های بازاریابی'),
     ('funnel', 'ویجت قیف فروش'), ('channels', 'ویجت کانال‌ها'), ('kpiSales', 'ویجت شاخص‌های فروش'), ('trend', 'ویجت روند فروش'),
     ('productShare', 'ویجت سهم محصولات'), ('topProducts', 'ویجت محصولات پرفروش'), ('sellers', 'ویجت فروشندگان'), ('saleList', 'ویجت آخرین فروش‌ها'),
     ('kpiHr', 'ویجت شاخص‌های منابع انسانی'), ('finCash', 'ویجت موجودی نقد'), ('finBudget', 'ویجت بودجه'), ('finUpcoming', 'ویجت سررسیدها')]),
 ]),
 ('کارها', [
  E('task', 'تسک', 'view team all create edit delete excel', 'کارها › تسک، تقویم؛ داشبورد؛ جلسه؛ هدف؛ پروفایل شخص', 'meeting_actions',
    dict(view='myMeetingActions|meetingActionsAdmin', team='meetingActionsAdmin__subs', all='meetingActionsAdmin__viewall',
         create='meetingActionsAdmin__add|myMeetingActions__add|meetings__addaction|okr__addaction', edit='meetingActionsAdmin__edit',
         delete='meetingActionsAdmin__delete', excel='myMeetingActions|meetingActionsAdmin',
         status='meetingActionsAdmin__status|myMeetingActions__status|meetings__status', report='meetingActionsAdmin__report|myMeetingActions__report|meetings__report',
         assign='meetingActionsAdmin__viewall|meetingActionsAdmin__edit|hr__manage'),
    [('status', 'تغییر وضعیت'), ('report', 'ثبت گزارش کار'), ('assign', 'ارجاع و واگذاری')], owner='مسئول، ثبت‌کننده یا ناظر تسک'),
  E('meeting', 'جلسه و صورت‌جلسه', 'view create edit delete print pdf', 'کارها › جلسه', 'meetings',
    dict(view='meetings', create='meetings__add', edit='meetings__edit', delete='meetings__delete', print='meetings', pdf='meetings')),
  E('objective', 'هدف و نتیجهٔ کلیدی', 'view create edit delete', 'کارها › هدف؛ داشبورد', 'okr_objectives, okr_key_results',
    dict(view='okr', create='okr__addobj|okr__addkr', edit='okr__editobj|okr__editkr', delete='okr__deleteobj|okr__deletekr')),
  E('process', 'فرایند (تعریف و مراحل)', 'view create edit delete', 'کارها › فرایند', 'activities',
    dict(view='activities', create='activities__add|activities__addstep', edit='activities__edit', delete='activities__delete')),
  E('protocol', 'دستورالعمل', 'view create edit delete print', 'کارها › فرایند › دستورالعمل؛ داخل هر مرحله', 'protocols',
    dict(view='activities|meetingActionsAdmin', create='activities__protocol', edit='activities__protocol', delete='activities__protocol', print='activities|meetingActionsAdmin')),
  E('form', 'فرم', 'view create edit delete', 'کارها › فرایند › فرم؛ فرم‌های همهٔ بخش‌ها', 'custom_forms, app_form_fields, form_links',
    dict(view='activities|activityForms', create='activities__protocol|activityForms', edit='activities__protocol|activityForms', delete='activities__protocol|activityForms')),
  E('checklist', 'چک‌لیست', 'view create edit delete', 'کارها › فرایند › چک‌لیست', 'checklists',
    dict(view='activities', create='activities__protocol', edit='activities__protocol', delete='activities__protocol')),
  E('run', 'اجرای فرایند', 'view team all create edit delete print', 'کارها › فرایند › اجرا', 'activity_logs',
    dict(**scoped('activities'), create='activities', edit='activities', delete='activities__rundelete|activities__delete', print='activities', refer='activities__refer'),
    [('refer', 'ارجاع مرحله به‌صورت تسک')], owner='شروع‌کننده یا مسئول یکی از مراحل'),
 ]),
 ('شخص', [
  E('lead', 'لید', 'view team all create edit delete excel import', 'شخص › لید', 'customers (نوع لید)',
    dict(**scoped('persons&@person.lead'), create='persons__add', edit='persons__edit', delete='persons__delete', excel='persons&@person.lead', **{'import': 'persons__add'}, merge='persons__edit', bulkDelete='persons__delete'),
    [('merge', 'ادغام تکراری‌ها'), ('bulkDelete', 'حذف گروهی')], owner='مسئول شخص'),
  E('customer', 'مشتری', 'view team all create edit delete excel import', 'شخص › مشتری؛ انتخاب مشتری در فاکتور و فرم‌ها', 'customers (نوع مشتری)',
    dict(**scoped('persons&@person.customer'), create='persons__add|sales__add', edit='persons__edit', delete='persons__delete', excel='persons&@person.customer', **{'import': 'persons__add'}, merge='persons__edit'),
    [('merge', 'ادغام تکراری‌ها')], owner='مسئول شخص'),
  E('supplier', 'تأمین‌کننده', 'view team all create edit delete excel import', 'شخص › تأمین‌کننده؛ انتخاب تأمین‌کننده در فاکتور خرید', 'customers (نوع تأمین‌کننده), supplier_profiles',
    dict(**scoped('persons&@person.supplier'), create='persons__add|purchasing__record', edit='persons__edit|purchasing__record', delete='persons__delete', excel='persons&@person.supplier', **{'import': 'persons__add'}, merge='persons__edit'),
    [('merge', 'ادغام تکراری‌ها')], owner='مسئول شخص'),
 ]),
 ('ارتباط مشتری', [
  E('opportunity', 'فرصت فروش', 'view team all create edit delete excel', 'ارتباط مشتری › فرصت؛ پروفایل شخص', 'mk_leads',
    dict(**scoped('marketingLab'), create='marketingLab__leads|marketingLab__manage', edit='marketingLab__leads|marketingLab__manage', delete='marketingLab__leads|marketingLab__manage', excel='marketingLab', bulkDelete='marketingLab__leads|marketingLab__manage'),
    [('bulkDelete', 'حذف گروهی')], owner='مسئول فرصت'),
  E('crmAction', 'اقدام (تماس، پیگیری، مراجعه، هپی کال)', 'view team all create edit delete excel', 'ارتباط مشتری › اقدام، هپی کال؛ داخل فرصت', 'mk_interactions',
    dict(**scoped('marketingLab'), create='marketingLab__leads|marketingLab__manage', edit='marketingLab__leads|marketingLab__manage', delete='marketingLab__leads|marketingLab__manage', excel='marketingLab', bulkDelete='marketingLab__leads|marketingLab__manage'),
    [('bulkDelete', 'حذف گروهی')], owner='مسئول اقدام'),
  E('note', 'یادداشت', 'view team all create edit delete', 'ارتباط مشتری › یادداشت؛ داخل فرصت و شخص', 'notes',
    dict(**scoped('marketingLab'), create='marketingLab__leads|marketingLab__manage', edit='marketingLab__leads|marketingLab__manage', delete='marketingLab__leads|marketingLab__manage', bulkDelete='marketingLab__leads|marketingLab__manage'),
    [('bulkDelete', 'حذف گروهی')], owner='نویسندهٔ یادداشت'),
  E('survey', 'نظرسنجی', 'view team all create edit delete excel', 'ارتباط مشتری › نظرسنجی؛ ستون و دکمهٔ نظرسنجی فاکتور', 'activity_logs (فرایند نظرسنجی)',
    dict(**scoped('surveys'), create='surveys', edit='surveys', delete='activities__rundelete|activities__delete', excel='surveys'), owner='ثبت‌کننده'),
 ]),
 ('بازاریابی', [
  E('campaign', 'کمپین', 'view create edit delete', 'بازاریابی › کمپین', 'activity_logs + mk_campaign_meta',
    dict(view='marketingLab', create='marketingLab__manage|campaigns', edit='marketingLab__manage', delete='marketingLab__manage|activities__rundelete|activities__delete')),
  E('ad', 'تبلیغ', 'view create edit delete excel import', 'بازاریابی › تبلیغات؛ داشبورد', 'mkt_ads, mk_ad_meta',
    dict(view='marketingLab', create='ads__add|customers__addad|marketingLab__manage', edit='ads__edit|customers__editad|marketingLab__manage',
         delete='ads__delete|customers__deletead', excel='customers__addownload|marketingLab', **{'import': 'customers__adupload|marketingLab__manage'})),
  E('channel', 'کانال بازاریابی', 'view create edit delete excel import', 'بازاریابی › کانال؛ تنظیمات › کانال‌ها', 'mkt_channels, channel_stats, mk_channel_meta',
    dict(view='marketingLab|mktChannelsAdmin', create='customers__channelmgmt|mktChannelsAdmin|marketingLab__manage', edit='customers__channelmgmt|mktChannelsAdmin|marketingLab__manage',
         delete='customers__channelmgmt|mktChannelsAdmin|marketingLab__manage', excel='customers__chdownload|marketingLab', **{'import': 'customers__chupload|marketingLab__manage'},
         stats='customers__channelstats|customers__chupload|marketingLab__manage'),
    [('stats', 'ثبت آمار کانال')]),
  E('brand', 'برندبوک و تقسیم‌بندی مشتری', 'view edit', 'بازاریابی › برندینگ', 'branding_*, customer_segments, segment_groups',
    dict(view='brandingSegmentation', edit='brandingSegmentation')),
  E('mktSettings', 'تنظیمات بازاریابی (روش تبلیغ، منبع آشنایی، دلایل از دست رفتن)', 'view edit', 'تنظیمات › ارتباط مشتری و بازاریابی؛ تنظیمات فرصت', 'ad_types, mk_settings',
    dict(view='adTypesSettings|marketingLab__manage', edit='adTypesSettings|marketingLab__manage')),
 ]),
 ('ارتباطات', [
  E('siteChat', 'گفتگوی آنلاین سایت', 'view delete', 'ارتباطات › سایت › گفتگوها', 'site_chats, site_chat_messages',
    dict(view='site|site__chat', reply='site__chat', lead='site__chat', delete='site__settings'), [('reply', 'پاسخ به گفتگو'), ('lead', 'تبدیل گفتگو به فرصت')]),
  E('siteForm', 'فرم‌های سایت', 'view excel delete', 'ارتباطات › سایت › فرم‌ها', 'site_forms', dict(view='site', excel='site', delete='site__settings')),
  E('siteSettings', 'تنظیمات و نصب سایت', 'view edit', 'ارتباطات › سایت › تنظیمات؛ تنظیمات › ارتباطات', 'app_settings', dict(view='site', edit='site__settings')),
  E('formBuilder', 'فرم‌ساز', 'view create edit delete', 'تنظیمات › ارتباط › فرم‌ساز', 'site_form_defs', dict(view='site', create='site__settings', edit='site__settings', delete='site__settings')),
  E('smsMessage', 'پیامک', 'view', 'ارتباطات › پیامک؛ پروفایل شخص', 'sms_log',
    dict(view='sms|sms__send', send='sms__send', birthday='sms__send|marketingLab__manage'), [('send', 'ارسال پیامک (گروهی و تکی)'), ('birthday', 'تبریک تولد (متن و ارسال)')]),
  E('smsSettings', 'تنظیمات پنل پیامک', 'view edit', 'ارتباطات › پیامک › تنظیمات؛ تنظیمات › ارتباطات', 'app_settings',
    dict(view='sms__settings|settingsCompany', edit='sms__settings|settingsCompany')),
 ]),
 ('فروش', [
  E('proforma', 'پیش‌فاکتور', 'view team all create edit delete print pdf excel', 'فروش › پیش‌فاکتور؛ پروفایل شخص', 'sales (پیش‌فاکتور)',
    dict(**scoped('sales&@sale.proforma'), create='sales__add', edit='sales__edit', delete='sales__delete', print='sales', pdf='sales', excel='sales', convert='sales__add'),
    [('convert', 'تبدیل به فاکتور فروش')], owner='فروشنده یا ثبت‌کننده'),
  E('saleInvoice', 'فاکتور فروش', 'view team all create edit delete print pdf excel', 'فروش › فاکتور فروش؛ پروفایل شخص؛ فرصت', 'sales, sale_items',
    dict(**scoped('sales&@sale.sales'), create='sales__add|persons__purchase', edit='sales__edit', delete='sales__delete', print='sales', pdf='sales', excel='sales'),
    owner='فروشنده یا ثبت‌کننده'),
  E('saleReturn', 'برگشت از فروش', 'view team all create edit delete print pdf excel', 'فروش › برگشت از فروش', 'sales (برگشت)',
    dict(**scoped('sales&@sale.returns'), create='sales__add', edit='sales__edit', delete='sales__delete', print='sales', pdf='sales', excel='sales'), owner='فروشنده یا ثبت‌کننده'),
  E('invoiceTemplate', 'قالب و تنظیمات چاپ فاکتور', 'view edit', 'پنجرهٔ چاپ همهٔ فاکتورها', 'table_settings, app_settings',
    dict(view='sales', edit='sales__invoicetpl|settingsCompany')),
  E('warranty', 'گارانتی', 'view create edit delete', 'خدمات › گارانتی؛ انتخاب گارانتی در ردیف فاکتور؛ چاپ فاکتور', 'warranties',
    dict(view='sales', create='sales__warranty', edit='sales__warranty', delete='sales__warranty')),
 ]),
 ('خدمات', [
  E('serviceForm', 'فرم خدمات', 'view team all create edit delete print', 'خدمات › فرم خدمات؛ پروفایل شخص', 'activity_logs (فرایند خدمات) — جدول اختصاصی در مرحلهٔ ۸',
    dict(**scoped('services'), create='services', edit='services', delete='activities__rundelete|activities__delete', print='services'), owner='ثبت‌کننده یا مسئول یکی از مراحل'),
  E('serviceInvoice', 'فاکتور خدمات', 'view team all create edit delete print pdf excel', 'خدمات › فاکتور خدمات؛ زیر فرم خدمات', 'sales (خدمات)',
    dict(**scoped('sales&@svc.invoices'), create='sales__add', edit='sales__edit', delete='sales__delete', print='sales', pdf='sales', excel='sales'), owner='فروشنده یا ثبت‌کننده'),
 ]),
 ('خرید', [
  E('purchaseInvoice', 'فاکتور خرید', 'view team all create edit delete print pdf excel', 'خرید › فاکتور خرید؛ پروفایل شخص', 'fin_purchases, fin_purchase_items',
    dict(**scoped('purchasing&@product.purchases'), create='purchasing__record', edit='purchasing__record', delete='purchasing__record', print='purchasing', pdf='purchasing', excel='purchasing'),
    owner='ثبت‌کننده'),
  E('purchaseReturn', 'برگشت از خرید', 'view team all create edit delete print pdf excel', 'خرید › برگشت از خرید', 'fin_purchases (برگشت)',
    dict(**scoped('purchasing&@product.returns'), create='purchasing__record', edit='purchasing__record', delete='purchasing__record', print='purchasing', pdf='purchasing', excel='purchasing'),
    owner='ثبت‌کننده'),
  E('purchasePlan', 'برنامهٔ خرید', 'view edit', 'خرید › برنامهٔ خرید', 'table_settings', dict(view='purchasing&@product.plan', edit='purchasing')),
 ]),
 ('انبار', [
  E('stockIn', 'سند ورود به انبار', 'view team all create edit delete print excel', 'انبار › سند انبار؛ ورود از فاکتور خرید', 'fin_stock_adjust (ورود)',
    dict(**scoped('purchasing&@goods.docs'), create='purchasing__adjust', edit='purchasing__adjust', delete='purchasing__adjust', print='purchasing', excel='purchasing'), owner='ثبت‌کننده'),
  E('stockOut', 'سند خروج از انبار (حواله)', 'view team all create edit delete print excel', 'انبار › سند انبار؛ حواله از فاکتور فروش و فرم خدمات', 'fin_stock_adjust (خروج)',
    dict(**scoped('purchasing&@goods.docs'), create='purchasing__adjust|sales__add', edit='purchasing__adjust', delete='purchasing__adjust', print='purchasing|sales', excel='purchasing'), owner='ثبت‌کننده'),
  E('stockOpening', 'موجودی اول دوره', 'view team all create edit delete print excel', 'انبار › سند انبار', 'fin_stock_adjust (اول دوره)',
    dict(**scoped('purchasing&@goods.docs'), create='purchasing__adjust', edit='purchasing__adjust|purchasing__cost', delete='purchasing__adjust', print='purchasing', excel='purchasing'), owner='ثبت‌کننده'),
  E('stockCount', 'انبارگردانی', 'view team all create edit delete print excel', 'انبار › سند انبار؛ گزارش مغایرت انبارگردانی', 'fin_stock_adjust (انبارگردانی)',
    dict(**scoped('purchasing&@goods.docs'), create='purchasing__adjust', edit='purchasing__adjust', delete='purchasing__adjust', print='purchasing', excel='purchasing'), owner='ثبت‌کننده'),
  E('stockTransfer', 'انتقال بین انبارها', 'view team all create edit delete print', 'انبار › سند انبار (انتقال)', 'fin_stock_adjust (انتقال)',
    dict(**scoped('purchasing&@goods.docs'), create='purchasing__transfer', edit='purchasing__transfer', delete='purchasing__transfer', print='purchasing'), owner='ثبت‌کننده'),
  E('stock', 'موجودی، گردش و کاردکس کالا', 'view excel', 'انبار › گردش کالا، کاردکس', '(محاسبه از اسناد)',
    dict(view='purchasing', excel='purchasing')),
  E('warehouse', 'تعریف انبار', 'view create edit delete', 'انبار › انبار؛ تنظیمات › انبار', 'warehouses',
    dict(view='purchasing', create='purchasing__adjust', edit='purchasing__adjust', delete='purchasing__adjust')),
  E('asset', 'اموال (دارایی ثابت)', 'view create edit delete excel', 'انبار › اموال', 'fin_assets, fin_asset_events',
    dict(view='purchasing__assets|purchasing&finance', create='purchasing__assets', edit='purchasing__assets', delete='purchasing__assets', excel='purchasing__assets|purchasing&finance', valuation='purchasing__assets'),
    [('valuation', 'کاهش ارزش، تجدید ارزیابی و واگذاری')]),
 ]),
 ('محصول', [
  E('product', 'کالا و خدمت', 'view create edit delete excel import', 'محصول › کالا، خدمات؛ انتخاب کالا در همهٔ فرم‌ها', 'products',
    dict(view='products', create='products__add|sales__add', edit='products__edit', delete='products__delete', excel='products', **{'import': 'products__add'}, price='products__edit', cost='purchasing__cost'),
    [('price', 'تغییر گروهی قیمت'), ('cost', 'مشاهدهٔ بهای تمام‌شده، ارزش موجودی و سود (در همهٔ صفحه‌ها و گزارش‌ها)')]),
  E('productCategory', 'دسته‌بندی کالا', 'view create edit delete', 'محصول › دسته‌بندی', 'product_categories',
    dict(view='products', create='products__add', edit='products__edit', delete='products__edit')),
  E('serial', 'سریال کالا', 'view excel import', 'محصول › سریال؛ ستون سریال در فاکتور و سند انبار', 'product_serials, product_serial_moves',
    dict(view='products|purchasing|sales', excel='products|purchasing__adjust', **{'import': 'products|purchasing__adjust'})),
 ]),
 ('مالی', [
  E('receipt', 'دریافت', 'view team all create edit delete print pdf excel', 'مالی › دریافت؛ زیر فاکتور فروش و فرم خدمات؛ پروفایل شخص', 'fin_transactions (دریافت)',
    dict(**scoped('finance&@finance.receipts'), create='finance__record', edit='finance__record', delete='finance__record', print='finance', pdf='finance', excel='finance'), owner='ثبت‌کننده'),
  E('payment', 'پرداخت', 'view team all create edit delete print pdf excel', 'مالی › پرداخت؛ زیر فاکتور خرید؛ پروفایل شخص', 'fin_transactions (پرداخت)',
    dict(**scoped('finance&@finance.payments'), create='finance__record', edit='finance__record', delete='finance__record', print='finance', pdf='finance', excel='finance', overbudget='finance__overbudget'),
    [('overbudget', 'پرداخت بیش از بودجه در سرفصل کنترلی')], owner='ثبت‌کننده'),
  E('transfer', 'انتقال وجه بین حساب‌ها', 'view team all create edit delete print', 'مالی › انتقال', 'fin_transactions (انتقال)',
    dict(**scoped('finance&@finance.transfers'), create='finance__record', edit='finance__record', delete='finance__record', print='finance'), owner='ثبت‌کننده'),
  E('cheque', 'چک', 'view team all excel', 'مالی › چک', 'fin_transactions (چک)',
    dict(**scoped('finance&@finance.cheques'), excel='finance', status='finance__record'), [('status', 'تغییر وضعیت چک (پاس، برگشت، خرج)')], owner='ثبت‌کننده'),
  E('finAccount', 'حساب بانک و صندوق', 'view create edit delete', 'مالی › حساب', 'fin_accounts',
    dict(view='finance&@finance.accounts', create='finance__settings', edit='finance__settings', delete='finance__settings')),
  E('finCategory', 'سرفصل دریافت و پرداخت', 'view create edit delete', 'مالی › حساب؛ حسابداری › درخت حساب', 'fin_categories',
    dict(view='finance', create='finance__settings', edit='finance__settings', delete='finance__settings')),
  E('petty', 'تنخواه', 'view all create edit delete', 'مالی › تنخواه', 'fin_accounts (نوع تنخواه)، fin_transactions',
    dict(view='finance&@finance.accounts', all='finance__settings', create='finance__record', edit='finance__record', delete='finance__record', approve='finance__approve'),
    [('approve', 'تأیید / عدم تأیید')]),
  E('budget', 'بودجه', 'view edit', 'مالی › بودجه', 'fin_budgets', dict(view='finance&@finance.budget', edit='finance__budget')),
  E('finScope', 'دامنهٔ مالی', '', 'همهٔ صفحه‌های مالی و حسابداری', '—',
    dict(allUnits='finance__allunits', others='finance__edit'), [('allUnits', 'همهٔ واحدها (بدون آن فقط حساب‌ها و بودجهٔ واحد خود)'), ('others', 'ویرایش و حذف اسناد مالی دیگران')]),
 ]),
 ('حسابداری', [
  E('journal', 'سند حسابداری دستی', 'view team all create edit delete print excel', 'حسابداری › سند حسابداری', 'fin_journals, fin_journal_lines',
    dict(**scoped('finance&finance__allunits&@acct.journal'), create='finance__settings&finance__allunits', edit='finance__settings&finance__allunits', delete='finance__settings&finance__allunits',
         print='finance&finance__allunits', excel='finance&finance__allunits'), owner='ثبت‌کننده'),
  E('coa', 'درخت حساب‌ها', 'view edit', 'حسابداری › درخت حساب', 'fin_coa', dict(view='finance&@acct.coa', edit='finance__settings')),
  E('approval', 'تأیید و قفل اسناد', 'view', 'حسابداری › تأیید اسناد', 'locked_at در همهٔ اسناد',
    dict(view='finance__settings|finance__lock', reconcile='finance__settings', lock='finance__lock'), [('reconcile', 'تطبیق بانکی'), ('lock', 'قفل و باز کردن قفل اسناد')]),
  E('payroll', 'حقوق و دستمزد', 'view edit print', 'حسابداری › حقوق؛ فیش حقوقی؛ هزینهٔ نیرو در گزارش‌ها', 'hr_payroll',
    dict(view='hr__payroll', edit='hr__payroll', print='hr__payroll', approve='hr__payroll'), [('approve', 'تأیید حقوق ماه')]),
  E('finSettings', 'تنظیمات مالی (سال مالی، مالیات، تاریخ قفل، روش بها)', 'view edit', 'تنظیمات › حسابداری', 'fin_settings, app_settings',
    dict(view='finance__settings', edit='finance__settings')),
 ]),
 ('منابع انسانی', [
  E('attendance', 'حضور و غیاب', 'view team all create edit delete excel import', 'منابع انسانی › حضور و غیاب', 'hr_attendance',
    dict(view='hr', team='ALL', all=HRALL, create='ALL', edit='ALL', delete='ALL', excel='hr', **{'import': 'hr__manage'}), owner='خود کارمند'),
  E('shift', 'شیفت و تقویم کاری', 'view create edit delete', 'منابع انسانی › شیفت', 'hr_shifts, hr_shift_days, hr_emp_week, hr_holidays',
    dict(view='hr', create='hr__manage', edit='hr__manage', delete='hr__manage')),
  E('leave', 'مرخصی', 'view team all create edit delete', 'منابع انسانی › مرخصی؛ کارتابل تأیید', 'hr_leaves',
    dict(view='hr', team='ALL', all=HRALL, create='ALL', edit='ALL', delete='ALL', approve='ALL'), [('approve', 'تأیید و رد')], owner='خود کارمند'),
  E('advance', 'مساعده', 'view team all create edit delete', 'منابع انسانی › مساعده؛ کارتابل تأیید', 'hr_advances',
    dict(view='hr', team='ALL', all=HRALL, create='ALL', edit='ALL', delete='ALL', approve='ALL'), [('approve', 'تأیید و رد')], owner='خود کارمند'),
  E('bonus', 'پاداش', 'view create edit delete', 'منابع انسانی › پاداش', 'hr_bonus, hr_bonus_periods',
    dict(view='hr__payroll', create='hr__payroll', edit='hr__payroll', delete='hr__payroll', approve='hr__payroll'), [('approve', 'تأیید دوره')]),
  E('employee', 'کارمند', 'view team all create edit delete', 'منابع انسانی › کارمند؛ شخص › کارمند', 'hr_employees',
    dict(view='hr', team='ALL', all=HRALL, create='hr__manage', edit='hr__manage', delete='hr__manage'), owner='خود کارمند'),
  E('position', 'سمت و چارت سازمانی', 'view create edit delete', 'منابع انسانی › سمت، چارت', 'hr_positions',
    dict(view='hr', create='hr__manage', edit='hr__manage', delete='hr__manage')),
  E('resume', 'بانک رزومه', 'view create edit delete', 'منابع انسانی › بانک رزومه؛ فرایند ارزیابی داوطلب', 'hr_resumes',
    dict(view='hr__resumes|hr__manage', create='hr__resumes|hr__manage', edit='hr__resumes|hr__manage', delete='hr__resumes|hr__manage')),
  E('hrSettings', 'تنظیمات منابع انسانی', 'view edit', 'منابع انسانی › تنظیمات؛ تنظیمات › منابع انسانی', 'hr_settings',
    dict(view='hr__manage', edit='hr__manage')),
 ]),
 ('تیکت', [
  E('ticket', 'تیکت (همهٔ تیکت‌ها)', 'view delete', 'تیکت — ثبت تیکت و دیدن تیکت‌های خود همیشه آزاد است', 'feedback',
    dict(view='feedbackAdmin', delete='feedbackAdmin__status', status='feedbackAdmin__status'), [('status', 'تغییر وضعیت و پاسخ')]),
 ]),
 ('گزارش', [
  E('report', 'گزارش‌ها', 'excel pdf', 'گزارش', '—',
    dict(perf='meetingActionsAdmin&@reports.perf|activities&@reports.perf|okr&@reports.perf', crm='marketingLab&@reports.crm|sales&@reports.crm|surveys&@reports.crm|ads&@reports.crm|customerReports&@reports.crm', site='site&@reports.site', mkt='marketingLab&@reports.mkt|ads&@reports.mkt|customers&@reports.mkt|customerReports&@reports.mkt',
         sales='sales&@reports.sales', services='sales&@reports.services', purchase='purchasing&@reports.purchase', stock='purchasing&@reports.stock|sales&@reports.stock',
         treasury='finance&finance__allunits&@reports.treasury', statements='finance&finance__allunits&@reports.statements', hr='hr__payroll&@reports.hr',
         excel='meetingActionsAdmin|activities|okr|marketingLab|ads|customers|customerReports|surveys|sales|purchasing|products|finance|hr__payroll|site', pdf='meetingActionsAdmin|activities|okr|marketingLab|ads|customers|customerReports|surveys|sales|purchasing|products|finance|hr__payroll|site'),
    [('perf', 'گزارش کارها'), ('crm', 'گزارش ارتباط مشتری'), ('site', 'گزارش ارتباطات'), ('mkt', 'گزارش بازاریابی'), ('sales', 'گزارش فروش'),
     ('services', 'گزارش خدمات'), ('purchase', 'گزارش خرید'), ('stock', 'گزارش انبار'), ('treasury', 'گزارش مالی'), ('statements', 'گزارش حسابداری'), ('hr', 'گزارش منابع انسانی')]),
  E('repPerf', 'گزارش‌های کارها', '', 'گزارش › کارها', '—', dict(dash='report.perf', tasks='report.perf', onTime='report.perf', okr='report.perf', runs='report.perf', bottleneck='report.perf'), [('dash', 'داشبورد'), ('tasks', 'وضعیت تسک‌ها'), ('onTime', 'تسک‌های به‌موقع'), ('okr', 'پیشرفت اهداف'), ('runs', 'اجرای فرایندها'), ('bottleneck', 'گلوگاه فرایندها')]),
  E('repPerson', 'گزارش‌های شخص', '', 'گزارش › شخص', '—', dict(newRepeat='report.person', rfm='report.person', clv='report.person', cohort='report.person'), [('newRepeat', 'مشتری جدید و تکراری'), ('rfm', 'ارزش مشتریان (RFM)'), ('clv', 'ارزش طول عمر مشتری'), ('cohort', 'ماندگاری مشتری (کوهورت)')]),
  E('repCrm', 'گزارش‌های ارتباط مشتری', '', 'گزارش › ارتباط مشتری', '—', dict(funnel='report.crm', forecast='report.crm', stageConv='report.crm', lost='report.crm', speed='report.crm', surveys='report.crm', nps='report.crm'), [('funnel', 'قیف فروش'), ('forecast', 'پیش‌بینی فروش'), ('stageConv', 'نرخ تبدیل مراحل'), ('lost', 'دلایل از دست رفتن فرصت'), ('speed', 'سرعت پیگیری لید'), ('surveys', 'نتایج نظرسنجی'), ('nps', 'روند رضایت (NPS)')]),
  E('repMkt', 'گزارش‌های بازاریابی', '', 'گزارش › بازاریابی', '—', dict(mkDash='report.mkt', mkOverall='report.mkt', mkCampaigns='report.mkt', mkAds='report.mkt', mkChannels='report.mkt', mkCostCat='report.mkt'), [('mkDash', 'داشبورد'), ('mkOverall', 'گزارش جامع بازاریابی'), ('mkCampaigns', 'بازده کمپین‌ها'), ('mkAds', 'بازده تبلیغات'), ('mkChannels', 'مشتری به تفکیک کانال جذب'), ('mkCostCat', 'هزینه به تفکیک دسته')]),
  E('repSite', 'گزارش‌های ارتباطات', '', 'گزارش › ارتباطات', '—', dict(site='report.site', chat='report.site', siteLeads='report.site'), [('site', 'بازدید و فرم‌های سایت'), ('chat', 'عملکرد گفتگوی آنلاین'), ('siteLeads', 'فرصت‌ها و فروش سایت')]),
  E('repSales', 'گزارش‌های فروش', '', 'گزارش › فروش', '—', dict(dash='report.sales', byProduct='report.sales', byExpert='report.sales', byCustomer='report.sales', byInvoice='report.sales', discounts='report.sales'), [('dash', 'داشبورد'), ('byProduct', 'به تفکیک کالا'), ('byExpert', 'به تفکیک کارشناس'), ('byCustomer', 'به تفکیک مشتری'), ('byInvoice', 'به تفکیک فاکتور'), ('discounts', 'تخفیف‌ها')]),
  E('repServices', 'گزارش‌های خدمات', '', 'گزارش › خدمات', '—', dict(dash='report.services', byProduct='report.services', byExpert='report.services', byCustomer='report.services', byInvoice='report.services', stageChart='report.services'), [('dash', 'داشبورد'), ('byProduct', 'به تفکیک خدمت'), ('byExpert', 'به تفکیک کارشناس'), ('byCustomer', 'به تفکیک مشتری'), ('byInvoice', 'به تفکیک فاکتور'), ('stageChart', 'فرم‌ها به تفکیک مرحله (نمودار)')]),
  E('repPurchase', 'گزارش‌های خرید', '', 'گزارش › خرید', '—', dict(dash='report.purchase', purProduct='report.purchase', purSupplier='report.purchase', purInvoice='report.purchase', purPrice='report.purchase'), [('dash', 'داشبورد'), ('purProduct', 'به تفکیک کالا'), ('purSupplier', 'به تفکیک تأمین‌کننده'), ('purInvoice', 'به تفکیک فاکتور'), ('purPrice', 'روند قیمت خرید')]),
  E('repStock', 'گزارش‌های انبار', '', 'گزارش › انبار', '—', dict(dash='report.stock', stockAt='report.stock', stockValue='report.stock', stock='report.stock', dio='report.stock', reorder='report.stock', dead='report.stock', countDiff='report.stock', stockWh='report.stock'), [('dash', 'داشبورد'), ('stockAt', 'موجودی تعدادی'), ('stockValue', 'موجودی مبلغی'), ('stock', 'گردش کالا'), ('dio', 'سرعت گردش کالا'), ('reorder', 'نقطهٔ سفارش کالا'), ('dead', 'کالای راکد'), ('countDiff', 'مغایرت انبارگردانی'), ('stockWh', 'موجودی به تفکیک انبار')]),
  E('repProduct', 'گزارش‌های محصول', '', 'گزارش › محصول', '—', dict(dash='report.product', profit='report.product', marginCat='report.product', svcProfit='report.product', abc='report.product'), [('dash', 'داشبورد'), ('profit', 'سود به تفکیک کالا'), ('marginCat', 'سود به تفکیک دسته'), ('svcProfit', 'سود خدمات'), ('abc', 'تحلیل ABC کالا')]),
  E('repTreasury', 'گزارش‌های مالی', '', 'گزارش › مالی', '—', dict(dash='report.treasury', debtors='report.treasury', cash='report.treasury', expenses='report.treasury', costCenters='report.treasury', units='report.treasury', wcTurn='report.treasury', pettyRep='report.treasury', budget='report.treasury', forecast='report.treasury'), [('dash', 'داشبورد'), ('debtors', 'گردش اشخاص'), ('cash', 'گردش حساب'), ('expenses', 'گردش هزینه'), ('costCenters', 'گردش مرکز هزینه'), ('units', 'گردش واحد'), ('wcTurn', 'گردش سرمایه'), ('pettyRep', 'گردش تنخواه'), ('budget', 'گردش بودجه'), ('forecast', 'پیش‌بینی نقدینگی')]),
  E('repStatements', 'گزارش‌های حسابداری', '', 'گزارش › حسابداری', '—', dict(dash='report.statements', pl='report.statements', balance='report.statements', trial='report.statements', journal='report.statements', accReview='report.statements', cashStmt='report.statements', ratios='report.statements', breakEven='report.statements', vat='report.statements', incomeTax='report.statements'), [('dash', 'داشبورد'), ('pl', 'سود و زیان'), ('balance', 'ترازنامه'), ('trial', 'تراز آزمایشی'), ('journal', 'دفتر روزنامه'), ('accReview', 'مرور حساب'), ('cashStmt', 'جریان وجوه نقد'), ('ratios', 'نسبت مالی'), ('breakEven', 'سر به سر'), ('vat', 'ارزش افزوده'), ('incomeTax', 'مالیات بر عملکرد')]),
  E('repHr', 'گزارش‌های منابع انسانی', '', 'گزارش › منابع انسانی', '—', dict(dash='report.hr', attendance='report.hr', absence='report.hr', leaves='report.hr', leaveBal='report.hr', payroll='report.hr', staffCost='report.hr', bonus='report.hr'), [('dash', 'داشبورد'), ('attendance', 'حضور و غیاب'), ('absence', 'غیبت و تأخیر'), ('leaves', 'مرخصی'), ('leaveBal', 'مانده مرخصی'), ('payroll', 'حقوق و دستمزد'), ('staffCost', 'هزینهٔ نیروی انسانی'), ('bonus', 'پاداش')]),
 ]),
 ('تنظیمات', [
  E('company', 'اطلاعات شرکت', 'view edit', 'تنظیمات › عمومی', 'app_settings', dict(view='settingsCompany', edit='settingsCompany')),
  E('businessUnit', 'واحدهای سازمان', 'view create edit delete', 'تنظیمات › عمومی › واحدها', 'business_units',
    dict(view='businessUnits', create='businessUnits', edit='businessUnits', delete='businessUnits')),
  E('calendarSettings', 'تقویم‌ها و تعطیلات', 'view edit', 'تنظیمات › عمومی › تقویم‌ها', '—', dict(view='settingsCalendar', edit='settingsCalendar')),
  E('user', 'کاربر', 'view create edit delete', 'تنظیمات › کاربرها', 'users',
    dict(view='users', create='users__adduser', edit='users__edituser', delete='users__deleteuser', status='users__userstatus'), [('status', 'فعال و غیرفعال کردن')]),
  E('role', 'نقش و دسترسی', 'view create edit delete', 'تنظیمات › نقش‌ها', 'roles, role_permissions',
    dict(view='roles', create='users__addrole', edit='users__editrole', delete='users__deleterole', permissions='users__permissions', preview='users__permissions'),
    [('permissions', 'تنظیم دسترسی نقش‌ها'), ('preview', 'مشاهدهٔ نرم‌افزار به‌جای یک کاربر')]),
  E('audit', 'تاریخچهٔ تغییرات', 'view', 'تنظیمات › تاریخچه؛ «سوابق» هر سند', 'activity_audit_log', dict(view='activityAudit')),
  E('system', 'منوها، جدول‌ها و تست سرعت', 'view edit', 'تنظیمات › سیستم (دیتابیس فقط مدیر سیستم)', 'table_settings',
    dict(view='menuSettings|tablesSettings', edit='menuSettings|tablesSettings')),
 ]),
]

# داشبورد: کلید هر ویجت همان کلید فعلی dash.<id> است
for _e in M[0][1][0]['specials']: M[0][1][0]['map'].setdefault(_e[0], 'dash.' + _e[0])

def all_keys():
    """(perm_key, label, module, module_order, sort, parent, note) rows for app_permissions."""
    rows = []
    for mi, (mt, ents) in enumerate(M):
        for ei, e in enumerate(ents):
            so = (mi + 1) * 1000 + ei * 20
            rows.append((e['key'], e['title'], mt, mi + 1, so, None, e['used']))
            j = 1
            for a in e['acts']:
                lab = STD_FULL[a] if not (a == 'view' and e['owner']) else 'مشاهدهٔ موارد خودش'
                rows.append((f"{e['key']}.{a}", lab, mt, mi + 1, so + j, e['key'], None)); j += 1
            for k, l in e['specials']:
                rows.append((f"{e['key']}.{k}", l, mt, mi + 1, so + j, e['key'], None)); j += 1
    return rows

def checks():
    for mt, ents in M:
        for e in ents:
            keys = set(e['acts']) | {k for k, _ in e['specials']}
            assert set(e['map']) == keys, (e['key'], set(e['map']) ^ keys)
            if e['owner']: assert {'team', 'all'} <= set(e['acts']), e['key']
            for k in keys: assert len(f"{e['key']}.{k}") <= 30, (e['key'], k)

if __name__ == '__main__':
    checks()
    r = all_keys()
    print(len([x for x in r if not x[5]]), 'entities,', len([x for x in r if x[5]]), 'ticks')
