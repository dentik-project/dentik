-- Document approval (sales / purchase invoices, receipts and payments): every row has «approved» or «pending» (not approved). Rows that exist
-- today stay «approved»; new rows start «pending» unless the person who saves them can approve. Who may approve is a new permission per document type.
ALTER TABLE sales ADD COLUMN IF NOT EXISTS approval VARCHAR(10) NOT NULL DEFAULT 'approved';
ALTER TABLE sales ADD COLUMN IF NOT EXISTS approved_by INT NULL;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS approved_at DATETIME NULL;
ALTER TABLE fin_purchases ADD COLUMN IF NOT EXISTS approval VARCHAR(10) NOT NULL DEFAULT 'approved';
ALTER TABLE fin_purchases ADD COLUMN IF NOT EXISTS approved_by INT NULL;
ALTER TABLE fin_purchases ADD COLUMN IF NOT EXISTS approved_at DATETIME NULL;
ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS approval VARCHAR(10) NOT NULL DEFAULT 'approved';
ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS approved_by INT NULL;
ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS approved_at DATETIME NULL;

INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('saleInvoice.approve', 'تأیید / عدم تأیید', 'فروش', 7, 7035, 'saleInvoice', 'deny', 2, NULL),
('serviceInvoice.approve', 'تأیید / عدم تأیید', 'خدمات', 8, 8035, 'serviceInvoice', 'deny', 2, NULL),
('purchaseInvoice.approve', 'تأیید / عدم تأیید', 'خرید', 9, 9015, 'purchaseInvoice', 'deny', 2, NULL),
('receipt.approve', 'تأیید / عدم تأیید', 'مالی', 12, 12015, 'receipt', 'deny', 2, NULL),
('payment.approve', 'تأیید / عدم تأیید', 'مالی', 12, 12035, 'payment', 'deny', 2, NULL);

-- Warranty invoices: the sale is a warranty case (cost to the company, not a debt of the customer).
ALTER TABLE sales ADD COLUMN IF NOT EXISTS warranty TINYINT(1) NOT NULL DEFAULT 0;
