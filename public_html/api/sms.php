<?php
// Dentik API — پیامک (sms.ir) و تبریک تولد خودکار (migration 0026).
// Panel settings live in app_settings 'sms' {apiKey, lineNumber}; the key never goes back to the browser.
// Birthday settings in app_settings 'birthday' {enabled, text, hour}. birthday_run sends today's greetings once a day: the first
// request after «hour» (Tehran time) from any logged-in user, or database/cron_birthday.php from the server's cron.
// Included by api.php; reply() and fail() end the request.

function sms_cfg(PDO $pdo, $k) {
    try { $st = $pdo->prepare("SELECT v FROM app_settings WHERE k=?"); $st->execute([$k]); return json_decode((string)$st->fetchColumn(), true) ?: []; }
    catch (PDOException $e) { return []; }
}
function sms_mobile($s) {
    $d = preg_replace('/\D/', '', fa2en((string)$s));
    if (substr($d, 0, 4) === '0098') $d = substr($d, 4); elseif (substr($d, 0, 2) === '98' && strlen($d) === 12) $d = substr($d, 2);
    if (strlen($d) === 10 && $d[0] === '9') $d = '0' . $d;
    return preg_match('/^09\d{9}$/', $d) ? $d : '';
}
// sms.ir v1: [ok, data|error]
function smsir_call($cfg, $method, $path, $body = null) {
    if (empty($cfg['apiKey'])) return [false, 'کلید API پنل پیامک در تنظیمات ثبت نشده است'];
    if (!function_exists('curl_init')) return [false, 'افزونهٔ curl روی سرور فعال نیست'];
    $ch = curl_init('https://api.sms.ir/v1' . $path);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 25, CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HTTPHEADER => ['X-API-KEY: ' . $cfg['apiKey'], 'Content-Type: application/json', 'Accept: text/plain']]);
    if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body, JSON_UNESCAPED_UNICODE));
    $raw = curl_exec($ch); $err = curl_error($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    if ($raw === false) return [false, 'اتصال به sms.ir برقرار نشد: ' . $err];
    $j = json_decode($raw, true);
    if (!is_array($j)) return [false, "پاسخ نامعتبر از sms.ir (کد $code)"];
    if ((int)($j['status'] ?? 0) !== 1) return [false, (string)($j['message'] ?? "خطای sms.ir (کد $code)")];
    return [true, $j['data'] ?? null];
}
// ارسال جدا برای هر شماره (متن شخصی) — هر بار حداکثر ۱۰۰
function sms_send_many(PDO $pdo, $kind, array $rows, $uid, $batch = null) {
    $cfg = sms_cfg($pdo, 'sms'); [$y, $m, $d] = getCurrentPersianYMD_server(); $dk = fin_date_key($y, $m, $d);
    $log = $pdo->prepare("INSERT INTO sms_log (kind, customer_id, mobile, text, status, provider_ref, error, jyear, date_key, created_by) VALUES (?,?,?,?,?,?,?,?,?,?)");
    $sent = 0; $failed = 0; $lastErr = '';
    foreach (array_chunk($rows, 100) as $chunk) {
        // sms.ir شماره را به شکل 9xxxxxxxxx می‌خواهد (در گزارش با صفر می‌ماند)
        $line = (int)preg_replace('/\D/', '', fa2en((string)($cfg['lineNumber'] ?? '')));
        if (!$line) { $ok = false; $data = 'شمارهٔ خط ارسال در تنظیمات پیامک ثبت نشده است'; }
        else {
            $mobs = array_map(fn($m) => substr($m, 1), array_column($chunk, 'mobile')); $texts = array_column($chunk, 'text');
            // متن یکسان برای همه: ارسال انبوه (روی همهٔ خط‌ها کار می‌کند)؛ متن شخصی: likeToLike، و اگر خط اجازه نداد، هر نفر جدا
            if (count(array_unique($texts)) === 1) [$ok, $data] = smsir_call($cfg, 'POST', '/send/bulk', ['lineNumber' => $line, 'messageText' => $texts[0], 'mobiles' => $mobs, 'sendDateTime' => null]);
            else {
                [$ok, $data] = smsir_call($cfg, 'POST', '/send/likeToLike', ['lineNumber' => $line, 'messageTexts' => $texts, 'mobiles' => $mobs, 'sendDateTime' => null]);
                if (!$ok && count($chunk) <= 30) {   // خط بدون مجوز likeToLike: تک‌تک با ارسال انبوه
                    $okAny = false; $ids1 = []; $err1 = $data;
                    foreach ($chunk as $i => $r) { [$o1, $d1] = smsir_call($cfg, 'POST', '/send/bulk', ['lineNumber' => $line, 'messageText' => $texts[$i], 'mobiles' => [$mobs[$i]], 'sendDateTime' => null]);
                        if ($o1) { $okAny = true; $ids1[$i] = is_array($d1) ? (($d1['messageIds'] ?? [])[0] ?? ($d1['packId'] ?? '')) : ''; } else $err1 = $d1; }
                    if ($okAny) { $ok = true; $data = ['messageIds' => $ids1]; } else $data = $err1;
                }
            }
        }
        $ids = $ok && is_array($data) ? ($data['messageIds'] ?? []) : [];
        foreach ($chunk as $i => $r) {
            $log->execute([$kind, $r['customer_id'] ?? null, $r['mobile'], $r['text'], $ok ? 'sent' : 'failed', $ok ? (string)($ids[$i] ?? ($data['packId'] ?? '')) : null,
                $ok ? null : mb_substr((string)$data, 0, 255), (int)$y, $dk, $uid]);
            if ($batch) { try { $pdo->prepare("UPDATE sms_log SET batch=? WHERE id=?")->execute([$batch, (int)$pdo->lastInsertId()]); } catch (PDOException $e) {} }
            $ok ? $sent++ : $failed++;
        }
        if (!$ok) $lastErr = (string)$data;
    }
    return ['sent' => $sent, 'failed' => $failed, 'error' => $lastErr];
}
// تولدهای امروز که امسال پیام نگرفته‌اند
function birthday_due(PDO $pdo) {
    [$y, $m, $d] = getCurrentPersianYMD_server();
    $st = $pdo->prepare("SELECT id, name, phone, birth_day FROM customers WHERE merged_into IS NULL AND birth_month=? AND (person_type IS NULL OR person_type IN ('customer','lead'))");
    $st->execute([$m]);
    $done = $pdo->prepare("SELECT customer_id FROM sms_log WHERE kind='birthday' AND status='sent' AND jyear=?"); $done->execute([(int)$y]);
    $sentIds = array_flip(array_map('intval', $done->fetchAll(PDO::FETCH_COLUMN)));
    $out = [];
    foreach ($st->fetchAll() as $c) {
        if ((int)fa2en((string)$c['birth_day']) !== (int)$d || isset($sentIds[(int)$c['id']])) continue;
        $mob = sms_mobile($c['phone']); if ($mob === '') continue;
        $out[] = ['customer_id' => (int)$c['id'], 'name' => trim((string)$c['name']), 'mobile' => $mob];
    }
    return $out;
}
function birthday_run(PDO $pdo, $uid, $force = false) {
    $b = sms_cfg($pdo, 'birthday');
    if (empty($b['enabled']) && !$force) return ['skipped' => 'off'];
    $text = trim((string)($b['text'] ?? '')); if ($text === '') return ['skipped' => 'no-text'];
    [$y, $m, $d] = getCurrentPersianYMD_server(); $today = "$y-$m-$d";
    $hour = (int)($b['hour'] ?? 10); $now = (int)(new DateTime('now', new DateTimeZone('Asia/Tehran')))->format('G');
    if (!$force && $now < $hour) return ['skipped' => 'early'];
    // یک بار در روز (قفل با ردیف تنظیمات)
    if (!$force) {
        $st = $pdo->prepare("UPDATE app_settings SET v=? WHERE k='birthdayLastRun' AND v<>?"); $st->execute([json_encode($today), json_encode($today)]);
        if (!$st->rowCount()) {
            $ins = $pdo->prepare("INSERT IGNORE INTO app_settings (k, v) VALUES ('birthdayLastRun', ?)"); $ins->execute([json_encode($today)]);
            if (!$ins->rowCount()) return ['skipped' => 'done-today'];
        }
    }
    $rows = array_map(fn($r) => $r + ['text' => str_replace(['{نام}', '{name}'], $r['name'], $text)], birthday_due($pdo));
    if (!$rows) return ['sent' => 0, 'failed' => 0];
    return sms_send_many($pdo, 'birthday', $rows, $uid);
}

// گیرندگان پیامک گروهی: اشخاص (مشتری/سرنخ) با موبایل معتبر که با همهٔ شرط‌های انتخاب‌شده می‌خوانند؛ هر موبایل یک بار
// f: types[] (customer|lead), channels[] (id), cities[], segments[] (id), cats[] (دستهٔ کالای خریده‌شده), buy {mode: within|before|never, days}
function sms_audience(PDO $pdo, array $f) {
    $w = ['c.merged_into IS NULL']; $p = [];
    $in = function ($col, $vals) use (&$w, &$p) { if (!$vals) return; $w[] = "$col IN (" . implode(',', array_fill(0, count($vals), '?')) . ")"; array_push($p, ...$vals); };
    $types = array_values(array_intersect((array)($f['types'] ?? []), ['customer', 'lead']));
    if ($types) { $w[] = "(" . implode(' OR ', array_map(fn($t) => $t === 'customer' ? "c.person_type='customer' OR c.person_type IS NULL" : "c.person_type='lead'", $types)) . ")"; }
    else $w[] = "(c.person_type IS NULL OR c.person_type IN ('customer','lead'))";
    $in('c.channel_id', array_map('intval', (array)($f['channels'] ?? [])));
    $in('c.city', array_values(array_filter(array_map(fn($x) => trim((string)$x), (array)($f['cities'] ?? [])))));
    $segs = array_map('intval', (array)($f['segments'] ?? []));
    if ($segs) { $w[] = "c.id IN (SELECT customer_id FROM customer_segment_members WHERE segment_id IN (" . implode(',', $segs) . "))"; }
    $cats = array_values(array_filter(array_map(fn($x) => trim((string)$x), (array)($f['cats'] ?? []))));
    if ($cats) { $w[] = "c.id IN (SELECT s.customer_id FROM sales s JOIN sale_items i ON i.sale_id=s.id JOIN products pr ON pr.id=i.product_id WHERE s.doc_type='invoice' AND pr.category IN (" . implode(',', array_fill(0, count($cats), '?')) . "))"; array_push($p, ...$cats); }
    $buy = (array)($f['buy'] ?? []); $mode = (string)($buy['mode'] ?? ''); $days = max(1, (int)($buy['days'] ?? 0));
    $skey = "(s.year*10000 + FIELD(s.month,'" . implode("','", FIN_MONTHS) . "')*100 + s.day)";
    if ($mode === 'never') $w[] = "NOT EXISTS (SELECT 1 FROM sales s WHERE s.customer_id=c.id AND s.doc_type='invoice')";
    elseif ($mode === 'within' || $mode === 'before') {
        [$y, $m, $d] = jalali_of(new DateTime("-$days days", new DateTimeZone('Asia/Tehran'))); $k = fin_date_key($y, $m, $d);
        $w[] = $mode === 'within' ? "EXISTS (SELECT 1 FROM sales s WHERE s.customer_id=c.id AND s.doc_type='invoice' AND $skey >= $k)"
            : "EXISTS (SELECT 1 FROM sales s WHERE s.customer_id=c.id AND s.doc_type='invoice') AND NOT EXISTS (SELECT 1 FROM sales s WHERE s.customer_id=c.id AND s.doc_type='invoice' AND $skey >= $k)";
    }
    $st = $pdo->prepare("SELECT c.id, c.name, c.phone FROM customers c WHERE " . implode(' AND ', $w) . " ORDER BY c.id"); $st->execute($p);
    $out = []; $seen = [];
    foreach ($st->fetchAll() as $c) { $mob = sms_mobile($c['phone']); if ($mob === '' || isset($seen[$mob])) continue; $seen[$mob] = 1; $out[] = ['customer_id' => (int)$c['id'], 'name' => trim((string)$c['name']), 'mobile' => $mob]; }
    return $out;
}

switch ($action) {
    // پیش‌نمایش گیرندگان: تعداد و چند نمونه
    case 'sms_audience': {
        require_cap($pdo, 'sms__send');
        $a = sms_audience($pdo, (array)(input()['filters'] ?? []));
        reply(['count' => count($a), 'sample' => array_slice($a, 0, 30)]);
    }
    // ارسال گروهی؛ تعداد تأییدشده باید با تعداد همین الان یکی باشد (تا اگر در این فاصله عوض شد، بی‌خبر ارسال نشود)
    case 'sms_group_send': {
        require_cap($pdo, 'sms__send');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $text = trim((string)($in['text'] ?? '')); if ($text === '') fail('متن پیام را بنویسید');
        if (mb_strlen($text) > 600) fail('متن پیام خیلی بلند است');
        $a = sms_audience($pdo, (array)($in['filters'] ?? []));
        if (!$a) fail('گیرنده‌ای با این شرط‌ها نیست');
        if (count($a) !== (int)($in['count'] ?? -1)) fail('تعداد گیرندگان عوض شده (' . count($a) . ' نفر)؛ دوباره «پیش‌نمایش» را بزنید');
        if (empty(sms_cfg($pdo, 'sms')['apiKey'])) fail('کلید پنل پیامک ثبت نشده است (پیامک › تنظیمات)');
        $uid = (int)$_SESSION['user_id']; session_write_close(); @set_time_limit(1800); ignore_user_abort(true);
        $rows = array_map(fn($r) => $r + ['text' => str_replace(['{نام}', '{name}'], $r['name'] ?: 'مشتری', $text)], $a);
        $batch = 'g' . date('ymdHis');
        reply(sms_send_many($pdo, 'group', $rows, $uid, $batch) + ['batch' => $batch]);
    }
    // پیامک به یک شخص (از پروفایل شخص)
    case 'sms_person_send': {
        require_cap($pdo, 'sms__send');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $text = trim((string)($in['text'] ?? '')); if ($text === '') fail('متن پیام را بنویسید');
        if (mb_strlen($text) > 600) fail('متن پیام خیلی بلند است');
        $st = $pdo->prepare("SELECT id, name, phone FROM customers WHERE id=?"); $st->execute([(int)($in['customerId'] ?? 0)]); $c = $st->fetch();
        if (!$c) fail('شخص پیدا نشد', 404);
        $mob = sms_mobile($c['phone'] ?? ''); if ($mob === '') fail('این شخص شمارهٔ موبایل درست ندارد');
        if (empty(sms_cfg($pdo, 'sms')['apiKey'])) fail('کلید پنل پیامک ثبت نشده است (پیامک › تنظیمات)');
        $r = sms_send_many($pdo, 'single', [['customer_id' => (int)$c['id'], 'mobile' => $mob, 'name' => $c['name'], 'text' => str_replace(['{نام}', '{name}'], $c['name'] ?: 'مشتری', $text)]], (int)$_SESSION['user_id']);
        $r['sent'] ? reply(['ok' => true]) : fail($r['error'] ?: 'ارسال نشد');
    }
    case 'sms_credit': {
        require_cap($pdo, ['settingsCompany', 'marketingLab__manage', 'sms__send', 'sms__settings']);
        [$ok, $data] = smsir_call(sms_cfg($pdo, 'sms'), 'GET', '/credit');
        $ok ? reply(['credit' => $data]) : fail($data);
    }
    case 'sms_test': {
        require_cap($pdo, ['settingsCompany', 'marketingLab__manage', 'sms__send', 'sms__settings']);
        $in = input(); $mob = sms_mobile($in['mobile'] ?? ''); if ($mob === '') fail('شمارهٔ موبایل درست نیست');
        $text = trim((string)($in['text'] ?? '')) ?: 'پیام آزمایشی DENTIK';
        $r = sms_send_many($pdo, 'test', [['mobile' => $mob, 'text' => str_replace(['{نام}', '{name}'], 'مشتری', $text)]], (int)$_SESSION['user_id']);
        $r['sent'] ? reply(['ok' => true]) : fail($r['error'] ?: 'ارسال نشد');
    }
    case 'sms_log_list': {
        require_cap($pdo, ['marketingLab', 'settingsCompany', 'sms']);
        try { reply($pdo->query("SELECT id, kind, customer_id, mobile, text, status, error, date_key, created_at, batch FROM sms_log ORDER BY id DESC LIMIT 3000")->fetchAll()); }
        catch (PDOException $e) { try { reply($pdo->query("SELECT id, kind, customer_id, mobile, text, status, error, date_key, created_at FROM sms_log ORDER BY id DESC LIMIT 3000")->fetchAll()); } catch (PDOException $e2) { reply([]); } }
    }
    // هر کاربر واردشده صدا می‌زند؛ خود سرور تصمیم می‌گیرد امروز وقتش هست یا نه
    case 'birthday_run': {
        require_login();
        session_write_close();
        $force = !empty(input()['force']);
        if ($force) require_cap($pdo, ['marketingLab__manage', 'settingsCompany', 'sms__send']);
        try { reply(birthday_run($pdo, (int)($_SESSION['user_id'] ?? 0), $force)); }
        catch (PDOException $e) { reply(['skipped' => 'not-ready']); }
    }
}
