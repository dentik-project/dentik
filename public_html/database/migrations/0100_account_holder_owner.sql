-- Accounts (bank, cash, petty) get the standard fields: account holder (name on the bank account) and the responsible user.
ALTER TABLE fin_accounts ADD COLUMN IF NOT EXISTS holder_name VARCHAR(150) NULL;
ALTER TABLE fin_accounts ADD COLUMN IF NOT EXISTS owner_user_id INT NULL;
