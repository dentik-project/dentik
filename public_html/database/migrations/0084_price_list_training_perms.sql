-- Permissions: price lists per tab (buy goods / sell goods / services) and the training (آموزش) section.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('priceBuy', 'لیست قیمت خرید کالا', 'محصول', 11, 11050, NULL, 'deny', 2, 'محصول › لیست قیمت › خرید کالا'),
('priceBuy.view', 'مشاهده', 'محصول', 11, 11051, 'priceBuy', 'deny', 2, NULL),
('priceBuy.edit', 'ویرایش و ثبت', 'محصول', 11, 11052, 'priceBuy', 'deny', 2, NULL),
('priceSell', 'لیست قیمت فروش کالا', 'محصول', 11, 11055, NULL, 'deny', 2, 'محصول › لیست قیمت › فروش کالا'),
('priceSell.view', 'مشاهده', 'محصول', 11, 11056, 'priceSell', 'deny', 2, NULL),
('priceSell.edit', 'ویرایش و ثبت', 'محصول', 11, 11057, 'priceSell', 'deny', 2, NULL),
('priceService', 'لیست قیمت خدمات', 'محصول', 11, 11060, NULL, 'deny', 2, 'محصول › لیست قیمت › خدمات'),
('priceService.view', 'مشاهده', 'محصول', 11, 11061, 'priceService', 'deny', 2, NULL),
('priceService.edit', 'ویرایش و ثبت', 'محصول', 11, 11062, 'priceService', 'deny', 2, NULL),
('training', 'آموزش من', 'منابع انسانی', 14, 14300, NULL, 'deny', 2, 'منابع انسانی › آموزش؛ مسیر یادگیری، درس‌ها و آزمون‌های خود کارمند'),
('training.view', 'مشاهده و شرکت در آموزش', 'منابع انسانی', 14, 14301, 'training', 'deny', 2, NULL),
('trainingCourse', 'مدیریت دوره‌های آموزشی', 'منابع انسانی', 14, 14310, NULL, 'deny', 2, 'ساخت دوره، فصل، درس و سؤال‌ها'),
('trainingCourse.view', 'مشاهده', 'منابع انسانی', 14, 14311, 'trainingCourse', 'deny', 2, NULL),
('trainingCourse.create', 'ثبت', 'منابع انسانی', 14, 14312, 'trainingCourse', 'deny', 2, NULL),
('trainingCourse.edit', 'ویرایش', 'منابع انسانی', 14, 14313, 'trainingCourse', 'deny', 2, NULL),
('trainingCourse.delete', 'حذف', 'منابع انسانی', 14, 14314, 'trainingCourse', 'deny', 2, NULL),
('trainingReview', 'تأیید تمرین‌های عملی آموزش', 'منابع انسانی', 14, 14320, NULL, 'deny', 2, 'سرپرست مستقیم (طبق چارت) یا نقش دارای این دسترسی'),
('trainingReview.view', 'مشاهده و تأیید', 'منابع انسانی', 14, 14321, 'trainingReview', 'deny', 2, NULL),
('trainingReport', 'گزارش آموزش', 'منابع انسانی', 14, 14330, NULL, 'deny', 2, 'گزارش‌ها › منابع انسانی › آموزش'),
('trainingReport.view', 'مشاهده', 'منابع انسانی', 14, 14331, 'trainingReport', 'deny', 2, NULL);
-- Price lists follow whoever could see/change products today.
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, k.k, 1 FROM roles r JOIN (SELECT 'priceBuy.view' k UNION SELECT 'priceSell.view' UNION SELECT 'priceService.view') k WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='product.view' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, k.k, 1 FROM roles r JOIN (SELECT 'priceBuy.edit' k UNION SELECT 'priceSell.edit' UNION SELECT 'priceService.edit') k WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='product.price' AND p.allowed=1);
-- Every role may take its own training.
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'training.view', 1 FROM roles r WHERE r.id<>'admin';
