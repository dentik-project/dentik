-- Products can be switched off: an inactive product stays in the product table but no longer appears in the product pickers of other forms.
ALTER TABLE products ADD COLUMN IF NOT EXISTS active TINYINT(1) NOT NULL DEFAULT 1;
