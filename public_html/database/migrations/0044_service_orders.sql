-- فرم خدمات: جدول اختصاصی (هر فرم خدمات یک ردیف). مراحل و فیلدها همان فرایند «خدمات» می‌مانند (کم و زیاد شدنی)؛
-- این جدول خلاصهٔ قابل جست‌وجو و گزارش هر فرم است و با هر ذخیرهٔ فرم خودکار به‌روز می‌شود (شماره، مشتری، کالا، سریال، وضعیت، مرحلهٔ جاری، تاریخ‌ها، فاکتورها).
CREATE TABLE IF NOT EXISTS service_orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  run_id INT NOT NULL, doc_no INT NOT NULL DEFAULT 0, title VARCHAR(150) NULL,
  customer_id INT NULL, customer_name VARCHAR(150) NULL, phone VARCHAR(30) NULL,
  product_id INT NULL, product_name VARCHAR(150) NULL, serial VARCHAR(80) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'in_progress', current_step VARCHAR(150) NULL, steps_done INT NOT NULL DEFAULT 0, steps_total INT NOT NULL DEFAULT 0,
  received_key INT NULL, delivered_key INT NULL, sale_ids VARCHAR(255) NULL,
  created_by INT NULL, assignee_ids VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_service_orders_run (run_id), KEY idx_service_orders_customer (customer_id), KEY idx_service_orders_serial (serial)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
