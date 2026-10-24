-- Price list history: previous prices (and dollar rate) of each saved batch, so «بازگردانی قیمت‌ها» can undo the last save.
CREATE TABLE IF NOT EXISTS price_list_history (
  id INT AUTO_INCREMENT PRIMARY KEY, batch INT NOT NULL, kind VARCHAR(10) NOT NULL, product_id INT NOT NULL DEFAULT 0,
  old_price BIGINT NOT NULL DEFAULT 0, old_usd DECIMAL(14,2) NULL, old_ymd VARCHAR(60) NULL, created_by INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, KEY idx_plh_batch (kind, batch)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
