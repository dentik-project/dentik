-- حساب‌های معینِ ثابتِ نرم‌افزار (دریافتنی، پرداختنی، موجودی، …) در دیتابیس ردیف ندارند؛ برای قابل ویرایش بودن همه‌شان، نام و «تفصیل‌پذیری» جدا نگه داشته می‌شود.
CREATE TABLE IF NOT EXISTS fin_coa_overrides (
  code VARCHAR(10) NOT NULL PRIMARY KEY, name VARCHAR(160) NULL, detail TINYINT NULL, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
