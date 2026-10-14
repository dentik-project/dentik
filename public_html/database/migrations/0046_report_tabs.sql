-- Report tabs follow the menu (0046): two new report groups — «شخص» (customer analytics: new/repeat, RFM, lifetime value,
-- cohort) and «محصول» (profit by product, margin by category, ABC). Roles that could see the customer-relationship reports get
-- report.person; roles that could see sales or stock reports get report.product. The report keys are re-sorted to the menu order
-- so the permissions editor shows them in the same order as the report tabs.
-- @allow-update
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('report.person', 'گزارش شخص', 'گزارش', 16, 16004, 'report', 'deny', 2, NULL),
('report.product', 'گزارش محصول', 'گزارش', 16, 16012, 'report', 'deny', 2, NULL);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.person', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id='report.crm' AND p.allowed=1);
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed) SELECT r.id, 'report.product', 1 FROM roles r WHERE r.id<>'admin' AND EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id=r.id AND p.page_id IN ('report.sales','report.stock') AND p.allowed=1);
UPDATE app_permissions SET sort_order=16003 WHERE perm_key='report.perf';
UPDATE app_permissions SET sort_order=16005 WHERE perm_key='report.crm';
UPDATE app_permissions SET sort_order=16006 WHERE perm_key='report.mkt';
UPDATE app_permissions SET sort_order=16007 WHERE perm_key='report.site';
UPDATE app_permissions SET sort_order=16008 WHERE perm_key='report.sales';
UPDATE app_permissions SET sort_order=16009 WHERE perm_key='report.services';
UPDATE app_permissions SET sort_order=16010 WHERE perm_key='report.purchase';
UPDATE app_permissions SET sort_order=16011 WHERE perm_key='report.stock';
UPDATE app_permissions SET sort_order=16013 WHERE perm_key='report.treasury';
UPDATE app_permissions SET sort_order=16014 WHERE perm_key='report.statements';
UPDATE app_permissions SET sort_order=16015 WHERE perm_key='report.hr';

-- Instruction reads: which version (content hash) of each step's instruction a user last opened, so the run form can show
-- a green dot next to «دستورالعمل» when it changed since.
CREATE TABLE IF NOT EXISTS protocol_reads (
  user_id INT NOT NULL,
  ref VARCHAR(40) NOT NULL,
  hash VARCHAR(16) NOT NULL,
  seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, ref)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
