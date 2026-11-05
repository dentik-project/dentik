-- Service forms: the free-text field «تعمیرکار» becomes «کارشناس فنی» — a picker over employees and suppliers (entity source techPersons).
-- Old text values that were just a first name / last name are completed to the registered person (فرزاد → فرزاد فیضی، ولیوند → علی ولیوند).
-- @allow-update
UPDATE activities SET form_fields = REPLACE(form_fields, '"label":"تعمیرکار","type":"short_text","required":false,"options":[],"size":"full"', '"label":"کارشناس فنی","type":"select","required":false,"options":[],"size":"full","optionsSource":"techPersons","selectAll":false,"multi":false') WHERE form_fields LIKE '%تعمیرکار%';
UPDATE activities SET form_fields = REPLACE(form_fields, '"label": "تعمیرکار", "type": "short_text", "required": false, "options": [], "size": "full"', '"label": "کارشناس فنی", "type": "select", "required": false, "options": [], "size": "full", "optionsSource": "techPersons", "selectAll": false, "multi": false') WHERE form_fields LIKE '%تعمیرکار%';
UPDATE activity_logs SET result = REPLACE(result, '"label": "تعمیرکار", "type": "short_text", "required": false, "options": [], "size": "full"', '"label": "کارشناس فنی", "type": "select", "required": false, "options": [], "size": "full", "optionsSource": "techPersons"') WHERE result LIKE '%تعمیرکار%';
UPDATE activity_logs SET result = REPLACE(result, '"label":"تعمیرکار","type":"short_text","required":false,"options":[],"size":"full"', '"label":"کارشناس فنی","type":"select","required":false,"options":[],"size":"full","optionsSource":"techPersons"') WHERE result LIKE '%تعمیرکار%';
UPDATE activity_logs SET result = REPLACE(result, '"f0i2k66c": "فرزاد"', '"f0i2k66c": "فرزاد فیضی"') WHERE result LIKE '%"f0i2k66c": "فرزاد"%';
UPDATE activity_logs SET result = REPLACE(result, '"f0i2k66c": "ولیوند"', '"f0i2k66c": "علی ولیوند"') WHERE result LIKE '%"f0i2k66c": "ولیوند"%';
UPDATE activity_logs SET result = REPLACE(result, '"f0i2k66c":"فرزاد"', '"f0i2k66c":"فرزاد فیضی"') WHERE result LIKE '%"f0i2k66c":"فرزاد"%';
UPDATE activity_logs SET result = REPLACE(result, '"f0i2k66c":"ولیوند"', '"f0i2k66c":"علی ولیوند"') WHERE result LIKE '%"f0i2k66c":"ولیوند"%';
