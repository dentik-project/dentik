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
function sms_send_many(PDO $pdo, $kind, array $rows, $uid) {
    $cfg = sms_cfg($pdo, 'sms'); [$y, $m, $d] = getCurrentPersianYMD_server(); $dk = fin_date_key($y, $m, $d);
    $log = $pdo->prepare("INSERT INTO sms_log (kind, customer_id, mobile, text, status, provider_ref, error, jyear, date_key, created_by) VALUES (?,?,?,?,?,?,?,?,?,?)");
    $sent = 0; $failed = 0; $lastErr = '';
    foreach (array_chunk($rows, 100) as $chunk) {
        [$ok, $data] = smsir_call($cfg, 'POST', '/send/likeToLike', ['lineNumber' => (int)($cfg['lineNumber'] ?? 0),
            'messageTexts' => array_column($chunk, 'text'), 'mobiles' => array_column($chunk, 'mobile'), 'sendDateTime' => null]);
        $ids = $ok && is_array($data) ? ($data['messageIds'] ?? []) : [];
        foreach ($chunk as $i => $r) {
            $log->execute([$kind, $r['customer_id'] ?? null, $r['mobile'], $r['text'], $ok ? 'sent' : 'failed', $ok ? (string)($ids[$i] ?? ($data['packId'] ?? '')) : null,
                $ok ? null : mb_substr((string)$data, 0, 255), (int)$y, $dk, $uid]);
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

switch ($action) {
    case 'sms_credit': {
        require_cap($pdo, ['settingsCompany', 'marketingLab__manage']);
        [$ok, $data] = smsir_call(sms_cfg($pdo, 'sms'), 'GET', '/credit');
        $ok ? reply(['credit' => $data]) : fail($data);
    }
    case 'sms_test': {
        require_cap($pdo, ['settingsCompany', 'marketingLab__manage']);
        $in = input(); $mob = sms_mobile($in['mobile'] ?? ''); if ($mob === '') fail('شمارهٔ موبایل درست نیست');
        $text = trim((string)($in['text'] ?? '')) ?: 'پیام آزمایشی DENTIK';
        $r = sms_send_many($pdo, 'test', [['mobile' => $mob, 'text' => str_replace(['{نام}', '{name}'], 'مشتری', $text)]], (int)$_SESSION['user_id']);
        $r['sent'] ? reply(['ok' => true]) : fail($r['error'] ?: 'ارسال نشد');
    }
    case 'sms_log_list': {
        require_cap($pdo, ['marketingLab', 'settingsCompany']);
        try { reply($pdo->query("SELECT id, kind, customer_id, mobile, text, status, error, date_key, created_at FROM sms_log ORDER BY id DESC LIMIT 1000")->fetchAll()); }
        catch (PDOException $e) { reply([]); }
    }
    // هر کاربر واردشده صدا می‌زند؛ خود سرور تصمیم می‌گیرد امروز وقتش هست یا نه
    case 'birthday_run': {
        require_login();
        session_write_close();
        $force = !empty(input()['force']);
        if ($force) require_cap($pdo, ['marketingLab__manage', 'settingsCompany']);
        try { reply(birthday_run($pdo, (int)($_SESSION['user_id'] ?? 0), $force)); }
        catch (PDOException $e) { reply(['skipped' => 'not-ready']); }
    }
}
