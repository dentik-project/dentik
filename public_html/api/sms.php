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
function fa_digits($s) { return strtr((string)$s, ['0'=>'۰','1'=>'۱','2'=>'۲','3'=>'۳','4'=>'۴','5'=>'۵','6'=>'۶','7'=>'۷','8'=>'۸','9'=>'۹',','=>'٬']); }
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

// بازبینی فهرست پیش از ارسال: exclude = موبایل‌هایی که از ارسال حذف شده‌اند؛ fix = {موبایل قبلی: موبایل اصلاح‌شده}. کلید هر ردیف همان موبایل اصلیِ فهرست است.
function sms_apply_review(array $rows, array $f) {
    $ex = array_flip(array_map('strval', (array)($f['exclude'] ?? []))); $fix = (array)($f['fix'] ?? []); $out = []; $seen = [];
    foreach ($rows as $r) {
        $orig = $r['mobile']; if (isset($ex[$orig])) continue;
        if (isset($fix[$orig]) && trim((string)$fix[$orig]) !== '') { $nm = sms_mobile((string)$fix[$orig]); if ($nm === '') continue; $r['mobile'] = $nm; }
        if (isset($seen[$r['mobile']])) continue; $seen[$r['mobile']] = 1; $r['orig'] = $orig; $out[] = $r;
    }
    return $out;
}
// گیرندگان پیامک گروهی: اشخاص (مشتری/سرنخ) با موبایل معتبر که با همهٔ شرط‌های انتخاب‌شده می‌خوانند؛ هر موبایل یک بار
// f: types[] (customer|lead), channels[] (id), cities[], segments[] (id), cats[] (دستهٔ کالای خریده‌شده), buy {mode: within|before|never, days}
function sms_audience(PDO $pdo, array $f) {
    /* فهرست مشخص از یک گزارش (مثلاً دلایل از دست رفتن فرصت): شرط‌های دیگر نادیده گرفته می‌شود */
    if (!empty($f['people']) && is_array($f['people'])) {
        $out = []; $seen = [];
        foreach (array_slice($f['people'], 0, 5000) as $x) { $mob = sms_mobile((string)($x['mobile'] ?? '')); if ($mob === '' || isset($seen[$mob])) continue; $seen[$mob] = 1; $out[] = ['customer_id' => (int)($x['customerId'] ?? 0), 'name' => trim((string)($x['name'] ?? '')), 'mobile' => $mob]; }
        return sms_apply_review($out, $f);
    }
    $w = ['c.merged_into IS NULL']; $p = [];
    $in = function ($col, $vals) use (&$w, &$p) { if (!$vals) return; $w[] = "$col IN (" . implode(',', array_fill(0, count($vals), '?')) . ")"; array_push($p, ...$vals); };
    $types = array_values(array_intersect((array)($f['types'] ?? []), ['customer', 'lead']));
    /* نوع مؤثر دقیقاً مثل برنامه (personTypeOf): نوع ثبت‌شده؛ اگر خالی بود «دارای فروش = مشتری، بدون فروش = لید» */
    $hasSale = "EXISTS (SELECT 1 FROM sales sx WHERE sx.customer_id=c.id)";
    $eff = "(CASE WHEN c.person_type IN ('lead','customer','supplier','employee') THEN c.person_type WHEN $hasSale THEN 'customer' ELSE 'lead' END)";
    if ($types) { $w[] = "$eff IN (" . implode(',', array_map(fn($t) => "'$t'", $types)) . ")"; }
    else $w[] = "$eff IN ('customer','lead')";
    $in('c.channel_id', array_map('intval', (array)($f['channels'] ?? [])));
    $in('c.city', array_values(array_filter(array_map(fn($x) => trim((string)$x), (array)($f['cities'] ?? [])))));
    $lr = array_values(array_filter(array_map(fn($x) => trim((string)$x), (array)($f['lostReasons'] ?? []))));
    if ($lr) { $w[] = "c.id IN (SELECT customer_id FROM mk_leads WHERE customer_id IS NOT NULL AND status='lost' AND lost_reason IN (" . implode(',', array_fill(0, count($lr), '?')) . "))"; array_push($p, ...$lr); }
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
    // تاریخ خرید مشتری: «در این بازه فاکتور فروش داشته» یا «در این بازه خرید نکرده». از تاریخ فاکتورها خوانده می‌شود، نه از ستون‌های کمکی.
    $keyOf = fn($v) => (int)preg_replace('/\D/', '', fa2en((string)$v));
    $bf = $keyOf($f['buyFrom'] ?? 0); $bt = $keyOf($f['buyTo'] ?? 0);
    if ($bf || $bt) {
        $cond = "s.customer_id=c.id AND s.doc_type='invoice'" . ($bf ? " AND $skey >= $bf" : '') . ($bt ? " AND $skey <= $bt" : '');
        $w[] = (($f['buyRangeMode'] ?? 'in') === 'notin' ? 'NOT ' : '') . "EXISTS (SELECT 1 FROM sales s WHERE $cond)";
    }
    // تاریخ ورود (ثبت) شخص/لید؛ با «فقط خرید نکرده‌ها» برای پیام به لیدهایی که هنوز نخریده‌اند
    $ekey = "(CASE WHEN c.entry_year IS NOT NULL AND c.entry_year<>'' THEN c.entry_year*10000 + FIELD(c.entry_month,'" . implode("','", FIN_MONTHS) . "')*100 + c.entry_day WHEN c.acq_year IS NOT NULL AND c.acq_year<>'' THEN c.acq_year*10000 + FIELD(c.acq_month,'" . implode("','", FIN_MONTHS) . "')*100 + c.acq_day ELSE NULL END)";
    $ef = $keyOf($f['entryFrom'] ?? 0); $et = $keyOf($f['entryTo'] ?? 0);
    if ($ef) $w[] = "$ekey >= $ef"; if ($et) $w[] = "$ekey <= $et";
    if (!empty($f['entryNoBuy'])) $w[] = "NOT EXISTS (SELECT 1 FROM sales s WHERE s.customer_id=c.id AND s.doc_type='invoice')";
    $st = $pdo->prepare("SELECT c.id, c.name, c.phone, (SELECT MAX($skey) FROM sales s WHERE s.customer_id=c.id AND s.doc_type='invoice') AS last_buy, $ekey AS entry_key, $eff AS eff_type FROM customers c WHERE " . implode(' AND ', $w) . " ORDER BY c.id"); $st->execute($p);
    $out = []; $seen = [];
    foreach ($st->fetchAll() as $c) { $mob = sms_mobile($c['phone']); if ($mob === '' || isset($seen[$mob])) continue; $seen[$mob] = 1; $out[] = ['customer_id' => (int)$c['id'], 'name' => trim((string)$c['name']), 'mobile' => $mob, 'last_buy' => $c['last_buy'] ? (int)$c['last_buy'] : null, 'entry' => $c['entry_key'] ? (int)$c['entry_key'] : null, 'type' => $c['eff_type'] === 'lead' ? 'lead' : 'customer']; }
    return sms_apply_review($out, $f);
}

switch ($action) {
    // پیش‌نمایش گیرندگان: تعداد و چند نمونه
    case 'sms_audience': {
        need($pdo, 'smsMessage.send');
        $a = sms_audience($pdo, (array)(input()['filters'] ?? []));
        // withList: فهرست کامل برای بازبینی (نام، موبایل، آخرین خرید، تاریخ ورود)؛ سقف ۳۰هزار ردیف
        $list = !empty(input()['withList']) ? array_map(fn($r) => ['id' => $r['customer_id'], 'name' => $r['name'], 'mobile' => $r['mobile'], 'orig' => $r['orig'] ?? $r['mobile'], 'lastBuy' => $r['last_buy'] ?? null, 'entry' => $r['entry'] ?? null, 'type' => $r['type'] ?? ''], array_slice($a, 0, 30000)) : null;
        reply(['count' => count($a), 'sample' => array_slice($a, 0, 30)] + ($list !== null ? ['list' => $list] : []));
    }
    // ارسال گروهی؛ تعداد تأییدشده باید با تعداد همین الان یکی باشد (تا اگر در این فاصله عوض شد، بی‌خبر ارسال نشود)
    case 'sms_group_send': {
        need($pdo, 'smsMessage.send');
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
        need($pdo, 'smsMessage.send');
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
    // ---------- ورود با پیامک (0048) ----------
    // گزینه‌های صفحهٔ ورود (بدون ورود): پیامک فعال است؟ فقط پیامک؟ شمارهٔ خط (برای «اگر پیامک نرسید ۱۲ را بفرستید»)
    case 'login_options': {
        $cfg = sms_cfg($pdo, 'sms'); $line = preg_replace('/\D/', '', fa2en((string)($cfg['lineNumber'] ?? '')));
        reply(['sms' => !empty($cfg['apiKey']) && $line !== '', 'smsOnly' => login_sms_only($pdo), 'line' => $line]);
    }
    case 'otp_send': {
        $mob = user_mobile(input()['mobile'] ?? '');
        if ($mob === '') fail('شمارهٔ موبایل را درست وارد کنید (مثلاً ۰۹۱۲۱۲۳۴۵۶۷)');
        login_guard($pdo, $mob);
        $cfg = sms_cfg($pdo, 'sms'); $line = (int)preg_replace('/\D/', '', fa2en((string)($cfg['lineNumber'] ?? '')));
        if (empty($cfg['apiKey']) || !$line) fail('ورود با پیامک هنوز راه‌اندازی نشده است؛ با رمز وارد شوید');
        try {
            $st = $pdo->prepare("SELECT * FROM login_otps WHERE mobile=?"); $st->execute([$mob]); $o = $st->fetch();
            if ($o && strtotime($o['sent_at']) > time() - 60) fail('کد تازه فرستاده شده؛ یک دقیقه صبر کنید', 429);
            $hourly = $o && strtotime($o['sent_at']) > time() - 3600 ? (int)$o['sends_hour'] + 1 : 1;
            if ($hourly > 5) fail('درخواست کد زیاد بود؛ کمی بعد دوباره امتحان کنید', 429);
            // اگر این شماره کاربر نیست هم همان پاسخ داده می‌شود (فهرست کاربران از بیرون حدس زده نشود)
            if (dk_find_accounts([$mob], fn($u) => true)) {
                $code = (string)random_int(10000, 99999);
                $pdo->prepare("REPLACE INTO login_otps (mobile, code_hash, expires_at, tries, sent_at, sends_hour) VALUES (?,?, NOW() + INTERVAL 2 MINUTE, 0, NOW(), ?)")
                    ->execute([$mob, hash('sha256', $code . '|' . $mob), $hourly]);
                [$ok, $err] = smsir_call($cfg, 'POST', '/send/bulk', ['lineNumber' => $line, 'messageText' => "کد ورود DENTIK: $code\nاین کد را به کسی ندهید.", 'mobiles' => [substr($mob, 1)], 'sendDateTime' => null]);
                if (!$ok) { $pdo->prepare("UPDATE login_otps SET expires_at=NOW() WHERE mobile=?")->execute([$mob]); fail('پیامک فرستاده نشد: ' . $err, 502); }
            }
        } catch (PDOException $e) { fail('اول به‌روزرسانی دیتابیس 0048 را اجرا کنید', 500); }
        reply(['ok' => true, 'ttl' => 120]);
    }
    case 'otp_login': {
        $in = input(); $mob = user_mobile($in['mobile'] ?? ''); $code = preg_replace('/\D/', '', fa2en((string)($in['code'] ?? '')));
        if ($mob === '' || $code === '') fail('شماره و کد را وارد کنید');
        login_guard($pdo, $mob);
        try {
            $st = $pdo->prepare("SELECT * FROM login_otps WHERE mobile=? AND expires_at > NOW()"); $st->execute([$mob]); $o = $st->fetch();
            if (!$o || (int)$o['tries'] >= 5) { login_note($pdo, $mob, false); fail('کد منقضی شده است؛ کد تازه بگیرید', 401); }
            if (!hash_equals($o['code_hash'], hash('sha256', $code . '|' . $mob))) {
                $pdo->prepare("UPDATE login_otps SET tries=tries+1 WHERE mobile=?")->execute([$mob]); login_note($pdo, $mob, false);
                fail('کد اشتباه است', 401);
            }
            $pdo->prepare("UPDATE login_otps SET expires_at=NOW() WHERE mobile=?")->execute([$mob]);
        } catch (PDOException $e) { fail('اول به‌روزرسانی دیتابیس 0048 را اجرا کنید', 500); }
        // شمارهٔ موبایل تأیید شد: حساب این شماره در همهٔ کسب‌وکارها (اول پیش‌فرض)
        $accts = dk_find_accounts([$mob], fn($u) => true);
        if (!$accts) fail('این شماره کاربر فعال نرم‌افزار نیست', 401);
        $bizId = isset($accts[DK_DEFAULT_BIZ]) ? DK_DEFAULT_BIZ : (int)array_key_first($accts); $user = $accts[$bizId]['user'];
        login_note($pdo, $mob, true);
        login_success($accts[$bizId]['pdo'], $user, $bizId, $accts);
    }
    case 'sms_credit': {
        need($pdo, ['smsSettings.view', 'smsMessage.send']);
        [$ok, $data] = smsir_call(sms_cfg($pdo, 'sms'), 'GET', '/credit');
        $ok ? reply(['credit' => $data]) : fail($data);
    }
    case 'sms_test': {   // پیامک آزمایشی به هر شماره: فقط با ویرایش تنظیمات پنل
        need($pdo, 'smsSettings.edit');
        $in = input(); $mob = sms_mobile($in['mobile'] ?? ''); if ($mob === '') fail('شمارهٔ موبایل درست نیست');
        $text = trim((string)($in['text'] ?? '')) ?: 'پیام آزمایشی DENTIK';
        $r = sms_send_many($pdo, 'test', [['mobile' => $mob, 'text' => str_replace(['{نام}', '{name}'], 'مشتری', $text)]], (int)$_SESSION['user_id']);
        $r['sent'] ? reply(['ok' => true]) : fail($r['error'] ?: 'ارسال نشد');
    }
    // پیامک‌های یک شخص (برای پروفایل ۳۶۰ درجه)
    case 'sms_person_log': {
        need($pdo, 'smsMessage.view');
        try { $st = $pdo->prepare("SELECT id, kind, text, status, error, created_at FROM sms_log WHERE customer_id=? ORDER BY id DESC LIMIT 200"); $st->execute([(int)($_GET['id'] ?? 0)]); reply($st->fetchAll()); }
        catch (PDOException $e) { reply([]); }
    }
    case 'sms_log_list': {
        need($pdo, 'smsMessage.view');
        try { reply($pdo->query("SELECT id, kind, customer_id, mobile, text, status, error, date_key, created_at, batch FROM sms_log ORDER BY id DESC LIMIT 3000")->fetchAll()); }
        catch (PDOException $e) { try { reply($pdo->query("SELECT id, kind, customer_id, mobile, text, status, error, date_key, created_at FROM sms_log ORDER BY id DESC LIMIT 3000")->fetchAll()); } catch (PDOException $e2) { reply([]); } }
    }
    // حذف ردیف‌های گزارش ارسال پیامک (تکی یا گروهی)
    case 'sms_log_delete': {
        need($pdo, 'smsMessage.delete');
        $in = input();
        $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', (array)($in['ids'] ?? [$in['id'] ?? 0]))))), 0, 500);
        $n = 0;
        foreach ($ids as $id) { try { $st = $pdo->prepare("DELETE FROM sms_log WHERE id=?"); $st->execute([$id]); $n += $st->rowCount(); } catch (PDOException $e) {} }
        reply(['ok' => true, 'deleted' => $n]);
    }
    // هر کاربر واردشده صدا می‌زند؛ خود سرور تصمیم می‌گیرد امروز وقتش هست یا نه
    // ---------- خلاصهٔ هفتگی مدیرعامل (0049) ----------
    // تنظیم در app_settings 'ceoWeekly' {enabled, mobiles, weekday (0=شنبه … 6=جمعه), hour}. عددها را برنامهٔ کاربری که «نمای مدیرعامل»
    // را دارد (همان کارت داشبورد) می‌فرستد و متن پیامک با قالب ثابت همین‌جا ساخته می‌شود؛ هفته‌ای یک بار (قفل با ردیف تنظیمات).
    case 'ceo_weekly_run': {
        require_login();
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $force = !empty($in['force']);
        if ($force) need($pdo, 'smsSettings.edit'); elseif (!can($pdo, 'dash.ceo')) reply(['skipped' => 'no-perm']);
        $c = sms_cfg($pdo, 'ceoWeekly');
        if (empty($c['enabled']) && !$force) reply(['skipped' => 'off']);
        $mobs = array_values(array_unique(array_filter(array_map('sms_mobile', preg_split('/[\s,،;]+/u', (string)($c['mobiles'] ?? ''))))));
        if (!$mobs) reply($force ? ['error' => 'شمارهٔ موبایلی برای خلاصهٔ هفتگی ثبت نشده'] : ['skipped' => 'no-mobile']);
        $now = new DateTime('now', new DateTimeZone('Asia/Tehran'));
        $wd = ((int)$now->format('w') + 1) % 7;   // PHP: 0=یکشنبه؛ اینجا 0=شنبه
        [$y, $m, $d] = getCurrentPersianYMD_server(); $today = "$y-$m-$d";
        if (!$force) {
            if ($wd !== (int)($c['weekday'] ?? 0) || (int)$now->format('G') < (int)($c['hour'] ?? 9)) reply(['skipped' => 'not-time']);
            $st = $pdo->prepare("UPDATE app_settings SET v=? WHERE k='ceoWeeklyLastRun' AND v<>?"); $st->execute([json_encode($today), json_encode($today)]);
            if (!$st->rowCount()) { $ins = $pdo->prepare("INSERT IGNORE INTO app_settings (k, v) VALUES ('ceoWeeklyLastRun', ?)"); $ins->execute([json_encode($today)]); if (!$ins->rowCount()) reply(['skipped' => 'done']); }
        }
        $n = fn($k) => (float)($in['stats'][$k] ?? 0);
        $fmt = fn($v) => fa_digits(number_format(round($v)));
        $fmtR = fn($v) => $fmt($v * 10) . ' ریال';   // مبلغ‌ها ذخیرهٔ تومانی‌اند؛ پیامک به ریال
        $pct = function ($a, $b) { if ($b <= 0) return ''; $p = round(($a - $b) / $b * 100); return ' (' . ($p >= 0 ? '+' : '−') . fa_digits((string)abs($p)) . '٪)'; };
        $lines = ['دنتیک — خلاصهٔ هفته', 'فروش ۷ روز: ' . $fmtR($n('sales')) . $pct($n('sales'), $n('salesPrev')) . ' — ' . $fmt($n('invoices')) . ' فاکتور',
            'دریافتی ۷ روز: ' . $fmtR($n('receipts')), 'نقد و بانک: ' . $fmtR($n('cash')), 'مطالبات: ' . $fmtR($n('receivable')) . ' · بدهی: ' . $fmtR($n('payable')),
            'مشتری جدید: ' . $fmt($n('newCust')) . ' · فرصت باز: ' . $fmt($n('openOpps')), 'تسک معوق: ' . $fmt($n('lateTasks'))];
        $text = implode("\n", $lines);
        $r = sms_send_many($pdo, 'ceo', array_map(fn($mb) => ['mobile' => $mb, 'text' => $text], $mobs), (int)$_SESSION['user_id']);
        reply($r + ['text' => $text]);
    }
    case 'birthday_run': {
        require_login();
        session_write_close();
        $force = !empty(input()['force']);
        if ($force) need($pdo, 'smsMessage.birthday');
        try { reply(birthday_run($pdo, (int)($_SESSION['user_id'] ?? 0), $force)); }
        catch (PDOException $e) { reply(['skipped' => 'not-ready']); }
    }
}
