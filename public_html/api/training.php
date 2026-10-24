<?php
// Dentik API — آموزش (migration 0085): دوره ← فصل ← درس، تمرین، آزمون فصل با بانک سؤال، پیشرفت هر کارمند و تأیید تمرین‌های عملی.
// قفل مرحله‌ای (یادگیری تسلطی): درس‌های یک فصل ← آزمون فصل ← فصل بعد ← ... ؛ دورهٔ بعد وقتی پیش‌نیازش تمام شده باشد.
// پاسخ درست آزمون هیچ‌وقت قبل از ثبت پاسخ به مرورگر نمی‌رود. Included by api.php; reply() and fail() end the request.

function trn_json($s) { $a = json_decode((string)$s, true); return is_array($a) ? $a : []; }
// دورهٔ قابل‌دیدن برای کاربر فعلی: سمت کارمند در فهرست سمت‌های دوره باشد (یا فهرست خالی = همهٔ کارمندان)
function trn_my_courses($pdo) {
    $me = hr_me($pdo); if (!$me) return [];
    $pid = (int)($me['position_id'] ?? 0); $out = [];
    foreach ($pdo->query("SELECT * FROM trn_courses WHERE active=1 ORDER BY sort_order, id")->fetchAll() as $c) {
        $ps = array_values(array_filter(array_map('intval', explode(',', (string)$c['position_ids']))));
        if (!$ps || in_array($pid, $ps, true)) $out[(int)$c['id']] = $c;
    }
    return $out;
}
// کاربر می‌تواند این درس را باز کند؟ (در دورهٔ خودش باشد؛ مدیر دوره‌ها هر درسی را می‌بیند)
function trn_lesson_row($pdo, $lid) {
    $st = $pdo->prepare("SELECT l.*, ch.course_id FROM trn_lessons l JOIN trn_chapters ch ON ch.id=l.chapter_id WHERE l.id=?"); $st->execute([(int)$lid]); $l = $st->fetch();
    if (!$l) fail('درس پیدا نشد', 404);
    if (!has_cap($pdo, 'trainingCourse.view') && !isset(trn_my_courses($pdo)[(int)$l['course_id']])) fail('این درس برای شما نیست', 403);
    return $l;
}
function trn_questions_public($qs) { return array_map(fn($q) => ['id' => $q['id'], 'q' => $q['q'], 'opts' => $q['opts']], $qs); }
// نمای ناظر چارت: آیا کاربر فعلی مدیر مستقیم (یا بالادست) کارمند شناسه‌دار است؟
function trn_is_manager_of($pdo, $empId) { $me = hr_me($pdo); return $me && in_array((int)$empId, hr_subordinates($pdo, $me), true); }

switch ($action) {
    // مسیر یادگیری خود کاربر: دوره‌ها، فصل‌ها، درس‌ها (بدون متن)، پیشرفت و وضعیت آزمون‌ها
    case 'trn_my': {
        need($pdo, 'training.view');
        $uid = (int)$_SESSION['user_id']; $courses = trn_my_courses($pdo);
        $ids = $courses ? implode(',', array_keys($courses)) : '0';
        $chs = $pdo->query("SELECT id, course_id, title, sort_order, pass_pct, max_attempts, exam_count, questions FROM trn_chapters WHERE course_id IN ($ids) ORDER BY sort_order, id")->fetchAll();
        foreach ($chs as &$c) { $c['q_count'] = count(trn_json($c['questions'])); unset($c['questions']); } unset($c);
        $chIds = $chs ? implode(',', array_map(fn($c) => (int)$c['id'], $chs)) : '0';
        $les = $pdo->query("SELECT id, chapter_id, title, sort_order, (task_text IS NOT NULL AND task_text<>'') AS has_task, (practice IS NOT NULL AND practice<>'' AND practice<>'[]') AS has_practice FROM trn_lessons WHERE chapter_id IN ($chIds) ORDER BY sort_order, id")->fetchAll();
        $done = $pdo->prepare("SELECT lesson_id FROM trn_progress WHERE user_id=?"); $done->execute([$uid]);
        $att = $pdo->prepare("SELECT chapter_id, COUNT(*) n, MAX(passed) passed, MAX(score) best, SUBSTRING_INDEX(GROUP_CONCAT(score ORDER BY id DESC), ',', 1) last FROM trn_attempts WHERE user_id=? GROUP BY chapter_id"); $att->execute([$uid]);
        $sub = $pdo->prepare("SELECT lesson_id, status, note, text FROM trn_submissions WHERE user_id=? AND id IN (SELECT MAX(id) FROM trn_submissions WHERE user_id=? GROUP BY lesson_id)"); $sub->execute([$uid, $uid]);
        reply(['courses' => array_values($courses), 'chapters' => $chs, 'lessons' => $les, 'done' => array_map('intval', $done->fetchAll(PDO::FETCH_COLUMN)),
            'attempts' => $att->fetchAll(), 'submissions' => $sub->fetchAll()]);
    }
    case 'trn_lesson': {
        need($pdo, 'training.view');
        $l = trn_lesson_row($pdo, $_GET['id'] ?? 0);
        reply(['id' => (int)$l['id'], 'title' => $l['title'], 'body' => (string)$l['body'], 'links' => trn_json($l['links']), 'practice' => trn_json($l['practice']), 'taskText' => (string)$l['task_text']]);
    }
    case 'trn_lesson_done': {
        need($pdo, 'training.view');
        $in = input(); $l = trn_lesson_row($pdo, $in['id'] ?? 0); $uid = (int)$_SESSION['user_id'];
        if (trim((string)$l['task_text']) !== '') {
            $st = $pdo->prepare("SELECT COUNT(*) FROM trn_submissions WHERE user_id=? AND lesson_id=? AND status='approved'"); $st->execute([$uid, (int)$l['id']]);
            if (!(int)$st->fetchColumn()) fail('این درس تمرین عملی دارد؛ تا تأیید سرپرست، تمام‌شده حساب نمی‌شود');
        }
        $pdo->prepare("INSERT IGNORE INTO trn_progress (user_id, lesson_id) VALUES (?,?)")->execute([$uid, (int)$l['id']]);
        reply(['ok' => true]);
    }
    case 'trn_submit': {
        need($pdo, 'training.view');
        $in = input(); $l = trn_lesson_row($pdo, $in['lessonId'] ?? 0); $txt = trim((string)($in['text'] ?? ''));
        if ($txt === '') fail('شرح کار انجام‌شده را بنویسید');
        $pdo->prepare("INSERT INTO trn_submissions (user_id, lesson_id, text) VALUES (?,?,?)")->execute([(int)$_SESSION['user_id'], (int)$l['id'], mb_substr($txt, 0, 4000)]);
        reply(['ok' => true]);
    }
    // شروع آزمون فصل: همهٔ درس‌های فصل تمام شده باشد؛ سؤال‌ها تصادفی از بانک و بدون جواب
    case 'trn_exam_start': {
        need($pdo, 'training.view');
        $in = input(); $uid = (int)$_SESSION['user_id'];
        $st = $pdo->prepare("SELECT * FROM trn_chapters WHERE id=?"); $st->execute([(int)($in['chapterId'] ?? 0)]); $ch = $st->fetch(); if (!$ch) fail('فصل پیدا نشد', 404);
        if (!isset(trn_my_courses($pdo)[(int)$ch['course_id']])) fail('این فصل برای شما نیست', 403);
        $n = (int)$pdo->query("SELECT COUNT(*) FROM trn_lessons WHERE chapter_id=" . (int)$ch['id'])->fetchColumn();
        $d = $pdo->prepare("SELECT COUNT(*) FROM trn_progress p JOIN trn_lessons l ON l.id=p.lesson_id WHERE p.user_id=? AND l.chapter_id=?"); $d->execute([$uid, (int)$ch['id']]);
        if ((int)$d->fetchColumn() < $n) fail('اول همهٔ درس‌های این فصل را تمام کنید');
        $a = $pdo->prepare("SELECT COUNT(*) n, MAX(passed) p FROM trn_attempts WHERE user_id=? AND chapter_id=?"); $a->execute([$uid, (int)$ch['id']]); $at = $a->fetch();
        if ((int)$at['p']) fail('این فصل را قبلاً با موفقیت گذرانده‌اید');
        if ((int)$at['n'] >= (int)$ch['max_attempts']) fail('تعداد دفعات مجاز آزمون تمام شده؛ با مسئول آموزش صحبت کنید');
        $qs = trn_json($ch['questions']); if (!$qs) fail('برای این فصل هنوز سؤالی تعریف نشده');
        shuffle($qs); $qs = array_slice($qs, 0, max(1, min((int)$ch['exam_count'], count($qs))));
        reply(['chapterId' => (int)$ch['id'], 'questions' => trn_questions_public($qs), 'passPct' => (int)$ch['pass_pct'], 'attemptNo' => (int)$at['n'] + 1, 'maxAttempts' => (int)$ch['max_attempts']]);
    }
    case 'trn_exam_submit': {
        need($pdo, 'training.view');
        $in = input(); $uid = (int)$_SESSION['user_id'];
        $st = $pdo->prepare("SELECT * FROM trn_chapters WHERE id=?"); $st->execute([(int)($in['chapterId'] ?? 0)]); $ch = $st->fetch(); if (!$ch) fail('فصل پیدا نشد', 404);
        if (!isset(trn_my_courses($pdo)[(int)$ch['course_id']])) fail('این فصل برای شما نیست', 403);
        $bank = []; foreach (trn_json($ch['questions']) as $q) $bank[(string)$q['id']] = $q;
        $ans = (array)($in['answers'] ?? []); if (!$ans) fail('پاسخی ثبت نشده');
        $right = 0; $wrong = [];
        foreach ($ans as $qid => $idx) { if (!isset($bank[(string)$qid])) continue; $q = $bank[(string)$qid];
            if ((int)$idx === (int)$q['ans']) $right++; else $wrong[] = ['id' => $q['id'], 'q' => $q['q'], 'right' => $q['opts'][(int)$q['ans']] ?? '', 'why' => (string)($q['why'] ?? '')]; }
        $total = $right + count($wrong); if (!$total) fail('پاسخ نامعتبر');
        $score = (int)round($right * 100 / $total); $passed = $score >= (int)$ch['pass_pct'] ? 1 : 0;
        $pdo->prepare("INSERT INTO trn_attempts (user_id, chapter_id, score, passed) VALUES (?,?,?,?)")->execute([$uid, (int)$ch['id'], $score, $passed]);
        reply(['score' => $score, 'passed' => (bool)$passed, 'wrong' => $wrong, 'right' => $right, 'total' => $total]);
    }

    // ---------- مدیریت دوره‌ها ----------
    case 'trn_admin': {
        need($pdo, 'trainingCourse.view');
        reply(['courses' => $pdo->query("SELECT * FROM trn_courses ORDER BY sort_order, id")->fetchAll(), 'chapters' => $pdo->query("SELECT * FROM trn_chapters ORDER BY sort_order, id")->fetchAll(),
            'lessons' => $pdo->query("SELECT * FROM trn_lessons ORDER BY sort_order, id")->fetchAll()]);
    }
    case 'trn_course_save': {
        $in = input(); need($pdo, !empty($in['id']) ? 'trainingCourse.edit' : 'trainingCourse.create');
        $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 200); if ($title === '') fail('عنوان دوره را بنویسید');
        $pos = implode(',', array_values(array_filter(array_map('intval', (array)($in['positionIds'] ?? [])))));
        $pre = !empty($in['prereqId']) ? (int)$in['prereqId'] : null; if ($pre && $pre === (int)($in['id'] ?? 0)) $pre = null;
        if (!empty($in['id'])) { $pdo->prepare("UPDATE trn_courses SET title=?, description=?, position_ids=?, prereq_id=?, sort_order=?, active=? WHERE id=?")
            ->execute([$title, (string)($in['description'] ?? ''), $pos, $pre, (int)($in['sortOrder'] ?? 0), !empty($in['active']) || !array_key_exists('active', $in) ? 1 : 0, (int)$in['id']]); reply(['ok' => true, 'id' => (int)$in['id']]); }
        $mx = (int)$pdo->query("SELECT COALESCE(MAX(sort_order),0) FROM trn_courses")->fetchColumn();
        $pdo->prepare("INSERT INTO trn_courses (title, description, position_ids, prereq_id, sort_order, created_by) VALUES (?,?,?,?,?,?)")->execute([$title, (string)($in['description'] ?? ''), $pos, $pre, $mx + 1, (int)$_SESSION['user_id']]);
        reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
    }
    case 'trn_course_delete': {
        need($pdo, 'trainingCourse.delete'); $id = (int)(input()['id'] ?? 0);
        $chs = $pdo->prepare("SELECT id FROM trn_chapters WHERE course_id=?"); $chs->execute([$id]);
        foreach ($chs->fetchAll(PDO::FETCH_COLUMN) as $cid) { $pdo->prepare("DELETE FROM trn_progress WHERE lesson_id IN (SELECT id FROM trn_lessons WHERE chapter_id=?)")->execute([$cid]); $pdo->prepare("DELETE FROM trn_lessons WHERE chapter_id=?")->execute([$cid]); $pdo->prepare("DELETE FROM trn_attempts WHERE chapter_id=?")->execute([$cid]); }
        $pdo->prepare("DELETE FROM trn_chapters WHERE course_id=?")->execute([$id]); $pdo->prepare("DELETE FROM trn_courses WHERE id=?")->execute([$id]);
        $pdo->prepare("UPDATE trn_courses SET prereq_id=NULL WHERE prereq_id=?")->execute([$id]);
        reply(['ok' => true]);
    }
    case 'trn_chapter_save': {
        $in = input(); need($pdo, !empty($in['id']) ? 'trainingCourse.edit' : 'trainingCourse.create');
        $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 200); if ($title === '') fail('عنوان فصل را بنویسید');
        $qs = array_values(array_filter((array)($in['questions'] ?? []), fn($q) => !empty($q['q']) && is_array($q['opts'] ?? null) && count($q['opts']) >= 2));
        foreach ($qs as $i => &$q) { $q = ['id' => $q['id'] ?? ('q' . ($i + 1) . '_' . substr(md5(json_encode($q)), 0, 5)), 'q' => (string)$q['q'], 'opts' => array_values(array_map('strval', $q['opts'])), 'ans' => max(0, min(count($q['opts']) - 1, (int)($q['ans'] ?? 0))), 'why' => (string)($q['why'] ?? '')]; } unset($q);
        $pass = max(1, min(100, (int)($in['passPct'] ?? 80))); $max = max(1, min(20, (int)($in['maxAttempts'] ?? 3))); $cnt = max(1, min(50, (int)($in['examCount'] ?? 5)));
        if (!empty($in['id'])) { $pdo->prepare("UPDATE trn_chapters SET title=?, pass_pct=?, max_attempts=?, exam_count=?, questions=?, sort_order=? WHERE id=?")->execute([$title, $pass, $max, $cnt, json_encode($qs, JSON_UNESCAPED_UNICODE), (int)($in['sortOrder'] ?? 0), (int)$in['id']]); reply(['ok' => true, 'id' => (int)$in['id']]); }
        $mx = $pdo->prepare("SELECT COALESCE(MAX(sort_order),0) FROM trn_chapters WHERE course_id=?"); $mx->execute([(int)$in['courseId']]);
        $pdo->prepare("INSERT INTO trn_chapters (course_id, title, pass_pct, max_attempts, exam_count, questions, sort_order) VALUES (?,?,?,?,?,?,?)")->execute([(int)$in['courseId'], $title, $pass, $max, $cnt, json_encode($qs, JSON_UNESCAPED_UNICODE), (int)$mx->fetchColumn() + 1]);
        reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
    }
    case 'trn_chapter_delete': {
        need($pdo, 'trainingCourse.delete'); $id = (int)(input()['id'] ?? 0);
        $pdo->prepare("DELETE FROM trn_progress WHERE lesson_id IN (SELECT id FROM trn_lessons WHERE chapter_id=?)")->execute([$id]); $pdo->prepare("DELETE FROM trn_lessons WHERE chapter_id=?")->execute([$id]);
        $pdo->prepare("DELETE FROM trn_attempts WHERE chapter_id=?")->execute([$id]); $pdo->prepare("DELETE FROM trn_chapters WHERE id=?")->execute([$id]); reply(['ok' => true]);
    }
    case 'trn_lesson_save': {
        $in = input(); need($pdo, !empty($in['id']) ? 'trainingCourse.edit' : 'trainingCourse.create');
        $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 200); if ($title === '') fail('عنوان درس را بنویسید');
        $links = array_values(array_filter(array_map(fn($l) => ['title' => mb_substr(trim((string)($l['title'] ?? '')), 0, 150), 'url' => trim((string)($l['url'] ?? ''))], (array)($in['links'] ?? [])), fn($l) => preg_match('#^https?://#i', $l['url'])));
        $pr = array_values(array_filter((array)($in['practice'] ?? []), fn($q) => !empty($q['q']) && is_array($q['opts'] ?? null) && count($q['opts']) >= 2));
        $pr = array_map(fn($q) => ['q' => (string)$q['q'], 'opts' => array_values(array_map('strval', $q['opts'])), 'ans' => max(0, min(count($q['opts']) - 1, (int)($q['ans'] ?? 0))), 'why' => (string)($q['why'] ?? '')], $pr);
        $vals = [$title, (string)($in['body'] ?? ''), json_encode($links, JSON_UNESCAPED_UNICODE), json_encode($pr, JSON_UNESCAPED_UNICODE), trim((string)($in['taskText'] ?? ''))];
        if (!empty($in['id'])) { $pdo->prepare("UPDATE trn_lessons SET title=?, body=?, links=?, practice=?, task_text=?, sort_order=? WHERE id=?")->execute(array_merge($vals, [(int)($in['sortOrder'] ?? 0), (int)$in['id']])); reply(['ok' => true, 'id' => (int)$in['id']]); }
        $mx = $pdo->prepare("SELECT COALESCE(MAX(sort_order),0) FROM trn_lessons WHERE chapter_id=?"); $mx->execute([(int)$in['chapterId']]);
        $pdo->prepare("INSERT INTO trn_lessons (title, body, links, practice, task_text, chapter_id, sort_order) VALUES (?,?,?,?,?,?,?)")->execute(array_merge($vals, [(int)$in['chapterId'], (int)$mx->fetchColumn() + 1]));
        reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
    }
    case 'trn_lesson_delete': {
        need($pdo, 'trainingCourse.delete'); $id = (int)(input()['id'] ?? 0);
        $pdo->prepare("DELETE FROM trn_progress WHERE lesson_id=?")->execute([$id]); $pdo->prepare("DELETE FROM trn_lessons WHERE id=?")->execute([$id]); reply(['ok' => true]);
    }
    // جابه‌جایی ترتیب: kind = course|chapter|lesson، dir = -1 (بالا) یا +1 (پایین) در بین هم‌گروهی‌ها
    case 'trn_move': {
        need($pdo, 'trainingCourse.edit'); $in = input(); $id = (int)($in['id'] ?? 0); $dir = ((int)($in['dir'] ?? 0)) < 0 ? -1 : 1;
        $T = ['course' => ['trn_courses', null], 'chapter' => ['trn_chapters', 'course_id'], 'lesson' => ['trn_lessons', 'chapter_id']][$in['kind'] ?? ''] ?? fail('نوع نامعتبر');
        [$t, $g] = $T; $row = $pdo->query("SELECT * FROM $t WHERE id=$id")->fetch(); if (!$row) fail('پیدا نشد', 404);
        $sib = $pdo->query("SELECT id FROM $t" . ($g ? " WHERE $g=" . (int)$row[$g] : '') . " ORDER BY sort_order, id")->fetchAll(PDO::FETCH_COLUMN);
        $i = array_search($id, array_map('intval', $sib)); $j = $i + $dir; if ($i === false || $j < 0 || $j >= count($sib)) reply(['ok' => true]);
        [$sib[$i], $sib[$j]] = [$sib[$j], $sib[$i]]; $u = $pdo->prepare("UPDATE $t SET sort_order=? WHERE id=?"); foreach ($sib as $k => $sid) $u->execute([$k + 1, (int)$sid]);
        reply(['ok' => true]);
    }

    // ---------- تأیید تمرین‌های عملی ----------
    case 'trn_review_list': {
        need($pdo, 'training.view');
        $all = has_cap($pdo, 'trainingReview.view'); $me = hr_me($pdo);
        $rows = $pdo->query("SELECT s.id, s.user_id, s.lesson_id, s.text, s.status, s.note, s.created_at, l.title lesson, c.title course, u.full_name,
            (SELECT e.id FROM hr_employees e WHERE e.user_id=s.user_id AND e.active=1 ORDER BY e.id LIMIT 1) emp_id
            FROM trn_submissions s JOIN trn_lessons l ON l.id=s.lesson_id JOIN trn_chapters ch ON ch.id=l.chapter_id JOIN trn_courses c ON c.id=ch.course_id LEFT JOIN users u ON u.id=s.user_id
            ORDER BY (s.status='pending') DESC, s.id DESC LIMIT 300")->fetchAll();
        $sub = $me ? hr_subordinates($pdo, $me) : [];
        reply(array_values(array_filter($rows, fn($r) => $all || ($r['emp_id'] && in_array((int)$r['emp_id'], $sub, true)))));
    }
    case 'trn_review': {
        need($pdo, 'training.view'); $in = input();
        $st = $pdo->prepare("SELECT s.*, (SELECT e.id FROM hr_employees e WHERE e.user_id=s.user_id AND e.active=1 ORDER BY e.id LIMIT 1) emp_id FROM trn_submissions s WHERE s.id=?"); $st->execute([(int)($in['id'] ?? 0)]); $s = $st->fetch();
        if (!$s) fail('پیدا نشد', 404);
        if (!has_cap($pdo, 'trainingReview.view') && !($s['emp_id'] && trn_is_manager_of($pdo, $s['emp_id']))) fail('فقط سرپرست مستقیم او یا مسئول آموزش می‌تواند تأیید کند', 403);
        if ((int)$s['user_id'] === (int)$_SESSION['user_id'] && !has_cap($pdo, 'trainingReview.view')) fail('تمرین خودتان را نمی‌توانید تأیید کنید', 403);
        $ok = !empty($in['approve']);
        $pdo->prepare("UPDATE trn_submissions SET status=?, reviewer_id=?, note=?, reviewed_at=NOW() WHERE id=?")->execute([$ok ? 'approved' : 'rejected', (int)$_SESSION['user_id'], mb_substr((string)($in['note'] ?? ''), 0, 1000), (int)$s['id']]);
        if ($ok) $pdo->prepare("INSERT IGNORE INTO trn_progress (user_id, lesson_id) VALUES (?,?)")->execute([(int)$s['user_id'], (int)$s['lesson_id']]);
        reply(['ok' => true]);
    }

    // ---------- گزارش ----------
    case 'trn_report': {
        need($pdo, 'trainingReport.view');
        $emps = $pdo->query("SELECT e.id, e.user_id, e.full_name, e.position_id, p.title position FROM hr_employees e LEFT JOIN hr_positions p ON p.id=e.position_id WHERE e.active=1 AND e.user_id IS NOT NULL")->fetchAll();
        $courses = $pdo->query("SELECT id, title, position_ids FROM trn_courses WHERE active=1")->fetchAll();
        $chs = $pdo->query("SELECT id, course_id, pass_pct FROM trn_chapters")->fetchAll(); $les = $pdo->query("SELECT id, chapter_id FROM trn_lessons")->fetchAll();
        $prog = []; foreach ($pdo->query("SELECT user_id, lesson_id FROM trn_progress")->fetchAll() as $r) $prog[(int)$r['user_id']][(int)$r['lesson_id']] = 1;
        $att = []; foreach ($pdo->query("SELECT user_id, chapter_id, COUNT(*) n, MAX(passed) passed, MAX(score) best FROM trn_attempts GROUP BY user_id, chapter_id")->fetchAll() as $r) $att[(int)$r['user_id']][(int)$r['chapter_id']] = $r;
        $lastAct = []; foreach ($pdo->query("SELECT user_id, MAX(done_at) t FROM trn_progress GROUP BY user_id")->fetchAll() as $r) $lastAct[(int)$r['user_id']] = $r['t'];
        $out = [];
        foreach ($emps as $e) { $uid = (int)$e['user_id']; $pid = (int)$e['position_id'];
            foreach ($courses as $c) { $ps = array_values(array_filter(array_map('intval', explode(',', (string)$c['position_ids'])))); if ($ps && !in_array($pid, $ps, true)) continue;
                $cch = array_filter($chs, fn($x) => (int)$x['course_id'] === (int)$c['id']); $cids = array_map(fn($x) => (int)$x['id'], $cch);
                $cl = array_filter($les, fn($x) => in_array((int)$x['chapter_id'], $cids, true));
                $doneL = count(array_filter($cl, fn($x) => !empty($prog[$uid][(int)$x['id']])));
                $passedC = 0; $sc = []; foreach ($cids as $cid) { $a = $att[$uid][$cid] ?? null; if ($a && (int)$a['passed']) $passedC++; if ($a) $sc[] = (int)$a['best']; }
                $out[] = ['empId' => (int)$e['id'], 'name' => $e['full_name'], 'position' => $e['position'] ?: '', 'courseId' => (int)$c['id'], 'course' => $c['title'], 'lessons' => count($cl), 'doneLessons' => $doneL,
                    'chapters' => count($cids), 'passedChapters' => $passedC, 'avg' => $sc ? (int)round(array_sum($sc) / count($sc)) : null, 'last' => $lastAct[$uid] ?? ''];
            } }
        reply($out);
    }
}
