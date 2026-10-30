<?php
// Dentik — website connection (0027), shared by site.php (public, used by the WordPress site) and api/site.php (DENTIK panel).

function site_cfg(PDO $pdo) {
    try { $st = $pdo->prepare("SELECT v FROM app_settings WHERE k='site'"); $st->execute(); $c = json_decode((string)$st->fetchColumn(), true); }
    catch (PDOException $e) { $c = null; }
    $c = is_array($c) ? $c : [];
    return $c + ['enabled' => false, 'key' => '', 'webhookToken' => '', 'origins' => [], 'title' => 'گفتگو با دنتیک', 'greeting' => 'سلام، چطور می‌تونم راهنماییتون کنم؟',
        'offline' => 'کارشناسان ما به‌زودی پاسخ می‌دهند؛ برای تماس، شماره‌تان را بگذارید.', 'agentName' => 'پشتیبانی دنتیک', 'color' => '#111111',
        'products' => ['دوچرخه برقی', 'موتور برقی', 'اسکوتر برقی', 'دوچرخه', 'لوازم جانبی و قطعات', 'سایر'], 'ownerUserId' => 0, 'chat' => true, 'chatLimit' => 60, 'formLimit' => 20,
        'hours' => ['on' => false, 'days' => [0, 1, 2, 3, 4], 'from' => '09:00', 'to' => '17:00']];
}
// ساعت پاسخگویی چت بات (به وقت تهران؛ روزهای هفته از شنبه=۰ تا جمعه=۶). خاموش یا نامعتبر = همیشه در ساعت پاسخگویی
function site_in_hours(array $cfg) {
    $h = $cfg['hours'] ?? null; if (!is_array($h) || empty($h['on'])) return true;
    try { $n = new DateTime('now', new DateTimeZone('Asia/Tehran')); } catch (Exception $e) { return true; }
    $day = ((int)$n->format('w') + 1) % 7;
    if (!in_array($day, array_map('intval', (array)($h['days'] ?? [])), true)) return false;
    $t = $n->format('H:i'); $f = (string)($h['from'] ?? '00:00'); $to = (string)($h['to'] ?? '23:59');
    if (!preg_match('/^\d{2}:\d{2}$/', $f) || !preg_match('/^\d{2}:\d{2}$/', $to)) return true;
    return $f <= $to ? ($t >= $f && $t < $to) : ($t >= $f || $t < $to);   /* بازهٔ شبانه مثل ۲۲:۰۰ تا ۰۶:۰۰ هم درست کار می‌کند */
}
function site_ip_hash() { return substr(sha1(($_SERVER['REMOTE_ADDR'] ?? '') . '|dentik-site'), 0, 16); }
function site_day_key() { [$y, $m, $d] = getCurrentPersianYMD_server(); return fin_date_key($y, $m, $d); }
function site_mobile($s) {
    $d = preg_replace('/\D/', '', fa2en((string)$s));
    if (substr($d, 0, 4) === '0098') $d = substr($d, 4); elseif (substr($d, 0, 2) === '98' && strlen($d) === 12) $d = substr($d, 2);
    if (strlen($d) === 10 && $d[0] === '9') $d = '0' . $d;
    return preg_match('/^09\d{9}$/', $d) ? $d : '';
}
function site_clean($s, $n) { return mb_substr(trim(preg_replace('/\s+/u', ' ', strip_tags((string)$s))), 0, $n); }
// کانال «سایت» (اگر نیست ساخته می‌شود)
function site_channel(PDO $pdo) {
    $id = $pdo->query("SELECT id FROM mkt_channels WHERE TRIM(name)='سایت' ORDER BY id LIMIT 1")->fetchColumn();
    if ($id) return (int)$id;
    $pdo->prepare("INSERT INTO mkt_channels (name, is_acquisition, sort_order) VALUES ('سایت', 1, 99)")->execute();
    return (int)$pdo->lastInsertId();
}
// شخص (با موبایل) + فرصت تازه با منشأ «سایت - …»؛ اگر همین شخص در ۳۰ روز اخیر فرصت باز از سایت دارد، یادداشت به همان اضافه می‌شود
function site_make_lead(PDO $pdo, $name, $mobile, $product, $detail, $page) {
    $cfg = site_cfg($pdo); $ch = site_channel($pdo);
    [$y, $m, $d] = getCurrentPersianYMD_server();
    $cid = 0;
    foreach ($pdo->query("SELECT id, phone FROM customers WHERE merged_into IS NULL AND phone LIKE '%" . substr($mobile, -10) . "'")->fetchAll() as $c) {
        if (site_mobile($c['phone']) === $mobile) { $cid = (int)$c['id']; break; }
    }
    $owner = (int)($cfg['ownerUserId'] ?? 0) ?: null;
    if (!$cid) {
        $pdo->prepare("INSERT INTO customers (name, phone, source, channel_id, acq_year, acq_month, acq_day, entry_year, entry_month, entry_day, owner_user_id, note, person_type) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'lead')")
            ->execute([$name ?: ('بی‌نام ' . $mobile), $mobile, '', $ch, $y, $m, $d, $y, $m, $d, $owner, "از سایت ($detail)"]);
        $cid = (int)$pdo->lastInsertId();
    }
    // شخصِ از قبل موجود که «شیوهٔ آشنایی» ندارد، با این درخواست سایت آشنا شده است (در فهرست فرصت‌ها و پروفایل شخص دیده می‌شود)
    $pdo->prepare("UPDATE customers SET channel_id=? WHERE id=? AND (channel_id IS NULL OR channel_id=0)")->execute([$ch, $cid]);
    $pname = (string)$pdo->query("SELECT name FROM customers WHERE id=$cid")->fetchColumn();
    $st = $pdo->prepare("SELECT id FROM mk_leads WHERE customer_id=? AND status='open' AND source_detail LIKE 'سایت%' AND created_at > NOW() - INTERVAL 30 DAY ORDER BY id DESC LIMIT 1");
    $st->execute([$cid]); $lid = (int)$st->fetchColumn();
    if ($page !== '' && strpos($page, '%') !== false) { $dec = rawurldecode($page); if (mb_check_encoding($dec, 'UTF-8')) $page = $dec; }   /* نام فارسی صفحه به‌جای %D8%... */
    $info = trim(($product ? "کالای مورد نظر: $product" : '') . ($page ? "\nصفحه: $page" : ''));
    if ($lid) {
        $pdo->prepare("INSERT INTO notes (entity_type, entity_id, text, legacy_user) VALUES ('opportunity', ?, ?, ?)")->execute([$lid, "درخواست دوباره از $detail\n$info", 'سایت']);
        return [$cid, $lid, false];
    }
    $pdo->prepare("INSERT INTO mk_leads (name, phone, year, month, day, channel_id, owner_user_id, stage, status, customer_id, note, interest, source_detail, opp_kind) VALUES (?,?,?,?,?,?,?,'consult','open',?,'',?,?,?)")
        ->execute([$pname, $mobile, $y, $m, $d, $ch, $owner, $cid, $product ?: null, $detail,
            $pdo->query("SELECT COUNT(*) FROM sales WHERE customer_id=$cid AND doc_type='invoice'")->fetchColumn() ? 'repeat' : 'new']);
    $lid = (int)$pdo->lastInsertId();
    if ($info !== '') $pdo->prepare("INSERT INTO notes (entity_type, entity_id, text, legacy_user) VALUES ('opportunity', ?, ?, ?)")->execute([$lid, $info, 'سایت']);
    // اقدام «تماس» امروز برای مسئول، تا در پیگیری‌ها دیده شود
    $pdo->prepare("INSERT INTO mk_interactions (lead_id, kind, text, due_year, due_month, due_day, done, user_id) VALUES (?, 'تماس', ?, ?, ?, ?, 0, ?)")
        ->execute([$lid, "تماس با درخواست $detail", $y, $m, $d, $owner]);
    return [$cid, $lid, true];
}

// «در حال تایپ»: اگر ستون‌ها هنوز نیستند (مایگریشن 0055 اجرا نشده)، همان‌ها یک بار افزوده می‌شود (فقط افزودن ستون، بدون تغییر داده)
function site_typing_set(PDO $pdo, $col, $chatId) {
    if (!in_array($col, ['visitor_typing_at', 'agent_typing_at'], true)) return;
    try { $pdo->prepare("UPDATE site_chats SET $col=NOW() WHERE id=?")->execute([(int)$chatId]); return; } catch (PDOException $e) {}
    try {
        $pdo->exec("ALTER TABLE site_chats ADD COLUMN IF NOT EXISTS visitor_typing_at DATETIME NULL");
        $pdo->exec("ALTER TABLE site_chats ADD COLUMN IF NOT EXISTS agent_typing_at DATETIME NULL");
        $pdo->prepare("UPDATE site_chats SET $col=NOW() WHERE id=?")->execute([(int)$chatId]);
    } catch (PDOException $e) {}
}
function site_typing_get(PDO $pdo, $col, $chatId) {
    if (!in_array($col, ['visitor_typing_at', 'agent_typing_at'], true)) return false;
    try { $st = $pdo->prepare("SELECT $col > NOW() - INTERVAL 5 SECOND FROM site_chats WHERE id=?"); $st->execute([(int)$chatId]); return (bool)$st->fetchColumn(); }
    catch (PDOException $e) { return false; }
}

// ---- فرم‌ساز (0056): تعریف فرم‌ها و اعتبارسنجی پاسخ‌ها ----
const SITE_FIELD_TYPES = ['text', 'textarea', 'mobile', 'email', 'number', 'select', 'radio', 'checkbox', 'consent', 'date'];
function site_form_clean_fields($fields) {
    $out = []; $seen = [];
    foreach ((array)$fields as $f) {
        if (!is_array($f)) continue;
        $type = in_array($f['type'] ?? '', SITE_FIELD_TYPES, true) ? $f['type'] : 'text';
        $id = preg_replace('/[^a-zA-Z0-9_]/', '', (string)($f['id'] ?? '')); if ($id === '' || isset($seen[$id])) $id = 'f' . bin2hex(random_bytes(3));
        $seen[$id] = 1;
        $role = in_array($f['role'] ?? '', ['name', 'mobile', 'product'], true) ? $f['role'] : '';
        $opts = array_values(array_filter(array_map(fn($o) => site_clean($o, 120), (array)($f['options'] ?? []))));
        $out[] = ['id' => $id, 'type' => $type, 'label' => site_clean($f['label'] ?? '', 150), 'placeholder' => site_clean($f['placeholder'] ?? '', 150), 'help' => site_clean($f['help'] ?? '', 200),
            'required' => !empty($f['required']), 'role' => $role, 'options' => $opts, 'optionsFrom' => ($f['optionsFrom'] ?? '') === 'products' ? 'products' : '', 'width' => ($f['width'] ?? '') === 'half' ? 'half' : 'full'];
        if (count($out) >= 40) break;
    }
    return $out;
}
function site_form_clean_settings($s, $builtin = false) {
    $s = (array)$s;
    return ['builtin' => $builtin, 'title' => site_clean($s['title'] ?? '', 120), 'desc' => site_clean($s['desc'] ?? '', 300), 'button' => site_clean($s['button'] ?? '', 40) ?: 'ارسال',
        'success' => site_clean($s['success'] ?? '', 300) ?: 'ثبت شد؛ سپاسگزاریم.', 'accent' => preg_match('/^#[0-9a-fA-F]{6}$/', (string)($s['accent'] ?? '')) ? $s['accent'] : '#111111',
        'radius' => max(0, min(28, (int)($s['radius'] ?? 12))), 'theme' => in_array($s['theme'] ?? '', ['light', 'dark', 'auto'], true) ? $s['theme'] : 'light',
        'font' => in_array($s['font'] ?? '', ['dentik', 'system', 'inherit'], true) ? $s['font'] : 'inherit', 'createLead' => !empty($s['createLead']), 'redirect' => preg_match('#^https?://#i', (string)($s['redirect'] ?? '')) ? mb_substr((string)$s['redirect'], 0, 300) : ''];
}
/* اگر مایگریشن 0056 هنوز اجرا نشده باشد، همان تغییرات (فقط افزودن جدول/ستون/فرم پیش‌فرض) یک بار خودکار انجام می‌شود تا فرم‌ها کار کنند */
function site_forms_ensure(PDO $pdo) {
    static $done = false; if ($done) return; $done = true;
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS site_form_defs (id INT AUTO_INCREMENT PRIMARY KEY, code CHAR(12) NOT NULL, name VARCHAR(150) NOT NULL, fields MEDIUMTEXT NULL, settings TEXT NULL, active TINYINT(1) NOT NULL DEFAULT 1,
            created_by INT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME NULL, UNIQUE KEY uq_site_form_code (code)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
        $pdo->exec("ALTER TABLE site_forms ADD COLUMN IF NOT EXISTS form_id INT NULL");
        $pdo->exec("ALTER TABLE site_forms ADD COLUMN IF NOT EXISTS data MEDIUMTEXT NULL");
        $pdo->prepare("INSERT IGNORE INTO site_form_defs (code, name, fields, settings, active) VALUES ('consult', ?, ?, ?, 1)")->execute(['فرم مشاوره',
            '[{"id":"name","type":"text","label":"نام و نام خانوادگی","required":true,"role":"name","width":"full"},{"id":"mobile","type":"mobile","label":"تلفن همراه","required":true,"role":"mobile","width":"full"},{"id":"product","type":"select","label":"کالای مورد نظر شما","required":false,"role":"product","optionsFrom":"products","options":[],"width":"full"}]',
            '{"builtin":true,"title":"","desc":"","button":"دریافت مشاوره","success":"درخواست شما ثبت شد؛ کارشناسان ما به‌زودی با شما تماس می‌گیرند.","accent":"#111111","radius":12,"theme":"light","createLead":true,"redirect":""}']);
    } catch (PDOException $e) { dk_error_log($pdo, 'site', 'ساخت جدول فرم‌ساز ناموفق بود: ' . $e->getMessage()); }
}
function site_form_def(PDO $pdo, $code) {
    try { $st = $pdo->prepare("SELECT * FROM site_form_defs WHERE code=?"); $st->execute([(string)$code]); } catch (PDOException $e) { site_forms_ensure($pdo); $st = $pdo->prepare("SELECT * FROM site_form_defs WHERE code=?"); $st->execute([(string)$code]); } $r = $st->fetch(); if (!$r) return null;
    $r['fields_a'] = json_decode((string)$r['fields'], true) ?: []; $r['settings_a'] = json_decode((string)$r['settings'], true) ?: [];
    return $r;
}
