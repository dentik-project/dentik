<?php
// Dentik API — ورود فرصت‌ها از دیدار (migration 0025). فقط مدیر سیستم.
// The data files (database/import/didar/*.json, made by tools/didar_convert.py from Didar's Excel export) are read one at a time
// and written in ONE transaction: «check» runs everything and rolls back (nothing is saved) and returns the report; «apply» first
// takes a backup. A Didar person whose mobile is already in DENTIK is that person (the DENTIK name and fields stay; only empty
// ones are filled); the others are added as leads (customers when they have a won deal in Didar). Nothing existing is deleted.
// Included by api.php; reply() and fail() end the request.

function didar_dir() { return dirname(__DIR__) . '/database/import/didar'; }
function didar_read($k) {
    $f = didar_dir() . "/$k.json";
    if (!is_file($f)) fail("فایل $k.json در database/import/didar نیست");
    $v = json_decode(file_get_contents($f), true);
    if (!is_array($v)) fail("فایل $k.json خوانا نیست");
    return $v;
}
function didar_phone($s) { $d = preg_replace('/\D/', '', fa2en((string)$s)); return strlen($d) >= 10 ? substr($d, -10) : ''; }

// چند ردیف در یک INSERT
function didar_batch(PDO $pdo, $table, array $cols, array $rows) {
    foreach (array_chunk($rows, 400) as $chunk) {
        $ph = '(' . implode(',', array_fill(0, count($cols), '?')) . ')';
        $pdo->prepare("INSERT INTO $table (" . implode(',', $cols) . ") VALUES " . implode(',', array_fill(0, count($chunk), $ph)))
            ->execute(array_merge(...array_map('array_values', $chunk)));
    }
}

function didar_run(PDO $pdo, $uid) {
    $M = didar_read('meta');
    $R = ['created' => [], 'matched' => [], 'warnings' => $M['warnings'] ?? [], 'source' => $M['report'] ?? []];
    $q = function ($sql, $a = []) use ($pdo) { $st = $pdo->prepare($sql); $st->execute($a); return $st; };
    $users = [];
    foreach ($q("SELECT id, username FROM users")->fetchAll() as $u) $users[$u['username']] = (int)$u['id'];
    $user = fn($name) => $name && isset($users[$name]) ? $users[$name] : null;
    [$ty, $tm, $td] = getCurrentPersianYMD_server();

    // ---- channels by name; «سایر» is added when missing ----
    $chan = [];
    foreach ($q("SELECT id, name FROM mkt_channels")->fetchAll() as $c) $chan[trim($c['name'])] = (int)$c['id'];
    $chanId = function ($name) use (&$chan, $q, $pdo, &$R) {
        if (!$name) return null;
        if (!isset($chan[$name])) { $q("INSERT INTO mkt_channels (name, is_acquisition, sort_order) VALUES (?,1,?)", [$name, count($chan) + 1]); $chan[$name] = (int)$pdo->lastInsertId(); $R['created']['channels'] = ($R['created']['channels'] ?? 0) + 1; }
        return $chan[$name];
    };

    // ---- persons: match by mobile, else add ----
    $byPhone = [];
    foreach ($q("SELECT id, phone, name, city, address, national_id, channel_id, owner_user_id, birth_month FROM customers WHERE merged_into IS NULL ORDER BY id")->fetchAll() as $c) {
        $p = didar_phone($c['phone']); if ($p !== '' && !isset($byPhone[$p])) $byPhone[$p] = $c;
    }
    $firstSale = [];
    foreach ($q("SELECT customer_id, year, month, day FROM sales WHERE doc_type='invoice' OR doc_type IS NULL")->fetchAll() as $s) {
        $k = fin_date_key($s['year'], $s['month'], $s['day']); $c = (int)$s['customer_id'];
        if (!isset($firstSale[$c]) || $k < $firstSale[$c]) $firstSale[$c] = $k;
    }
    $P = didar_read('persons');
    $cid = []; $pname = []; $new = []; $newByPhone = []; $personNotes = [];
    foreach ($P as $p) {
        $ph = didar_phone($p['phone']);
        if ($ph !== '' && isset($byPhone[$ph])) {
            $c = $byPhone[$ph]; $cid[$p['ref']] = (int)$c['id']; $pname[$p['ref']] = $c['name'];
            $fill = [];
            foreach (['city' => $p['city'], 'address' => $p['address'], 'national_id' => $p['national_id']] as $k => $v) if ($v !== '' && trim((string)$c[$k]) === '') $fill[$k] = $v;
            if (!$c['channel_id'] && $p['channel']) $fill['channel_id'] = $chanId($p['channel']);
            if (!empty($p['birth'][1]) && trim((string)($c['birth_month'] ?? '')) === '') { $fill['birth_year'] = $p['birth'][0] ?? null; $fill['birth_month'] = $p['birth'][1]; $fill['birth_day'] = $p['birth'][2] ?? null; }
            if (!$c['owner_user_id'] && $user($p['owner_user'])) $fill['owner_user_id'] = $user($p['owner_user']);
            $fill['didar_ref'] = $p['ref'];
            if ($p['note'] !== '') $personNotes[] = ['person', (int)$c['id'], $p['note'], null, 'دیدار', 'P' . $p['ref'], $p['created_at'] ?: date('Y-m-d H:i:s')];
            $q("UPDATE customers SET " . implode(', ', array_map(fn($k) => "$k=?", array_keys($fill))) . " WHERE id=?", [...array_values($fill), (int)$c['id']]);
            $R['matched']['persons_by_mobile'] = ($R['matched']['persons_by_mobile'] ?? 0) + 1;
            continue;
        }
        if ($ph !== '' && isset($newByPhone[$ph])) { $newByPhone[$ph][] = $p['ref']; continue; }   // same mobile twice in Didar: one person
        if ($ph !== '') $newByPhone[$ph] = [$p['ref']];
        $acq = $p['acq'] ?: [$ty, $tm, $td];
        $note = $p['note'] . ($p['owner_name'] ? ($p['note'] ? "\n" : '') . 'مسئول در دیدار: ' . $p['owner_name'] : '');
        $new[] = [$p['name'], $p['phone'], $p['city'], $p['address'], '', $chanId($p['channel']),
            $p['birth'][0] ?? null, $p['birth'][1] ?? null, $p['birth'][2] ?? null, $acq[0], $acq[1], $acq[2], $acq[0], $acq[1], $acq[2],
            $user($p['owner_user']), $note, $p['national_id'], $p['created_at'] ?: date('Y-m-d H:i:s'), $p['won'] ? 'customer' : 'lead', $p['ref']];
    }
    didar_batch($pdo, 'customers', ['name', 'phone', 'city', 'address', 'source', 'channel_id', 'birth_year', 'birth_month', 'birth_day', 'acq_year', 'acq_month', 'acq_day',
        'entry_year', 'entry_month', 'entry_day', 'owner_user_id', 'note', 'national_id', 'created_at', 'person_type', 'didar_ref'], $new);
    $R['created']['persons'] = count($new);
    foreach ($q("SELECT id, didar_ref, name FROM customers WHERE didar_ref IS NOT NULL")->fetchAll() as $c) { $cid[$c['didar_ref']] = (int)$c['id']; $pname[$c['didar_ref']] = $c['name']; }
    foreach ($newByPhone as $refs) foreach (array_slice($refs, 1) as $r) { $cid[$r] = $cid[$refs[0]]; $pname[$r] = $pname[$refs[0]]; }
    // a person with a won Didar deal who is a lead in DENTIK becomes a customer
    $won = array_values(array_unique(array_map(fn($p) => $cid[$p['ref']], array_filter($P, fn($p) => $p['won'] && isset($cid[$p['ref']])))));
    foreach (array_chunk($won, 500) as $ch) $pdo->exec("UPDATE customers SET person_type='customer' WHERE person_type='lead' AND id IN (" . implode(',', $ch) . ")");
    unset($P, $new, $byPhone);

    // ---- deals -> opportunities ----
    $D = didar_read('deals');
    usort($D, fn($a, $b) => $a['key'] <=> $b['key'] ?: strcmp($a['ref'], $b['ref']));
    $wonBefore = []; $rows = []; $notes = $personNotes;
    foreach ($D as $d) {
        $c = $cid[$d['person']] ?? null; if (!$c) { $R['warnings'][] = "شخص معامله {$d['ref']} پیدا نشد"; continue; }
        $repeat = !empty($wonBefore[$c]) || (isset($firstSale[$c]) && $firstSale[$c] < $d['key']);
        if ($d['status'] === 'won') $wonBefore[$c] = true;
        $rows[] = [$pname[$d['person']] ?? '', '', $d['date'][0] ?? null, $d['date'][1] ?? null, $d['date'][2] ?? null, $chanId($d['channel']), $user($d['owner_user']),
            $d['stage'], $d['status'], (int)$d['follow_n'], (int)$d['follow_long'], $d['lost_reason'] ?: null, $c, '', $uid, $d['created_at'] ?: date('Y-m-d H:i:s'),
            $repeat ? 'repeat' : 'new', $d['close'][0] ?? null, $d['close'][1] ?? null, $d['close'][2] ?? null, $d['interest'] ?: null, $d['ref'], $d['owner_name'] ?: null];
        $R['created']['opportunities_' . $d['status']] = ($R['created']['opportunities_' . $d['status']] ?? 0) + 1;
    }
    didar_batch($pdo, 'mk_leads', ['name', 'phone', 'year', 'month', 'day', 'channel_id', 'owner_user_id', 'stage', 'status', 'follow_n', 'follow_long', 'lost_reason',
        'customer_id', 'note', 'created_by', 'created_at', 'opp_kind', 'close_year', 'close_month', 'close_day', 'interest', 'legacy_ref', 'legacy_owner'], $rows);
    $lead = [];
    foreach ($q("SELECT id, legacy_ref FROM mk_leads WHERE legacy_ref IS NOT NULL")->fetchAll() as $l) $lead[$l['legacy_ref']] = (int)$l['id'];
    // the deal's own fields (title, description, custom fields) as its first note
    foreach ($D as $d) if ($d['info'] !== '' && isset($lead[$d['ref']])) $notes[] = ['opportunity', $lead[$d['ref']], $d['info'], null, 'دیدار', 'D' . $d['ref'], $d['created_at'] ?: date('Y-m-d H:i:s')];
    // happy call: the newest won deal of each person gets the next one (every 6 months after the purchase, from today on)
    $lastWon = [];
    foreach ($D as $d) if ($d['status'] === 'won' && isset($lead[$d['ref']], $cid[$d['person']])) $lastWon[$cid[$d['person']]] = $d;
    unset($rows);

    // ---- activities -> opportunity actions (or person notes when the person has no deal) ----
    $A = didar_read('activities');
    $rows = [];
    foreach ($A as $a) {
        if ($a['deal'] !== null) {
            if (!isset($lead[$a['deal']])) { $R['warnings'][] = "معاملهٔ اقدام {$a['ref']} پیدا نشد"; continue; }
            $due = $a['due'] ?: [null, null, null];
            $rows[] = [$lead[$a['deal']], $a['kind'], $a['text'], $due[0], $due[1], $due[2], $a['due_time'], $a['done'] ? 1 : 0, $a['done_at'], $user($a['user']),
                $a['user_name'] ?: null, $a['ref'], $a['created_at'] ?: date('Y-m-d H:i:s')];
        } elseif (isset($cid[$a['person']])) {
            $notes[] = ['person', $cid[$a['person']], $a['kind'] . ($a['text'] !== '' ? ': ' . $a['text'] : ''), $user($a['user']), $a['user_name'] ?: null, $a['ref'], $a['created_at'] ?: date('Y-m-d H:i:s')];
            $R['created']['person_notes_from_activities'] = ($R['created']['person_notes_from_activities'] ?? 0) + 1;
        }
    }
    didar_batch($pdo, 'mk_interactions', ['lead_id', 'kind', 'text', 'due_year', 'due_month', 'due_day', 'due_time', 'done', 'done_at', 'user_id', 'legacy_user', 'legacy_ref', 'created_at'], $rows);
    $R['created']['actions'] = count($rows);
    $R['created']['actions_open'] = count(array_filter($rows, fn($r) => !$r[7]));
    unset($A, $rows);

    // ---- notes ----
    $N = didar_read('notes');
    foreach ($N as $n) {
        if ($n['deal'] !== null && isset($lead[$n['deal']])) $notes[] = ['opportunity', $lead[$n['deal']], $n['text'], $user($n['user']), $n['user_name'] ?: null, $n['ref'], $n['created_at'] ?: date('Y-m-d H:i:s')];
        elseif ($n['deal'] === null && isset($cid[$n['person']])) $notes[] = ['person', $cid[$n['person']], $n['text'], $user($n['user']), $n['user_name'] ?: null, $n['ref'], $n['created_at'] ?: date('Y-m-d H:i:s')];
        else $R['warnings'][] = "یادداشت {$n['ref']} جایی برای وصل شدن نداشت";
    }
    unset($N);
    didar_batch($pdo, 'notes', ['entity_type', 'entity_id', 'text', 'user_id', 'legacy_user', 'legacy_ref', 'created_at'], $notes);
    $R['created']['notes'] = count($notes);
    unset($notes);

    $nHappy = 0;
    foreach ($lastWon as $c => $d) {
        $cl = $d['close'] ?: $d['date']; if (!$cl) continue;
        $before = (int)$q("SELECT COUNT(*) FROM mk_interactions WHERE lead_id=? AND kind='هپی کال' AND done=0", [$lead[$d['ref']]])->fetchColumn();
        mk_schedule_happy($pdo, $lead[$d['ref']], $cl[0], $cl[1], $cl[2], null, true);
        if (!$before) $nHappy++;
    }
    $R['created']['happy_calls'] = $nHappy;

    // ---- lost reasons of Didar join the list of «دلایل ازدست‌رفتن» ----
    $cur = json_decode((string)$q("SELECT v FROM mk_settings WHERE k='lostReasons'")->fetchColumn(), true);
    if (!is_array($cur) || !$cur) $cur = ['قیمت بالا', 'خرید از رقیب', 'عدم پاسخ‌گویی', 'نیاز نداشت', 'موجود نبودن کالا', 'سایر'];
    $all = array_values(array_unique(array_merge($cur, $M['lost_reasons'] ?? [])));
    $q("INSERT INTO mk_settings (k, v) VALUES ('lostReasons', ?) ON DUPLICATE KEY UPDATE v=VALUES(v)", [json_encode($all, JSON_UNESCAPED_UNICODE)]);
    $R['created']['lost_reasons'] = count($all) - count($cur);
    return $R;
}

switch ($action) {
    case 'didar_import_status': {
        require_role('admin');
        $has = is_file(didar_dir() . '/meta.json'); $done = 0;
        try { $done = (int)$pdo->query("SELECT COUNT(*) FROM mk_leads WHERE legacy_ref IS NOT NULL")->fetchColumn(); } catch (PDOException $e) { reply(['ready' => false, 'file' => $has]); }
        reply(['ready' => true, 'file' => $has, 'imported' => $done, 'counts' => $has ? (json_decode(file_get_contents(didar_dir() . '/meta.json'), true)['counts'] ?? null) : null]);
    }
    case 'didar_import': {
        require_role('admin');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $apply = ($in['mode'] ?? '') === 'apply';
        if (!is_file(didar_dir() . '/meta.json')) fail('فایل‌های دیدار در database/import/didar نیستند');
        try { if ((int)$pdo->query("SELECT COUNT(*) FROM mk_leads WHERE legacy_ref IS NOT NULL")->fetchColumn()) fail('فرصت‌های دیدار قبلاً وارد شده‌اند'); }
        catch (PDOException $e) { fail('اول به‌روزرسانی 0025 را اجرا کنید'); }
        $uid = (int)$_SESSION['user_id'];
        session_write_close(); @set_time_limit(900); ignore_user_abort(true); @ini_set('memory_limit', '512M');
        require_once dirname(__DIR__) . '/database/lib.php';
        $backup = null;
        if ($apply) { try { $b = dk_backup($pdo, 'predidar'); $backup = $b['file'] ?? basename($b['path'] ?? ''); } catch (Throwable $e) { fail('بکاپ گرفته نشد؛ چیزی وارد نشد: ' . $e->getMessage(), 500); } }
        $pdo->beginTransaction();
        try { $R = didar_run($pdo, $uid); }
        catch (Throwable $e) { $pdo->rollBack(); fail('ورود انجام نشد و چیزی ذخیره نشد: ' . $e->getMessage(), 500); }
        if ($apply) { $pdo->commit(); foreach (glob(didar_dir() . '/*.json') ?: [] as $f) @unlink($f); } else $pdo->rollBack();
        $R['applied'] = $apply; $R['backup'] = $backup; $R['peak_mb'] = round(memory_get_peak_usage() / 1048576);
        reply($R);
    }
}
