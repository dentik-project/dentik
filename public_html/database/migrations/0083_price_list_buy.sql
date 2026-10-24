-- Purchase price list: every product can carry its own purchase price (toman and dollar), next to the existing sale price columns.
ALTER TABLE products ADD COLUMN IF NOT EXISTS buy_price BIGINT NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS buy_price_usd DECIMAL(18,2) NULL;
