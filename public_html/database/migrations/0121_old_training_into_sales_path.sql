-- Brings the OLD training (HR › آموزش: courses → chapters → lessons with exams) into the new learning system:
-- every old chapter becomes one module (lessons, chapter exam questions, lesson tasks as the practice), and all of them are appended,
-- in the old order, to the sales path «ورود به فروش» after the current modules. Old tables are left untouched; each module is created once.
SET SESSION group_concat_max_len = 16777216;
INSERT INTO trn_modules (title, kind, summary, lessons, practice_title, practice_text, practice_days, questions, pass_pct, max_attempts, exam_count, practical, checklist, coaching, minutes)
SELECT CONCAT(c.title, ' › ', ch.title), 'knowledge', COALESCE(c.description, ''),
  COALESCE((SELECT CONCAT('[', GROUP_CONCAT(JSON_OBJECT('title', l.title, 'body', COALESCE(l.body, ''), 'links', JSON_EXTRACT(COALESCE(NULLIF(l.links, ''), '[]'), '$')) ORDER BY l.sort_order, l.id SEPARATOR ','), ']') FROM trn_lessons l WHERE l.chapter_id = ch.id), '[]'),
  (SELECT IF(COUNT(*) > 0, 'تمرین عملی', NULL) FROM trn_lessons l WHERE l.chapter_id = ch.id AND COALESCE(l.task_text, '') <> ''),
  (SELECT GROUP_CONCAT(CONCAT('• ', l.title, ': ', l.task_text) ORDER BY l.sort_order, l.id SEPARATOR '\n') FROM trn_lessons l WHERE l.chapter_id = ch.id AND COALESCE(l.task_text, '') <> ''),
  3, COALESCE(NULLIF(ch.questions, ''), '[]'), ch.pass_pct, GREATEST(ch.max_attempts, 2), ch.exam_count, 0, '[]', 1, 30
FROM trn_chapters ch JOIN trn_courses c ON c.id = ch.course_id
WHERE NOT EXISTS (SELECT 1 FROM trn_modules m WHERE m.title = CONCAT(c.title, ' › ', ch.title));
INSERT IGNORE INTO trn_path_modules (path_id, module_id, sort_order)
SELECT p.id, m.id, 1000 + c.sort_order * 100 + ch.sort_order
FROM trn_paths p JOIN trn_chapters ch JOIN trn_courses c ON c.id = ch.course_id JOIN trn_modules m ON m.title = CONCAT(c.title, ' › ', ch.title)
WHERE p.title = 'ورود به فروش';
