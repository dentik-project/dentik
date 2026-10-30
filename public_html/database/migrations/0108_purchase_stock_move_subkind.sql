-- Purchase invoice: «سند انبار» switch (stock_move, default 1 = like before) and item type «خدمات» vs «هزینه» (sub_kind; both stay kind='expense' in accounting).
ALTER TABLE fin_purchases ADD COLUMN IF NOT EXISTS stock_move TINYINT(1) NOT NULL DEFAULT 1;
ALTER TABLE fin_purchase_items ADD COLUMN IF NOT EXISTS sub_kind VARCHAR(12) NULL;
