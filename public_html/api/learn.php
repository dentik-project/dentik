<?php
// Dentik API — سیستم آموزش مستقل (migration 0116): مسیر ← ماژول ← درس؛ شش ایستگاه برای هر ماژول، مرور فاصله‌دار، پروفایل رشد.
// ایستگاه‌ها به ترتیب: learn ← practice ← reflect ← exam ← practical (اختیاری) ← coach (اختیاری)؛ هر ایستگاه فقط بعد از قبلی باز می‌شود.
// ماژول بعدیِ یک مسیر فقط بعد از تمام شدن ماژول قبلی باز می‌شود. پاسخ درست آزمون هرگز قبل از ثبت پاسخ به مرورگر نمی‌رود.
// Included by api.php; reply() and fail() end the request.

const LN_AXES = ['interest' => 'علاقه به کار', 'ethics' => 'ویژگی‌های اخلاقی', 'taste' => 'سلیقه و علایق', 'strength' => 'نقاط قوت', 'improve' => 'نقاط قابل بهبود', 'learnability' => 'آموزش‌پذیری', 'values' => 'ارزش‌ها', 'resist' => 'مقاومت (کم = بهتر)'];

function ln_arr($s) { $a = json_decode((string)$s, true); return is_array($a) ? $a : []; }
function ln_dt() { return date('Y-m-d H:i:s'); }
// ایستگاه‌های فعال یک ماژول به ترتیب
function ln_stations($m) {
    $s = ['learn'];
    if (trim((string)$m['practice_text']) !== '') $s[] = 'practice';
    $s[] = 'reflect';
    if (count(ln_arr($m['questions']))) $s[] = 'exam';
    if (!empty($m['practical'])) $s[] = 'practical';
    if (!empty($m['coaching'])) $s[] = 'coach';
    return $s;
}
function ln_station_done($p, $st) {
    switch ($st) {
        case 'learn': return !empty($p['learn_at']);
        case 'practice': return ($p['practice_status'] ?? '') === 'approved';
        case 'reflect': return !empty($p['reflect_at']);
        case 'exam': return !empty($p['exam_passed_at']);
        case 'practical': return ($p['prac_status'] ?? '') === 'approved';
        case 'coach': return !empty($p['coach_sup_at']) || (!empty($p['coach_self_at']) && empty($p['_hasSup']));
    }
    return false;
}
function ln_module($pdo, $id) { $st = $pdo->prepare("SELECT * FROM trn_modules WHERE id=?"); $st->execute([(int)$id]); $m = $st->fetch(); if (!$m) fail('ماژول پیدا نشد', 404); return $m; }
// ردیف پیشرفت (ساخته می‌شود اگر نباشد)
function ln_prog($pdo, $uid, $mid) {
    $pdo->prepare("INSERT IGNORE INTO trn_mod_prog (user_id, module_id) VALUES (?,?)")->execute([(int)$uid, (int)$mid]);
    $st = $pdo->prepare("SELECT * FROM trn_mod_prog WHERE user_id=? AND module_id=?"); $st->execute([(int)$uid, (int)$mid]); $p = $st->fetch();
    $p['_hasSup'] = count(ln_supervisor_users($pdo, $uid)) > 0 ? 1 : 0;
    return $p;
}
function ln_emp($pdo, $uid) { try { $st = $pdo->prepare("SELECT * FROM hr_employees WHERE user_id=? AND active=1 ORDER BY id LIMIT 1"); $st->execute([(int)$uid]); return $st->fetch() ?: null; } catch (PDOException $e) { return null; } }
// کاربران بالادستِ مستقیم/غیرمستقیم در چارت
function ln_supervisor_users($pdo, $uid) {
    $e = ln_emp($pdo, $uid); if (!$e || !$e['position_id']) return [];
    $par = []; foreach ($pdo->query("SELECT id, parent_id FROM hr_positions")->fetchAll() as $r) $par[(int)$r['id']] = (int)$r['parent_id'];
    $up = []; $p = $par[(int)$e['position_id']] ?? 0; $guard = 0; while ($p && $guard++ < 20) { $up[] = $p; $p = $par[$p] ?? 0; }
    if (!$up) return [];
    $in = implode(',', array_map('intval', $up));
    return array_map('intval', $pdo->query("SELECT user_id FROM hr_employees WHERE active=1 AND user_id IS NOT NULL AND position_id IN ($in)")->fetchAll(PDO::FETCH_COLUMN));
}
// کاربر فعلی می‌تواند برای کاربر $uid تأیید/بازخورد بدهد؟ (سرپرست در چارت یا دارندهٔ «trainingReview.view»؛ خود فرد نه)
function ln_can_review($pdo, $uid) {
    if ((int)$uid === (int)($_SESSION['user_id'] ?? 0)) return false;
    if (has_cap($pdo, 'trainingReview.view')) return true;
    return in_array((int)($_SESSION['user_id'] ?? 0), ln_supervisor_users($pdo, $uid), true);
}
// مسیر/ماژول‌های فعال کاربر ← آیا این ماژول الان برایش باز است؟
function ln_open_module($pdo, $uid, $mid) {
    $st = $pdo->prepare("SELECT * FROM trn_assign WHERE user_id=? AND status='active'"); $st->execute([(int)$uid]);
    foreach ($st->fetchAll() as $a) {
        if ((int)$a['module_id'] === (int)$mid) return $a;
        if ($a['path_id']) {
            $q = $pdo->prepare("SELECT pm.module_id, (SELECT done_at FROM trn_mod_prog p WHERE p.user_id=? AND p.module_id=pm.module_id) d FROM trn_path_modules pm WHERE pm.path_id=? ORDER BY pm.sort_order, pm.module_id");
            $q->execute([(int)$uid, (int)$a['path_id']]);
            foreach ($q->fetchAll() as $r) { if ((int)$r['module_id'] === (int)$mid) return $a; if (empty($r['d'])) break; }
        }
    }
    fail('این ماژول الان برای شما باز نیست', 403);
}
function ln_check_station($pdo, $uid, $mid, $want) {
    ln_open_module($pdo, $uid, $mid);
    $m = ln_module($pdo, $mid); $p = ln_prog($pdo, $uid, $mid); $S = ln_stations($m);
    $i = array_search($want, $S, true); if ($i === false) fail('این ایستگاه برای ماژول تعریف نشده');
    for ($k = 0; $k < $i; $k++) if (!ln_station_done($p, $S[$k])) fail('اول ایستگاه قبلی را کامل کنید');
    return [$m, $p, $S];
}
// بعد از هر تغییر: اگر همهٔ ایستگاه‌ها تمام شد ← ماژول تمام؛ اگر همهٔ ماژول‌های تخصیص تمام شد ← تخصیص تمام
function ln_finalize($pdo, $uid, $mid) {
    $m = ln_module($pdo, $mid); $p = ln_prog($pdo, $uid, $mid);
    foreach (ln_stations($m) as $s) if (!ln_station_done($p, $s)) return;
    if (empty($p['done_at'])) {
        $pdo->prepare("UPDATE trn_mod_prog SET done_at=? WHERE id=?")->execute([ln_dt(), (int)$p['id']]);
        $ins = $pdo->prepare("INSERT IGNORE INTO trn_recall (user_id, module_id, stage) VALUES (?,?,?)"); foreach ([3, 30] as $d) $ins->execute([(int)$uid, (int)$mid, $d]);
    }
    foreach ($pdo->query("SELECT * FROM trn_assign WHERE user_id=" . (int)$uid . " AND status='active'")->fetchAll() as $a) {
        $ids = $a['module_id'] ? [(int)$a['module_id']] : array_map('intval', $pdo->query("SELECT module_id FROM trn_path_modules WHERE path_id=" . (int)$a['path_id'])->fetchAll(PDO::FETCH_COLUMN));
        if (!$ids) continue; $ok = true;
        foreach ($ids as $x) { $q = $pdo->prepare("SELECT done_at FROM trn_mod_prog WHERE user_id=? AND module_id=?"); $q->execute([(int)$uid, $x]); if (!$q->fetchColumn()) { $ok = false; break; } }
        if ($ok) $pdo->prepare("UPDATE trn_assign SET status='done', done_at=? WHERE id=?")->execute([ln_dt(), (int)$a['id']]);
    }
}
// مسیرهای «نقش» که سمت کاربر را شامل می‌شوند، یک‌بار برایش ثبت می‌شوند (جابه‌جایی سمت ← مسیر تازه)
function ln_sync_role($pdo, $uid) {
    $e = ln_emp($pdo, $uid); if (!$e) return; $pid = (int)$e['position_id'];
    foreach ($pdo->query("SELECT * FROM trn_paths WHERE active=1 AND kind='role'")->fetchAll() as $p) {
        $ps = array_values(array_filter(array_map('intval', explode(',', (string)$p['position_ids'])))); if (!$ps || !in_array($pid, $ps, true)) continue;
        $c = $pdo->prepare("SELECT COUNT(*) FROM trn_assign WHERE user_id=? AND path_id=?"); $c->execute([(int)$uid, (int)$p['id']]);
        if (!(int)$c->fetchColumn()) $pdo->prepare("INSERT INTO trn_assign (user_id, path_id, source) VALUES (?,?,'role')")->execute([(int)$uid, (int)$p['id']]);
    }
}
function ln_gl($v) { return mb_substr(trim((string)$v), 0, 1500); }
function ln_goal($in) { return json_encode(['g' => ln_gl($in['g'] ?? ''), 'r' => ln_gl($in['r'] ?? ''), 'o' => ln_gl($in['o'] ?? ''), 'w' => ln_gl($in['w'] ?? '')], JSON_UNESCAPED_UNICODE); }

switch ($action) {
    // ---------- یادگیرنده ----------
    case 'ln_my': {
        need($pdo, 'training.view'); $uid = (int)$_SESSION['user_id'];
        ln_sync_role($pdo, $uid);
        $as = $pdo->prepare("SELECT a.*, p.title path_title, p.kind path_kind, p.description path_desc FROM trn_assign a LEFT JOIN trn_paths p ON p.id=a.path_id WHERE a.user_id=? AND a.status<>'dropped' ORDER BY (a.status='active') DESC, a.id DESC"); $as->execute([$uid]); $assigns = $as->fetchAll();
        $mods = []; $ord = [];
        foreach ($assigns as &$a) {
            $ids = $a['module_id'] ? [(int)$a['module_id']] : array_map('intval', $pdo->query("SELECT module_id FROM trn_path_modules WHERE path_id=" . (int)$a['path_id'] . " ORDER BY sort_order, module_id")->fetchAll(PDO::FETCH_COLUMN));
            $a['modules'] = $ids; foreach ($ids as $i) $mods[$i] = 1;
        } unset($a);
        $mrows = []; $prog = [];
        if ($mods) {
            $in = implode(',', array_keys($mods));
            foreach ($pdo->query("SELECT * FROM trn_modules WHERE id IN ($in)")->fetchAll() as $m) { $mrows[] = ['id' => (int)$m['id'], 'title' => $m['title'], 'kind' => $m['kind'], 'summary' => $m['summary'], 'minutes' => (int)$m['minutes'], 'stations' => ln_stations($m),
                'practiceTitle' => $m['practice_title'], 'practiceDays' => (int)$m['practice_days'], 'passPct' => (int)$m['pass_pct'], 'maxAttempts' => (int)$m['max_attempts']]; }
            $q = $pdo->prepare("SELECT * FROM trn_mod_prog WHERE user_id=? AND module_id IN ($in)"); $q->execute([$uid]);
            foreach ($q->fetchAll() as $p) $prog[] = ['moduleId' => (int)$p['module_id'], 'learn' => !empty($p['learn_at']), 'practiceText' => $p['practice_text'], 'practiceStatus' => $p['practice_status'], 'practiceNote' => $p['practice_note'], 'reflect' => ln_arr($p['reflect']), 'reflectAt' => $p['reflect_at'],
                'examAttempts' => (int)$p['exam_attempts'], 'examBest' => $p['exam_best'] === null ? null : (int)$p['exam_best'], 'examPassed' => !empty($p['exam_passed_at']), 'pracStatus' => $p['prac_status'], 'pracNote' => $p['prac_note'], 'pracLevel' => $p['prac_level'] === null ? null : (int)$p['prac_level'],
                'coachSelf' => ln_arr($p['coach_self']), 'coachSup' => ln_arr($p['coach_sup']), 'coachSupAt' => $p['coach_sup_at'], 'doneAt' => $p['done_at']];
        }
        $rc = $pdo->prepare("SELECT r.module_id, r.stage, m.title, p.done_at FROM trn_recall r JOIN trn_modules m ON m.id=r.module_id JOIN trn_mod_prog p ON p.user_id=r.user_id AND p.module_id=r.module_id WHERE r.user_id=? AND r.taken_at IS NULL AND p.done_at IS NOT NULL AND DATE_ADD(p.done_at, INTERVAL r.stage DAY) <= NOW()"); $rc->execute([$uid]);
        $g = $pdo->prepare("SELECT source, scores, note, created_at FROM trn_growth WHERE user_id=? ORDER BY id DESC LIMIT 30"); $g->execute([$uid]);
        $me = ln_emp($pdo, $uid);
        reply(['assigns' => $assigns, 'modules' => $mrows, 'progress' => $prog, 'recalls' => $rc->fetchAll(), 'growth' => array_map(fn($r) => ['source' => $r['source'], 'scores' => ln_arr($r['scores']), 'note' => $r['note'], 'at' => $r['created_at']], $g->fetchAll()),
            'hasSupervisor' => count(ln_supervisor_users($pdo, $uid)) > 0, 'hasEmployee' => (bool)$me, 'axes' => LN_AXES]);
    }
    case 'ln_module': {
        need($pdo, 'training.view'); $uid = (int)$_SESSION['user_id']; $id = (int)($_GET['id'] ?? 0);
        if (!has_cap($pdo, 'trainingCourse.view')) ln_open_module($pdo, $uid, $id);
        $m = ln_module($pdo, $id);
        reply(['id' => (int)$m['id'], 'title' => $m['title'], 'lessons' => ln_arr($m['lessons']), 'practiceTitle' => $m['practice_title'], 'practiceText' => $m['practice_text'], 'practiceDays' => (int)$m['practice_days'], 'checklist' => ln_arr($m['checklist'])]);
    }
    case 'ln_learn_done': {
        need($pdo, 'training.view'); $in = input(); $uid = (int)$_SESSION['user_id']; $mid = (int)($in['moduleId'] ?? 0);
        [$m, $p] = ln_check_station($pdo, $uid, $mid, 'learn');
        if (empty($p['learn_at'])) $pdo->prepare("UPDATE trn_mod_prog SET learn_at=? WHERE id=?")->execute([ln_dt(), (int)$p['id']]);
        ln_finalize($pdo, $uid, $mid); reply(['ok' => true]);
    }
    case 'ln_practice_submit': {
        need($pdo, 'training.view'); $in = input(); $uid = (int)$_SESSION['user_id']; $mid = (int)($in['moduleId'] ?? 0);
        [$m, $p] = ln_check_station($pdo, $uid, $mid, 'practice');
        $txt = trim((string)($in['text'] ?? '')); if (mb_strlen($txt) < 10) fail('شرح کار انجام‌شده را کامل‌تر بنویسید (چه کردید، نتیجه چه شد)');
        $auto = !$p['_hasSup'];
        $pdo->prepare("UPDATE trn_mod_prog SET practice_text=?, practice_at=?, practice_status=?, practice_note=NULL WHERE id=?")->execute([mb_substr($txt, 0, 4000), ln_dt(), $auto ? 'approved' : 'pending', (int)$p['id']]);
        ln_finalize($pdo, $uid, $mid); reply(['ok' => true, 'auto' => $auto]);
    }
    case 'ln_reflect_save': {
        need($pdo, 'training.view'); $in = input(); $uid = (int)$_SESSION['user_id']; $mid = (int)($in['moduleId'] ?? 0);
        [$m, $p] = ln_check_station($pdo, $uid, $mid, 'reflect');
        $a = array_map('ln_gl', array_slice((array)($in['answers'] ?? []), 0, 4)); if (count($a) < 4) fail('به هر چهار سؤال جواب بدهید');
        foreach ($a as $x) if (mb_strlen($x) < 3) fail('به هر چهار سؤال جواب بدهید');
        $pdo->prepare("UPDATE trn_mod_prog SET reflect=?, reflect_at=? WHERE id=?")->execute([json_encode($a, JSON_UNESCAPED_UNICODE), ln_dt(), (int)$p['id']]);
        ln_finalize($pdo, $uid, $mid); reply(['ok' => true]);
    }
    case 'ln_exam_start': {
        need($pdo, 'training.view'); $in = input(); $uid = (int)$_SESSION['user_id']; $mid = (int)($in['moduleId'] ?? 0);
        [$m, $p] = ln_check_station($pdo, $uid, $mid, 'exam');
        if (!empty($p['exam_passed_at'])) fail('این آزمون را قبلاً گذرانده‌اید');
        if ((int)$p['exam_attempts'] >= (int)$m['max_attempts']) fail('تعداد دفعات مجاز آزمون تمام شده؛ سرپرست یا مسئول آموزش باید آزمون را برایتان باز کند');
        $qs = ln_arr($m['questions']); shuffle($qs); $qs = array_slice($qs, 0, max(1, min((int)$m['exam_count'], count($qs))));
        reply(['moduleId' => $mid, 'questions' => array_map(fn($q) => ['id' => $q['id'], 'q' => $q['q'], 'opts' => $q['opts']], $qs), 'passPct' => (int)$m['pass_pct'], 'attemptNo' => (int)$p['exam_attempts'] + 1, 'maxAttempts' => (int)$m['max_attempts']]);
    }
    case 'ln_exam_submit': {
        need($pdo, 'training.view'); $in = input(); $uid = (int)$_SESSION['user_id']; $mid = (int)($in['moduleId'] ?? 0);
        [$m, $p] = ln_check_station($pdo, $uid, $mid, 'exam');
        $bank = []; foreach (ln_arr($m['questions']) as $q) $bank[(string)$q['id']] = $q;
        $right = 0; $wrong = []; foreach ((array)($in['answers'] ?? []) as $qid => $idx) { if (!isset($bank[(string)$qid])) continue; $q = $bank[(string)$qid];
            if ((int)$idx === (int)$q['ans']) $right++; else $wrong[] = ['q' => $q['q'], 'right' => $q['opts'][(int)$q['ans']] ?? '', 'why' => (string)($q['why'] ?? '')]; }
        $total = $right + count($wrong); if (!$total) fail('پاسخ نامعتبر');
        $score = (int)round($right * 100 / $total); $passed = $score >= (int)$m['pass_pct'];
        $pdo->prepare("UPDATE trn_mod_prog SET exam_attempts=exam_attempts+1, exam_best=GREATEST(COALESCE(exam_best,0), ?), exam_passed_at=IF(?, COALESCE(exam_passed_at, ?), exam_passed_at) WHERE id=?")->execute([$score, $passed ? 1 : 0, ln_dt(), (int)$p['id']]);
        if ($passed) ln_finalize($pdo, $uid, $mid);
        reply(['score' => $score, 'passed' => $passed, 'wrong' => $wrong, 'right' => $right, 'total' => $total]);
    }
    case 'ln_coach_self': {
        need($pdo, 'training.view'); $in = input(); $uid = (int)$_SESSION['user_id']; $mid = (int)($in['moduleId'] ?? 0);
        [$m, $p] = ln_check_station($pdo, $uid, $mid, 'coach');
        $pdo->prepare("UPDATE trn_mod_prog SET coach_self=?, coach_self_at=? WHERE id=?")->execute([ln_goal($in), ln_dt(), (int)$p['id']]);
        ln_finalize($pdo, $uid, $mid); reply(['ok' => true]);
    }
    // مرور فاصله‌دار: ۳ سؤال تصادفی از همان ماژول؛ فقط برای ماندگاری، قفل نمی‌کند
    case 'ln_recall_start': {
        need($pdo, 'training.view'); $in = input(); $uid = (int)$_SESSION['user_id']; $mid = (int)($in['moduleId'] ?? 0); $m = ln_module($pdo, $mid);
        $qs = ln_arr($m['questions']); if (!$qs) fail('سؤالی ندارد'); shuffle($qs); $qs = array_slice($qs, 0, 3);
        reply(['moduleId' => $mid, 'stage' => (int)($in['stage'] ?? 3), 'questions' => array_map(fn($q) => ['id' => $q['id'], 'q' => $q['q'], 'opts' => $q['opts']], $qs)]);
    }
    case 'ln_recall_submit': {
        need($pdo, 'training.view'); $in = input(); $uid = (int)$_SESSION['user_id']; $mid = (int)($in['moduleId'] ?? 0); $m = ln_module($pdo, $mid);
        $bank = []; foreach (ln_arr($m['questions']) as $q) $bank[(string)$q['id']] = $q; $right = 0; $wrong = []; 
        foreach ((array)($in['answers'] ?? []) as $qid => $idx) { if (!isset($bank[(string)$qid])) continue; $q = $bank[(string)$qid]; if ((int)$idx === (int)$q['ans']) $right++; else $wrong[] = ['q' => $q['q'], 'right' => $q['opts'][(int)$q['ans']] ?? '', 'why' => (string)($q['why'] ?? '')]; }
        $t = $right + count($wrong); if (!$t) fail('پاسخ نامعتبر'); $score = (int)round($right * 100 / $t);
        $pdo->prepare("UPDATE trn_recall SET score=?, taken_at=? WHERE user_id=? AND module_id=? AND stage=?")->execute([$score, ln_dt(), $uid, $mid, (int)($in['stage'] ?? 3)]);
        reply(['score' => $score, 'wrong' => $wrong, 'total' => $t, 'right' => $right]);
    }
    // کتابخانهٔ دلخواه: مسیرهای رشد فردی + ماژول‌های مهارتی؛ هر زمان فقط یک آموزشِ دلخواهِ در حال انجام
    case 'ln_library': {
        need($pdo, 'training.view'); $uid = (int)$_SESSION['user_id'];
        $busy = $pdo->prepare("SELECT a.id, COALESCE(p.title, m.title) title FROM trn_assign a LEFT JOIN trn_paths p ON p.id=a.path_id LEFT JOIN trn_modules m ON m.id=a.module_id WHERE a.user_id=? AND a.source='self' AND a.status='active' LIMIT 1"); $busy->execute([$uid]);
        $paths = $pdo->query("SELECT p.id, p.title, p.description, (SELECT COUNT(*) FROM trn_path_modules x WHERE x.path_id=p.id) n FROM trn_paths p WHERE p.active=1 AND p.kind='growth' ORDER BY p.sort_order, p.id")->fetchAll();
        $mods = $pdo->query("SELECT id, title, summary, minutes FROM trn_modules WHERE active=1 AND kind='skill' ORDER BY title")->fetchAll();
        reply(['busy' => $busy->fetch() ?: null, 'paths' => $paths, 'modules' => $mods]);
    }
    case 'ln_self_start': {
        need($pdo, 'training.view'); $in = input(); $uid = (int)$_SESSION['user_id'];
        $b = $pdo->prepare("SELECT COUNT(*) FROM trn_assign WHERE user_id=? AND source='self' AND status='active'"); $b->execute([$uid]);
        if ((int)$b->fetchColumn()) fail('تا پایان آموزش دلخواه فعلی نمی‌توانید آموزش دیگری انتخاب کنید');
        $pid = (int)($in['pathId'] ?? 0); $mid = (int)($in['moduleId'] ?? 0);
        if ($pid) { $c = $pdo->prepare("SELECT COUNT(*) FROM trn_paths WHERE id=? AND kind='growth' AND active=1"); $c->execute([$pid]); if (!(int)$c->fetchColumn()) fail('مسیر پیدا نشد', 404); $pdo->prepare("INSERT INTO trn_assign (user_id, path_id, source) VALUES (?,?,'self')")->execute([$uid, $pid]); }
        elseif ($mid) { ln_module($pdo, $mid); $pdo->prepare("INSERT INTO trn_assign (user_id, module_id, source) VALUES (?,?,'self')")->execute([$uid, $mid]); }
        else fail('چیزی انتخاب نشده');
        reply(['ok' => true]);
    }

    // ---------- سرپرست / مربی ----------
    case 'ln_team': {
        need($pdo, 'training.view'); $me = (int)$_SESSION['user_id']; $all = has_cap($pdo, 'trainingReview.view'); $out = ['practice' => [], 'practical' => [], 'coach' => [], 'people' => []];
        $users = $pdo->query("SELECT DISTINCT user_id FROM trn_assign WHERE status<>'dropped'")->fetchAll(PDO::FETCH_COLUMN);
        $names = []; foreach ($pdo->query("SELECT id, full_name FROM users")->fetchAll() as $u) $names[(int)$u['id']] = $u['full_name'];
        foreach ($users as $u) { $u = (int)$u; if ($u === $me) continue; if (!$all && !in_array($me, ln_supervisor_users($pdo, $u), true)) continue;
            $out['people'][] = ['userId' => $u, 'name' => $names[$u] ?? ('#' . $u)];
            foreach ($pdo->query("SELECT p.*, m.title, m.practical, m.coaching, m.practice_title, m.checklist FROM trn_mod_prog p JOIN trn_modules m ON m.id=p.module_id WHERE p.user_id=$u")->fetchAll() as $p) {
                $base = ['progId' => (int)$p['id'], 'userId' => $u, 'name' => $names[$u] ?? '', 'moduleId' => (int)$p['module_id'], 'module' => $p['title']];
                if ($p['practice_status'] === 'pending') $out['practice'][] = $base + ['title' => $p['practice_title'], 'text' => $p['practice_text'], 'at' => $p['practice_at']];
                $mm = ln_module($pdo, $p['module_id']); $S = ln_stations($mm); $p['_hasSup'] = 1;
                $pre = true; foreach ($S as $s) { if ($s === 'practical') break; if (!ln_station_done($p, $s)) { $pre = false; break; } }
                if (!empty($p['practical']) && $pre && $p['prac_status'] !== 'approved') $out['practical'][] = $base + ['checklist' => ln_arr($p['checklist']), 'status' => $p['prac_status'], 'note' => $p['prac_note']];
                if (!empty($p['coaching']) && empty($p['coach_sup_at'])) { $pre2 = true; foreach ($S as $s) { if ($s === 'coach') break; if (!ln_station_done($p, $s)) { $pre2 = false; break; } } if ($pre2) $out['coach'][] = $base + ['self' => ln_arr($p['coach_self']), 'reflect' => ln_arr($p['reflect'])]; }
            } }
        reply($out);
    }
    case 'ln_review_practice': {
        need($pdo, 'training.view'); $in = input(); $st = $pdo->prepare("SELECT * FROM trn_mod_prog WHERE id=?"); $st->execute([(int)($in['progId'] ?? 0)]); $p = $st->fetch(); if (!$p) fail('پیدا نشد', 404);
        if (!ln_can_review($pdo, $p['user_id'])) fail('فقط سرپرست مستقیم یا مسئول آموزش می‌تواند', 403);
        $ok = !empty($in['approve']); if (!$ok && trim((string)($in['note'] ?? '')) === '') fail('برای «نیاز به اصلاح» دلیل را بنویسید');
        $pdo->prepare("UPDATE trn_mod_prog SET practice_status=?, practice_by=?, practice_note=? WHERE id=?")->execute([$ok ? 'approved' : 'rejected', (int)$_SESSION['user_id'], mb_substr((string)($in['note'] ?? ''), 0, 1500), (int)$p['id']]);
        ln_finalize($pdo, $p['user_id'], $p['module_id']); reply(['ok' => true]);
    }
    case 'ln_review_practical': {
        need($pdo, 'training.view'); $in = input(); $st = $pdo->prepare("SELECT * FROM trn_mod_prog WHERE id=?"); $st->execute([(int)($in['progId'] ?? 0)]); $p = $st->fetch(); if (!$p) fail('پیدا نشد', 404);
        if (!ln_can_review($pdo, $p['user_id'])) fail('فقط سرپرست مستقیم یا مسئول آموزش می‌تواند', 403);
        $checks = array_map(fn($x) => !empty($x) ? 1 : 0, (array)($in['checks'] ?? [])); $lv = max(1, min(5, (int)($in['level'] ?? 1)));
        $ok = !empty($in['approve']) && !in_array(0, $checks, true);
        $pdo->prepare("UPDATE trn_mod_prog SET prac_status=?, prac_by=?, prac_checks=?, prac_level=?, prac_note=?, prac_at=? WHERE id=?")->execute([$ok ? 'approved' : 'rejected', (int)$_SESSION['user_id'], json_encode($checks), $lv, mb_substr((string)($in['note'] ?? ''), 0, 1500), ln_dt(), (int)$p['id']]);
        ln_finalize($pdo, $p['user_id'], $p['module_id']); reply(['ok' => true, 'approved' => $ok]);
    }
    case 'ln_coach_sup': {
        need($pdo, 'training.view'); $in = input(); $st = $pdo->prepare("SELECT * FROM trn_mod_prog WHERE id=?"); $st->execute([(int)($in['progId'] ?? 0)]); $p = $st->fetch(); if (!$p) fail('پیدا نشد', 404);
        if (!ln_can_review($pdo, $p['user_id'])) fail('فقط سرپرست مستقیم یا مسئول آموزش می‌تواند', 403);
        $pdo->prepare("UPDATE trn_mod_prog SET coach_sup=?, coach_by=?, coach_sup_at=? WHERE id=?")->execute([ln_goal($in), (int)$_SESSION['user_id'], ln_dt(), (int)$p['id']]);
        ln_finalize($pdo, $p['user_id'], $p['module_id']); reply(['ok' => true]);
    }
    case 'ln_exam_reset': {
        need($pdo, 'training.view'); $in = input(); $st = $pdo->prepare("SELECT * FROM trn_mod_prog WHERE id=?"); $st->execute([(int)($in['progId'] ?? 0)]); $p = $st->fetch(); if (!$p) fail('پیدا نشد', 404);
        if (!ln_can_review($pdo, $p['user_id'])) fail('فقط سرپرست مستقیم یا مسئول آموزش می‌تواند', 403);
        $pdo->prepare("UPDATE trn_mod_prog SET exam_attempts=0 WHERE id=?")->execute([(int)$p['id']]); reply(['ok' => true]);
    }
    // ---------- پروفایل رشد (۸ محور، مقیاس ۱ تا ۵، سه منبع: خود / سرپرست / مدیر) ----------
    case 'ln_growth_save': {
        need($pdo, 'training.view'); $in = input(); $uid = (int)($in['userId'] ?? $_SESSION['user_id']); $me = (int)$_SESSION['user_id'];
        $src = $uid === $me ? 'self' : (has_cap($pdo, 'trainingReview.view') ? 'manager' : (in_array($me, ln_supervisor_users($pdo, $uid), true) ? 'supervisor' : ''));
        if ($src === '') fail('اجازهٔ ثبت ارزیابی برای این فرد را ندارید', 403);
        $sc = []; foreach (LN_AXES as $k => $l) { $v = (array)($in['scores'][$k] ?? []); $sc[$k] = ['s' => max(1, min(5, (int)($v['s'] ?? 3))), 'n' => ln_gl($v['n'] ?? '')]; }
        $pdo->prepare("INSERT INTO trn_growth (user_id, source, rater_id, scores, note) VALUES (?,?,?,?,?)")->execute([$uid, $src, $me, json_encode($sc, JSON_UNESCAPED_UNICODE), ln_gl($in['note'] ?? '')]);
        reply(['ok' => true]);
    }
    case 'ln_growth_list': {
        need($pdo, 'training.view'); $uid = (int)($_GET['userId'] ?? $_SESSION['user_id']); $me = (int)$_SESSION['user_id'];
        if ($uid !== $me && !ln_can_review($pdo, $uid) && !has_cap($pdo, 'trainingReport.view')) fail('دسترسی ندارید', 403);
        $q = $pdo->prepare("SELECT g.source, g.scores, g.note, g.created_at, u.full_name rater FROM trn_growth g LEFT JOIN users u ON u.id=g.rater_id WHERE g.user_id=? ORDER BY g.id DESC LIMIT 40"); $q->execute([$uid]);
        reply(['axes' => LN_AXES, 'rows' => array_map(fn($r) => ['source' => $r['source'], 'scores' => ln_arr($r['scores']), 'note' => $r['note'], 'at' => $r['created_at'], 'rater' => $r['rater']], $q->fetchAll())]);
    }

    // ---------- مدیریت ----------
    case 'ln_admin': {
        need($pdo, 'trainingCourse.view');
        $names = []; foreach ($pdo->query("SELECT id, full_name FROM users WHERE active=1")->fetchAll() as $u) $names[(int)$u['id']] = $u['full_name'];
        reply(['modules' => $pdo->query("SELECT * FROM trn_modules ORDER BY id")->fetchAll(), 'paths' => $pdo->query("SELECT * FROM trn_paths ORDER BY sort_order, id")->fetchAll(), 'pathModules' => $pdo->query("SELECT * FROM trn_path_modules ORDER BY path_id, sort_order")->fetchAll(),
            'assigns' => $pdo->query("SELECT a.*, COALESCE(p.title, m.title) title FROM trn_assign a LEFT JOIN trn_paths p ON p.id=a.path_id LEFT JOIN trn_modules m ON m.id=a.module_id WHERE a.status='active' ORDER BY a.id DESC LIMIT 300")->fetchAll(), 'users' => $names]);
    }
    case 'ln_module_save': {
        $in = input(); need($pdo, !empty($in['id']) ? 'trainingCourse.edit' : 'trainingCourse.create');
        $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 200); if ($title === '') fail('عنوان ماژول را بنویسید');
        $kind = in_array($in['kind'] ?? '', ['knowledge', 'skill', 'protocol'], true) ? $in['kind'] : 'skill';
        $les = array_values(array_filter(array_map(fn($l) => ['title' => mb_substr(trim((string)($l['title'] ?? '')), 0, 200), 'body' => (string)($l['body'] ?? ''), 'links' => array_values(array_filter(array_map(fn($k) => ['title' => mb_substr(trim((string)($k['title'] ?? '')), 0, 150), 'url' => trim((string)($k['url'] ?? ''))], (array)($l['links'] ?? [])), fn($k) => preg_match('#^https?://#i', $k['url'])))], (array)($in['lessons'] ?? [])), fn($l) => $l['title'] !== '' || trim($l['body']) !== ''));
        $qs = array_values(array_filter((array)($in['questions'] ?? []), fn($q) => !empty($q['q']) && is_array($q['opts'] ?? null) && count($q['opts']) >= 2));
        foreach ($qs as $i => &$q) { $q = ['id' => 'q' . ($i + 1) . '_' . substr(md5($q['q']), 0, 4), 'q' => (string)$q['q'], 'opts' => array_values(array_map('strval', $q['opts'])), 'ans' => max(0, min(count($q['opts']) - 1, (int)($q['ans'] ?? 0))), 'why' => (string)($q['why'] ?? '')]; } unset($q);
        $chk = array_values(array_filter(array_map(fn($x) => mb_substr(trim((string)$x), 0, 300), (array)($in['checklist'] ?? [])), fn($x) => $x !== ''));
        $v = [$title, $kind, (string)($in['summary'] ?? ''), json_encode($les, JSON_UNESCAPED_UNICODE), mb_substr((string)($in['practiceTitle'] ?? ''), 0, 200), trim((string)($in['practiceText'] ?? '')), max(1, min(60, (int)($in['practiceDays'] ?? 3))),
            json_encode($qs, JSON_UNESCAPED_UNICODE), max(1, min(100, (int)($in['passPct'] ?? 70))), max(1, min(20, (int)($in['maxAttempts'] ?? 2))), max(1, min(50, (int)($in['examCount'] ?? 5))), !empty($in['practical']) ? 1 : 0, json_encode($chk, JSON_UNESCAPED_UNICODE), !array_key_exists('coaching', $in) || !empty($in['coaching']) ? 1 : 0, max(1, min(600, (int)($in['minutes'] ?? 30)))];
        if (!empty($in['id'])) { $pdo->prepare("UPDATE trn_modules SET title=?, kind=?, summary=?, lessons=?, practice_title=?, practice_text=?, practice_days=?, questions=?, pass_pct=?, max_attempts=?, exam_count=?, practical=?, checklist=?, coaching=?, minutes=?, active=? WHERE id=?")->execute(array_merge($v, [!array_key_exists('active', $in) || !empty($in['active']) ? 1 : 0, (int)$in['id']])); reply(['ok' => true, 'id' => (int)$in['id']]); }
        $pdo->prepare("INSERT INTO trn_modules (title, kind, summary, lessons, practice_title, practice_text, practice_days, questions, pass_pct, max_attempts, exam_count, practical, checklist, coaching, minutes, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")->execute(array_merge($v, [(int)$_SESSION['user_id']]));
        reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
    }
    case 'ln_module_delete': {
        need($pdo, 'trainingCourse.delete'); $id = (int)(input()['id'] ?? 0);
        $c = $pdo->prepare("SELECT COUNT(*) FROM trn_mod_prog WHERE module_id=?"); $c->execute([$id]); if ((int)$c->fetchColumn()) { $pdo->prepare("UPDATE trn_modules SET active=0 WHERE id=?")->execute([$id]); reply(['ok' => true, 'archived' => true]); }
        $pdo->prepare("DELETE FROM trn_path_modules WHERE module_id=?")->execute([$id]); $pdo->prepare("DELETE FROM trn_modules WHERE id=?")->execute([$id]); reply(['ok' => true]);
    }
    case 'ln_path_save': {
        $in = input(); need($pdo, !empty($in['id']) ? 'trainingCourse.edit' : 'trainingCourse.create');
        $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 200); if ($title === '') fail('عنوان مسیر را بنویسید');
        $kind = ($in['kind'] ?? '') === 'growth' ? 'growth' : 'role'; $pos = implode(',', array_values(array_filter(array_map('intval', (array)($in['positionIds'] ?? [])))));
        if (!empty($in['id'])) { $id = (int)$in['id']; $pdo->prepare("UPDATE trn_paths SET title=?, description=?, kind=?, position_ids=?, active=? WHERE id=?")->execute([$title, (string)($in['description'] ?? ''), $kind, $pos, !array_key_exists('active', $in) || !empty($in['active']) ? 1 : 0, $id]); }
        else { $mx = (int)$pdo->query("SELECT COALESCE(MAX(sort_order),0) FROM trn_paths")->fetchColumn(); $pdo->prepare("INSERT INTO trn_paths (title, description, kind, position_ids, sort_order, created_by) VALUES (?,?,?,?,?,?)")->execute([$title, (string)($in['description'] ?? ''), $kind, $pos, $mx + 1, (int)$_SESSION['user_id']]); $id = (int)$pdo->lastInsertId(); }
        $pdo->prepare("DELETE FROM trn_path_modules WHERE path_id=?")->execute([$id]);
        $ins = $pdo->prepare("INSERT IGNORE INTO trn_path_modules (path_id, module_id, sort_order) VALUES (?,?,?)"); foreach (array_values(array_unique(array_map('intval', (array)($in['moduleIds'] ?? [])))) as $i => $mid) if ($mid) $ins->execute([$id, $mid, $i + 1]);
        reply(['ok' => true, 'id' => $id]);
    }
    case 'ln_path_delete': {
        need($pdo, 'trainingCourse.delete'); $id = (int)(input()['id'] ?? 0);
        $c = $pdo->prepare("SELECT COUNT(*) FROM trn_assign WHERE path_id=?"); $c->execute([$id]); if ((int)$c->fetchColumn()) { $pdo->prepare("UPDATE trn_paths SET active=0 WHERE id=?")->execute([$id]); reply(['ok' => true, 'archived' => true]); }
        $pdo->prepare("DELETE FROM trn_path_modules WHERE path_id=?")->execute([$id]); $pdo->prepare("DELETE FROM trn_paths WHERE id=?")->execute([$id]); reply(['ok' => true]);
    }
    case 'ln_assign': {
        need($pdo, 'trainingCourse.edit'); $in = input(); $pid = (int)($in['pathId'] ?? 0); $mid = (int)($in['moduleId'] ?? 0); if (!$pid && !$mid) fail('مسیر یا ماژول را انتخاب کنید');
        $users = array_values(array_unique(array_filter(array_map('intval', (array)($in['userIds'] ?? [])))));  if (!$users) fail('حداقل یک نفر را انتخاب کنید');
        $due = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($in['due'] ?? '')) ? $in['due'] : null; $n = 0;
        foreach ($users as $u) { $c = $pdo->prepare("SELECT COUNT(*) FROM trn_assign WHERE user_id=? AND status='active' AND IFNULL(path_id,0)=? AND IFNULL(module_id,0)=?"); $c->execute([$u, $pid, $mid]); if ((int)$c->fetchColumn()) continue;
            $pdo->prepare("INSERT INTO trn_assign (user_id, path_id, module_id, source, due_date, created_by) VALUES (?,?,?,'manager',?,?)")->execute([$u, $pid ?: null, $mid ?: null, $due, (int)$_SESSION['user_id']]); $n++; }
        reply(['ok' => true, 'created' => $n]);
    }
    case 'ln_assign_drop': { need($pdo, 'trainingCourse.edit'); $pdo->prepare("UPDATE trn_assign SET status='dropped' WHERE id=?")->execute([(int)(input()['id'] ?? 0)]); reply(['ok' => true]); }

    // ---------- گزارش و کارنامه ----------
    case 'ln_report': {
        need($pdo, 'trainingReport.view'); $out = [];
        $names = []; foreach ($pdo->query("SELECT id, full_name FROM users")->fetchAll() as $u) $names[(int)$u['id']] = $u['full_name'];
        foreach ($pdo->query("SELECT a.*, COALESCE(p.title, m.title) title FROM trn_assign a LEFT JOIN trn_paths p ON p.id=a.path_id LEFT JOIN trn_modules m ON m.id=a.module_id WHERE a.status<>'dropped' ORDER BY a.id DESC")->fetchAll() as $a) {
            $ids = $a['module_id'] ? [(int)$a['module_id']] : array_map('intval', $pdo->query("SELECT module_id FROM trn_path_modules WHERE path_id=" . (int)$a['path_id'])->fetchAll(PDO::FETCH_COLUMN));
            $done = 0; $best = []; $last = null; foreach ($ids as $mid) { $q = $pdo->prepare("SELECT done_at, exam_best FROM trn_mod_prog WHERE user_id=? AND module_id=?"); $q->execute([(int)$a['user_id'], $mid]); $r = $q->fetch(); if ($r) { if ($r['done_at']) { $done++; $last = max((string)$last, (string)$r['done_at']); } if ($r['exam_best'] !== null) $best[] = (int)$r['exam_best']; } }
            $out[] = ['assignId' => (int)$a['id'], 'userId' => (int)$a['user_id'], 'name' => $names[(int)$a['user_id']] ?? '', 'title' => $a['title'], 'source' => $a['source'], 'status' => $a['status'], 'due' => $a['due_date'], 'total' => count($ids), 'done' => $done, 'avg' => $best ? (int)round(array_sum($best) / count($best)) : null, 'last' => $last];
        }
        reply($out);
    }
    case 'ln_transcript': {
        need($pdo, 'training.view'); $uid = (int)($_GET['userId'] ?? $_SESSION['user_id']);
        if ($uid !== (int)$_SESSION['user_id'] && !ln_can_review($pdo, $uid) && !has_cap($pdo, 'trainingReport.view')) fail('دسترسی ندارید', 403);
        $q = $pdo->prepare("SELECT p.module_id, m.title, m.kind, p.done_at, p.exam_best, p.prac_level, p.learn_at FROM trn_mod_prog p JOIN trn_modules m ON m.id=p.module_id WHERE p.user_id=? ORDER BY COALESCE(p.done_at, p.learn_at) DESC"); $q->execute([$uid]);
        reply($q->fetchAll());
    }
}
