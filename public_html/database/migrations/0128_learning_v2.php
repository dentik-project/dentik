<?php
// آموزش نسخهٔ ۲ (0128): آموزش یک «فرایند» چهارمرحله‌ای در بخش فرایندهاست: یادگیری ← سنجش کتبی ← سنجش عملی ← بازخورد.
//  - اسناد آموزشی در «عملیات › اسناد»: پروتکل (همان جدول پروتکل‌ها)، مهارت و استراتژی (جدول trn_modules با kind = skill | strategy).
//  - هر سمت (hr_positions): شرح شغل، مهارت‌ها، پروتکل‌ها، استراتژی‌ها و «مسیر آموزش» (ترتیب همان اسناد: m12 = سند، p5 = پروتکل).
//  - پیشرفت هر موضوع: trn_item_prog؛ بازخوردهای هر مرحله (چالش، سؤال، پیشنهاد): trn_feedback (هر بار یک ردیف تازه).
// داده‌های قبلی منتقل می‌شوند: مسیرهای نقش ← مسیر آموزش سمت‌ها، پیشرفت ماژول‌ها ← پیشرفت موضوع‌ها، «پروتکل‌های فروش» ← یک پروتکل واقعی.
// هیچ چیز پاک نمی‌شود؛ ماژول «چارت سازمانی» فقط غیرفعال می‌شود (چارت همان چارت منابع انسانی است). اجرای دوباره چیزی را تکرار نمی‌کند.
return function (PDO $pdo) {
    $has = function ($sql) use ($pdo) { try { return (bool)$pdo->query($sql)->fetch(); } catch (PDOException $e) { return false; } };
    $say = [];

    /* ---------- ساختار ---------- */
    foreach (["job_desc TEXT NULL", "skill_ids VARCHAR(1000) NULL", "protocol_ids VARCHAR(1000) NULL", "strategy_ids VARCHAR(1000) NULL", "learn_path TEXT NULL"] as $col)
        $pdo->exec("ALTER TABLE hr_positions ADD COLUMN IF NOT EXISTS $col");
    $pdo->exec("CREATE TABLE IF NOT EXISTS trn_modules (
        id INT AUTO_INCREMENT PRIMARY KEY, title VARCHAR(200) NOT NULL, kind VARCHAR(12) NOT NULL DEFAULT 'skill', summary TEXT NULL,
        lessons MEDIUMTEXT NULL, practice_title VARCHAR(200) NULL, practice_text TEXT NULL, practice_days TINYINT NOT NULL DEFAULT 3,
        questions MEDIUMTEXT NULL, pass_pct TINYINT NOT NULL DEFAULT 70, max_attempts TINYINT NOT NULL DEFAULT 2, exam_count TINYINT NOT NULL DEFAULT 5,
        practical TINYINT(1) NOT NULL DEFAULT 0, checklist TEXT NULL, coaching TINYINT(1) NOT NULL DEFAULT 1, minutes SMALLINT NOT NULL DEFAULT 30,
        active TINYINT(1) NOT NULL DEFAULT 1, created_by INT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("ALTER TABLE trn_modules ADD COLUMN IF NOT EXISTS protocol_id INT NULL");
    $pdo->exec("ALTER TABLE trn_modules ADD COLUMN IF NOT EXISTS updated_at DATETIME NULL");
    $pdo->exec("CREATE TABLE IF NOT EXISTS trn_item_prog (
        id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, item VARCHAR(20) NOT NULL,
        learn_at DATETIME NULL, exam_attempts TINYINT NOT NULL DEFAULT 0, exam_best TINYINT NULL, exam_passed_at DATETIME NULL,
        prac_status VARCHAR(10) NULL, prac_req_at DATETIME NULL, prac_by INT NULL, prac_checks TEXT NULL, prac_note TEXT NULL, prac_at DATETIME NULL,
        final_at DATETIME NULL, done_at DATETIME NULL,
        UNIQUE KEY uq_trn_ip (user_id, item)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS trn_feedback (
        id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, item VARCHAR(20) NOT NULL, step VARCHAR(10) NOT NULL, author_id INT NULL,
        body TEXT NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, KEY idx_trn_fb (user_id, item)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

    /* ---------- فرایند «آموزش» (system_key = training) با چهار مرحله و پروتکل هر مرحله ---------- */
    $steps = [
        ['یادگیری', 'متن سند (مهارت، پروتکل یا استراتژی) را با دقت بخوانید و هر جا ابهام دارید در کادر بازخورد همین مرحله بنویسید. وقتی مطمئن شدید، «یاد گرفتم» را بزنید.'],
        ['سنجش کتبی', 'به سؤال‌های آزمون جواب بدهید. با رسیدن به حد قبولی این مرحله تمام می‌شود؛ اگر فرصت‌ها تمام شد، مربی آزمون را دوباره باز می‌کند. سندی که سؤال ندارد این مرحله را خودکار رد می‌کند.'],
        ['سنجش عملی', 'موضوع را در کار واقعی انجام دهید و «آماده سنجش عملی هستم» را بزنید. مربی (سرپرست در چارت) با معیارهای سند می‌سنجد و تأیید یا برای اصلاح برمی‌گرداند.'],
        ['بازخورد', 'جمع‌بندی خودتان را بنویسید: چه چیزی یاد گرفتید، چه چالشی داشتید، چه سؤال یا پیشنهادی دارید. با ارسال این بازخورد، موضوع تمام و موضوع بعدی مسیر باز می‌شود.'],
    ];
    $pid = (int)$pdo->query("SELECT id FROM activities WHERE parent_id IS NULL AND system_key='training' LIMIT 1")->fetchColumn();
    if (!$pid) {
        $pdo->prepare("INSERT INTO activities (parent_id, department, title, purpose, type, run_mode, exec_mode, active, advance_mode, system_key) VALUES (NULL, 'منابع انسانی', 'آموزش', ?, 'process', 'staged', 'parallel', 1, 'auto', 'training')")
            ->execute(['هر همکار هر موضوع مسیر آموزش سمتش را مرحله‌به‌مرحله می‌گذراند: یادگیری ← سنجش کتبی ← سنجش عملی ← بازخورد. اجرا در منوی «آموزش».']);
        $pid = (int)$pdo->lastInsertId();
        try { $pdo->prepare("UPDATE activities SET run_place='page' WHERE id=?")->execute([$pid]); } catch (PDOException $e) {}
        foreach ($steps as $i => [$t, $body]) {
            $pdo->prepare("INSERT INTO protocols (title, body) VALUES (?, ?)")->execute(["آموزش — $t", '<p>' . htmlspecialchars($body, ENT_QUOTES, 'UTF-8') . '</p>']);
            $prot = (int)$pdo->lastInsertId();
            $pdo->prepare("INSERT INTO activities (parent_id, department, title, purpose, type, run_mode, exec_mode, active, advance_mode, step_order, protocol_id) VALUES (?, 'منابع انسانی', ?, '', 'activity', 'staged', 'parallel', 1, 'auto', ?, ?)")
                ->execute([$pid, $t, $i + 1, $prot]);
        }
        $say[] = 'فرایند آموزش ساخته شد';
    }

    /* ---------- ماژول‌های قبلی ← اسناد ---------- */
    $mods = $pdo->query("SELECT * FROM trn_modules")->fetchAll();
    $map = [];   // module id ← کلید موضوع
    $toHtml = function ($lessons) {
        $out = '';
        foreach ((json_decode((string)$lessons, true) ?: []) as $l) {
            $out .= '<h3>' . htmlspecialchars((string)($l['title'] ?? ''), ENT_QUOTES, 'UTF-8') . '</h3>';
            foreach (preg_split('/\n\s*\n/', (string)($l['body'] ?? '')) as $para) { $para = trim($para); if ($para !== '') $out .= '<p>' . preg_replace('/\*\*(.+?)\*\*/u', '<b>$1</b>', nl2br(htmlspecialchars(preg_replace(['/^##\s+|^>\s*/m', '/^[-•]\s+/m'], ['', '• '], $para), ENT_QUOTES, 'UTF-8'))) . '</p>'; }
        }
        return $out;
    };
    foreach ($mods as $m) {
        $id = (int)$m['id']; $t = (string)$m['title']; $k = (string)$m['kind'];
        if (preg_match('/چارت/u', $t)) { $pdo->prepare("UPDATE trn_modules SET active=0, kind='retired' WHERE id=? AND kind<>'retired'")->execute([$id]); continue; }
        if ($k === 'protocol') {
            $prot = (int)($m['protocol_id'] ?? 0);
            if (!$prot) {
                $st = $pdo->prepare("SELECT id FROM protocols WHERE title=? LIMIT 1"); $st->execute([$t]); $prot = (int)$st->fetchColumn();
                if (!$prot) { $pdo->prepare("INSERT INTO protocols (title, body) VALUES (?, ?)")->execute([$t, $toHtml($m['lessons'])]); $prot = (int)$pdo->lastInsertId(); }
                $pdo->prepare("UPDATE trn_modules SET protocol_id=? WHERE id=?")->execute([$prot, $id]);
            }
            $map[$id] = 'p' . $prot; continue;
        }
        if ($k === 'knowledge' || $k === 'skill' || $k === 'strategy') {
            $nk = preg_match('/آیین|دانش محصول|برند|شرکت|تجربه مشتری|فرهنگ|استراتژ|ارزش/u', $t) ? 'strategy' : 'skill';
            if ($k !== $nk && $k !== 'strategy') $pdo->prepare("UPDATE trn_modules SET kind=? WHERE id=?")->execute([$nk, $id]);
            $map[$id] = 'm' . $id;
        }
    }
    $kindOf = []; foreach ($pdo->query("SELECT id, kind FROM trn_modules")->fetchAll() as $r) $kindOf[(int)$r['id']] = $r['kind'];

    /* ---------- مسیرهای نقش ← مسیر آموزش سمت‌ها ---------- */
    $nPos = 0;
    if ($has("SHOW TABLES LIKE 'trn_paths'") && $has("SHOW TABLES LIKE 'trn_path_modules'")) {
        foreach ($pdo->query("SELECT * FROM trn_paths WHERE active=1 AND kind='role' ORDER BY sort_order, id")->fetchAll() as $path) {
            $q = $pdo->prepare("SELECT module_id FROM trn_path_modules WHERE path_id=? ORDER BY sort_order, module_id"); $q->execute([(int)$path['id']]);
            $items = []; foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $mid) if (isset($map[(int)$mid])) $items[] = $map[(int)$mid];
            if (!$items) continue;
            foreach (array_filter(array_map('intval', explode(',', (string)$path['position_ids']))) as $posId) {
                $st = $pdo->prepare("SELECT * FROM hr_positions WHERE id=?"); $st->execute([$posId]); $pos = $st->fetch(); if (!$pos) continue;
                $cur = array_values(array_filter(explode(',', (string)$pos['learn_path'])));
                foreach ($items as $it) if (!in_array($it, $cur, true)) $cur[] = $it;
                $sk = array_filter(explode(',', (string)$pos['skill_ids'])); $pr = array_filter(explode(',', (string)$pos['protocol_ids'])); $sg = array_filter(explode(',', (string)$pos['strategy_ids']));
                foreach ($items as $it) {
                    $n = substr($it, 1);
                    if ($it[0] === 'p') { if (!in_array($n, $pr, true)) $pr[] = $n; }
                    elseif (($kindOf[(int)$n] ?? '') === 'strategy') { if (!in_array($n, $sg, true)) $sg[] = $n; }
                    elseif (!in_array($n, $sk, true)) $sk[] = $n;
                }
                $pdo->prepare("UPDATE hr_positions SET learn_path=?, skill_ids=?, protocol_ids=?, strategy_ids=? WHERE id=?")
                    ->execute([implode(',', $cur), implode(',', $sk), implode(',', $pr), implode(',', $sg), $posId]);
                $nPos++;
            }
        }
    }

    /* ---------- پیشرفت قبلی ← پیشرفت موضوع‌ها (+ بازتاب و کوچینگ قبلی به‌صورت بازخورد) ---------- */
    $nProg = 0;
    if ($has("SHOW TABLES LIKE 'trn_mod_prog'")) {
        foreach ($pdo->query("SELECT * FROM trn_mod_prog")->fetchAll() as $p) {
            $item = $map[(int)$p['module_id']] ?? null; if (!$item) continue;
            $done = $p['done_at'];
            $prac = ($p['prac_status'] ?? '') === 'approved' || $done ? 'approved' : (($p['prac_status'] ?? '') === 'rejected' ? 'rejected' : null);
            $ins = $pdo->prepare("INSERT IGNORE INTO trn_item_prog (user_id, item, learn_at, exam_attempts, exam_best, exam_passed_at, prac_status, prac_by, prac_note, prac_at, final_at, done_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)");
            $ins->execute([(int)$p['user_id'], $item, $p['learn_at'], (int)$p['exam_attempts'], $p['exam_best'], $p['exam_passed_at'] ?: ($done ?: null), $prac, $p['prac_by'], $p['prac_note'], $p['prac_at'] ?: ($prac === 'approved' ? $done : null), $done ?: ($p['coach_self_at'] ?? null), $done]);
            if (!$ins->rowCount()) continue;
            $nProg++;
            $fb = $pdo->prepare("INSERT INTO trn_feedback (user_id, item, step, author_id, body, created_at) VALUES (?,?,?,?,?,?)");
            $rf = json_decode((string)$p['reflect'], true);
            if (is_array($rf) && array_filter($rf)) $fb->execute([(int)$p['user_id'], $item, 'learn', (int)$p['user_id'], 'بازتاب (سیستم قبلی): ' . implode(' / ', array_filter(array_map('strval', $rf))), $p['reflect_at'] ?: date('Y-m-d H:i:s')]);
            foreach ([['coach_self', 'coach_self_at', (int)$p['user_id']], ['coach_sup', 'coach_sup_at', (int)($p['coach_by'] ?? 0)]] as [$col, $at, $by]) {
                $g = json_decode((string)($p[$col] ?? ''), true);
                if (is_array($g) && array_filter($g)) $fb->execute([(int)$p['user_id'], $item, 'final', $by ?: null, implode("\n", array_filter(array_map('strval', $g))), $p[$at] ?: date('Y-m-d H:i:s')]);
            }
        }
    }
    $say[] = "سمت‌های به‌روزشده: {$nPos} — پیشرفت منتقل‌شده: {$nProg}";
    echo implode(' — ', $say);
};
