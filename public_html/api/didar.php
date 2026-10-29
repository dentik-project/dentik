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

// ======================= فاکتورها و دریافت‌های دیدار (1398 تا پیش از شروع دفاتر) =======================
// tools/didar_sales_convert.py → database/import/didar_sales/{meta,sales,receipts}.json. Everything before the first document of the old
// accounting books (their opening, 1403/12/29) is history from Didar: it is imported as «سند قبلی» (legacy=1), so it shows in the
// lists, the customer history and the sales reports, but makes no accounting entry, does not move stock (stock_move=0) and the receipts
// have no treasury account (cash and bank balances stay what the books say). Documents dated in the books' period are the same ones the
// accounting software already brought in and are skipped (the report lists those that DENTIK does not have). An invoice or receipt that
// DENTIK already has (same person, same amount, within 15 days) is not imported twice. Persons: by name (the one with sales / from Didar
// first); a name DENTIK does not have becomes a new customer. Products: by name; the rest keep their Didar name as text.
function didar_sales_dir() { return dirname(__DIR__) . '/database/import/didar_sales'; }
function didar_sales_read($k) {
    $f = didar_sales_dir() . "/$k.json";
    if (!is_file($f)) fail("فایل $k.json در database/import/didar_sales نیست");
    $v = json_decode(file_get_contents($f), true);
    if (!is_array($v)) fail("فایل $k.json خوانا نیست");
    return $v;
}
function didar_sales_run(PDO $pdo, $uid) {
    $q = function ($sql, $a = []) use ($pdo) { $st = $pdo->prepare($sql); $st->execute($a); return $st; };
    $R = ['years' => [], 'cut' => 0, 'persons_created' => 0, 'persons_matched' => 0, 'persons_ambiguous' => 0, 'products_matched_lines' => 0, 'products_text_lines' => 0,
          'owners_unmatched' => [], 'not_in_dentik' => [], 'warnings' => []];
    $Y = function ($y, $k, $n = 1) use (&$R) { $R['years'][$y][$k] = ($R['years'][$y][$k] ?? 0) + $n; };
    // the books start at the first document of the accounting software
    $cut = (int)$q("SELECT COALESCE(MIN(date_key), 0) FROM fin_journals WHERE legacy=1")->fetchColumn();
    if (!$cut) $cut = (int)$q("SELECT COALESCE(MIN(date_key), 0) FROM fin_transactions WHERE legacy=1")->fetchColumn();
    if (!$cut) fail('اول اطلاعات نرم‌افزار حسابداری قبلی باید وارد شده باشد (تاریخ شروع دفاتر از آن خوانده می‌شود)');
    $R['cut'] = $cut;

    // persons by name: the one with sales first, then the one from Didar, then the oldest
    $nsale = []; foreach ($q("SELECT customer_id, COUNT(*) n FROM sales GROUP BY customer_id")->fetchAll() as $r) $nsale[(int)$r['customer_id']] = (int)$r['n'];
    $byName = [];
    foreach ($q("SELECT id, name, didar_ref FROM customers WHERE merged_into IS NULL")->fetchAll() as $c) $byName[legacy_norm_name($c['name'])][] = ['id' => (int)$c['id'], 'didar' => $c['didar_ref'] !== null];
    foreach ($byName as &$L) usort($L, fn($a, $b) => (($nsale[$b['id']] ?? 0) <=> ($nsale[$a['id']] ?? 0)) ?: ($b['didar'] <=> $a['didar']) ?: ($a['id'] <=> $b['id']));
    unset($L);
    $insC = $pdo->prepare("INSERT INTO customers (name, phone, person_type, note) VALUES (?, '', 'customer', 'از فاکتورهای دیدار')");
    $pid = function ($name) use (&$byName, &$R, $insC, $pdo) {
        $n = legacy_norm_name($name); if ($n === '') $n = 'بی‌نام (دیدار)';
        if (!empty($byName[$n])) { if (count($byName[$n]) > 1) $R['persons_ambiguous']++; $R['persons_matched']++; return $byName[$n][0]['id']; }
        $insC->execute([mb_substr($n, 0, 150)]); $id = (int)$pdo->lastInsertId(); $byName[$n] = [['id' => $id, 'didar' => false]]; $R['persons_created']++; return $id;
    };
    $prod = []; foreach ($q("SELECT id, name FROM products")->fetchAll() as $p) $prod[legacy_norm_product($p['name'])] = (int)$p['id'];
    $user = []; foreach ($q("SELECT id, full_name FROM users")->fetchAll() as $u) $user[legacy_norm_name($u['full_name'])] = (int)$u['id'];

    // what DENTIK already has (any sale / receipt), for «same document» checks
    $days = fn($a, $b) => abs((intdiv($a, 10000) * 365 + (intdiv($a, 100) % 100) * 30.5 + $a % 100) - (intdiv($b, 10000) * 365 + (intdiv($b, 100) % 100) * 30.5 + $b % 100));
    $haveS = [];
    foreach ($q("SELECT s.id, s.customer_id, s.year, s.month, s.day, ROUND(SUM(i.price*ABS(i.qty) - CASE WHEN s.discount_mode='amount' THEN ABS(i.discount) ELSE 0 END)) t
                 FROM sales s JOIN sale_items i ON i.sale_id=s.id WHERE s.doc_type<>'proforma' GROUP BY s.id")->fetchAll() as $s)
        $haveS[(int)$s['customer_id']][] = ['k' => fin_date_key($s['year'], $s['month'], $s['day']), 't' => (int)$s['t'], 'used' => false];
    $haveR = [];
    foreach ($q("SELECT person_id, date_key, amount FROM fin_transactions WHERE kind='receipt' AND person_id IS NOT NULL")->fetchAll() as $t)
        $haveR[(int)$t['person_id']][] = ['k' => (int)$t['date_key'], 't' => (int)$t['amount'], 'used' => false];
    $same = function (&$list, $k, $t, $win) use ($days) {
        foreach ($list as &$x) if (!$x['used'] && abs($x['t'] - $t) <= max(10, abs($t) * 0.002) && $days($x['k'], $k) <= $win) { $x['used'] = true; return true; }   // rounding of the two programs: up to 0.2%
        return false;
    };
    // names in the books' period: is that invoice in DENTIK? (only reported)
    $nameOf = []; foreach ($q("SELECT id, name FROM customers")->fetchAll() as $c) $nameOf[(int)$c['id']] = legacy_norm_name($c['name']);
    $haveByName = []; foreach ($haveS as $cid => $L) foreach ($L as $x) $haveByName[$nameOf[$cid] ?? ''][] = $x;

    $insS = $pdo->prepare("INSERT INTO sales (customer_id, owner_user_id, year, month, day, discount_mode, tax_mode, note, invoice_no, doc_type, legacy, legacy_ref, stock_move) VALUES (?,?,?,?,?,'amount',NULL,?,NULL,'invoice',1,?,0)");
    $items = [];
    $S = didar_sales_read('sales');
    usort($S, fn($a, $b) => $a['date']['key'] <=> $b['date']['key']);
    foreach ($S as $s) {
        $k = (int)$s['date']['key']; $y = $s['date']['y'];
        if ($k > $cut) {   // the opening day itself (last day of the year before) is still history
            $Y($y, 'sales_in_books');
            $L = $haveByName[legacy_norm_name($s['person'])] ?? [];
            if (!$same($L, $k, (int)$s['total'], 15) && count($R['not_in_dentik']) < 60) $R['not_in_dentik'][] = "فاکتور {$s['ref']} — {$y}/{$s['date']['m']}/{$s['date']['d']} — {$s['person']} — " . number_format($s['total'] * 10) . ' ریال';
            continue;
        }
        $cid = $pid($s['person']);
        if (isset($haveS[$cid]) && $same($haveS[$cid], $k, (int)$s['total'], 15)) { $Y($y, 'sales_already'); continue; }
        $own = $user[legacy_norm_name($s['owner'])] ?? null;
        if (!$own && $s['owner'] !== '') $R['owners_unmatched'][$s['owner']] = ($R['owners_unmatched'][$s['owner']] ?? 0) + 1;
        $note = trim(implode("\n", array_filter([$s['note'], $own || $s['owner'] === '' ? '' : 'کارشناس در دیدار: ' . $s['owner'], 'از دیدار — فاکتور ' . $s['ref']])));
        $insS->execute([$cid, $own, $y, $s['date']['m'], $s['date']['d'], $note, mb_substr('D' . $s['ref'], 0, 20)]);
        $sid = (int)$pdo->lastInsertId();
        foreach ($s['items'] as $it) {
            $p = $prod[legacy_norm_product($it['name'])] ?? null;
            if ($p) $R['products_matched_lines']++; else $R['products_text_lines']++;
            $qty = (int)round($it['qty']); if ($qty < 1) $qty = 1;
            if (abs($it['qty'] - $qty) > 0.001) $R['warnings'][] = "فاکتور {$s['ref']}: تعداد {$it['qty']} ({$it['name']}) گرد شد";
            $price = $qty != $it['qty'] && $qty ? (int)round($it['price'] * $it['qty'] / $qty) : (int)$it['price'];
            $items[] = [$sid, $p, mb_substr($it['name'], 0, 200), $price, $qty, (int)$it['discount'], 0];
        }
        $Y($y, 'sales_imported'); $Y($y, 'sales_amount', (int)$s['total']);
    }
    didar_batch($pdo, 'sale_items', ['sale_id', 'product_id', 'product_name', 'price', 'qty', 'discount', 'tax'], $items);

    $rows = []; $docNo = [];
    foreach ($q("SELECT year, COALESCE(MAX(doc_no),0) n FROM fin_transactions GROUP BY year")->fetchAll() as $r) $docNo[(string)$r['year']] = (int)$r['n'];
    $T = didar_sales_read('receipts');
    usort($T, fn($a, $b) => $a['date']['key'] <=> $b['date']['key']);
    foreach ($T as $t) {
        $k = (int)$t['date']['key']; $y = $t['date']['y'];
        if ($k > $cut) { $Y($y, 'receipts_in_books'); continue; }
        if ((int)$t['amount'] <= 0) { $Y($y, 'receipts_zero'); continue; }
        $cid = $pid($t['person']);
        if (isset($haveR[$cid]) && $same($haveR[$cid], $k, (int)$t['amount'], 7)) { $Y($y, 'receipts_already'); continue; }
        $docNo[$y] = ($docNo[$y] ?? 0) + 1;
        $d = $t['due'] ?: null;
        $rows[] = [$docNo[$y], 'receipt', $y, $t['date']['m'], $t['date']['d'], $k, (int)$t['amount'], $cid, $t['method'], $t['ref_no'] ?: null, $t['cheque_no'] ?: null,
                   $d ? $d['y'] : null, $d ? $d['m'] : null, $d ? $d['d'] : null, 'done', trim('از دیدار — دریافت ' . $t['ref'] . ($t['note'] ? "\n" . $t['note'] : '')), $uid, 1, mb_substr('D' . $t['ref'], 0, 20)];
        $Y($y, 'receipts_imported'); $Y($y, 'receipts_amount', (int)$t['amount']);
    }
    didar_batch($pdo, 'fin_transactions', ['doc_no', 'kind', 'year', 'month', 'day', 'date_key', 'amount', 'person_id', 'method', 'ref_no', 'cheque_no', 'due_year', 'due_month', 'due_day',
        'status', 'note', 'created_by', 'legacy', 'legacy_ref'], $rows);
    ksort($R['years']);
    $R['warnings'] = array_slice($R['warnings'], 0, 40);
    return $R;
}

// تطبیق سند به سند: هر فاکتور و دریافتِ فایل دیدار (تا شروع دفاتر) باید یا با همان شماره در DENTIK باشد و تاریخ، شخص، مبلغ و ردیف‌هایش
// یکی باشد، یا سندی باشد که DENTIK از قبل داشت (همان شخص و مبلغ). هر چیز دیگری «مغایرت» یا «جاافتاده» گزارش می‌شود. فقط می‌خواند.
function didar_sales_verify(PDO $pdo) {
    $q = function ($sql, $a = []) use ($pdo) { $st = $pdo->prepare($sql); $st->execute($a); return $st; };
    $cut = (int)$q("SELECT COALESCE(MIN(date_key), 0) FROM fin_journals WHERE legacy=1")->fetchColumn();
    $R = ['cut' => $cut, 'years' => [], 'sales_bad' => [], 'sales_missing' => [], 'receipts_bad' => [], 'receipts_missing' => []];
    $Y = function ($y, $k, $n = 1) use (&$R) { $R['years'][$y][$k] = ($R['years'][$y][$k] ?? 0) + $n; };
    $name = []; foreach ($q("SELECT id, name FROM customers")->fetchAll() as $c) $name[(int)$c['id']] = legacy_norm_name($c['name']);
    // DENTIK: Didar invoices with their lines
    $db = [];
    foreach ($q("SELECT id, customer_id, year, month, day, legacy_ref FROM sales WHERE legacy_ref LIKE 'D%'")->fetchAll() as $s)
        $db[substr($s['legacy_ref'], 1)] = ['k' => fin_date_key($s['year'], $s['month'], $s['day']), 'p' => $name[(int)$s['customer_id']] ?? '', 'lines' => [], 'id' => (int)$s['id']];
    $byId = []; foreach ($db as $ref => $x) $byId[$x['id']] = $ref;
    foreach ($q("SELECT i.sale_id, i.product_name, i.price, i.qty, i.discount FROM sale_items i JOIN sales s ON s.id=i.sale_id WHERE s.legacy_ref LIKE 'D%' ORDER BY i.id")->fetchAll() as $i)
        if (isset($byId[(int)$i['sale_id']])) $db[$byId[(int)$i['sale_id']]]['lines'][] = $i;
    $other = [];   // other DENTIK invoices (not from Didar), for «already there»
    foreach ($q("SELECT s.customer_id, s.year, s.month, s.day, ROUND(SUM(i.price*ABS(i.qty) - CASE WHEN s.discount_mode='amount' THEN ABS(i.discount) ELSE 0 END)) t
                 FROM sales s JOIN sale_items i ON i.sale_id=s.id WHERE (s.legacy_ref IS NULL OR s.legacy_ref NOT LIKE 'D%') AND s.doc_type<>'proforma' GROUP BY s.id")->fetchAll() as $s)
        $other[$name[(int)$s['customer_id']] ?? ''][] = ['k' => fin_date_key($s['year'], $s['month'], $s['day']), 't' => (int)$s['t']];
    $days = fn($a, $b) => abs((intdiv($a, 10000) * 365 + (intdiv($a, 100) % 100) * 30.5 + $a % 100) - (intdiv($b, 10000) * 365 + (intdiv($b, 100) % 100) * 30.5 + $b % 100));
    $near = function ($L, $k, $t, $w) use ($days) { foreach ($L as $x) if (abs($x['t'] - $t) <= max(10, abs($t) * 0.002) && $days($x['k'], $k) <= $w) return true; return false; };
    foreach (didar_sales_read('sales') as $s) {
        $k = (int)$s['date']['key']; if ($k > $cut) continue; $y = $s['date']['y'];
        $Y($y, 'file_sales'); $Y($y, 'file_sales_amount', (int)$s['total']);
        $d = $db[$s['ref']] ?? null;
        if (!$d) {
            if ($near($other[legacy_norm_name($s['person'])] ?? [], $k, (int)$s['total'], 15)) { $Y($y, 'sales_already'); continue; }
            $Y($y, 'sales_missing'); if (count($R['sales_missing']) < 100) $R['sales_missing'][] = "{$s['ref']} — {$s['date']['y']}/{$s['date']['m']}/{$s['date']['d']} — {$s['person']} — " . number_format($s['total']); continue;
        }
        $tot = 0; foreach ($d['lines'] as $l) $tot += $l['price'] * $l['qty'] - $l['discount'];
        $why = [];
        if ($d['k'] !== $k) $why[] = 'تاریخ';
        if (legacy_norm_name($s['person']) !== '' && !didar_name_sim($d['p'], $s['person'])) $why[] = 'شخص (' . $d['p'] . ')';
        if (count($d['lines']) !== count($s['items'])) $why[] = 'تعداد ردیف';
        if (abs($tot - (int)$s['total']) > max(10, abs((int)$s['total']) * 0.002)) $why[] = 'مبلغ (' . number_format($tot) . ' به جای ' . number_format($s['total']) . ')';
        if ($why) { $Y($y, 'sales_bad'); if (count($R['sales_bad']) < 100) $R['sales_bad'][] = "{$s['ref']}: " . implode('، ', $why); }
        else { $Y($y, 'sales_ok'); $Y($y, 'db_sales_amount', (int)round($tot)); }
    }
    $dbr = [];
    foreach ($q("SELECT person_id, date_key, amount, legacy_ref FROM fin_transactions WHERE kind='receipt' AND legacy_ref LIKE 'D%'")->fetchAll() as $t)
        $dbr[substr($t['legacy_ref'], 1)] = ['k' => (int)$t['date_key'], 't' => (int)$t['amount'], 'p' => $name[(int)$t['person_id']] ?? ''];
    $otherR = [];
    foreach ($q("SELECT person_id, date_key, amount FROM fin_transactions WHERE kind='receipt' AND (legacy_ref IS NULL OR legacy_ref NOT LIKE 'D%')")->fetchAll() as $t)
        $otherR[$name[(int)$t['person_id']] ?? ''][] = ['k' => (int)$t['date_key'], 't' => (int)$t['amount']];
    foreach (didar_sales_read('receipts') as $t) {
        $k = (int)$t['date']['key']; if ($k > $cut || (int)$t['amount'] <= 0) continue; $y = $t['date']['y'];
        $Y($y, 'file_receipts'); $Y($y, 'file_receipts_amount', (int)$t['amount']);
        $d = $dbr[$t['ref']] ?? null;
        if (!$d) {
            if ($near($otherR[legacy_norm_name($t['person'])] ?? [], $k, (int)$t['amount'], 7)) { $Y($y, 'receipts_already'); continue; }
            $Y($y, 'receipts_missing'); if (count($R['receipts_missing']) < 100) $R['receipts_missing'][] = "{$t['ref']} — {$t['date']['y']}/{$t['date']['m']}/{$t['date']['d']} — {$t['person']} — " . number_format($t['amount']); continue;
        }
        $why = [];
        if ($d['k'] !== $k) $why[] = 'تاریخ';
        if ($d['t'] !== (int)$t['amount']) $why[] = 'مبلغ';
        if (legacy_norm_name($t['person']) !== '' && !didar_name_sim($d['p'], $t['person'])) $why[] = 'شخص (' . $d['p'] . ')';
        if ($why) { $Y($y, 'receipts_bad'); if (count($R['receipts_bad']) < 100) $R['receipts_bad'][] = "{$t['ref']}: " . implode('، ', $why); }
        else { $Y($y, 'receipts_ok'); $Y($y, 'db_receipts_amount', $d['t']); }
    }
    ksort($R['years']);
    return $R;
}

// ======================= تکمیل اطلاعات مشتریان از دیدار =======================
// tools/didar_customers_convert.py → database/import/didar_customers/customers.json. هر مشتری دیدار با موبایل (وگرنه نام) به شخص DENTIK
// می‌رسد و فقط خانه‌های خالی او پر می‌شود (تاریخ تولد، کد ملی، آدرس، شهر، نحوهٔ آشنایی، شرکت، تاریخ مشتری شدن، مسئول، تلفن)؛ چیزی
// بازنویسی یا پاک نمی‌شود و یادداشت‌های تازه به انتهای یادداشت اضافه می‌شود. فاکتورها و دریافت‌های دیدار هم با «شماره مشتری» به همان
// شخص منتقل می‌شوند (قبلاً با نام وصل شده بودند و هم‌نام‌ها ممکن بود جابه‌جا شوند).
// هم‌نامی تقریبی: «مهرداد علیپور» = «مهرداد علی پور»، «خانم باباخانی» = «باباخانی» (عنوان‌ها و فاصله‌ها حساب نمی‌شوند)
function didar_name_key($s) {
    $s = legacy_norm_name($s);
    $s = preg_replace('/(^|\s)(آقای|اقای|آقا|اقا|خانم|سید|سیده|سیدحسین|دکتر|مهندس|جناب|سرکار)(?=\s|$)/u', ' ', $s);
    return preg_replace('/[\s\x{200C}\.\-]+/u', '', $s);
}
function didar_name_sim($a, $b) {
    $a = didar_name_key($a); $b = didar_name_key($b);
    if ($a === '' || $b === '') return false;
    if ($a === $b) return true;
    return mb_strlen($a) >= 4 && mb_strlen($b) >= 4 && (mb_strpos($a, $b) !== false || mb_strpos($b, $a) !== false);
}
function didar_customers_dir() { return dirname(__DIR__) . '/database/import/didar_customers'; }
function didar_customers_run(PDO $pdo) {
    $q = function ($sql, $a = []) use ($pdo) { $st = $pdo->prepare($sql); $st->execute($a); return $st; };
    $f = didar_customers_dir() . '/customers.json';
    if (!is_file($f)) fail('فایل customers.json در database/import/didar_customers نیست');
    $D = json_decode(file_get_contents($f), true); if (!is_array($D)) fail('فایل customers.json خوانا نیست');
    $R = ['by_mobile' => 0, 'by_name' => 0, 'created' => 0, 'shared_mobile' => 0, 'filled' => [], 'sales_relinked' => 0, 'receipts_relinked' => 0, 'relink_doubtful' => [], 'warnings' => []];
    $nsale = []; foreach ($q("SELECT customer_id, COUNT(*) n FROM sales GROUP BY customer_id")->fetchAll() as $r) $nsale[(int)$r['customer_id']] = (int)$r['n'];
    $C = []; $byPh = []; $byName = [];
    foreach ($q("SELECT id, name, phone, city, address, national_id, channel_id, owner_user_id, birth_year, birth_month, birth_day, acq_year, company, note FROM customers WHERE merged_into IS NULL ORDER BY id")->fetchAll() as $c) {
        $id = (int)$c['id']; $C[$id] = $c;
        if ($p = didar_phone($c['phone'])) $byPh[$p][] = $id;
        $byName[legacy_norm_name($c['name'])][] = $id;
    }
    $best = function ($ids) use ($nsale) { usort($ids, fn($a, $b) => (($nsale[$b] ?? 0) <=> ($nsale[$a] ?? 0)) ?: ($a <=> $b)); return $ids[0]; };
    $chan = []; foreach ($q("SELECT id, name FROM mkt_channels")->fetchAll() as $c) $chan[trim($c['name'])] = (int)$c['id'];
    $chanId = function ($n) use (&$chan, $q, $pdo, &$R) { $n = trim((string)$n); if ($n === '') return null;
        if (!isset($chan[$n])) { $q("INSERT INTO mkt_channels (name, is_acquisition, sort_order) VALUES (?,1,?)", [$n, count($chan) + 1]); $chan[$n] = (int)$pdo->lastInsertId(); $R['filled']['new_channels'] = ($R['filled']['new_channels'] ?? 0) + 1; }
        return $chan[$n]; };
    $user = []; foreach ($q("SELECT id, full_name FROM users")->fetchAll() as $u) $user[legacy_norm_name($u['full_name'])] = (int)$u['id'];
    $fillN = function ($k) use (&$R) { $R['filled'][$k] = ($R['filled'][$k] ?? 0) + 1; };
    $code = [];
    foreach ($D['customers'] as $p) {
        $mob = didar_phone($p['mobile']); $nm = legacy_norm_name($p['name']);
        $id = null;
        // موبایل فقط وقتی کافی است که نام هم شبیه باشد (موبایل مشترک خانواده‌ها: اطلاعات یکی روی دیگری نرود)
        $sim = $mob && !empty($byPh[$mob]) ? array_values(array_filter($byPh[$mob], fn($i) => didar_name_sim($C[$i]['name'], $p['name']))) : [];
        if ($mob && !empty($byPh[$mob]) && !$sim) $R['shared_mobile']++;
        if ($sim) { $id = $best($sim); $R['by_mobile']++; }
        elseif ($nm !== '' && !empty($byName[$nm])) { $id = $best($byName[$nm]); $R['by_name']++; }
        else {
            $q("INSERT INTO customers (name, phone, person_type, note) VALUES (?,?, 'customer', 'از مشتریان دیدار')", [mb_substr($nm ?: 'بی‌نام (دیدار)', 0, 150), $p['mobile']]);
            $id = (int)$pdo->lastInsertId(); $C[$id] = ['id' => $id, 'name' => $nm, 'phone' => $p['mobile'], 'city' => '', 'address' => '', 'national_id' => '', 'channel_id' => null, 'owner_user_id' => null,
                'birth_year' => '', 'birth_month' => '', 'birth_day' => '', 'acq_year' => '', 'company' => '', 'note' => 'از مشتریان دیدار'];
            if ($mob) $byPh[$mob][] = $id; $byName[$nm][] = $id; $R['created']++;
        }
        if ($p['code'] !== '') $code[$p['code']] = $id;
        $c = $C[$id]; $set = [];
        $empty = fn($v) => $v === null || trim((string)$v) === '' || $v === '0';
        if ($p['birth'] && $empty($c['birth_month'])) { $set['birth_year'] = $p['birth']['y']; $set['birth_month'] = $p['birth']['m']; $set['birth_day'] = $p['birth']['d']; $fillN('birth'); }
        if ($p['national_id'] !== '' && $empty($c['national_id'])) { $set['national_id'] = $p['national_id']; $fillN('national_id'); }
        if ($p['address'] !== '' && $empty($c['address'])) { $set['address'] = $p['address']; $fillN('address'); }
        if ($p['city'] !== '' && $empty($c['city'])) { $set['city'] = mb_substr($p['city'], 0, 100); $fillN('city'); }
        if ($p['mobile'] !== '' && $empty($c['phone'])) { $set['phone'] = $p['mobile']; $fillN('phone'); }
        if ($p['channel'] !== '' && $empty($c['channel_id'])) { $set['channel_id'] = $chanId($p['channel']); $fillN('channel'); }
        if ($p['company'] !== '' && $empty($c['company'])) { $set['company'] = mb_substr($p['company'], 0, 150); $fillN('company'); }
        if ($p['since'] && $empty($c['acq_year'])) { $set['acq_year'] = $p['since']['y']; $set['acq_month'] = $p['since']['m']; $set['acq_day'] = $p['since']['d']; $fillN('customer_since'); }
        if ($p['owner'] !== '' && $empty($c['owner_user_id']) && ($u = $user[legacy_norm_name($p['owner'])] ?? null)) { $set['owner_user_id'] = $u; $fillN('owner'); }
        $lines = array_filter(explode("\n", (string)$p['note']), fn($l) => trim($l) !== '' && mb_strpos((string)$c['note'], trim($l)) === false);
        if ($lines) { $set['note'] = trim((string)$c['note'] . "\n" . implode("\n", $lines)); $fillN('note'); }
        if ($set) {
            $q("UPDATE customers SET " . implode(', ', array_map(fn($k) => "$k=?", array_keys($set))) . " WHERE id=?", array_merge(array_values($set), [$id]));
            $C[$id] = array_merge($c, $set);
        }
    }
    // فاکتورها و دریافت‌های دیدار روی همان مشتریِ «شماره مشتری»
    $sale = []; foreach ($q("SELECT id, customer_id, legacy_ref FROM sales WHERE legacy_ref LIKE 'D%'")->fetchAll() as $s) $sale[substr($s['legacy_ref'], 1)] = $s;
    $upS = $pdo->prepare("UPDATE sales SET customer_id=? WHERE id=?");
    // فقط وقتی جابه‌جا می‌شود که نام روی سند با نام مشتریِ آن شماره یکی (یا شبیه) باشد؛ بقیه دست نمی‌خورد و گزارش می‌شود
    $link = function ($kind, $ref, $L, $curId) use ($code, &$C, &$R) { [$cc, $pn] = is_array($L) ? $L : [$L, ''];
        $to = $code[$cc] ?? null; if (!$to || $to === $curId) return null;
        if ($pn !== '' && !didar_name_sim($C[$to]['name'] ?? '', $pn)) { if (count($R['relink_doubtful']) < 60) $R['relink_doubtful'][] = "$kind $ref: «{$pn}» ← مشتری {$cc} «" . ($C[$to]['name'] ?? '') . "» (جابه‌جا نشد)"; return null; }
        return $to; };
    foreach ($D['links']['sales'] ?? [] as $ref => $L) { $s = $sale[$ref] ?? null; if (!$s) continue;
        if ($to = $link('فاکتور', $ref, $L, (int)$s['customer_id'])) { $upS->execute([$to, (int)$s['id']]); $R['sales_relinked']++; } }
    $rec = []; foreach ($q("SELECT id, person_id, legacy_ref FROM fin_transactions WHERE legacy_ref LIKE 'D%'")->fetchAll() as $t) $rec[substr($t['legacy_ref'], 1)] = $t;
    $upR = $pdo->prepare("UPDATE fin_transactions SET person_id=? WHERE id=?");
    foreach ($D['links']['receipts'] ?? [] as $ref => $L) { $t = $rec[$ref] ?? null; if (!$t) continue;
        if ($to = $link('دریافت', $ref, $L, (int)$t['person_id'])) { $upR->execute([$to, (int)$t['id']]); $R['receipts_relinked']++; } }
    if (!$sale) $R['warnings'][] = 'فاکتورهای دیدار هنوز وارد نشده‌اند؛ بعد از ورود آن‌ها این ورود را دوباره اجرا کنید تا فاکتورها روی مشتری درست بنشینند.';
    return $R;
}

switch ($action) {
    case 'didar_customers_status': {
        require_role('admin');
        $m = didar_customers_dir() . '/meta.json';
        reply(['file' => is_file($m), 'meta' => is_file($m) ? json_decode(file_get_contents($m), true) : null]);
    }
    case 'didar_customers_import': {
        require_role('admin');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $apply = ($in['mode'] ?? '') === 'apply';
        session_write_close(); @set_time_limit(600); @ini_set('memory_limit', '512M');
        require_once dirname(__DIR__) . '/database/lib.php';
        $backup = null;
        if ($apply) { try { $b = dk_backup($pdo, 'predidarcust'); $backup = $b['file'] ?? basename($b['path'] ?? ''); } catch (Throwable $e) { fail('بکاپ گرفته نشد؛ چیزی تغییر نکرد: ' . $e->getMessage(), 500); } }
        $pdo->beginTransaction();
        try { $R = didar_customers_run($pdo); }
        catch (Throwable $e) { $pdo->rollBack(); fail('انجام نشد و چیزی ذخیره نشد: ' . $e->getMessage(), 500); }
        if ($apply) $pdo->commit(); else $pdo->rollBack();
        $R['applied'] = $apply; $R['backup'] = $backup;
        reply($R);
    }
    case 'didar_sales_verify': {
        require_role('admin');
        if (!is_file(didar_sales_dir() . '/sales.json')) fail('فایل‌های دیدار (database/import/didar_sales) روی سرور نیست؛ برای تطبیق دوباره بارگذاری‌شان کنید');
        session_write_close(); @set_time_limit(300); @ini_set('memory_limit', '512M');
        reply(didar_sales_verify($pdo));
    }
    case 'didar_sales_status': {
        require_role('admin');
        $has = is_file(didar_sales_dir() . '/meta.json');
        $done = (int)$pdo->query("SELECT COUNT(*) FROM sales WHERE legacy_ref LIKE 'D%'")->fetchColumn();
        reply(['file' => $has, 'imported' => $done, 'meta' => $has ? json_decode(file_get_contents(didar_sales_dir() . '/meta.json'), true) : null]);
    }
    case 'didar_sales_import': {
        require_role('admin');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $apply = ($in['mode'] ?? '') === 'apply';
        if (!is_file(didar_sales_dir() . '/meta.json')) fail('فایل‌های فاکتور و دریافت دیدار در database/import/didar_sales نیستند');
        if ((int)$pdo->query("SELECT COUNT(*) FROM sales WHERE legacy_ref LIKE 'D%'")->fetchColumn()) fail('فاکتورهای دیدار قبلاً وارد شده‌اند');
        $uid = (int)$_SESSION['user_id'];
        session_write_close(); @set_time_limit(900); ignore_user_abort(true); @ini_set('memory_limit', '512M');
        require_once dirname(__DIR__) . '/database/lib.php';
        $backup = null;
        if ($apply) { try { $b = dk_backup($pdo, 'predidarsales'); $backup = $b['file'] ?? basename($b['path'] ?? ''); } catch (Throwable $e) { fail('بکاپ گرفته نشد؛ چیزی وارد نشد: ' . $e->getMessage(), 500); } }
        $pdo->beginTransaction();
        try { $R = didar_sales_run($pdo, $uid); }
        catch (Throwable $e) { $pdo->rollBack(); fail('ورود انجام نشد و چیزی ذخیره نشد: ' . $e->getMessage(), 500); }
        // فایل‌ها بعد از ورود می‌مانند تا «تطبیق سند به سند» هر وقت لازم شد اجرا شود
        if ($apply) $pdo->commit(); else $pdo->rollBack();
        $R['applied'] = $apply; $R['backup'] = $backup;
        reply($R);
    }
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
