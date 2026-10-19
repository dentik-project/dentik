-- Form builder (ارتباطات › فرم‌ساز): the user designs forms in DENTIK and embeds them anywhere on the site (div + script, or the WordPress
-- shortcode). The existing consultation form is seeded as the built-in form «consult». Answers are stored on site_forms (new columns).
CREATE TABLE IF NOT EXISTS site_form_defs (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  code       CHAR(12)     NOT NULL,
  name       VARCHAR(150) NOT NULL,
  fields     MEDIUMTEXT   NULL,
  settings   TEXT         NULL,
  active     TINYINT(1)   NOT NULL DEFAULT 1,
  created_by INT          NULL,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME     NULL,
  UNIQUE KEY uq_site_form_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
ALTER TABLE site_forms ADD COLUMN IF NOT EXISTS form_id INT NULL;
ALTER TABLE site_forms ADD COLUMN IF NOT EXISTS data MEDIUMTEXT NULL;
INSERT IGNORE INTO site_form_defs (code, name, fields, settings, active) VALUES
 ('consult', 'فرم مشاوره',
  '[{"id":"name","type":"text","label":"نام و نام خانوادگی","required":true,"role":"name","width":"full"},{"id":"mobile","type":"mobile","label":"تلفن همراه","required":true,"role":"mobile","width":"full"},{"id":"product","type":"select","label":"کالای مورد نظر شما","required":false,"role":"product","optionsFrom":"products","options":[],"width":"full"}]',
  '{"builtin":true,"title":"","desc":"","button":"دریافت مشاوره","success":"درخواست شما ثبت شد؛ کارشناسان ما به‌زودی با شما تماس می‌گیرند.","accent":"#111111","radius":12,"theme":"light","createLead":true,"redirect":""}', 1);
