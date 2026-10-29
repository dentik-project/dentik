-- Cheques: Sayad number and the transfer chain (a received cheque spent to another person creates a payment that points back to it).
ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS sayad_no VARCHAR(20) NULL;
ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS src_cheque_id INT NULL;
ALTER TABLE fin_transactions ADD INDEX IF NOT EXISTS idx_fin_src_cheque (src_cheque_id);
-- Permission to set / change the invoice number on sale and purchase invoices.
INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('saleInvoice.number', 'ویرایش شمارهٔ فاکتور', 'فروش', 7, 7036, 'saleInvoice', 'deny', 2, NULL),
('purchaseInvoice.number', 'ویرایش شمارهٔ فاکتور', 'خرید', 9, 9016, 'purchaseInvoice', 'deny', 2, NULL);
-- Per-row warehouse on sale and purchase invoice lines (empty = the invoice's warehouse).
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS warehouse_id INT NULL;
ALTER TABLE fin_purchase_items ADD COLUMN IF NOT EXISTS warehouse_id INT NULL;
