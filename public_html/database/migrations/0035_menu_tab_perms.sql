-- 0035: menu restructure (انبار / محصول / خدمات; budget into مالی; هپی کال tab in ارتباط مشتری).
-- Roles whose permissions are stored per tab ('@domain.tab', '@domain.tab:cap') keep the same access on the tabs that moved:
-- each new tab key starts as a copy of the tab it came from. Additive only (INSERT IGNORE: keys already set are kept).
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed)
  SELECT role_id, CONCAT('@prod.products', SUBSTRING(page_id, 16)), allowed FROM role_permissions
  WHERE page_id = '@goods.products' OR page_id LIKE '@goods.products:%';
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed)
  SELECT role_id, CONCAT('@prod.services', SUBSTRING(page_id, 16)), allowed FROM role_permissions
  WHERE page_id = '@goods.products' OR page_id LIKE '@goods.products:%';
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed)
  SELECT role_id, CONCAT('@prod.categories', SUBSTRING(page_id, 18)), allowed FROM role_permissions
  WHERE page_id = '@goods.categories' OR page_id LIKE '@goods.categories:%';
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed)
  SELECT role_id, CONCAT('@prod.serials', SUBSTRING(page_id, 15)), allowed FROM role_permissions
  WHERE page_id = '@goods.serials' OR page_id LIKE '@goods.serials:%';
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed)
  SELECT role_id, CONCAT('@svc.form', SUBSTRING(page_id, 15)), allowed FROM role_permissions
  WHERE page_id = '@sale.services' OR page_id LIKE '@sale.services:%';
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed)
  SELECT role_id, CONCAT('@svc.warranties', SUBSTRING(page_id, 17)), allowed FROM role_permissions
  WHERE page_id = '@sale.warranties' OR page_id LIKE '@sale.warranties:%';
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed)
  SELECT role_id, CONCAT('@svc.invoices', SUBSTRING(page_id, 12)), allowed FROM role_permissions
  WHERE page_id = '@sale.sales' OR page_id LIKE '@sale.sales:%';
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed)
  SELECT role_id, CONCAT('@finance.budget', SUBSTRING(page_id, 13)), allowed FROM role_permissions
  WHERE page_id = '@acct.budget' OR page_id LIKE '@acct.budget:%';
INSERT IGNORE INTO role_permissions (role_id, page_id, allowed)
  SELECT role_id, CONCAT('@crm.happy', SUBSTRING(page_id, 13)), allowed FROM role_permissions
  WHERE page_id = '@crm.actions' OR page_id LIKE '@crm.actions:%';
