-- Per-report permissions: every report section is a row in the permissions editor and every report (tab) inside it can be granted separately.
-- Existing access is kept: a role that had the section key (report.<section>) gets all reports of that section; the admin can then untick the ones to hide.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('repPerf', 'گزارش‌های کارها', 'گزارش', 16, 16100, NULL, 'deny', 2, 'هر گزارش این بخش جداگانه قابل دسترسی است'),
('repPerf.dash', 'داشبورد', 'گزارش', 16, 16101, 'repPerf', 'deny', 2, NULL),
('repPerf.tasks', 'وضعیت تسک‌ها', 'گزارش', 16, 16102, 'repPerf', 'deny', 2, NULL),
('repPerf.onTime', 'تسک‌های به‌موقع', 'گزارش', 16, 16103, 'repPerf', 'deny', 2, NULL),
('repPerf.okr', 'پیشرفت اهداف', 'گزارش', 16, 16104, 'repPerf', 'deny', 2, NULL),
('repPerf.runs', 'اجرای فرایندها', 'گزارش', 16, 16105, 'repPerf', 'deny', 2, NULL),
('repPerf.bottleneck', 'گلوگاه فرایندها', 'گزارش', 16, 16106, 'repPerf', 'deny', 2, NULL),
('repPerson', 'گزارش‌های شخص', 'گزارش', 16, 16150, NULL, 'deny', 2, 'هر گزارش این بخش جداگانه قابل دسترسی است'),
('repPerson.newRepeat', 'مشتری جدید و تکراری', 'گزارش', 16, 16151, 'repPerson', 'deny', 2, NULL),
('repPerson.rfm', 'ارزش مشتریان (RFM)', 'گزارش', 16, 16152, 'repPerson', 'deny', 2, NULL),
('repPerson.clv', 'ارزش طول عمر مشتری', 'گزارش', 16, 16153, 'repPerson', 'deny', 2, NULL),
('repPerson.cohort', 'ماندگاری مشتری (کوهورت)', 'گزارش', 16, 16154, 'repPerson', 'deny', 2, NULL),
('repCrm', 'گزارش‌های ارتباط مشتری', 'گزارش', 16, 16200, NULL, 'deny', 2, 'هر گزارش این بخش جداگانه قابل دسترسی است'),
('repCrm.funnel', 'قیف فروش', 'گزارش', 16, 16201, 'repCrm', 'deny', 2, NULL),
('repCrm.forecast', 'پیش‌بینی فروش', 'گزارش', 16, 16202, 'repCrm', 'deny', 2, NULL),
('repCrm.stageConv', 'نرخ تبدیل مراحل', 'گزارش', 16, 16203, 'repCrm', 'deny', 2, NULL),
('repCrm.lost', 'دلایل از دست رفتن فرصت', 'گزارش', 16, 16204, 'repCrm', 'deny', 2, NULL),
('repCrm.speed', 'سرعت پیگیری لید', 'گزارش', 16, 16205, 'repCrm', 'deny', 2, NULL),
('repCrm.surveys', 'نتایج نظرسنجی', 'گزارش', 16, 16206, 'repCrm', 'deny', 2, NULL),
('repCrm.nps', 'روند رضایت (NPS)', 'گزارش', 16, 16207, 'repCrm', 'deny', 2, NULL),
('repMkt', 'گزارش‌های بازاریابی', 'گزارش', 16, 16250, NULL, 'deny', 2, 'هر گزارش این بخش جداگانه قابل دسترسی است'),
('repMkt.mkDash', 'داشبورد', 'گزارش', 16, 16251, 'repMkt', 'deny', 2, NULL),
('repMkt.mkOverall', 'گزارش جامع بازاریابی', 'گزارش', 16, 16252, 'repMkt', 'deny', 2, NULL),
('repMkt.mkCampaigns', 'بازده کمپین‌ها', 'گزارش', 16, 16253, 'repMkt', 'deny', 2, NULL),
('repMkt.mkAds', 'بازده تبلیغات', 'گزارش', 16, 16254, 'repMkt', 'deny', 2, NULL),
('repMkt.mkChannels', 'مشتری به تفکیک کانال جذب', 'گزارش', 16, 16255, 'repMkt', 'deny', 2, NULL),
('repMkt.mkCostCat', 'هزینه به تفکیک دسته', 'گزارش', 16, 16256, 'repMkt', 'deny', 2, NULL),
('repSite', 'گزارش‌های ارتباطات', 'گزارش', 16, 16300, NULL, 'deny', 2, 'هر گزارش این بخش جداگانه قابل دسترسی است'),
('repSite.site', 'بازدید و فرم‌های سایت', 'گزارش', 16, 16301, 'repSite', 'deny', 2, NULL),
('repSite.chat', 'عملکرد گفتگوی آنلاین', 'گزارش', 16, 16302, 'repSite', 'deny', 2, NULL),
('repSite.siteLeads', 'فرصت‌ها و فروش سایت', 'گزارش', 16, 16303, 'repSite', 'deny', 2, NULL),
('repSales', 'گزارش‌های فروش', 'گزارش', 16, 16350, NULL, 'deny', 2, 'هر گزارش این بخش جداگانه قابل دسترسی است'),
('repSales.dash', 'داشبورد', 'گزارش', 16, 16351, 'repSales', 'deny', 2, NULL),
('repSales.byProduct', 'به تفکیک کالا', 'گزارش', 16, 16352, 'repSales', 'deny', 2, NULL),
('repSales.byExpert', 'به تفکیک کارشناس', 'گزارش', 16, 16353, 'repSales', 'deny', 2, NULL),
('repSales.byCustomer', 'به تفکیک مشتری', 'گزارش', 16, 16354, 'repSales', 'deny', 2, NULL),
('repSales.byInvoice', 'به تفکیک فاکتور', 'گزارش', 16, 16355, 'repSales', 'deny', 2, NULL),
('repSales.discounts', 'تخفیف‌ها', 'گزارش', 16, 16356, 'repSales', 'deny', 2, NULL),
('repServices', 'گزارش‌های خدمات', 'گزارش', 16, 16400, NULL, 'deny', 2, 'هر گزارش این بخش جداگانه قابل دسترسی است'),
('repServices.dash', 'داشبورد', 'گزارش', 16, 16401, 'repServices', 'deny', 2, NULL),
('repServices.byProduct', 'به تفکیک خدمت', 'گزارش', 16, 16402, 'repServices', 'deny', 2, NULL),
('repServices.byExpert', 'به تفکیک کارشناس', 'گزارش', 16, 16403, 'repServices', 'deny', 2, NULL),
('repServices.byCustomer', 'به تفکیک مشتری', 'گزارش', 16, 16404, 'repServices', 'deny', 2, NULL),
('repServices.byInvoice', 'به تفکیک فاکتور', 'گزارش', 16, 16405, 'repServices', 'deny', 2, NULL),
('repServices.stageChart', 'فرم‌ها به تفکیک مرحله (نمودار)', 'گزارش', 16, 16406, 'repServices', 'deny', 2, NULL),
('repPurchase', 'گزارش‌های خرید', 'گزارش', 16, 16450, NULL, 'deny', 2, 'هر گزارش این بخش جداگانه قابل دسترسی است'),
('repPurchase.dash', 'داشبورد', 'گزارش', 16, 16451, 'repPurchase', 'deny', 2, NULL),
('repPurchase.purProduct', 'به تفکیک کالا', 'گزارش', 16, 16452, 'repPurchase', 'deny', 2, NULL),
('repPurchase.purSupplier', 'به تفکیک تأمین‌کننده', 'گزارش', 16, 16453, 'repPurchase', 'deny', 2, NULL),
('repPurchase.purInvoice', 'به تفکیک فاکتور', 'گزارش', 16, 16454, 'repPurchase', 'deny', 2, NULL),
('repPurchase.purPrice', 'روند قیمت خرید', 'گزارش', 16, 16455, 'repPurchase', 'deny', 2, NULL),
('repStock', 'گزارش‌های انبار', 'گزارش', 16, 16500, NULL, 'deny', 2, 'هر گزارش این بخش جداگانه قابل دسترسی است'),
('repStock.dash', 'داشبورد', 'گزارش', 16, 16501, 'repStock', 'deny', 2, NULL),
('repStock.stockAt', 'موجودی تعدادی', 'گزارش', 16, 16502, 'repStock', 'deny', 2, NULL),
('repStock.stockValue', 'موجودی مبلغی', 'گزارش', 16, 16503, 'repStock', 'deny', 2, NULL),
('repStock.stock', 'گردش کالا', 'گزارش', 16, 16504, 'repStock', 'deny', 2, NULL),
('repStock.dio', 'سرعت گردش کالا', 'گزارش', 16, 16505, 'repStock', 'deny', 2, NULL),
('repStock.reorder', 'نقطهٔ سفارش کالا', 'گزارش', 16, 16506, 'repStock', 'deny', 2, NULL),
('repStock.dead', 'کالای راکد', 'گزارش', 16, 16507, 'repStock', 'deny', 2, NULL),
('repStock.countDiff', 'مغایرت انبارگردانی', 'گزارش', 16, 16508, 'repStock', 'deny', 2, NULL),
('repStock.stockWh', 'موجودی به تفکیک انبار', 'گزارش', 16, 16509, 'repStock', 'deny', 2, NULL),
('repProduct', 'گزارش‌های محصول', 'گزارش', 16, 16550, NULL, 'deny', 2, 'هر گزارش این بخش جداگانه قابل دسترسی است'),
('repProduct.dash', 'داشبورد', 'گزارش', 16, 16551, 'repProduct', 'deny', 2, NULL),
('repProduct.profit', 'سود به تفکیک کالا', 'گزارش', 16, 16552, 'repProduct', 'deny', 2, NULL),
('repProduct.marginCat', 'سود به تفکیک دسته', 'گزارش', 16, 16553, 'repProduct', 'deny', 2, NULL),
('repProduct.svcProfit', 'سود خدمات', 'گزارش', 16, 16554, 'repProduct', 'deny', 2, NULL),
('repProduct.abc', 'تحلیل ABC کالا', 'گزارش', 16, 16555, 'repProduct', 'deny', 2, NULL),
('repTreasury', 'گزارش‌های مالی', 'گزارش', 16, 16600, NULL, 'deny', 2, 'هر گزارش این بخش جداگانه قابل دسترسی است'),
('repTreasury.dash', 'داشبورد', 'گزارش', 16, 16601, 'repTreasury', 'deny', 2, NULL),
('repTreasury.debtors', 'گردش اشخاص', 'گزارش', 16, 16602, 'repTreasury', 'deny', 2, NULL),
('repTreasury.cash', 'گردش حساب', 'گزارش', 16, 16603, 'repTreasury', 'deny', 2, NULL),
('repTreasury.expenses', 'گردش هزینه', 'گزارش', 16, 16604, 'repTreasury', 'deny', 2, NULL),
('repTreasury.costCenters', 'گردش مرکز هزینه', 'گزارش', 16, 16605, 'repTreasury', 'deny', 2, NULL),
('repTreasury.units', 'گردش واحد', 'گزارش', 16, 16606, 'repTreasury', 'deny', 2, NULL),
('repTreasury.wcTurn', 'گردش سرمایه', 'گزارش', 16, 16607, 'repTreasury', 'deny', 2, NULL),
('repTreasury.pettyRep', 'گردش تنخواه', 'گزارش', 16, 16608, 'repTreasury', 'deny', 2, NULL),
('repTreasury.budget', 'گردش بودجه', 'گزارش', 16, 16609, 'repTreasury', 'deny', 2, NULL),
('repTreasury.forecast', 'پیش‌بینی نقدینگی', 'گزارش', 16, 16610, 'repTreasury', 'deny', 2, NULL),
('repStatements', 'گزارش‌های حسابداری', 'گزارش', 16, 16650, NULL, 'deny', 2, 'هر گزارش این بخش جداگانه قابل دسترسی است'),
('repStatements.dash', 'داشبورد', 'گزارش', 16, 16651, 'repStatements', 'deny', 2, NULL),
('repStatements.pl', 'سود و زیان', 'گزارش', 16, 16652, 'repStatements', 'deny', 2, NULL),
('repStatements.balance', 'ترازنامه', 'گزارش', 16, 16653, 'repStatements', 'deny', 2, NULL),
('repStatements.trial', 'تراز آزمایشی', 'گزارش', 16, 16654, 'repStatements', 'deny', 2, NULL),
('repStatements.journal', 'دفتر روزنامه', 'گزارش', 16, 16655, 'repStatements', 'deny', 2, NULL),
('repStatements.accReview', 'مرور حساب', 'گزارش', 16, 16656, 'repStatements', 'deny', 2, NULL),
('repStatements.cashStmt', 'جریان وجوه نقد', 'گزارش', 16, 16657, 'repStatements', 'deny', 2, NULL),
('repStatements.ratios', 'نسبت مالی', 'گزارش', 16, 16658, 'repStatements', 'deny', 2, NULL),
('repStatements.breakEven', 'سر به سر', 'گزارش', 16, 16659, 'repStatements', 'deny', 2, NULL),
('repStatements.vat', 'ارزش افزوده', 'گزارش', 16, 16660, 'repStatements', 'deny', 2, NULL),
('repStatements.incomeTax', 'مالیات بر عملکرد', 'گزارش', 16, 16661, 'repStatements', 'deny', 2, NULL),
('repHr', 'گزارش‌های منابع انسانی', 'گزارش', 16, 16700, NULL, 'deny', 2, 'هر گزارش این بخش جداگانه قابل دسترسی است'),
('repHr.dash', 'داشبورد', 'گزارش', 16, 16701, 'repHr', 'deny', 2, NULL),
('repHr.attendance', 'حضور و غیاب', 'گزارش', 16, 16702, 'repHr', 'deny', 2, NULL),
('repHr.absence', 'غیبت و تأخیر', 'گزارش', 16, 16703, 'repHr', 'deny', 2, NULL),
('repHr.leaves', 'مرخصی', 'گزارش', 16, 16704, 'repHr', 'deny', 2, NULL),
('repHr.leaveBal', 'مانده مرخصی', 'گزارش', 16, 16705, 'repHr', 'deny', 2, NULL),
('repHr.payroll', 'حقوق و دستمزد', 'گزارش', 16, 16706, 'repHr', 'deny', 2, NULL),
('repHr.staffCost', 'هزینهٔ نیروی انسانی', 'گزارش', 16, 16707, 'repHr', 'deny', 2, NULL),
('repHr.bonus', 'پاداش', 'گزارش', 16, 16708, 'repHr', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPerf.dash', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.perf' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPerf.tasks', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.perf' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPerf.onTime', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.perf' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPerf.okr', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.perf' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPerf.runs', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.perf' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPerf.bottleneck', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.perf' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPerson.newRepeat', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.person' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPerson.rfm', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.person' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPerson.clv', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.person' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPerson.cohort', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.person' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repCrm.funnel', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.crm' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repCrm.forecast', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.crm' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repCrm.stageConv', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.crm' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repCrm.lost', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.crm' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repCrm.speed', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.crm' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repCrm.surveys', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.crm' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repCrm.nps', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.crm' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repMkt.mkDash', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.mkt' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repMkt.mkOverall', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.mkt' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repMkt.mkCampaigns', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.mkt' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repMkt.mkAds', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.mkt' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repMkt.mkChannels', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.mkt' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repMkt.mkCostCat', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.mkt' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repSite.site', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.site' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repSite.chat', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.site' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repSite.siteLeads', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.site' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repSales.dash', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.sales' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repSales.byProduct', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.sales' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repSales.byExpert', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.sales' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repSales.byCustomer', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.sales' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repSales.byInvoice', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.sales' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repSales.discounts', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.sales' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repServices.dash', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.services' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repServices.byProduct', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.services' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repServices.byExpert', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.services' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repServices.byCustomer', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.services' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repServices.byInvoice', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.services' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repServices.stageChart', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.services' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPurchase.dash', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.purchase' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPurchase.purProduct', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.purchase' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPurchase.purSupplier', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.purchase' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPurchase.purInvoice', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.purchase' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repPurchase.purPrice', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.purchase' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStock.dash', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.stock' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStock.stockAt', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.stock' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStock.stockValue', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.stock' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStock.stock', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.stock' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStock.dio', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.stock' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStock.reorder', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.stock' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStock.dead', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.stock' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStock.countDiff', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.stock' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStock.stockWh', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.stock' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repProduct.dash', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.product' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repProduct.profit', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.product' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repProduct.marginCat', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.product' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repProduct.svcProfit', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.product' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repProduct.abc', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.product' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repTreasury.dash', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.treasury' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repTreasury.debtors', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.treasury' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repTreasury.cash', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.treasury' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repTreasury.expenses', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.treasury' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repTreasury.costCenters', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.treasury' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repTreasury.units', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.treasury' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repTreasury.wcTurn', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.treasury' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repTreasury.pettyRep', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.treasury' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repTreasury.budget', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.treasury' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repTreasury.forecast', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.treasury' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStatements.dash', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.statements' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStatements.pl', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.statements' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStatements.balance', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.statements' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStatements.trial', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.statements' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStatements.journal', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.statements' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStatements.accReview', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.statements' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStatements.cashStmt', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.statements' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStatements.ratios', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.statements' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStatements.breakEven', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.statements' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStatements.vat', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.statements' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repStatements.incomeTax', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.statements' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repHr.dash', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.hr' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repHr.attendance', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.hr' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repHr.absence', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.hr' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repHr.leaves', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.hr' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repHr.leaveBal', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.hr' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repHr.payroll', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.hr' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repHr.staffCost', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.hr' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'repHr.bonus', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.hr' AND p.allowed=1);
