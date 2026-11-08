<?php
// Dentik — public entry point for the website (WordPress): chat widget, consultation form, chat contact form and page-visit counts.
// No login: every request carries the site key (Settings in DENTIK › سایت › نصب) and comes from an allowed domain (CORS).
// Nothing here can read DENTIK data back except the visitor's own chat messages.
// اسکریپت سایت همیشه تازه: سایت‌های وردپرسی و افزونه‌های کش، site.js را مدت‌ها نگه می‌دارند و تغییرات چت به سایت نمی‌رسید.
// این آدرس همان فایل را با «بررسی دوباره در هر بار» و ETag می‌دهد (اگر عوض نشده باشد ۳۰۴).
if (($_GET['action'] ?? '') === 'js') {
    $f = __DIR__ . '/site.js'; $etag = '"' . md5_file($f) . '"';
    header('Content-Type: application/javascript; charset=utf-8'); header('Cache-Control: no-cache, must-revalidate'); header('ETag: ' . $etag); header('Access-Control-Allow-Origin: *');
    if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) { http_response_code(304); exit; }
    readfile($f); exit;
}
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/config.php';
require __DIR__ . '/api/core.php';
require_once __DIR__ . '/api/site_lib.php';

$pdo = get_db();
$action = $_GET['action'] ?? '';
$cfg = site_cfg($pdo);

// CORS: only the site's own domains
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
// دامنه با «www» و بدون آن، http/https، و زیردامنه‌ها (new.denro.ir برای denro.ir) یکی حساب می‌شوند (بیشترین دلیل ردشدن درخواست سایت همین ناهمخوانی بود)
$siteHost = fn($o) => preg_replace('/^www\./', '', (string)parse_url(strtolower(trim((string)$o)), PHP_URL_HOST) ?: '');
$okOrigin = false; $oh = $siteHost($origin);
if ($oh !== '') foreach ((array)$cfg['origins'] as $o) { $ah = $siteHost($o); if ($ah !== '' && ($oh === $ah || substr($oh, -strlen($ah) - 1) === '.' . $ah)) { $okOrigin = true; break; } }   // زیردامنه‌ها (مثل new.denro.ir برای denro.ir) هم مجازند
/* مرورگر در بعضی حالت‌ها (iframe سندباکس، افزونه‌های حریم خصوصی، ریدایرکت، Referrer-Policy: no-referrer) «Origin: null» می‌فرستد؛ این بازدیدکنندهٔ واقعی است و رد کردنش لید را از دست می‌داد.
   اینجا از Referer دامنه را می‌خوانیم؛ اگر Referer هم نبود (نمی‌شود دامنه را تأیید کرد) با همان کلید سایت و محدودیت نرخ پذیرفته می‌شود. */
$nullOrigin = ($origin === 'null' || $origin === '');
if ($nullOrigin && !$okOrigin) {
    $rh = $siteHost((string)($_SERVER['HTTP_REFERER'] ?? ''));
    if ($rh === '') $okOrigin = true;
    else foreach ((array)$cfg['origins'] as $o) { $ah = $siteHost($o); if ($ah !== '' && ($rh === $ah || substr($rh, -strlen($ah) - 1) === '.' . $ah)) { $okOrigin = true; break; } }
}
if ($okOrigin && $nullOrigin) { header('Access-Control-Allow-Origin: ' . ($origin === 'null' ? 'null' : '*')); header('Vary: Origin'); header('Access-Control-Allow-Headers: Content-Type'); header('Access-Control-Allow-Methods: GET, POST, OPTIONS'); }
elseif ($okOrigin) { header('Access-Control-Allow-Origin: ' . $origin); header('Vary: Origin'); header('Access-Control-Allow-Headers: Content-Type'); header('Access-Control-Allow-Methods: GET, POST, OPTIONS'); }
// ارسال مستقیم از مرورگر هر سایتی به یک فرم دنتیک (hosted_submit): عمومی و دارای سقف ارسال؛ پاسخ برای همهٔ دامنه‌ها خوانا است
if (($_GET['action'] ?? '') === 'hosted_submit') { header('Access-Control-Allow-Origin: *'); header('Access-Control-Allow-Headers: Content-Type'); header('Access-Control-Allow-Methods: POST, OPTIONS'); if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; } }
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code($okOrigin ? 204 : 403); exit; }
// وبهوک (سرور به سرور): فرم‌های ساز سایت (المنتور، گرویتی، …)، n8n، Zapier یا هر سیستم دیگر؛ بدون مرورگر و بدون دامنهٔ مجاز، فقط با «توکن وبهوک» جدا از کلید ویجت.
// POST site.php?action=webhook&t=<توکن> (یا هدر X-Dentik-Token) با JSON یا فرم: name، mobile (یا phone)، product، page، source (مثلاً instagram)، note
// عیب‌یابی اتصال (بدون هیچ دادهٔ داخلی): افزونه و صفحهٔ تنظیمات می‌پرسند چرا درخواست‌ها رد می‌شوند
if ($action === 'ping') {
    $tok = (string)($_GET['t'] ?? '');
    reply(['ok' => true, 'enabled' => !empty($cfg['enabled']), 'keyOk' => !empty($cfg['key']) && hash_equals((string)$cfg['key'], (string)($_GET['k'] ?? '')),
        'originAllowed' => $okOrigin, 'origin' => $origin, 'chat' => !empty($cfg['chat']), 'tokenSet' => ($cfg['webhookToken'] ?? '') !== '',
        'tokenOk' => $tok !== '' && ($cfg['webhookToken'] ?? '') !== '' && hash_equals((string)$cfg['webhookToken'], $tok), 'origins' => count((array)$cfg['origins'])]);
}
if ($action === 'webhook') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
    $tok = (string)($_GET['t'] ?? ($_SERVER['HTTP_X_DENTIK_TOKEN'] ?? ''));
    if (empty($cfg['enabled']) || ($cfg['webhookToken'] ?? '') === '' || !hash_equals((string)$cfg['webhookToken'], $tok)) { dk_error_log($pdo, 'site', 'وبهوک رد شد: ' . (empty($cfg['enabled']) ? 'اتصال سایت خاموش است' : (($cfg['webhookToken'] ?? '') === '' ? 'توکن وبهوک ساخته نشده' : 'توکن اشتباه است')), 'IP-hash ' . site_ip_hash()); fail('توکن نامعتبر است', 403); }
    $w = input(); if (!$w) $w = $_POST;
    $mobile = site_mobile($w['mobile'] ?? ($w['phone'] ?? '')); if ($mobile === '') fail('شمارهٔ موبایل را درست بفرستید (mobile)', 422);
    $name = site_clean($w['name'] ?? '', 150); if (mb_strlen($name) < 2) $name = 'بی‌نام ' . $mobile;
    $product = site_clean($w['product'] ?? '', 150); $page = site_clean($w['page'] ?? ($w['url'] ?? ''), 250);
    $src = site_clean($w['source'] ?? '', 40); $note = site_clean($w['note'] ?? ($w['message'] ?? ''), 400);
    try {
        $st = $pdo->query("SELECT COUNT(*) FROM site_forms WHERE kind='webhook' AND created_at > NOW() - INTERVAL 1 HOUR");
        if ((int)$st->fetchColumn() >= 600) fail('سقف ساعتی وبهوک پر شده است', 429);
        $pdo->beginTransaction();
        [$cid, $lid] = site_make_lead($pdo, $name, $mobile, $product, 'سایت - فرم مشاوره', trim($page . ($note !== '' ? "\n$note" : '') . ($src !== '' ? "\nمنبع: $src" : '')));
        $pdo->prepare("INSERT INTO site_forms (kind, name, mobile, product, page, customer_id, lead_id, ip_hash, day_key) VALUES ('webhook',?,?,?,?,?,?,?,?)")
            ->execute([$name, $mobile, $product ?: null, $page ?: null, $cid, $lid, site_ip_hash(), site_day_key()]);
        $pdo->commit();
        reply(['ok' => true, 'customerId' => $cid, 'leadId' => $lid]);
    } catch (PDOException $e) { if ($pdo->inTransaction()) $pdo->rollBack(); dk_error_log($pdo, 'api', 'site webhook: ' . $e->getMessage()); fail('ثبت نشد', 500); }
}
$hosted = ($action === 'hosted_submit');   // صفحهٔ فرم روی خود دنتیک (form.php) و جاسازی iframe: درخواست از همان دامنه است، پس کلید و دامنهٔ مجاز لازم نیست
if ($hosted) $action = 'form_submit';
if (!$hosted) {
if (empty($cfg['enabled']) || $cfg['key'] === '' || !hash_equals((string)$cfg['key'], (string)($_GET['k'] ?? ''))) { dk_error_log($pdo, 'site', 'درخواست سایت رد شد: ' . (empty($cfg['enabled']) ? 'اتصال سایت خاموش است' : 'کلید سایت اشتباه است'), 'دامنه: ' . $origin); fail('سایت متصل نیست', 403); }
if (!$okOrigin) { dk_error_log($pdo, 'site', 'درخواست سایت رد شد: دامنه در «دامنه‌های سایت» نیست', 'دامنهٔ درخواست: ' . ($origin ?: '(خالی)') . ' · Referer: ' . (substr((string)($_SERVER['HTTP_REFERER'] ?? ''), 0, 120) ?: '(خالی)')); fail('دامنه مجاز نیست', 403); }
}

$in = input();
$vis = preg_match('/^[a-f0-9]{32}$/', (string)($in['visitor'] ?? '')) ? $in['visitor'] : '';
$device = preg_match('/Mobi|Android|iPhone/i', $_SERVER['HTTP_USER_AGENT'] ?? '') ? 'mobile' : 'desktop';
$chatOf = function () use ($pdo, &$vis) { if (!$vis) return null; $st = $pdo->prepare("SELECT * FROM site_chats WHERE visitor=?"); $st->execute([$vis]); return $st->fetch() ?: null; };
$msgs = function ($chatId, $after) use ($pdo) {
    try { $st = $pdo->prepare("SELECT id, sender, kind, text, created_at, edited_at FROM site_chat_messages WHERE chat_id=? AND id>? ORDER BY id LIMIT 200"); $st->execute([$chatId, (int)$after]); }
    catch (PDOException $e) { $st = $pdo->prepare("SELECT id, sender, kind, text, created_at FROM site_chat_messages WHERE chat_id=? AND id>? ORDER BY id LIMIT 200"); $st->execute([$chatId, (int)$after]); }
    return $st->fetchAll();
};

$edits = function ($chatId) use ($pdo) {
    try { $st = $pdo->prepare("SELECT id, text, edited_at FROM site_chat_messages WHERE chat_id=? AND edited_at IS NOT NULL ORDER BY edited_at DESC LIMIT 60"); $st->execute([$chatId]); return $st->fetchAll(); }
    catch (PDOException $e) { return []; }
};

try {
switch ($action) {
    // متن‌ها و تنظیمات ویجت (بدون هیچ اطلاعات داخلی)
    case 'config':
        reply(['title' => $cfg['title'], 'greeting' => $cfg['greeting'], 'offline' => $cfg['offline'], 'agentName' => $cfg['agentName'],
            'color' => $cfg['color'], 'products' => array_values((array)$cfg['products']), 'chat' => !empty($cfg['chat'])]);

    // بازدید صفحه: فقط جمع روزانه (صفحه، منبع، دستگاه) و یک ردیف برای هر بازدیدکنندهٔ یکتا در روز
    case 'hit': {
        $path = mb_substr(parse_url((string)($in['path'] ?? '/'), PHP_URL_PATH) ?: '/', 0, 190);
        $ref = (string)($in['ref'] ?? ''); $host = strtolower((string)parse_url($ref, PHP_URL_HOST));
        $self = strtolower((string)parse_url($origin, PHP_URL_HOST));
        $utm = site_clean($in['utm'] ?? '', 60);
        $src = $utm !== '' ? $utm : ($host === '' || $host === $self ? 'مستقیم' : (preg_match('/google\./', $host) ? 'گوگل' : (preg_match('/instagram|l\.instagram/', $host) ? 'اینستاگرام'
            : (preg_match('/t\.me|telegram/', $host) ? 'تلگرام' : (preg_match('/bing\.|yahoo\.|duckduckgo/', $host) ? 'موتور جست‌وجوی دیگر' : mb_substr(preg_replace('/^www\./', '', $host), 0, 100))))));
        $dk = site_day_key();
        $pdo->prepare("INSERT INTO site_visits_daily (day_key, path, source, device, views) VALUES (?,?,?,?,1) ON DUPLICATE KEY UPDATE views=views+1")->execute([$dk, $path, $src, $device]);
        if ($vis) $pdo->prepare("INSERT IGNORE INTO site_visitors_daily (day_key, vhash, source) VALUES (?,?,?)")->execute([$dk, substr(sha1($vis), 0, 16), $src]);
        reply(['ok' => true]);
    }

    // فهرست فرم‌های فعال فرم‌ساز برای افزونهٔ وردپرس (کد و نام؛ فقط با توکن سایت و دامنهٔ مجاز)
    case 'forms_list': {
        site_forms_ensure($pdo);
        $rows = $pdo->query("SELECT code, name FROM site_form_defs WHERE active=1 ORDER BY id")->fetchAll();
        reply(['ok' => true, 'forms' => array_map(fn($r) => ['code' => $r['code'], 'name' => $r['name']], $rows)]);
    }
    // فرم‌ساز: تعریف فرم (برای رسم در سایت) و ثبت پاسخ
    case 'form_def': {
        $d = site_form_def($pdo, $in['code'] ?? ''); if (!$d || !(int)$d['active']) fail('فرم پیدا نشد', 404);
        $fields = $d['fields_a'];
        foreach ($fields as &$f) if (($f['optionsFrom'] ?? '') === 'products') $f['options'] = array_values((array)$cfg['products']); unset($f);
        $st = $d['settings_a']; unset($st['builtin']);
        reply(['name' => $d['name'], 'fields' => $fields, 'settings' => $st]);
    }
    case 'form_submit': {
        if (!empty($in['website'])) reply(['ok' => true, 'message' => 'ثبت شد']);   // ربات
        $d = site_form_def($pdo, $in['code'] ?? ''); if (!$d || !(int)$d['active']) fail('فرم پیدا نشد', 404);
        $set = $d['settings_a']; $vals = (array)($in['values'] ?? []); $clean = []; $name = ''; $mobile = ''; $product = ''; $rows = [];
        foreach ($d['fields_a'] as $f) {
            $raw = $vals[$f['id']] ?? ''; $label = $f['label'] ?: $f['id'];
            if ($f['type'] === 'checkbox') { $v = array_values(array_filter(array_map(fn($x) => site_clean($x, 120), (array)$raw))); $txt = implode('، ', $v); $empty = !$v; }
            elseif ($f['type'] === 'consent') { $v = !empty($raw); $txt = $v ? 'بله' : 'خیر'; $empty = !$v; }
            else { $v = site_clean(is_array($raw) ? '' : $raw, $f['type'] === 'textarea' ? 2000 : 300); $txt = $v; $empty = $v === ''; }
            if ($f['required'] && $empty) fail('«' . $label . '» را پر کنید');
            if (!$empty) {
                if ($f['type'] === 'mobile') { $m = site_mobile($v); if ($m === '') fail('شمارهٔ موبایل را درست وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹)'); $v = $txt = $m; }
                elseif ($f['type'] === 'email' && !filter_var($v, FILTER_VALIDATE_EMAIL)) fail('ایمیل را درست وارد کنید');
                elseif ($f['type'] === 'number' && !is_numeric(strtr($v, ['۰'=>'0','۱'=>'1','۲'=>'2','۳'=>'3','۴'=>'4','۵'=>'5','۶'=>'6','۷'=>'7','۸'=>'8','۹'=>'9']))) fail('«' . $label . '» باید عدد باشد');
                elseif (in_array($f['type'], ['select', 'radio'], true) && $f['options'] && !in_array($v, $f['options'], true) && ($f['optionsFrom'] ?? '') !== 'products') fail('گزینهٔ «' . $label . '» معتبر نیست');
            }
            if ($f['role'] === 'name' && !$empty) $name = $txt; elseif ($f['role'] === 'mobile' && !$empty) $mobile = $txt; elseif ($f['role'] === 'product' && !$empty) $product = $txt;
            $rows[] = ['id' => $f['id'], 'label' => $label, 'value' => $txt];
        }
        $ip = site_ip_hash();
        $st = $pdo->prepare("SELECT COUNT(*) FROM site_forms WHERE ip_hash=? AND created_at > NOW() - INTERVAL 1 HOUR"); $st->execute([$ip]);
        $lim = (int)$cfg['formLimit']; if ($lim > 0 && (int)$st->fetchColumn() >= $lim) fail('درخواست‌های شما ثبت شده است؛ لطفاً کمی بعد دوباره امتحان کنید', 429);
        $page = site_clean($in['page'] ?? '', 250); $kind = !empty($set['builtin']) ? 'consult' : 'custom';
        $cid = null; $lid = null;
        $pdo->beginTransaction();
        if (!empty($set['createLead']) && $mobile !== '') {
            $note = implode("\n", array_map(fn($r) => $r['label'] . ': ' . $r['value'], array_filter($rows, fn($r) => $r['value'] !== '' && $r['id'] !== '')));
            [$cid, $lid] = site_make_lead($pdo, $name, $mobile, $product, !empty($set['builtin']) ? 'سایت - فرم مشاوره' : 'سایت - فرم: ' . $d['name'], trim($page . ($note !== '' ? "\n$note" : '')));
        }
        $pdo->prepare("INSERT INTO site_forms (kind, name, mobile, product, page, customer_id, lead_id, ip_hash, day_key, form_id, data) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
            ->execute([$kind, $name ?: null, $mobile, $product ?: null, $page ?: null, $cid, $lid, $ip, site_day_key(), (int)$d['id'], json_encode($rows, JSON_UNESCAPED_UNICODE)]);
        $pdo->commit();
        reply(['ok' => true, 'message' => $set['success'] ?? 'ثبت شد', 'redirect' => $set['redirect'] ?? '']);
    }

    // فرم مشاوره و فرم اطلاعات تماس چت ← لید و فرصت
    case 'form': {
        $kind = ($in['kind'] ?? '') === 'chat' ? 'chat' : 'consult';
        if (!empty($in['website'])) reply(['ok' => true]);   // فیلد پنهان: ربات
        $mobile = site_mobile($in['mobile'] ?? ''); if ($mobile === '') fail('شمارهٔ موبایل را درست وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹)');
        $name = site_clean($in['name'] ?? '', 150); if (mb_strlen($name) < 2) fail('نام و نام خانوادگی را وارد کنید');
        $product = site_clean($in['product'] ?? '', 150); $page = site_clean($in['page'] ?? '', 250);
        $ip = site_ip_hash();
        $st = $pdo->prepare("SELECT COUNT(*) FROM site_forms WHERE ip_hash=? AND created_at > NOW() - INTERVAL 1 HOUR"); $st->execute([$ip]);
        $lim = (int)$cfg['formLimit']; if ($lim > 0 && (int)$st->fetchColumn() >= $lim) fail('درخواست‌های شما ثبت شده است؛ لطفاً کمی بعد دوباره امتحان کنید', 429);
        $chat = $kind === 'chat' ? $chatOf() : null;
        $pdo->beginTransaction();
        [$cid, $lid] = site_make_lead($pdo, $name, $mobile, $product, $kind === 'chat' ? 'سایت - چت آنلاین' : 'سایت - فرم مشاوره', $page);
        $pdo->prepare("INSERT INTO site_forms (kind, name, mobile, product, page, chat_id, customer_id, lead_id, ip_hash, day_key) VALUES (?,?,?,?,?,?,?,?,?,?)")
            ->execute([$kind, $name, $mobile, $product ?: null, $page ?: null, $chat ? (int)$chat['id'] : null, $cid, $lid, $ip, site_day_key()]);
        if ($chat) {
            $pdo->prepare("UPDATE site_chats SET name=?, mobile=?, customer_id=?, lead_id=?, last_at=NOW(), unread_agent=unread_agent+1 WHERE id=?")->execute([$name, $mobile, $cid, $lid, (int)$chat['id']]);
            $pdo->prepare("INSERT INTO site_chat_messages (chat_id, sender, kind, text) VALUES (?, 'visitor', 'form', ?)")->execute([(int)$chat['id'], "$name — $mobile" . ($product ? " — $product" : '')]);
        }
        $pdo->commit();
        reply(['ok' => true, 'message' => 'درخواست شما ثبت شد؛ کارشناسان ما به‌زودی با شما تماس می‌گیرند.']);
    }

    // گفتگو: باز کردن (یا ادامهٔ همان گفتگوی قبلی این مرورگر)، ارسال، و گرفتن پیام‌های تازه
    // شروع گفتگو: اول نام و شماره گرفته و روی گفتگو نگه داشته می‌شود (فرصت ساخته نمی‌شود)
    case 'chat_start': {
        if (empty($cfg['chat'])) fail('گفتگو فعلاً فعال نیست');
        if (!empty($in['website'])) reply(['ok' => true]);
        $mobile = site_mobile($in['mobile'] ?? ''); if ($mobile === '') fail('شمارهٔ موبایل را درست وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹)');
        $name = site_clean($in['name'] ?? '', 150); if (mb_strlen($name) < 2) fail('نام و نام خانوادگی را وارد کنید');
        $page = site_clean($in['page'] ?? '', 250); $ip = site_ip_hash();
        $chat = $chatOf();
        if (!$chat) {
            $st = $pdo->prepare("SELECT COUNT(*) FROM site_chats WHERE ip_hash=? AND created_at > NOW() - INTERVAL 1 HOUR"); $st->execute([$ip]);
            $lim = (int)$cfg['chatLimit']; if ($lim > 0 && (int)$st->fetchColumn() >= $lim) fail('لطفاً کمی بعد دوباره امتحان کنید', 429);
            $vis = bin2hex(random_bytes(16));
            $pdo->prepare("INSERT INTO site_chats (visitor, page, referrer, device, ip_hash, last_at) VALUES (?,?,?,?,?,NOW())")
                ->execute([$vis, $page ?: null, site_clean($in['ref'] ?? '', 250) ?: null, $device, $ip]);
            $chat = $chatOf();
        }
        if (!$chat) fail('سرویس موقتاً در دسترس نیست', 500);
        // فقط نام و شماره روی گفتگو ذخیره می‌شود؛ فرصت را کارشناس در صورت نیاز با دکمهٔ «ثبت فرصت» می‌سازد
        $pdo->prepare("UPDATE site_chats SET name=?, mobile=?, last_at=NOW(), unread_agent=unread_agent+1 WHERE id=?")->execute([$name, $mobile, (int)$chat['id']]);
        $pdo->prepare("INSERT INTO site_chat_messages (chat_id, sender, kind, text) VALUES (?, 'visitor', 'form', ?)")->execute([(int)$chat['id'], "$name — $mobile"]);
        // خارج از ساعت پاسخگویی: بعد از گرفتن اطلاعات تماس، پیام تنظیم‌شده برای مخاطب فرستاده می‌شود
        if (!site_in_hours($cfg) && trim((string)($cfg['offline'] ?? '')) !== '') {
            try { $pdo->prepare("INSERT INTO site_chat_messages (chat_id, sender, kind, text) VALUES (?, 'agent', 'bot', ?)")->execute([(int)$chat['id'], (string)$cfg['offline']]); } catch (PDOException $e) {}
        }
        reply(['ok' => true, 'visitor' => $chat['visitor']]);
    }
    // «در حال تایپ…» بازدیدکننده
    case 'chat_typing': {
        $chat = $chatOf(); if ($chat) site_typing_set($pdo, 'visitor_typing_at', $chat['id']);
        reply(['ok' => true]);
    }
    case 'chat_open': {
        if (empty($cfg['chat'])) fail('گفتگو فعلاً فعال نیست');
        $chat = $chatOf();
        if (!$chat) reply(['visitor' => '', 'messages' => [], 'since' => 0]);
        $pdo->prepare("UPDATE site_chats SET unread_visitor=0 WHERE id=?")->execute([(int)$chat['id']]);
        reply(['visitor' => $chat['visitor'], 'messages' => $msgs((int)$chat['id'], 0), 'hasContact' => !empty($chat['mobile'])]);
    }
    case 'chat_send': {
        if (empty($cfg['chat'])) fail('گفتگو فعلاً فعال نیست');
        $text = mb_substr(trim((string)($in['text'] ?? '')), 0, 2000); if ($text === '') fail('پیام خالی است');
        $chat = $chatOf();
        if (!$chat) {
            $ip = site_ip_hash();
            $st = $pdo->prepare("SELECT COUNT(*) FROM site_chats WHERE ip_hash=? AND created_at > NOW() - INTERVAL 1 HOUR"); $st->execute([$ip]);
            $lim = (int)$cfg['chatLimit']; if ($lim > 0 && (int)$st->fetchColumn() >= $lim) fail('لطفاً کمی بعد دوباره امتحان کنید', 429);
            $vis = bin2hex(random_bytes(16));
            $pdo->prepare("INSERT INTO site_chats (visitor, page, referrer, device, ip_hash, last_at) VALUES (?,?,?,?,?,NOW())")
                ->execute([$vis, site_clean($in['page'] ?? '', 250) ?: null, site_clean($in['ref'] ?? '', 250) ?: null, $device, $ip]);
            $chat = $chatOf();
        }
        if (!$chat) fail('سرویس موقتاً در دسترس نیست', 500);
        $st = $pdo->prepare("SELECT COUNT(*) FROM site_chat_messages WHERE chat_id=? AND sender='visitor' AND created_at > NOW() - INTERVAL 1 MINUTE"); $st->execute([(int)$chat['id']]);
        if ((int)$st->fetchColumn() >= 15) fail('پیام‌ها خیلی سریع ارسال می‌شوند؛ کمی صبر کنید', 429);
        $pdo->prepare("INSERT INTO site_chat_messages (chat_id, sender, text) VALUES (?, 'visitor', ?)")->execute([(int)$chat['id'], $text]);
        $pdo->prepare("UPDATE site_chats SET last_at=NOW(), status='open', unread_agent=unread_agent+1, page=COALESCE(?, page) WHERE id=?")->execute([site_clean($in['page'] ?? '', 250) ?: null, (int)$chat['id']]);
        reply(['ok' => true, 'visitor' => $chat['visitor'], 'messages' => $msgs((int)$chat['id'], (int)($in['since'] ?? 0))]);
    }
    // ویرایش پیام خودِ بازدیدکننده (فقط پیام متنی خودش در همین گفتگو)
    case 'chat_edit': {
        $chat = $chatOf(); if (!$chat) fail('گفتگو پیدا نشد', 404);
        $text = mb_substr(trim((string)($in['text'] ?? '')), 0, 2000); if ($text === '') fail('پیام خالی است');
        try { $pdo->exec("ALTER TABLE site_chat_messages ADD COLUMN IF NOT EXISTS edited_at DATETIME NULL"); } catch (PDOException $e) {}
        $st = $pdo->prepare("UPDATE site_chat_messages SET text=?, edited_at=NOW() WHERE id=? AND chat_id=? AND sender='visitor' AND kind='text'");
        $st->execute([$text, (int)($in['id'] ?? 0), (int)$chat['id']]);
        if (!$st->rowCount()) { $st = $pdo->prepare("SELECT COUNT(*) FROM site_chat_messages WHERE id=? AND chat_id=? AND sender='visitor' AND kind='text'"); $st->execute([(int)($in['id'] ?? 0), (int)$chat['id']]); if (!(int)$st->fetchColumn()) fail('پیام پیدا نشد', 404); }
        reply(['ok' => true]);
    }
    case 'chat_poll': {
        $chat = $chatOf(); if (!$chat) reply(['messages' => []]);
        $m = $msgs((int)$chat['id'], (int)($in['since'] ?? 0));
        if ($m && !empty($in['open'])) $pdo->prepare("UPDATE site_chats SET unread_visitor=0 WHERE id=?")->execute([(int)$chat['id']]);
        $typing = site_typing_get($pdo, 'agent_typing_at', $chat['id']);
        reply(['messages' => $m, 'edits' => $edits((int)$chat['id']), 'typing' => $typing, 'unread' => !empty($in['open']) ? 0 : (int)$chat['unread_visitor']]);
    }
}
fail('درخواست نامعتبر', 404);
} catch (PDOException $e) { if ($pdo->inTransaction()) $pdo->rollBack(); dk_error_log($pdo, 'site', 'خطای پایگاه‌داده در ' . $action . ': ' . $e->getMessage()); fail('سرویس موقتاً در دسترس نیست', 500); }
