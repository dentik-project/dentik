<?php
// Dentik API — آموزش (نسخهٔ ۲، migration 0128).
// آموزش = فرایند «آموزش» (activities.system_key = 'training') با چهار مرحله: learn (یادگیری) ← exam (سنجش کتبی) ← prac (سنجش عملی) ← final (بازخورد).
// اسناد: مهارت و استراتژی در trn_modules (kind = skill | strategy)؛ پروتکل همان جدول protocols (کارت آموزشی‌اش — سؤال و معیار — در trn_modules با kind = protocol و protocol_id).
// مسیر هر نفر = مسیر آموزش سمتش در چارت (hr_positions.learn_path): «m12» = سند ۱۲، «p5» = پروتکل ۵؛ هر موضوع فقط بعد از تمام شدن موضوع قبلی باز می‌شود.
// Included by api.php; reply() and fail() end the request.

const LN_STEPS = ['learn', 'exam', 'prac', 'final'];
function ln_arr($s) { $a = json_decode((string)$s, true); return is_array($a) ? $a : []; }
function ln_dt() { return date('Y-m-d H:i:s'); }
function ln_ids($s) { return array_values(array_filter(array_map('trim', explode(',', (string)$s)), fn($x) => $x !== '')); }
function ln_emp($pdo, $uid) { try { $st = $pdo->prepare("SELECT * FROM hr_employees WHERE user_id=? AND active=1 ORDER BY id LIMIT 1"); $st->execute([(int)$uid]); return $st->fetch() ?: null; } catch (PDOException $e) { return null; } }
function ln_position($pdo, $posId) { if (!$posId) return null; $st = $pdo->prepare("SELECT * FROM hr_positions WHERE id=?"); $st->execute([(int)$posId]); return $st->fetch() ?: null; }
// کاربران بالادستِ مستقیم/غیرمستقیم در چارت
function ln_supervisor_users($pdo, $uid) {
    $e = ln_emp($pdo, $uid); if (!$e || !$e['position_id']) return [];
    $par = []; foreach ($pdo->query("SELECT id, parent_id FROM hr_positions")->fetchAll() as $r) $par[(int)$r['id']] = (int)$r['parent_id'];
    $up = []; $p = $par[(int)$e['position_id']] ?? 0; $guard = 0; while ($p && $guard++ < 20) { $up[] = $p; $p = $par[$p] ?? 0; }
    if (!$up) return [];
    return array_map('intval', $pdo->query("SELECT user_id FROM hr_employees WHERE active=1 AND user_id IS NOT NULL AND position_id IN (" . implode(',', array_map('intval', $up)) . ")")->fetchAll(PDO::FETCH_COLUMN));
}
// کاربر فعلی می‌تواند کار آموزشیِ $uid را بسنجد و بازخورد بدهد؟ (سرپرست در چارت یا «trainingReview.view»؛ خود فرد نه)
function ln_can_review($pdo, $uid) {
    if ((int)$uid === (int)($_SESSION['user_id'] ?? 0)) return false;
    if (has_cap($pdo, 'trainingReview.view')) return true;
    return in_array((int)($_SESSION['user_id'] ?? 0), ln_supervisor_users($pdo, $uid), true);
}
function ln_can_see($pdo, $uid) { return (int)$uid === (int)$_SESSION['user_id'] || ln_can_review($pdo, $uid) || has_cap($pdo, 'trainingReport.view'); }
// مسیر آموزش کاربر (کلیدهای موضوع به ترتیب)
function ln_path_of($pdo, $uid) { $e = ln_emp($pdo, $uid); $p = $e ? ln_position($pdo, $e['position_id']) : null; return $p ? ln_ids($p['learn_path'] ?? '') : []; }
// موضوع: عنوان، نوع، متن، سؤال‌ها، معیارهای سنجش عملی
function ln_item($pdo, $key, $full = false) {
    $t = substr((string)$key, 0, 1); $id = (int)substr((string)$key, 1);
    if ($t === 'm') {
        $st = $pdo->prepare("SELECT * FROM trn_modules WHERE id=?"); $st->execute([$id]); $m = $st->fetch(); if (!$m) return null;
        $it = ['key' => $key, 'title' => $m['title'], 'kind' => $m['kind'], 'summary' => (string)$m['summary'], 'card' => $m];
        if ($full) $it['lessons'] = ln_arr($m['lessons']);
        return $it;
    }
    if ($t === 'p') {
        $st = $pdo->prepare("SELECT id, title, body FROM protocols WHERE id=?"); $st->execute([$id]); $p = $st->fetch(); if (!$p) return null;
        $st = $pdo->prepare("SELECT * FROM trn_modules WHERE kind='protocol' AND protocol_id=? ORDER BY id LIMIT 1"); $st->execute([$id]); $card = $st->fetch() ?: null;
        $it = ['key' => $key, 'title' => $p['title'], 'kind' => 'protocol', 'summary' => $card ? (string)$card['summary'] : '', 'card' => $card];
        if ($full) $it['html'] = (string)$p['body'];
        return $it;
    }
    return null;
}
function ln_card_q($it) { return $it['card'] ? ln_arr($it['card']['questions']) : []; }
function ln_card_chk($it) { return $it['card'] ? array_values(array_filter(ln_arr($it['card']['checklist']))) : []; }
function ln_prog($pdo, $uid, $key) {
    $pdo->prepare("INSERT IGNORE INTO trn_item_prog (user_id, item) VALUES (?,?)")->execute([(int)$uid, $key]);
    $st = $pdo->prepare("SELECT * FROM trn_item_prog WHERE user_id=? AND item=?"); $st->execute([(int)$uid, $key]); return $st->fetch();
}
// وضعیت مرحله‌ها؛ سندِ بی‌سؤال سنجش کتبی ندارد (خودکار رد می‌شود)
function ln_steps_state($it, $p) {
    $hasQ = count(ln_card_q($it)) > 0;
    return ['learn' => !empty($p['learn_at']), 'exam' => !$hasQ || !empty($p['exam_passed_at']), 'prac' => ($p['prac_status'] ?? '') === 'approved', 'final' => !empty($p['final_at'])];
}
function ln_cur_step($S) { foreach (LN_STEPS as $s) if (empty($S[$s])) return $s; return null; }
// موضوع برای کاربر باز است؟ (در مسیرش هست و همهٔ موضوع‌های قبلی تمام شده)
function ln_check_open($pdo, $uid, $key) {
    $path = ln_path_of($pdo, $uid); $i = array_search($key, $path, true);
    if ($i === false) fail('این موضوع در مسیر آموزش شما نیست', 403);
    for ($k = 0; $k < $i; $k++) { $st = $pdo->prepare("SELECT done_at FROM trn_item_prog WHERE user_id=? AND item=?"); $st->execute([(int)$uid, $path[$k]]); if (!$st->fetchColumn()) fail('اول موضوع قبلی مسیر را تمام کنید', 403); }
    $it = ln_item($pdo, $key); if (!$it) fail('موضوع پیدا نشد', 404);
    return $it;
}
function ln_need_step($pdo, $uid, $key, $step) {
    $it = ln_check_open($pdo, $uid, $key); $p = ln_prog($pdo, $uid, $key); $S = ln_steps_state($it, $p);
    foreach (LN_STEPS as $s) { if ($s === $step) break; if (empty($S[$s])) fail('اول مرحلهٔ قبلی را کامل کنید'); }
    return [$it, $p];
}
function ln_finalize($pdo, $uid, $key) {
    $it = ln_item($pdo, $key); $p = ln_prog($pdo, $uid, $key); if (!$it) return;
    $S = ln_steps_state($it, $p);
    if (!array_filter($S, fn($x) => !$x) && empty($p['done_at'])) $pdo->prepare("UPDATE trn_item_prog SET done_at=? WHERE id=?")->execute([ln_dt(), (int)$p['id']]);
}
function ln_prog_out($p) {
    return ['learnAt' => $p['learn_at'], 'examAttempts' => (int)$p['exam_attempts'], 'examBest' => $p['exam_best'] === null ? null : (int)$p['exam_best'], 'examPassed' => !empty($p['exam_passed_at']),
        'pracStatus' => $p['prac_status'], 'pracNote' => $p['prac_note'], 'pracChecks' => ln_arr($p['prac_checks']), 'pracAt' => $p['prac_at'], 'finalAt' => $p['final_at'], 'doneAt' => $p['done_at']];
}
// مسیر یک کاربر با وضعیت هر موضوع
function ln_path_model($pdo, $uid) {
    $path = ln_path_of($pdo, $uid); $out = []; $prevDone = true;
    $st = $pdo->prepare("SELECT * FROM trn_item_prog WHERE user_id=?"); $st->execute([(int)$uid]); $prog = []; foreach ($st->fetchAll() as $p) $prog[$p['item']] = $p;
    $fc = $pdo->prepare("SELECT item, COUNT(*) n FROM trn_feedback WHERE user_id=? GROUP BY item"); $fc->execute([(int)$uid]); $fbn = []; foreach ($fc->fetchAll() as $r) $fbn[$r['item']] = (int)$r['n'];
    foreach ($path as $key) {
        $it = ln_item($pdo, $key); if (!$it) continue;
        $p = $prog[$key] ?? ['learn_at' => null, 'exam_attempts' => 0, 'exam_best' => null, 'exam_passed_at' => null, 'prac_status' => null, 'prac_note' => null, 'prac_checks' => null, 'prac_at' => null, 'final_at' => null, 'done_at' => null];
        $S = ln_steps_state($it, $p); $done = !empty($p['done_at']);
        $out[] = ['key' => $key, 'title' => $it['title'], 'kind' => $it['kind'], 'summary' => $it['summary'], 'steps' => $S, 'cur' => $done ? null : ln_cur_step($S), 'hasExam' => count(ln_card_q($it)) > 0,
            'passPct' => $it['card'] ? (int)$it['card']['pass_pct'] : 70, 'maxAttempts' => $it['card'] ? (int)$it['card']['max_attempts'] : 2, 'checklist' => ln_card_chk($it),
            'prog' => ln_prog_out($p), 'done' => $done, 'open' => $prevDone, 'feedback' => $fbn[$key] ?? 0];
        $prevDone = $prevDone && $done;
    }
    return $out;
}
// مراحل فرایند «آموزش» (عنوان و پروتکل هر مرحله، از بخش فرایندها)
function ln_process($pdo) {
    try {
        $p = $pdo->query("SELECT id, title, purpose FROM activities WHERE parent_id IS NULL AND system_key='training' LIMIT 1")->fetch(); if (!$p) return null;
        $st = $pdo->prepare("SELECT a.title, p.body FROM activities a LEFT JOIN protocols p ON p.id=a.protocol_id WHERE a.parent_id=? AND a.active=1 ORDER BY a.step_order, a.id"); $st->execute([(int)$p['id']]);
        $rows = $st->fetchAll(); $steps = [];
        foreach (LN_STEPS as $i => $k) $steps[$k] = ['title' => $rows[$i]['title'] ?? null, 'protocol' => $rows[$i]['body'] ?? ''];
        return ['id' => (int)$p['id'], 'title' => $p['title'], 'steps' => $steps];
    } catch (PDOException $e) { return null; }
}
function ln_doc_out($m) {
    return ['id' => (int)$m['id'], 'title' => $m['title'], 'kind' => $m['kind'], 'summary' => (string)$m['summary'], 'protocolId' => (int)($m['protocol_id'] ?? 0), 'active' => (int)$m['active'] === 1,
        'nLessons' => count(ln_arr($m['lessons'])), 'nQuestions' => count(ln_arr($m['questions'])), 'nChecks' => count(array_filter(ln_arr($m['checklist']))), 'updatedAt' => $m['updated_at'] ?? null, 'createdAt' => $m['created_at']];
}

switch ($action) {
    // ---------- اسناد (عملیات › اسناد › مهارت / استراتژی؛ کارت آموزشی پروتکل‌ها) ----------
    case 'ln_docs': {
        if (!(has_cap($pdo, 'training.view') || has_cap($pdo, 'trainingCourse.view') || has_cap($pdo, 'position.view') || has_cap($pdo, 'brand.view') || has_cap($pdo, 'protocol.view') || has_cap($pdo, 'process.view'))) fail('دسترسی ندارید', 403);
        try { $rows = $pdo->query("SELECT * FROM trn_modules WHERE kind IN ('skill','strategy','protocol') ORDER BY title")->fetchAll(); } catch (PDOException $e) { $rows = []; }
        reply(['docs' => array_map('ln_doc_out', $rows)]);
    }
    // ---------- طراحی مسیر آموزش هر سمت (تب «طراحی مسیر آموزش») ----------
    case 'ln_paths': {
        need($pdo, 'trainingPath.view');
        $pos = []; foreach ($pdo->query("SELECT p.id, p.title, p.parent_id, p.learn_path, (SELECT COUNT(*) FROM hr_employees e WHERE e.position_id=p.id AND e.active=1) AS emps FROM hr_positions p ORDER BY p.sort_order, p.id")->fetchAll() as $r)
            $pos[] = ['id' => (int)$r['id'], 'title' => $r['title'], 'parentId' => (int)$r['parent_id'], 'emps' => (int)$r['emps'], 'path' => ln_ids($r['learn_path'] ?? '')];
        $items = [];
        try { foreach ($pdo->query("SELECT id, title, kind, active FROM trn_modules WHERE kind IN ('skill','strategy') ORDER BY title")->fetchAll() as $m) $items[] = ['key' => 'm' . $m['id'], 'title' => $m['title'], 'kind' => $m['kind'], 'active' => (int)$m['active']]; } catch (PDOException $e) {}
        try { foreach ($pdo->query("SELECT id, title FROM protocols ORDER BY title")->fetchAll() as $m) $items[] = ['key' => 'p' . $m['id'], 'title' => $m['title'], 'kind' => 'protocol', 'active' => 1]; } catch (PDOException $e) {}
        reply(['positions' => $pos, 'items' => $items]);
    }
    case 'ln_path_save': {
        need($pdo, 'trainingPath.edit');
        $in = input(); $id = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT id, skill_ids, protocol_ids, strategy_ids FROM hr_positions WHERE id=?"); $st->execute([$id]); $p = $st->fetch(); if (!$p) fail('سمت پیدا نشد', 404);
        $keys = array_values(array_unique(array_filter(array_map(fn($x) => trim((string)$x), (array)($in['path'] ?? [])), fn($x) => preg_match('/^[mp]\d+$/', $x))));
        $sk = ln_ids($p['skill_ids'] ?? ''); $pr = ln_ids($p['protocol_ids'] ?? ''); $stg = ln_ids($p['strategy_ids'] ?? '');
        $ok = [];
        foreach ($keys as $k) {
            $item = ln_item($pdo, $k); if (!$item) continue;   // سند یا پروتکل حذف‌شده
            $ok[] = $k; $n = substr($k, 1);
            if ($k[0] === 'p') { if (!in_array($n, $pr, true)) $pr[] = $n; }
            elseif ($item['kind'] === 'skill') { if (!in_array($n, $sk, true)) $sk[] = $n; }
            else { if (!in_array($n, $stg, true)) $stg[] = $n; }
        }
        $pdo->prepare("UPDATE hr_positions SET learn_path=?, skill_ids=?, protocol_ids=?, strategy_ids=? WHERE id=?")->execute([implode(',', array_slice($ok, 0, 200)), implode(',', $sk), implode(',', $pr), implode(',', $stg), $id]);
        reply(['ok' => true, 'path' => $ok]);
    }
    case 'ln_doc': {
        $id = (int)($_GET['id'] ?? 0); $pid = (int)($_GET['protocolId'] ?? 0);
        if (!(has_cap($pdo, 'training.view') || has_cap($pdo, 'trainingCourse.view'))) fail('دسترسی ندارید', 403);
        $st = $pid ? $pdo->prepare("SELECT * FROM trn_modules WHERE kind='protocol' AND protocol_id=? ORDER BY id LIMIT 1") : $pdo->prepare("SELECT * FROM trn_modules WHERE id=?");
        $st->execute([$pid ?: $id]); $m = $st->fetch();
        if (!$m) { if ($pid) reply(null); fail('سند پیدا نشد', 404); }
        $edit = has_cap($pdo, 'trainingCourse.view');
        reply(ln_doc_out($m) + ['lessons' => ln_arr($m['lessons']), 'questions' => $edit ? ln_arr($m['questions']) : [], 'checklist' => ln_arr($m['checklist']),
            'passPct' => (int)$m['pass_pct'], 'maxAttempts' => (int)$m['max_attempts'], 'examCount' => (int)$m['exam_count']]);
    }
    case 'ln_doc_save': {
        $in = input(); $id = (int)($in['id'] ?? 0);
        need($pdo, $id ? 'trainingCourse.edit' : 'trainingCourse.create');
        $kind = in_array($in['kind'] ?? '', ['skill', 'strategy', 'protocol'], true) ? $in['kind'] : 'skill';
        $pid = $kind === 'protocol' ? (int)($in['protocolId'] ?? 0) : null;
        $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 200);
        if ($kind === 'protocol') { $st = $pdo->prepare("SELECT title FROM protocols WHERE id=?"); $st->execute([$pid]); $pt = $st->fetchColumn(); if ($pt === false) fail('پروتکل پیدا نشد'); $title = $title ?: (string)$pt; }
        if ($title === '') fail('عنوان را بنویسید');
        $qs = []; foreach ((array)($in['questions'] ?? []) as $i => $q) { $opts = array_values(array_filter(array_map(fn($o) => mb_substr(trim((string)$o), 0, 300), (array)($q['opts'] ?? [])), fn($o) => $o !== ''));
            if (trim((string)($q['q'] ?? '')) === '' || count($opts) < 2) continue; $qs[] = ['id' => (string)($q['id'] ?? ('q' . ($i + 1) . '_' . mt_rand(100, 9999))), 'q' => mb_substr(trim((string)$q['q']), 0, 500), 'opts' => $opts, 'ans' => max(0, min(count($opts) - 1, (int)($q['ans'] ?? 0))), 'why' => mb_substr(trim((string)($q['why'] ?? '')), 0, 500)]; }
        $lessons = []; foreach ((array)($in['lessons'] ?? []) as $l) { if (trim((string)($l['title'] ?? '')) === '' && trim((string)($l['body'] ?? '')) === '') continue;
            $lessons[] = ['title' => mb_substr(trim((string)($l['title'] ?? '')), 0, 200), 'body' => mb_substr((string)($l['body'] ?? ''), 0, 20000), 'links' => array_slice(array_values(array_filter((array)($l['links'] ?? []), fn($k) => preg_match('#^https?://#', (string)($k['url'] ?? '')))), 0, 10)]; }
        $chk = array_values(array_filter(array_map(fn($x) => mb_substr(trim((string)$x), 0, 300), (array)($in['checklist'] ?? []))));
        $vals = [$title, $kind, mb_substr(trim((string)($in['summary'] ?? '')), 0, 1000), json_encode($lessons, JSON_UNESCAPED_UNICODE), json_encode($qs, JSON_UNESCAPED_UNICODE),
            max(10, min(100, (int)($in['passPct'] ?? 70))), max(1, min(9, (int)($in['maxAttempts'] ?? 2))), max(1, min(50, (int)($in['examCount'] ?? 5))), json_encode($chk, JSON_UNESCAPED_UNICODE), $chk ? 1 : 0, isset($in['active']) && !$in['active'] ? 0 : 1, $pid ?: null, ln_dt()];
        if ($id) { $vals[] = $id; $pdo->prepare("UPDATE trn_modules SET title=?, kind=?, summary=?, lessons=?, questions=?, pass_pct=?, max_attempts=?, exam_count=?, checklist=?, practical=?, active=?, protocol_id=?, updated_at=? WHERE id=?")->execute($vals); }
        else { $vals[] = (int)$_SESSION['user_id']; $pdo->prepare("INSERT INTO trn_modules (title, kind, summary, lessons, questions, pass_pct, max_attempts, exam_count, checklist, practical, active, protocol_id, updated_at, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")->execute($vals); $id = (int)$pdo->lastInsertId(); }
        reply(['ok' => true, 'id' => $id]);
    }
    case 'ln_doc_delete': {
        need($pdo, 'trainingCourse.delete'); $id = (int)(input()['id'] ?? 0);
        $key = 'm' . $id; $used = false;
        foreach ($pdo->query("SELECT learn_path, skill_ids, strategy_ids FROM hr_positions")->fetchAll() as $r) if (in_array($key, ln_ids($r['learn_path']), true) || in_array((string)$id, ln_ids($r['skill_ids']), true) || in_array((string)$id, ln_ids($r['strategy_ids']), true)) $used = true;
        $st = $pdo->prepare("SELECT COUNT(*) FROM trn_item_prog WHERE item=?"); $st->execute([$key]);
        if ($used || (int)$st->fetchColumn()) { $pdo->prepare("UPDATE trn_modules SET active=0 WHERE id=?")->execute([$id]); reply(['ok' => true, 'soft' => true]); }
        $pdo->prepare("DELETE FROM trn_modules WHERE id=?")->execute([$id]); reply(['ok' => true]);
    }

    // ---------- یادگیرنده ----------
    case 'ln_my': {
        need($pdo, 'training.view'); $uid = (int)$_SESSION['user_id'];
        $e = ln_emp($pdo, $uid); $pos = $e ? ln_position($pdo, $e['position_id']) : null;
        reply(['hasEmployee' => (bool)$e, 'position' => $pos ? ['id' => (int)$pos['id'], 'title' => $pos['title'], 'jobDesc' => (string)($pos['job_desc'] ?? '')] : null,
            'items' => ln_path_model($pdo, $uid), 'process' => ln_process($pdo), 'hasSupervisor' => count(ln_supervisor_users($pdo, $uid)) > 0]);
    }
    // متن یک موضوع (برای یادگیری) — بدون پاسخ سؤال‌ها
    case 'ln_item': {
        need($pdo, 'training.view'); $uid = (int)($_GET['userId'] ?? $_SESSION['user_id']); $key = (string)($_GET['key'] ?? '');
        if ($uid !== (int)$_SESSION['user_id']) { if (!ln_can_see($pdo, $uid)) fail('دسترسی ندارید', 403); }
        else ln_check_open($pdo, $uid, $key);
        $it = ln_item($pdo, $key, true); if (!$it) fail('موضوع پیدا نشد', 404);
        reply(['key' => $key, 'title' => $it['title'], 'kind' => $it['kind'], 'summary' => $it['summary'], 'lessons' => $it['lessons'] ?? [], 'html' => $it['html'] ?? '', 'checklist' => ln_card_chk($it)]);
    }
    case 'ln_learn_done': {
        need($pdo, 'training.view'); $uid = (int)$_SESSION['user_id']; $key = (string)(input()['key'] ?? '');
        [$it, $p] = ln_need_step($pdo, $uid, $key, 'learn');
        if (empty($p['learn_at'])) $pdo->prepare("UPDATE trn_item_prog SET learn_at=? WHERE id=?")->execute([ln_dt(), (int)$p['id']]);
        ln_finalize($pdo, $uid, $key); reply(['ok' => true]);
    }
    case 'ln_exam_start': {
        need($pdo, 'training.view'); $uid = (int)$_SESSION['user_id']; $key = (string)(input()['key'] ?? '');
        [$it, $p] = ln_need_step($pdo, $uid, $key, 'exam'); $c = $it['card'];
        if (!empty($p['exam_passed_at'])) fail('این آزمون را قبلاً گذرانده‌اید');
        if ((int)$p['exam_attempts'] >= (int)$c['max_attempts']) fail('فرصت‌های آزمون تمام شده؛ مربی باید آزمون را دوباره برایتان باز کند');
        $qs = ln_card_q($it); shuffle($qs); $qs = array_slice($qs, 0, max(1, min((int)$c['exam_count'], count($qs))));
        reply(['key' => $key, 'questions' => array_map(fn($q) => ['id' => $q['id'], 'q' => $q['q'], 'opts' => $q['opts']], $qs), 'passPct' => (int)$c['pass_pct'], 'attemptNo' => (int)$p['exam_attempts'] + 1, 'maxAttempts' => (int)$c['max_attempts']]);
    }
    case 'ln_exam_submit': {
        need($pdo, 'training.view'); $in = input(); $uid = (int)$_SESSION['user_id']; $key = (string)($in['key'] ?? '');
        [$it, $p] = ln_need_step($pdo, $uid, $key, 'exam'); $c = $it['card'];
        if ((int)$p['exam_attempts'] >= (int)$c['max_attempts'] && empty($p['exam_passed_at'])) fail('فرصت‌های آزمون تمام شده');
        $bank = []; foreach (ln_card_q($it) as $q) $bank[(string)$q['id']] = $q;
        $right = 0; $wrong = []; foreach ((array)($in['answers'] ?? []) as $qid => $idx) { if (!isset($bank[(string)$qid])) continue; $q = $bank[(string)$qid];
            if ((int)$idx === (int)$q['ans']) $right++; else $wrong[] = ['q' => $q['q'], 'right' => $q['opts'][(int)$q['ans']] ?? '', 'why' => (string)($q['why'] ?? '')]; }
        $total = $right + count($wrong); if (!$total) fail('پاسخ نامعتبر');
        $score = (int)round($right * 100 / $total); $passed = $score >= (int)$c['pass_pct'];
        $pdo->prepare("UPDATE trn_item_prog SET exam_attempts=exam_attempts+1, exam_best=GREATEST(COALESCE(exam_best,0), ?), exam_passed_at=IF(?, COALESCE(exam_passed_at, ?), exam_passed_at) WHERE id=?")->execute([$score, $passed ? 1 : 0, ln_dt(), (int)$p['id']]);
        if ($passed) ln_finalize($pdo, $uid, $key);
        reply(['score' => $score, 'passed' => $passed, 'wrong' => $wrong, 'right' => $right, 'total' => $total]);
    }
    // سنجش عملی: یادگیرنده اعلام آمادگی می‌کند؛ بدون سرپرست در چارت خودکار تأیید می‌شود
    case 'ln_prac_request': {
        need($pdo, 'training.view'); $uid = (int)$_SESSION['user_id']; $key = (string)(input()['key'] ?? '');
        [$it, $p] = ln_need_step($pdo, $uid, $key, 'prac');
        if (($p['prac_status'] ?? '') === 'approved') fail('این مرحله قبلاً تأیید شده');
        $auto = !ln_supervisor_users($pdo, $uid);
        $pdo->prepare("UPDATE trn_item_prog SET prac_status=?, prac_req_at=?, prac_at=? WHERE id=?")->execute([$auto ? 'approved' : 'pending', ln_dt(), $auto ? ln_dt() : null, (int)$p['id']]);
        ln_finalize($pdo, $uid, $key); reply(['ok' => true, 'auto' => $auto]);
    }
    // مرحلهٔ بازخورد: اولین بازخوردِ این مرحله موضوع را تمام می‌کند
    case 'ln_fb_send': {
        need($pdo, 'training.view'); $in = input(); $me = (int)$_SESSION['user_id'];
        $uid = (int)($in['userId'] ?? $me); $key = (string)($in['key'] ?? ''); $step = in_array($in['step'] ?? '', LN_STEPS, true) ? $in['step'] : 'learn';
        $body = mb_substr(trim((string)($in['body'] ?? '')), 0, 4000); if ($body === '') fail('متن بازخورد را بنویسید');
        if ($uid !== $me) { if (!ln_can_review($pdo, $uid)) fail('دسترسی ندارید', 403); if (!ln_item($pdo, $key)) fail('موضوع پیدا نشد', 404); }
        elseif ($step === 'final') { [$it, $p] = ln_need_step($pdo, $uid, $key, 'final'); }
        else ln_check_open($pdo, $uid, $key);
        $pdo->prepare("INSERT INTO trn_feedback (user_id, item, step, author_id, body) VALUES (?,?,?,?,?)")->execute([$uid, $key, $step, $me, $body]);
        if ($uid === $me && $step === 'final') { $p = ln_prog($pdo, $uid, $key); if (empty($p['final_at'])) $pdo->prepare("UPDATE trn_item_prog SET final_at=? WHERE id=?")->execute([ln_dt(), (int)$p['id']]); ln_finalize($pdo, $uid, $key); }
        reply(['ok' => true]);
    }
    case 'ln_fb_list': {
        need($pdo, 'training.view'); $uid = (int)($_GET['userId'] ?? $_SESSION['user_id']); $key = (string)($_GET['key'] ?? '');
        if (!ln_can_see($pdo, $uid)) fail('دسترسی ندارید', 403);
        $st = $pdo->prepare("SELECT f.id, f.step, f.body, f.created_at, f.author_id, u.full_name FROM trn_feedback f LEFT JOIN users u ON u.id=f.author_id WHERE f.user_id=? AND f.item=? ORDER BY f.id"); $st->execute([$uid, $key]);
        reply($st->fetchAll());
    }

    // ---------- مربی (سرپرست در چارت یا trainingReview.view) ----------
    case 'ln_team': {
        need($pdo, 'training.view'); $me = (int)$_SESSION['user_id'];
        $all = has_cap($pdo, 'trainingReview.view'); $people = [];
        try { $rows = $pdo->query("SELECT e.user_id, e.full_name, p.title pos_title, p.learn_path FROM hr_employees e LEFT JOIN hr_positions p ON p.id=e.position_id WHERE e.active=1 AND e.user_id IS NOT NULL")->fetchAll(); } catch (PDOException $e) { $rows = []; }
        foreach ($rows as $r) {
            $u = (int)$r['user_id']; if ($u === $me) continue;
            if (!$all && !in_array($me, ln_supervisor_users($pdo, $u), true)) continue;
            $items = ln_path_model($pdo, $u); if (!$items) continue;
            $people[] = ['userId' => $u, 'name' => $r['full_name'], 'position' => $r['pos_title'], 'items' => $items];
        }
        $fb = [];
        if ($people) {
            $ids = implode(',', array_map(fn($x) => (int)$x['userId'], $people));
            $fb = $pdo->query("SELECT f.id, f.user_id, f.item, f.step, f.body, f.created_at, f.author_id, u.full_name FROM trn_feedback f LEFT JOIN users u ON u.id=f.author_id WHERE f.user_id IN ($ids) ORDER BY f.id DESC LIMIT 60")->fetchAll();
        }
        reply(['people' => $people, 'feedback' => $fb]);
    }
    case 'ln_prac_review': {
        need($pdo, 'training.view'); $in = input(); $uid = (int)($in['userId'] ?? 0); $key = (string)($in['key'] ?? '');
        if (!ln_can_review($pdo, $uid)) fail('فقط مربی (سرپرست در چارت) می‌تواند بسنجد', 403);
        $p = ln_prog($pdo, $uid, $key); $ok = !empty($in['approve']); $note = mb_substr(trim((string)($in['note'] ?? '')), 0, 2000);
        if (!$ok && $note === '') fail('بنویسید چه چیزی باید اصلاح شود');
        $pdo->prepare("UPDATE trn_item_prog SET prac_status=?, prac_by=?, prac_checks=?, prac_note=?, prac_at=? WHERE id=?")
            ->execute([$ok ? 'approved' : 'rejected', (int)$_SESSION['user_id'], json_encode(array_map('intval', (array)($in['checks'] ?? [])), JSON_UNESCAPED_UNICODE), $note ?: null, ln_dt(), (int)$p['id']]);
        if ($note !== '') $pdo->prepare("INSERT INTO trn_feedback (user_id, item, step, author_id, body) VALUES (?,?,?,?,?)")->execute([$uid, $key, 'prac', (int)$_SESSION['user_id'], ($ok ? 'تأیید سنجش عملی: ' : 'نیاز به اصلاح: ') . $note]);
        ln_finalize($pdo, $uid, $key); reply(['ok' => true]);
    }
    case 'ln_exam_reset': {
        need($pdo, 'training.view'); $in = input(); $uid = (int)($in['userId'] ?? 0); $key = (string)($in['key'] ?? '');
        if (!ln_can_review($pdo, $uid)) fail('دسترسی ندارید', 403);
        $pdo->prepare("UPDATE trn_item_prog SET exam_attempts=0 WHERE user_id=? AND item=?")->execute([$uid, $key]); reply(['ok' => true]);
    }

    // ---------- گزارش ----------
    case 'ln_report': {
        need($pdo, 'trainingReport.view'); $out = [];
        try { $rows = $pdo->query("SELECT e.user_id, e.full_name, p.title pos_title FROM hr_employees e LEFT JOIN hr_positions p ON p.id=e.position_id WHERE e.active=1 AND e.user_id IS NOT NULL ORDER BY e.full_name")->fetchAll(); } catch (PDOException $e) { $rows = []; }
        foreach ($rows as $r) {
            $items = ln_path_model($pdo, (int)$r['user_id']);
            $cur = null; foreach ($items as $x) if (!$x['done']) { $cur = $x; break; }
            $last = $pdo->prepare("SELECT MAX(GREATEST(COALESCE(learn_at,'1970-01-01'), COALESCE(exam_passed_at,'1970-01-01'), COALESCE(prac_at,'1970-01-01'), COALESCE(final_at,'1970-01-01'))) FROM trn_item_prog WHERE user_id=?"); $last->execute([(int)$r['user_id']]); $la = $last->fetchColumn();
            $fb = $pdo->prepare("SELECT COUNT(*) FROM trn_feedback WHERE user_id=?"); $fb->execute([(int)$r['user_id']]);
            $out[] = ['userId' => (int)$r['user_id'], 'name' => $r['full_name'], 'position' => $r['pos_title'], 'total' => count($items), 'done' => count(array_filter($items, fn($x) => $x['done'])),
                'cur' => $cur ? ['title' => $cur['title'], 'step' => $cur['cur']] : null, 'pending' => count(array_filter($items, fn($x) => ($x['prog']['pracStatus'] ?? '') === 'pending')), 'lastAt' => $la && $la > '1970-01-02' ? $la : null, 'feedback' => (int)$fb->fetchColumn()];
        }
        reply($out);
    }
    // پروندهٔ آموزشی یک نفر (گزارش یا کارتابل مربی)
    case 'ln_person': {
        need($pdo, 'training.view'); $uid = (int)($_GET['userId'] ?? 0);
        if (!ln_can_see($pdo, $uid)) fail('دسترسی ندارید', 403);
        $st = $pdo->prepare("SELECT full_name FROM users WHERE id=?"); $st->execute([$uid]);
        reply(['userId' => $uid, 'name' => (string)$st->fetchColumn(), 'items' => ln_path_model($pdo, $uid), 'canReview' => ln_can_review($pdo, $uid)]);
    }
}
