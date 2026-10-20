-- Petty cash (imprest fund): a fund is a «petty» account owned by a custodian (person) with a ledger account code (حساب معین) and a fixed limit.
-- Expenses are entered as pending payments and become accounting documents when the fund is settled (expenses debited, fund credited) and replenished from a bank/cash account.
ALTER TABLE fin_accounts ADD COLUMN IF NOT EXISTS person_id INT NULL;
ALTER TABLE fin_accounts ADD COLUMN IF NOT EXISTS coa_code VARCHAR(20) NULL;
ALTER TABLE fin_accounts ADD COLUMN IF NOT EXISTS petty_limit BIGINT NOT NULL DEFAULT 0;
ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS settlement_id INT NULL;
CREATE TABLE IF NOT EXISTS fin_petty_settlements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  account_id INT NOT NULL,
  source_account_id INT NULL,
  transfer_id INT NULL,
  year VARCHAR(8) NULL, month VARCHAR(16) NULL, day VARCHAR(8) NULL, date_key INT NOT NULL DEFAULT 0,
  amount BIGINT NOT NULL DEFAULT 0,
  expense_count INT NOT NULL DEFAULT 0,
  note VARCHAR(255) NULL,
  created_by INT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  KEY (account_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT IGNORE INTO app_permissions (perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note) VALUES
('petty', 'تنخواه', 'مالی', 12, 12150, NULL, 'deny', 2, 'مالی › تنخواه؛ هزینهٔ تنخواه‌دار، تسویه و شارژ مجدد'),
('petty.view', 'مشاهده (تنخواهِ خودش؛ مدیر و تسویه‌کننده همه را می‌بیند)', 'مالی', 12, 12151, 'petty', 'deny', 2, NULL),
('petty.create', 'ثبت هزینهٔ تنخواه', 'مالی', 12, 12152, 'petty', 'deny', 2, NULL),
('petty.settle', 'تسویه و شارژ مجدد تنخواه', 'مالی', 12, 12153, 'petty', 'deny', 2, NULL),
('petty.manage', 'تعریف و مدیریت تنخواه‌ها', 'مالی', 12, 12154, 'petty', 'deny', 2, NULL);
