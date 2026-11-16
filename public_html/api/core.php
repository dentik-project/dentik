<?php
// Dentik API — shared helpers (input, replies, audit log, permissions, finance/inventory helpers). Included by api.php.

// ارقام فارسی/عربی → انگلیسی
function fa2en($s) {
    return strtr((string)$s, ['۰'=>'0','۱'=>'1','۲'=>'2','۳'=>'3','۴'=>'4','۵'=>'5','۶'=>'6','۷'=>'7','۸'=>'8','۹'=>'9',
        '٠'=>'0','١'=>'1','٢'=>'2','٣'=>'3','٤'=>'4','٥'=>'5','٦'=>'6','٧'=>'7','٨'=>'8','٩'=>'9']);
}
// آدرس‌های اینترنتی (http/https/www) داخل یک متن: ارقام فارسی/عربی داخل خود آدرس به ارقام انگلیسی برمی‌گردد (آدرس با رقم فارسی کار نمی‌کند)؛ بقیهٔ متن دست نمی‌خورد
function fix_url_digits($text) {
    return preg_replace_callback('~(?:https?://|www\.)[^\s<>"]+~iu', fn($m) => fa2en($m[0]), (string)$text);
}
function input() {
    static $cached = null;
    if ($cached === null) {
        $raw = file_get_contents('php://input');
        $data = json_decode($raw, true);
        $cached = is_array($data) ? $data : [];
        // تاریخ، تلفن و کد ملی همیشه با ارقام انگلیسی ذخیره می‌شوند (همان قانون index.php → digitsOut)
        foreach ($cached as $k => $v) {
            if (is_string($v) && preg_match('/^(year|day|date|phone|nationalId|monthDay|yearTo|dayTo|[a-z]+(Year|Day)(To)?)$/', $k)) $cached[$k] = fa2en($v);
        }
    }
    return $cached;
}
function humanize_audit_action($action) {
    $special = ['login' => 'ورود به سیستم', 'logout' => 'خروج از سیستم', 'permission_toggle' => 'تغییر دسترسی نقش',
        'db_backup' => 'بکاپ دیتابیس', 'db_migrate' => 'به‌روزرسانی دیتابیس'];
    if (isset($special[$action])) return $special[$action];
    $entityLabels = [
        'meeting_actions' => 'تسک', 'customers' => 'مشتری', 'sales' => 'فروش', 'users' => 'کاربر', 'roles' => 'نقش',
        'business_units' => 'واحد', 'mkt_channels' => 'کانال بازاریابی', 'ad_types' => 'روش تبلیغ', 'activities' => 'فرایند/فعالیت',
        'campaigns' => 'کمپین', 'meetings' => 'صورت‌جلسه', 'mkt_ads' => 'تبلیغ', 'ads' => 'تبلیغ', 'products' => 'محصول',
        'segments' => 'بخش مشتریان', 'branding_fields' => 'برندینگ', 'feedback' => 'بازخورد', 'okr_objectives' => 'هدف',
        'okr_key_results' => 'KR', 'processes' => 'فرایند', 'activity_logs' => 'اجرای فرایند', 'meeting_action_logs' => 'گزارش تسک',
        'product_categories' => 'دسته‌بندی محصول', 'sourcing_decisions' => 'تصمیم تأمین', 'price_settings' => 'تنظیمات قیمت',
        'mk_leads' => 'فرصت', 'mk_channel_meta' => 'کانال (بازاریابی آزمایشی)', 'mk_ad_meta' => 'تبلیغ (بازاریابی آزمایشی)',
        'mk_campaign_meta' => 'کمپین (بازاریابی آزمایشی)', 'mk_interactions' => 'تعامل', 'notes' => 'یادداشت', 'mk_attribution' => 'منبع مشتری', 'mk_settings' => 'تنظیمات بازاریابی',
        'fin_txn' => 'سند دریافت/پرداخت', 'fin_journal' => 'سند حسابداری دستی', 'inv_move' => 'حواله', 'hr_employee' => 'پروندهٔ کارمند', 'hr_position' => 'سمت', 'hr_attendance' => 'حضور', 'hr_leave' => 'مرخصی', 'hr_advance' => 'مساعده', 'hr_payroll' => 'حقوق', 'hr_bonus' => 'پاداش', 'warehouse' => 'انبار', 'fin_coa' => 'حساب کل', 'fin_account' => 'حساب نقد و بانک', 'fin_category' => 'سرفصل مالی', 'fin_budget' => 'بودجه', 'fin_settings' => 'تنظیمات مالی', 'inv_purchase' => 'فاکتور خرید', 'inv_adjust' => 'اصلاح موجودی',
    ];
    // _save با id = ویرایش رکورد موجود، بدون id = ثبت رکورد جدید
    $in = input();
    $suffixVerbs = ['_save' => (!empty($in['id']) ? 'ویرایش' : 'ثبت'), '_delete' => 'حذف', '_toggle_active' => 'تغییر وضعیت', '_reorder' => 'تغییر ترتیب', '_upload' => 'آپلود'];
    foreach ($suffixVerbs as $suffix => $verb) {
        if (substr($action, -strlen($suffix)) === $suffix) {
            $entity = substr($action, 0, -strlen($suffix));
            $label = $entityLabels[$entity] ?? null;
            if ($label === null) return null;
            return "$verb $label";
        }
    }
    return null;
}
function log_audit($pdo, $userId, $action, $label, $data = null) {
    if (!$userId || !$label) return;
    try {
        $in = input();
        $entityLabel = $in['title'] ?? $in['name'] ?? $in['fullName'] ?? $in['label'] ?? null;
        if (is_string($entityLabel)) $entityLabel = mb_substr($entityLabel, 0, 250);
        // تاریخچهٔ رکورد (0019): کدام رکورد و چه چیزی فرستاده شد (بدون رمز عبور)
        $entity = preg_replace('/_(save|delete|toggle_active|upload)$/', '', $action);
        $rid = $in['id'] ?? (is_array($data) ? ($data['id'] ?? null) : null);
        $snap = $in; unset($snap['password'], $snap['pass'], $snap['newPassword']);
        $json = mb_substr(json_encode($snap, JSON_UNESCAPED_UNICODE), 0, 60000);
        try {
            $stmt = $pdo->prepare("INSERT INTO activity_audit_log (user_id, action, label, entity_label, entity, record_id, snapshot) VALUES (?,?,?,?,?,?,?)");
            $stmt->execute([$userId, $action, $label, $entityLabel, $entity, $rid !== null ? (string)$rid : null, $json]);
        } catch (PDOException $e) {
            $stmt = $pdo->prepare("INSERT INTO activity_audit_log (user_id, action, label, entity_label) VALUES (?,?,?,?)");
            $stmt->execute([$userId, $action, $label, $entityLabel]);
        }
    } catch (Exception $e) { /* never let audit logging break the real request */ }
}
// کارشناس سند (انتخابی): ثبت‌کننده و زمان ثبت خودکارند (created_by / created_at)؛ کارشناس را کاربر در فرم انتخاب می‌کند و همین‌جا بعد از ذخیرهٔ موفق می‌نشیند
$DOC_OWNER_TABLES = ['fin_txn_save' => 'fin_transactions', 'fin_journal_save' => 'fin_journals', 'inv_purchase_save' => 'fin_purchases', 'inv_move_save' => 'fin_stock_adjust'];
function doc_owner_apply($pdo, $table, $data) {
    $in = input();
    if (!is_array($data) || !array_key_exists('ownerId', $in)) return;
    $oid = !empty($in['ownerId']) ? (int)$in['ownerId'] : null;
    try {
        if ($table === 'fin_stock_adjust') { if (isset($data['docNo'], $data['year'])) $pdo->prepare("UPDATE fin_stock_adjust SET owner_user_id=? WHERE year=? AND doc_no=?")->execute([$oid, $data['year'], $data['docNo']]); }
        elseif (!empty($data['id'])) $pdo->prepare("UPDATE `$table` SET owner_user_id=? WHERE id=?")->execute([$oid, (int)$data['id']]);
    } catch (PDOException $e) { /* ستون owner_user_id (0055) هنوز نیست */ }
}
// فهرست‌های بزرگ: ستون‌های null فرستاده نمی‌شوند (مرورگر برای آن‌ها همان undefined را با مقدار پیش‌فرض می‌خواند)؛ حجم JSON تقریباً نصف می‌شود
function strip_nulls($rows) {
    foreach ($rows as &$r) { if (!is_array($r)) continue; foreach ($r as $k => $v) if ($v === null) unset($r[$k]); }
    unset($r); return $rows;
}
function reply($data, $code = 200) {
    global $pdo, $action, $AUDIT_USER_ID, $DOC_OWNER_TABLES;
    if ($code < 400 && isset($pdo, $action, $DOC_OWNER_TABLES[$action]) && $_SERVER['REQUEST_METHOD'] === 'POST') doc_owner_apply($pdo, $DOC_OWNER_TABLES[$action], $data);
    if ($code < 400 && isset($pdo) && isset($action)) {
        $label = humanize_audit_action($action);
        if ($label) log_audit($pdo, $AUDIT_USER_ID ?? null, $action, $label, $data);
    }
    http_response_code($code);
    $json = json_encode($data, JSON_UNESCAPED_UNICODE);
    // پاسخ‌های بزرگ (فهرست اشخاص و فرصت‌ها) فشرده: حدود یک‌دهم حجم
    if (strlen($json) > 32768 && function_exists('gzencode') && !headers_sent() && !ini_get('zlib.output_compression') && !ob_get_length()
        && stripos($_SERVER['HTTP_ACCEPT_ENCODING'] ?? '', 'gzip') !== false) {
        header('Content-Encoding: gzip'); header('Vary: Accept-Encoding');
        echo gzencode($json, 5);
        exit;
    }
    echo $json;
    exit;
}
function fail($message, $code = 400) {
    if ($code >= 500 && isset($GLOBALS['pdo'])) dk_error_log($GLOBALS['pdo'], 'api', (string)$message, 'action=' . ($GLOBALS['action'] ?? ''));
    reply(['error' => $message], $code);
}
// گزارش خطاها (0049): هر خطای یکسان در هر روز یک ردیف با شمارنده؛ خطاهای مرورگر، خطاهای ۵۰۰ و خطاهای مرگبار PHP.
// خودِ ثبت هرگز خطا نمی‌دهد (اگر جدول نباشد بی‌صدا رد می‌شود). ردیف‌های بیش از ۶۰ روز گاه‌به‌گاه پاک می‌شوند.
function dk_error_log($pdo, $kind, $message, $detail = '', $url = '') {
    try {
        $message = mb_substr(trim((string)$message), 0, 500); $detail = mb_substr((string)$detail, 0, 4000); $url = mb_substr((string)$url, 0, 255);
        if ($message === '') return;
        $sig = md5($kind . '|' . $message . '|' . mb_substr($detail, 0, 300) . '|' . date('Y-m-d'));
        $pdo->prepare("INSERT INTO app_errors (sig, kind, message, detail, url, user_id, n, first_at, last_at) VALUES (?, ?, ?, ?, ?, ?, 1, NOW(), NOW())
            ON DUPLICATE KEY UPDATE n = n + 1, last_at = NOW(), user_id = VALUES(user_id)")
            ->execute([$sig, $kind, $message, $detail, $url, $_SESSION['user_id'] ?? null]);
        if (mt_rand(1, 200) === 1) $pdo->exec("DELETE FROM app_errors WHERE last_at < NOW() - INTERVAL 60 DAY");
    } catch (Throwable $e) {}
}
function require_login() {
    if (empty($_SESSION['user_id'])) fail('وارد نشده‌اید', 401);
}
function require_role($roles) {
    require_login();
    if (!in_array($_SESSION['role_id'], (array)$roles, true)) fail('دسترسی ندارید', 403);
}
function user_permissions($pdo, $roleId) {
    $stmt = $pdo->prepare("SELECT page_id FROM role_permissions WHERE role_id=? AND allowed=1");
    $stmt->execute([$roleId]);
    $allowed = array_column($stmt->fetchAll(), 'page_id');
    // app_permissions (migration 0004): a key marked 'inherit' that this role has no row for follows its page
    foreach (perm_inherit_rows($pdo, $roleId) as $r) {
        if (in_array($r['parent_key'], $allowed, true)) $allowed[] = $r['perm_key'];
    }
    return perm_report_sections($allowed);
}
// گزارش‌ها (0072): دسترسی هر گزارش «rep<بخش>.<گزارش>» است. کلید قدیمی «report.<بخش>» (که داده‌های همان بخش را می‌خواند) از روی آن‌ها ساخته می‌شود:
// نقشی که حتی یک کلید rep* دارد، فقط بخش‌هایی را می‌بیند که حداقل یک گزارششان تیک دارد؛ نقش بدون هیچ کلید rep* (قبل از مایگریشن) مثل قبل با کلید قدیمی کار می‌کند.
function perm_report_sections($allowed) {
    $sec = ['perf', 'person', 'crm', 'mkt', 'site', 'sales', 'services', 'purchase', 'stock', 'product', 'treasury', 'statements', 'hr'];
    $has = false; $on = [];
    foreach ($allowed as $k) if (preg_match('/^rep([A-Z][A-Za-z]*)\.[A-Za-z0-9_]+$/', $k, $m)) { $has = true; $on[lcfirst($m[1])] = true; }
    if (!$has) return $allowed;
    $legacy = array_map(fn($g) => 'report.' . $g, $sec);
    $allowed = array_values(array_filter($allowed, fn($k) => !in_array($k, $legacy, true)));
    foreach ($sec as $g) if (!empty($on[$g])) $allowed[] = 'report.' . $g;
    return $allowed;
}
function perm_inherit_rows($pdo, $roleId) {
    try {
        $stmt = $pdo->prepare("SELECT ap.perm_key, ap.parent_key FROM app_permissions ap
            LEFT JOIN role_permissions rp ON rp.role_id=? AND rp.page_id=ap.perm_key
            WHERE ap.default_mode='inherit' AND ap.parent_key IS NOT NULL AND rp.page_id IS NULL");
        $stmt->execute([$roleId]);
        return $stmt->fetchAll();
    } catch (PDOException $e) { return []; }   // before migration 0004: no registry, behave as before
}
// ---- ماندن در حساب روی یک دستگاه (0037) ----
/* ======================= چند کسب‌وکار =======================
   هر کسب‌وکار یک دیتابیس جداست. دیتابیس فعلی (config.php) همان کسب‌وکار ۱ («دنرو») است و هیچ‌چیزش جابه‌جا نمی‌شود؛ کسب‌وکارهای دیگر
   در جدول businesses (دیتابیس اصلی) ثبت می‌شوند. هر درخواست روی دیتابیس کسب‌وکارِ انتخاب‌شدهٔ نشست ($_SESSION['biz']) اجرا می‌شود. */
const DK_DEFAULT_BIZ = 1;
class DkPDO extends PDO { public $cfg = []; public $bizId = 0; public $bizSlug = ''; }
function dk_biz_key() { return hash('sha256', (defined('DB_PASS') ? DB_PASS : '') . '|' . (defined('DB_NAME') ? DB_NAME : '') . '|dk-biz', true); }
function dk_biz_enc($s) { if ($s === '' || $s === null) return ''; $iv = random_bytes(16); return base64_encode($iv . openssl_encrypt((string)$s, 'aes-256-cbc', dk_biz_key(), OPENSSL_RAW_DATA, $iv)); }
function dk_biz_dec($s) { if ($s === '' || $s === null) return ''; $b = base64_decode((string)$s, true); if ($b === false || strlen($b) < 17) return ''; $r = openssl_decrypt(substr($b, 16), 'aes-256-cbc', dk_biz_key(), OPENSSL_RAW_DATA, substr($b, 0, 16)); return $r === false ? '' : $r; }
function dk_biz_rows($onlyActive = true) {
    static $cache = [];
    $k = $onlyActive ? 1 : 0;
    if (!isset($cache[$k])) {
        try { $cache[$k] = get_db()->query("SELECT * FROM businesses" . ($onlyActive ? " WHERE active=1" : "") . " ORDER BY is_default DESC, sort_order, id")->fetchAll(); }
        catch (PDOException $e) { $cache[$k] = [['id' => DK_DEFAULT_BIZ, 'name' => 'دنرو', 'slug' => 'denro', 'is_default' => 1, 'active' => 1, 'db_host' => '', 'db_name' => '', 'db_user' => '', 'db_pass' => '']]; }
    }
    return $cache[$k];
}
function dk_biz_row($id) { foreach (dk_biz_rows(false) as $r) if ((int)$r['id'] === (int)$id) return $r; return null; }
function dk_biz_connect($host, $name, $user, $pass) {
    return new DkPDO("mysql:host=$host;dbname=$name;charset=utf8mb4", $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
}
// اتصال به دیتابیس یک کسب‌وکار (کسب‌وکار پیش‌فرض = همان get_db() قدیمی)
function dk_biz_pdo($id) {
    static $pool = [];
    $id = (int)$id ?: DK_DEFAULT_BIZ;
    if (isset($pool[$id])) return $pool[$id];
    $r = dk_biz_row($id);
    if (!$r || (int)$r['is_default'] === 1 || $id === DK_DEFAULT_BIZ) return $pool[$id] = get_db();
    $pdo = dk_biz_connect($r['db_host'] ?: DB_HOST, $r['db_name'], $r['db_user'] ?: DB_USER, $r['db_pass'] !== '' && $r['db_pass'] !== null ? dk_biz_dec($r['db_pass']) : DB_PASS);
    $pdo->cfg = ['host' => $r['db_host'] ?: DB_HOST, 'name' => $r['db_name'], 'user' => $r['db_user'] ?: DB_USER, 'pass' => $r['db_pass'] !== '' && $r['db_pass'] !== null ? dk_biz_dec($r['db_pass']) : DB_PASS];
    $pdo->bizId = $id; $pdo->bizSlug = (string)$r['slug'];
    return $pool[$id] = $pdo;
}
function dk_biz_current() { return (int)($_SESSION['biz'] ?? DK_DEFAULT_BIZ) ?: DK_DEFAULT_BIZ; }
// دیتابیس کسب‌وکار فعلیِ نشست؛ کسب‌وکار غیرفعال یا حذف‌شده ← بازگشت به پیش‌فرض
function dk_db() {
    $id = dk_biz_current();
    if ($id !== DK_DEFAULT_BIZ) {
        $r = dk_biz_row($id);
        if (!$r || !(int)$r['active']) { $_SESSION['biz'] = DK_DEFAULT_BIZ; return get_db(); }
    }
    return dk_biz_pdo($id);
}
// اتصال تنظیمات اتصال برای ابزار بکاپ (دیتابیس فعلی همان ثابت‌های config.php است)
function dk_conn_cfg($pdo) { return ($pdo instanceof DkPDO && $pdo->cfg) ? $pdo->cfg : ['host' => DB_HOST, 'name' => DB_NAME, 'user' => DB_USER, 'pass' => DB_PASS]; }
// حساب‌های ورود: [شناسهٔ کسب‌وکار => ['uid' =>, 'rid' =>]] برای نشست
function dk_biz_accounts() { $a = $_SESSION['biz_accts'] ?? null; return is_array($a) && $a ? $a : [dk_biz_current() => ['uid' => (int)($_SESSION['user_id'] ?? 0), 'rid' => $_SESSION['role_id'] ?? null]]; }
// پیدا کردن حساب‌ها در همهٔ کسب‌وکارهای فعال: $names نام‌های کاربری ممکن؛ $check(user) درست باشد حساب پذیرفته می‌شود
function dk_find_accounts(array $names, callable $check) {
    $out = [];
    foreach (dk_biz_rows(true) as $b) {
        try {
            $p = dk_biz_pdo($b['id']); $ph = implode(',', array_fill(0, count($names), '?'));
            $st = $p->prepare("SELECT * FROM users WHERE username IN ($ph) AND active=1 ORDER BY username=? DESC LIMIT 1"); $st->execute(array_merge($names, [$names[0]])); $u = $st->fetch();
            if ($u && $check($u, $p, (int)$b['id'])) $out[(int)$b['id']] = ['user' => $u, 'pdo' => $p];
        } catch (Throwable $e) { /* دیتابیس این کسب‌وکار در دسترس نیست؛ بقیه کار می‌کنند */ }
    }
    return $out;
}
// اطلاعات کسب‌وکارها برای پاسخ ورود و me: فعلی + فهرست قابل‌انتخاب
function dk_biz_info() {
    $cur = dk_biz_current(); $accts = dk_biz_accounts(); $list = []; $curName = '';
    foreach (dk_biz_rows(true) as $b) { if (!isset($accts[(int)$b['id']]) && (int)$b['id'] !== $cur) continue; $list[] = ['id' => (int)$b['id'], 'name' => $b['name']]; if ((int)$b['id'] === $cur) $curName = $b['name']; }
    return ['business' => ['id' => $cur, 'name' => $curName ?: 'دنرو'], 'businesses' => $list, 'canManageBusinesses' => biz_is_master_admin()];
}
// تعریف و مدیریت کسب‌وکارها: فقط «مدیر سیستم» کسب‌وکار پیش‌فرض
function biz_is_master_admin() { $a = dk_biz_accounts(); return isset($a[DK_DEFAULT_BIZ]) && ($a[DK_DEFAULT_BIZ]['rid'] ?? null) === 'admin'; }

/* ماندن در حساب (کوکی «مرا به خاطر بسپار»): توکن‌ها همیشه در دیتابیس اصلی‌اند؛ هر توکن کسب‌وکار و حساب‌های همان نشست را هم یادش می‌ماند */
const REMEMBER_COOKIE = 'dk_rem';
function remember_cookie_set($value, $expires) {
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    setcookie(REMEMBER_COOKIE, $value, ['expires' => $expires, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
}
function remember_issue($pdo, $uid) {
    $m = get_db();
    try {
        $sel = bin2hex(random_bytes(9)); $val = bin2hex(random_bytes(32)); $exp = time() + 365 * 86400;
        $accts = []; foreach (dk_biz_accounts() as $b => $a) $accts[$b] = (int)$a['uid'];
        try { $m->prepare("INSERT INTO user_remember_tokens (user_id, selector, token_hash, expires_at, biz_id, accts) VALUES (?,?,?,FROM_UNIXTIME(?),?,?)")->execute([(int)$uid, $sel, hash('sha256', $val), $exp, dk_biz_current(), json_encode($accts)]); }
        catch (PDOException $e) { $m->prepare("INSERT INTO user_remember_tokens (user_id, selector, token_hash, expires_at) VALUES (?,?,?,FROM_UNIXTIME(?))")->execute([(int)$uid, $sel, hash('sha256', $val), $exp]); }   // پیش از 0088
        remember_cookie_set("$sel:$val", $exp);
    } catch (PDOException $e) {}   // before migration 0037: ordinary session only
}
// نشستی نیست ولی کوکی معتبر هست: همان کاربر (در همان کسب‌وکار) دوباره وارد می‌شود (کاربر غیرفعال نه)
function remember_restore($pdo) {
    $c = (string)($_COOKIE[REMEMBER_COOKIE] ?? ''); if (!preg_match('/^([0-9a-f]{18}):([0-9a-f]{64})$/', $c, $m)) return false;
    try {
        $mp = get_db();
        try { $st = $mp->prepare("SELECT id, user_id, token_hash, biz_id, accts FROM user_remember_tokens WHERE selector=? AND expires_at > NOW()"); $st->execute([$m[1]]); $t = $st->fetch(); }
        catch (PDOException $e) { $st = $mp->prepare("SELECT id, user_id, token_hash FROM user_remember_tokens WHERE selector=? AND expires_at > NOW()"); $st->execute([$m[1]]); $t = $st->fetch(); if ($t) { $t['biz_id'] = DK_DEFAULT_BIZ; $t['accts'] = null; } }
        if (!$t || !hash_equals($t['token_hash'], hash('sha256', $m[2]))) { remember_cookie_set('', time() - 3600); return false; }
        $biz = (int)($t['biz_id'] ?? DK_DEFAULT_BIZ) ?: DK_DEFAULT_BIZ; $bp = dk_biz_pdo($biz);
        $st = $bp->prepare("SELECT role_id, active FROM users WHERE id=?"); $st->execute([(int)$t['user_id']]); $u = $st->fetch();
        if (!$u || (isset($u['active']) && (int)$u['active'] === 0)) { remember_cookie_set('', time() - 3600); return false; }
        $accts = [$biz => ['uid' => (int)$t['user_id'], 'rid' => $u['role_id']]];
        foreach ((array)json_decode((string)($t['accts'] ?? ''), true) as $b => $uid) {
            $b = (int)$b; if ($b === $biz || !($r = dk_biz_row($b)) || !(int)$r['active']) continue;
            try { $st = dk_biz_pdo($b)->prepare("SELECT role_id, active FROM users WHERE id=?"); $st->execute([(int)$uid]); $x = $st->fetch(); if ($x && (!isset($x['active']) || (int)$x['active'] !== 0)) $accts[$b] = ['uid' => (int)$uid, 'rid' => $x['role_id']]; } catch (Throwable $e) {}
        }
        $_SESSION['user_id'] = (int)$t['user_id']; $_SESSION['role_id'] = $u['role_id']; $_SESSION['biz'] = $biz; $_SESSION['biz_accts'] = $accts;
        $mp->prepare("UPDATE user_remember_tokens SET last_used_at=NOW(), expires_at=DATE_ADD(NOW(), INTERVAL 365 DAY) WHERE id=?")->execute([(int)$t['id']]);
        remember_cookie_set($c, time() + 365 * 86400);
        return true;
    } catch (PDOException $e) { return false; }
}
function remember_clear($pdo, $allOfUser = null) {
    $c = (string)($_COOKIE[REMEMBER_COOKIE] ?? ''); $m = get_db();
    try {
        if ($allOfUser) { try { $m->prepare("DELETE FROM user_remember_tokens WHERE user_id=? AND biz_id=?")->execute([(int)$allOfUser, dk_biz_current()]); } catch (PDOException $e) { $m->prepare("DELETE FROM user_remember_tokens WHERE user_id=?")->execute([(int)$allOfUser]); } }
        elseif (preg_match('/^([0-9a-f]{18}):/', $c, $mm)) $m->prepare("DELETE FROM user_remember_tokens WHERE selector=?")->execute([$mm[1]]);
    } catch (PDOException $e) {}
    if (!$allOfUser) remember_cookie_set('', time() - 3600);
}
function is_admin_session() { return ($_SESSION['role_id'] ?? null) === 'admin'; }
// non-admins with user-management caps cannot touch admin accounts or hand out the admin role
function users_guard_admin_target($pdo, $userId, $newRoleId) {
    if (is_admin_session()) return;
    if ($newRoleId === 'admin') fail('نقش «مدیر سیستم» را فقط خود مدیر سیستم می‌دهد', 403);
    if ($userId) {
        $st = $pdo->prepare("SELECT role_id FROM users WHERE id=?"); $st->execute([(int)$userId]); $cur = $st->fetchColumn();
        if ($cur === 'admin') fail('حساب «مدیر سیستم» را فقط خود مدیر سیستم تغییر می‌دهد', 403);
        if ((int)$userId === (int)($_SESSION['user_id'] ?? 0) && $newRoleId !== null && $newRoleId !== $cur) fail('نقش خودتان را نمی‌توانید عوض کنید', 403);
    }
    // a role can be handed out only if its permissions are all ones the actor has too
    if ($newRoleId !== null && $newRoleId !== ($_SESSION['role_id'] ?? '')) {
        $mine = user_permissions($pdo, $_SESSION['role_id'] ?? '');
        foreach (user_permissions($pdo, $newRoleId) as $k) {
            if ($k !== '' && $k[0] !== '@' && !in_array($k, $mine, true)) fail('این نقش دسترسی‌هایی دارد که خودتان ندارید؛ فقط مدیر سیستم می‌تواند آن را بدهد', 403);
        }
    }
}
// دسترسی‌های نقش فعلی، یک بار در هر درخواست (برای هر نقش جدا، چون پیش‌نمایش نقش را عوض می‌کند)
function perm_set($pdo) {
    static $cache = [];
    $role = $_SESSION['role_id'] ?? '';
    if (!isset($cache[$role])) $cache[$role] = array_flip(user_permissions($pdo, $role));
    return $cache[$role];
}
function has_cap($pdo, $key) {
    if (($_SESSION['role_id'] ?? null) === 'admin') return true;
    return isset(perm_set($pdo)[$key]);
}
// Fine-grained capability check; any one of $keys is enough.
function require_cap($pdo, $keys) {
    require_login();
    foreach ((array)$keys as $k) if (has_cap($pdo, $k)) return;
    fail('دسترسی این کار را ندارید', 403);
}

// ---------- دسترسی‌های بخش‌ها (migration 0043): کلید «<بخش>.<فعالیت>»، مثل saleInvoice.edit ----------
// هر بخش فقط یک بار تعریف شده و هر جا آن بخش استفاده شود همان کلید بررسی می‌شود (فهرست: tools/permissions/catalog.py).
function can($pdo, $keys) { foreach ((array)$keys as $k) if (has_cap($pdo, $k)) return true; return false; }
function need($pdo, $keys) { require_cap($pdo, $keys); }
// کاربرهای «تیم»: خود کاربر و کاربرهای زیرمجموعه‌اش در چارت سازمانی منابع انسانی (تا هر عمق)
function team_user_ids($pdo) {
    static $ids = null;
    if ($ids !== null) return $ids;
    $uid = (int)($_SESSION['user_id'] ?? 0); $ids = [$uid];
    try {
        $pos = $pdo->query("SELECT id, parent_id FROM hr_positions")->fetchAll();
        $queue = my_position_ids($pdo); $under = [];
        while ($queue) { $p = array_shift($queue); foreach ($pos as $r) if ((int)$r['parent_id'] === (int)$p && !isset($under[(int)$r['id']])) { $under[(int)$r['id']] = 1; $queue[] = (int)$r['id']; } }
        if ($under) {
            $in = implode(',', array_map('intval', array_keys($under)));
            $ids = array_values(array_unique(array_merge($ids, array_map('intval', $pdo->query("SELECT user_id FROM hr_employees WHERE position_id IN ($in) AND user_id IS NOT NULL")->fetchAll(PDO::FETCH_COLUMN)))));
        }
    } catch (PDOException $e) {}
    return $ids;
}
// دامنهٔ مشاهدهٔ یک بخش: null = همه؛ وگرنه شناسهٔ کاربرهایی که موارد آن‌ها دیده می‌شود (خودش، یا خودش و تیمش)
// بخش‌هایی که «مشاهده» در آن‌ها سه سطح دارد (خودش / تیم / همه)؛ بقیه با «مشاهده» همه را می‌بینند
const SCOPED_ENTITIES = ['task', 'run', 'lead', 'customer', 'supplier', 'opportunity', 'crmAction', 'note', 'survey', 'proforma', 'saleInvoice', 'saleReturn', 'serviceForm',
    'serviceInvoice', 'purchaseInvoice', 'purchaseReturn', 'stockIn', 'stockOut', 'stockOpening', 'stockCount', 'stockTransfer', 'receipt', 'payment', 'transfer', 'cheque',
    'journal', 'attendance', 'leave', 'advance', 'employee'];
function scope_ids($pdo, $entity) {
    if (!in_array($entity, SCOPED_ENTITIES, true) || has_cap($pdo, "$entity.all")) return null;
    if (has_cap($pdo, "$entity.team")) return team_user_ids($pdo);
    return [(int)($_SESSION['user_id'] ?? 0)];
}
// شرط SQL دامنه روی یک یا چند ستون مالک (هر کدام برابر یکی از کاربرها باشد کافی است)
function scope_sql($ids, $cols) {
    if ($ids === null) return '1=1';
    $in = implode(',', array_map('intval', $ids ?: [0]));
    return '(' . implode(' OR ', array_map(fn($c) => "$c IN ($in)", (array)$cols)) . ')';
}
// مورد باید در دامنهٔ کاربر باشد (برای ویرایش و حذف موارد دیگران «مشاهدهٔ تیم» یا «مشاهدهٔ همه» لازم است)
// اسناد مالی و انبار که از نرم‌افزار قبلی آمده‌اند ثبت‌کننده ندارند؛ «بی‌صاحب» بودن مانع ویرایش و دیدن آن‌ها برای دارندهٔ دسترسی همان سند نیست
const ORPHAN_OK_ENTITIES = ['receipt', 'payment', 'transfer', 'cheque', 'journal', 'purchaseInvoice', 'purchaseReturn', 'stockIn', 'stockOut', 'stockOpening', 'stockCount', 'stockTransfer'];
function scope_orphan($entity, $owners) {
    if (!in_array($entity, ORPHAN_OK_ENTITIES, true)) return false;
    foreach ($owners as $o) if ($o !== null && $o !== '' && (int)$o !== 0) return false;
    return true;
}
function need_scope($pdo, $entity, ...$owners) {
    if (!in_scope(scope_ids($pdo, $entity), ...$owners) && !scope_orphan($entity, $owners)) fail('این مورد مربوط به شخص دیگری است و در دامنهٔ دسترسی شما نیست', 403);
}
// پرچم «_v» روی هر ردیف: آیا در دامنهٔ مشاهدهٔ بخش خودش هست (فهرست‌ها و پروفایل‌ها فقط این ردیف‌ها را نشان می‌دهند؛
// ردیف‌های دیگر فقط برای محاسبه‌های بخش‌های دیگر — موجودی، گزارش‌ها — می‌آیند)
function scope_flag(array $rows, callable $entityOf, callable $ownersOf) {
    $memo = [];
    foreach ($rows as &$r) {
        $e = $entityOf($r);
        if (!array_key_exists($e, $memo)) $memo[$e] = can($GLOBALS['pdo'], "$e.view") ? scope_ids($GLOBALS['pdo'], $e) : [];
        $r['_v'] = ($memo[$e] !== [] && (in_scope($memo[$e], ...$ownersOf($r)) || scope_orphan($e, $ownersOf($r)))) ? 1 : 0;
    }
    unset($r);
    return $rows;
}
// تأیید اسناد (0054): سند تازه «تأییدنشده» است مگر کسی که ثبتش می‌کند اجازهٔ تأیید همان سند را داشته باشد؛ ویرایش سند تأییدشده توسط کسی که اجازهٔ تأیید ندارد، آن را دوباره «تأییدنشده» می‌کند.
// $table ∈ sales | fin_purchases | fin_transactions؛ $entity = بخش دسترسی (saleInvoice، serviceInvoice، purchaseInvoice، receipt، payment، …)
// وقتی طرف حساب یک فاکتور عوض می‌شود، دفترهایی که از فاکتور جدا نگه‌داری می‌شوند هم باید عوض شوند:
//  - دریافت‌ها/پرداخت‌های وصل‌شده به همان فاکتور؛
//  - فاکتور منتقل‌شده از نرم‌افزار قبلی (legacy): حسابداری‌اش یک سند دستیِ جدا (fin_journals.legacy=1) است که شمارهٔ فاکتور را در شرحش دارد؛ ردیف دریافتنی (۱۱۳۰) / پرداختنی (۲۱۱۰) آن شخص هم عوض می‌شود.
function doc_move_party($pdo, $kind, $docId, $oldId, $newId) {
    $oldId = (int)$oldId; $newId = (int)$newId; $docId = (int)$docId;
    if (!$docId || !$oldId || !$newId || $oldId === $newId) return;
    try {
        $col = $kind === 'sale' ? 'sale_id' : 'purchase_id';
        $pdo->prepare("UPDATE fin_transactions SET person_id=? WHERE $col=? AND person_id=?")->execute([$newId, $docId, $oldId]);
        $tbl = $kind === 'sale' ? 'sales' : 'fin_purchases';
        $st = $pdo->prepare("SELECT legacy, legacy_ref" . ($kind === 'sale' ? ", invoice_no" : ", doc_no") . " FROM $tbl WHERE id=?"); $st->execute([$docId]); $d = $st->fetch();
        if (!$d || empty($d['legacy'])) return;
        $no = preg_replace('/^D/', '', (string)$d['legacy_ref']); if ($no === '') return;
        $code = $kind === 'sale' ? '1130' : '2110'; $word = $kind === 'sale' ? 'فروش' : 'خرید';
        $js = $pdo->prepare("SELECT DISTINCT j.id, COALESCE(NULLIF(j.legacy_desc,''), j.description) AS d FROM fin_journals j JOIN fin_journal_lines l ON l.journal_id=j.id WHERE j.legacy=1 AND l.code=? AND l.person_id=? AND (j.description LIKE ? OR j.legacy_desc LIKE ?)");
        $like = '%' . $no . '%'; $js->execute([$code, $oldId, $like, $like]);
        $up = $pdo->prepare("UPDATE fin_journal_lines SET person_id=? WHERE journal_id=? AND code=? AND person_id=?");
        foreach ($js->fetchAll() as $j) {
            $desc = fa2en((string)$j['d']);
            if (preg_match('/فاکتور\s*' . $word . '\s*#?\s*(?:شماره)?\s*([A-Za-z]?[\d-]+)/u', $desc, $m) || preg_match('/فاکتور\s*شماره\s*([\d-]+)/u', $desc, $m)) {
                if ($m[1] === $no) $up->execute([$newId, (int)$j['id'], $code, $oldId]);
            }
        }
    } catch (PDOException $e) { /* ستون‌های قدیمی: بی‌صدا */ }
}
// فاکتور منتقل‌شده از نرم‌افزار قبلی سند حسابداری جدا و ذخیره‌شده دارد که با ویرایش/حذف فاکتور عقب می‌ماند.
// ویرایش: سند قدیمی بازنشسته می‌شود و فاکتور «بومی» می‌شود (سندش از روی خود فاکتور ساخته می‌شود). حذف: سند قدیمی هم حذف می‌شود.
// فقط وقتی دقیقاً یک سند قدیمیِ هم‌شماره و هم‌شخص پیدا شود (وگرنه دست نمی‌زند و در «مغایرت» می‌ماند).
function doc_legacy_retire($pdo, $kind, $docId, $personId, $convert) {
    $docId = (int)$docId; $personId = (int)$personId; if (!$docId || !$personId) return false;
    try {
        $tbl = $kind === 'sale' ? 'sales' : 'fin_purchases';
        $st = $pdo->prepare("SELECT legacy, legacy_ref FROM $tbl WHERE id=?"); $st->execute([$docId]); $d = $st->fetch();
        if (!$d || empty($d['legacy'])) return false;
        $no = preg_replace('/^D/', '', (string)$d['legacy_ref']); if ($no === '') return false;
        $code = $kind === 'sale' ? '1130' : '2110'; $word = $kind === 'sale' ? 'فروش' : 'خرید'; $like = '%' . $no . '%';
        $js = $pdo->prepare("SELECT DISTINCT j.id, COALESCE(NULLIF(j.legacy_desc,''), j.description) AS d FROM fin_journals j JOIN fin_journal_lines l ON l.journal_id=j.id WHERE j.legacy=1 AND l.code=? AND l.person_id=? AND (j.description LIKE ? OR j.legacy_desc LIKE ?)");
        $js->execute([$code, $personId, $like, $like]); $hit = [];
        foreach ($js->fetchAll() as $j) {
            $desc = fa2en((string)$j['d']);
            if ((preg_match('/فاکتور\s*' . $word . '\s*#?\s*(?:شماره)?\s*([A-Za-z]?[\d-]+)/u', $desc, $m) || preg_match('/فاکتور\s*شماره\s*([\d-]+)/u', $desc, $m)) && $m[1] === $no) $hit[] = (int)$j['id'];
        }
        if (count($hit) !== 1) return false;
        $pdo->prepare("DELETE FROM fin_journal_lines WHERE journal_id=?")->execute([$hit[0]]);
        $pdo->prepare("DELETE FROM fin_journals WHERE id=?")->execute([$hit[0]]);
        if ($convert) $pdo->prepare("UPDATE $tbl SET legacy=0 WHERE id=?")->execute([$docId]);
        return true;
    } catch (PDOException $e) { return false; }
}
function doc_approval_touch($pdo, $table, $id, $entity, $isNew) {
    if (!in_array($table, ['sales', 'fin_purchases', 'fin_transactions'], true) || !$id) return;
    try {
        $mayApprove = can($pdo, "$entity.approve");
        if ($isNew) $pdo->prepare("UPDATE $table SET approval=?, approved_by=?, approved_at=? WHERE id=?")->execute([$mayApprove ? 'approved' : 'pending', $mayApprove ? ($_SESSION['user_id'] ?? null) : null, $mayApprove ? date('Y-m-d H:i:s') : null, $id]);
        elseif (!$mayApprove) $pdo->prepare("UPDATE $table SET approval='pending', approved_by=NULL, approved_at=NULL WHERE id=? AND approval='approved'")->execute([$id]);
    } catch (PDOException $e) { /* ستون‌های 0054 هنوز نیست */ }
}
// بخشِ هر سند فروش و هر شخص
function sale_entity($docType, $isService) {
    if ($docType === 'proforma') return 'proforma';
    if ($docType === 'return') return 'saleReturn';
    return !empty($isService) ? 'serviceInvoice' : 'saleInvoice';
}
function purchase_entity($docType) { return $docType === 'return' ? 'purchaseReturn' : 'purchaseInvoice'; }
function stock_entity($kind) { return ['opening' => 'stockOpening', 'in' => 'stockIn', 'out' => 'stockOut', 'transfer' => 'stockTransfer'][$kind] ?? 'stockCount'; }
// بخشِ هر اجرای فرایند: فرم خدمات، نظرسنجی، کمپین یا اجرای فرایند عمومی (همان قاعدهٔ برنامه: system_key، وگرنه اولین عنوان مشابه)
function run_entity($pdo, $activityId) {
    static $map = null;
    if ($map === null) {
        $map = [];
        try {
            $tops = $pdo->query("SELECT id, title, system_key FROM activities WHERE parent_id IS NULL ORDER BY department, title")->fetchAll();
            foreach (['services' => ['serviceForm', ['خدمات پس از فروش', 'خدمات']], 'campaigns' => ['campaign', ['برگزاری کمپین بازاریابی', 'کمپین']], 'surveys' => ['survey', ['نظرسنجی']]] as $key => [$ent, $needles]) {
                $hit = null;
                foreach ($tops as $t) if (($t['system_key'] ?? '') === $key) { $hit = $t; break; }
                if (!$hit) foreach ($needles as $n) { foreach ($tops as $t) if (mb_strpos((string)$t['title'], $n) !== false) { $hit = $t; break 2; } }
                if ($hit && !isset($map[(int)$hit['id']])) $map[(int)$hit['id']] = $ent;
            }
        } catch (PDOException $e) {}
    }
    return $map[(int)$activityId] ?? 'run';
}
// ---------- فرم خدمات (0044): خلاصهٔ هر اجرای فرایند خدمات در service_orders ----------
function svc_date_key($v) {
    $v = fa2en((string)$v);
    if (!preg_match('/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/', $v, $m)) return null;
    return (int)$m[1] * 10000 + (int)$m[2] * 100 + (int)$m[3];
}
function service_order_sync($pdo, $logId) {
    try {
        $st = $pdo->prepare("SELECT * FROM activity_logs WHERE id=?"); $st->execute([(int)$logId]); $log = $st->fetch();
        if (!$log) { $pdo->prepare("DELETE FROM service_orders WHERE run_id=?")->execute([(int)$logId]); return; }
        if (run_entity($pdo, $log['activity_id']) !== 'serviceForm') return;
        $d = json_decode((string)act_result($log), true); if (!is_array($d)) $d = [];
        $steps = is_array($d['steps'] ?? null) ? $d['steps'] : [];
        // تعریف فیلدهای هر مرحله (همان فرایند)
        $defs = [];
        $q = $pdo->prepare("SELECT id, title, form_fields FROM activities WHERE parent_id=?"); $q->execute([(int)$log['activity_id']]);
        foreach ($q->fetchAll() as $a) { $f = json_decode((string)$a['form_fields'], true); $defs[(int)$a['id']] = is_array($f) ? $f : []; }
        $cust = null; $prod = null; $serial = null; $phone = null; $recv = null; $deliv = null; $cur = null; $done = 0; $total = 0; $assignees = [];
        foreach ($steps as $i => $s) {
            if ($i > 0) { $total++; if (!empty($s['manualDone'])) $done++; elseif ($cur === null) $cur = (string)($s['title'] ?? ''); }
            if (!empty($s['assignedUserId'])) $assignees[] = (int)$s['assignedUserId'];
            $vals = is_array($s['fieldValues'] ?? null) ? $s['fieldValues'] : [];
            foreach (array_merge($defs[(int)($s['id'] ?? 0)] ?? [], is_array($s['fields'] ?? null) ? $s['fields'] : []) as $f) {
                $v = $vals[$f['id'] ?? ''] ?? null; if (is_array($v)) $v = $v[0] ?? null;
                if ($v === null || $v === '') continue;
                $lab = (string)($f['label'] ?? ''); $src = (string)($f['optionsSource'] ?? '');
                if ($cust === null && ($src === 'customers' || ($f['type'] ?? '') === 'customer')) $cust = (string)$v;
                elseif ($prod === null && ($src === 'products' || ($f['type'] ?? '') === 'product')) $prod = (string)$v;
                elseif ($serial === null && mb_strpos($lab, 'سریال') !== false) $serial = (string)$v;
                elseif ($phone === null && preg_match('/موبایل|تلفن|تماس/u', $lab)) $phone = fa2en((string)$v);
                elseif (($f['type'] ?? '') === 'date' && preg_match('/پذیرش|دریافت/u', $lab) && $recv === null) $recv = svc_date_key($v);
                elseif (($f['type'] ?? '') === 'date' && preg_match('/تحویل/u', $lab) && $deliv === null) $deliv = svc_date_key($v);
            }
        }
        // مشتری و کالا: شناسه یا نام
        $cid = null; $cname = $cust;
        if ($cust !== null) {
            if (ctype_digit(fa2en($cust))) { $c = $pdo->prepare("SELECT id, name, phone FROM customers WHERE id=?"); $c->execute([(int)fa2en($cust)]); }
            else { $c = $pdo->prepare("SELECT id, name, phone FROM customers WHERE name=? AND merged_into IS NULL ORDER BY id DESC LIMIT 1"); $c->execute([$cust]); }
            if ($row = $c->fetch()) { $cid = (int)$row['id']; $cname = $row['name']; if (!$phone) $phone = $row['phone']; }
        }
        $pid = null; $pname = $prod;
        if ($prod !== null) {
            if (ctype_digit(fa2en($prod))) { $c = $pdo->prepare("SELECT id, name FROM products WHERE id=?"); $c->execute([(int)fa2en($prod)]); }
            else { $c = $pdo->prepare("SELECT id, name FROM products WHERE name=? LIMIT 1"); $c->execute([$prod]); }
            if ($row = $c->fetch()) { $pid = (int)$row['id']; $pname = $row['name']; }
        }
        $no = (int)$pdo->query("SELECT COALESCE(MAX(doc_no),0) FROM service_orders")->fetchColumn() + 1;
        $saleIds = implode(',', array_map('intval', is_array($d['saleIds'] ?? null) ? $d['saleIds'] : []));
        $pdo->prepare("INSERT INTO service_orders (run_id, doc_no, title, customer_id, customer_name, phone, product_id, product_name, serial, status, current_step, steps_done, steps_total, received_key, delivered_key, sale_ids, created_by, assignee_ids)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            ON DUPLICATE KEY UPDATE title=VALUES(title), customer_id=VALUES(customer_id), customer_name=VALUES(customer_name), phone=VALUES(phone), product_id=VALUES(product_id),
              product_name=VALUES(product_name), serial=VALUES(serial), status=VALUES(status), current_step=VALUES(current_step), steps_done=VALUES(steps_done), steps_total=VALUES(steps_total),
              received_key=VALUES(received_key), delivered_key=VALUES(delivered_key), sale_ids=VALUES(sale_ids), assignee_ids=VALUES(assignee_ids)")
            ->execute([(int)$logId, $no, mb_substr((string)($d['title'] ?? ''), 0, 150) ?: null, $cid, $cname !== null ? mb_substr($cname, 0, 150) : null, $phone ? mb_substr($phone, 0, 30) : null,
                $pid, $pname !== null ? mb_substr($pname, 0, 150) : null, $serial !== null ? mb_substr($serial, 0, 80) : null, mb_substr((string)($d['status'] ?? 'in_progress'), 0, 20),
                $cur !== null ? mb_substr($cur, 0, 150) : null, $done, $total, $recv, $deliv, $saleIds ?: null, $log['user_id'] ?: null, implode(',', array_unique($assignees)) ?: null]);
    } catch (PDOException $e) {}   // پیش از migration 0044
}
// مالکان یک اجرا: شروع‌کننده و مسئول هر مرحله
function run_owners($row) {
    $o = [$row['user_id'] ?? null];
    $d = json_decode((string)($row['result'] ?? ''), true);
    if (is_array($d) && is_array($d['steps'] ?? null)) foreach ($d['steps'] as $st) if (!empty($st['assignedUserId'])) $o[] = $st['assignedUserId'];
    return $o;
}
function person_entity($type) { return in_array($type, ['lead', 'supplier'], true) ? $type : 'customer'; }
// آیا یک ردیف (با شناسه‌های مالکش) در دامنهٔ مشاهدهٔ کاربر است
function in_scope($ids, ...$owners) {
    if ($ids === null) return true;
    foreach ($owners as $o) if ($o !== null && $o !== '' && in_array((int)$o, $ids, true)) return true;
    return false;
}
// customers.person_type / referrer_id — only touched when the client sends them.
function save_person_extras($pdo, $id, $in) {
    if (array_key_exists('personType', $in))
        $pdo->prepare("UPDATE customers SET person_type=? WHERE id=?")->execute([in_array($in['personType'] ?? '', ['lead', 'customer', 'supplier', 'employee'], true) ? $in['personType'] : null, $id]);
    if (array_key_exists('personRoles', $in)) {   // 0120
        $roles = implode(',', array_values(array_unique(array_filter(array_map('trim', explode(',', (string)$in['personRoles'])), fn($r) => in_array($r, ['lead', 'customer', 'supplier', 'employee'], true)))));
        try { $pdo->prepare("UPDATE customers SET person_roles=? WHERE id=?")->execute([$roles ?: null, $id]); } catch (PDOException $e) {}
    }
    if (array_key_exists('company', $in)) {   // 0023
        try { $pdo->prepare("UPDATE customers SET company=? WHERE id=?")->execute([mb_substr(trim((string)$in['company']), 0, 150) ?: null, $id]); } catch (PDOException $e) {}
    }
    if (array_key_exists('referrerId', $in))
        $pdo->prepare("UPDATE customers SET referrer_id=? WHERE id=?")->execute([!empty($in['referrerId']) && (int)$in['referrerId'] !== (int)$id ? (int)$in['referrerId'] : null, $id]);
}
// activities.checklist_id is optional (needs processes_four_entities.sql); only touched when the client sends it.
function save_activity_checklist($pdo, $id, $in) {
    if (array_key_exists('checklistId', $in)) {
        try { $pdo->prepare("UPDATE activities SET checklist_id=? WHERE id=?")->execute([!empty($in['checklistId']) ? (int)$in['checklistId'] : null, $id]); }
        catch (PDOException $e) {}
    }
    // activities.run_place (0024): 'tasks' = steps become tasks, 'page' = worked only on the process's own page
    if (array_key_exists('runPlace', $in)) {
        try { $pdo->prepare("UPDATE activities SET run_place=? WHERE id=?")->execute([$in['runPlace'] === 'page' ? 'page' : 'tasks', $id]); }
        catch (PDOException $e) {}
    }
    // activities.advance_mode (migration 0005): 'manual' = tick each step, 'auto' = step done when its form and checklist are complete
    if (array_key_exists('advanceMode', $in)) {
        try { $pdo->prepare("UPDATE activities SET advance_mode=? WHERE id=?")->execute([$in['advanceMode'] === 'auto' ? 'auto' : 'manual', $id]); }
        catch (PDOException $e) {}
    }
    // activities.app_form (0073): a form of the software itself (e.g. 'meeting') opened by this step
    if (array_key_exists('appForm', $in)) {
        try { $pdo->prepare("UPDATE activities SET app_form=? WHERE id=?")->execute([preg_match('/^[a-zA-Z]{1,30}$/', (string)$in['appForm']) ? $in['appForm'] : null, $id]); }
        catch (PDOException $e) {}
    }
    // activities.form_id is optional (forms_everywhere_and_feedback.sql)
    if (array_key_exists('formId', $in)) {
        try { $pdo->prepare("UPDATE activities SET form_id=? WHERE id=?")->execute([!empty($in['formId']) ? (int)$in['formId'] : null, $id]); }
        catch (PDOException $e) {}
    }
}
function get_process_run($pdo, $runId) {
    $stmt = $pdo->prepare("
        SELECT r.*, u.full_name AS started_by_name, p.title AS process_title
        FROM process_runs r
        LEFT JOIN users u ON u.id = r.started_by
        LEFT JOIN processes p ON p.id = r.process_id
        WHERE r.id=?
    ");
    $stmt->execute([$runId]);
    $run = $stmt->fetch();
    if (!$run) return null;
    $stepsStmt = $pdo->prepare("
        SELECT s.*, u.full_name AS done_by_name, m.protocol AS step_protocol, m.checklist AS step_checklist
        FROM process_run_steps s
        LEFT JOIN users u ON u.id = s.done_by
        LEFT JOIN meeting_actions m ON m.id = s.step_id
        WHERE s.run_id=? ORDER BY s.step_order, s.id
    ");
    $stepsStmt->execute([$runId]);
    $run['steps'] = $stepsStmt->fetchAll();
    return $run;
}

// ---------- مالی (database/migrations/add_finance.sql) ----------
const FIN_MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
function fin_date_key($y, $m, $d) {
    $i = array_search($m, FIN_MONTHS, true);
    return (int)fa2en($y) * 10000 + ($i === false ? 0 : $i + 1) * 100 + (int)fa2en($d);
}
// امروز به تقویم شمسی (ساعت سرور، منطقهٔ تهران): [سال, نام ماه, روز]
// تاریخ شمسی یک DateTime: [سال, نام ماه, روز] (ارقام انگلیسی)
function jalali_of(DateTime $dt) {
    $gy = (int)$dt->format('Y'); $gm = (int)$dt->format('n'); $gd = (int)$dt->format('j');
    $g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    $gy2 = $gm > 2 ? $gy + 1 : $gy;
    $days = 355666 + 365 * $gy + intdiv($gy2 + 3, 4) - intdiv($gy2 + 99, 100) + intdiv($gy2 + 399, 400) + $gd + $g_d_m[$gm - 1];
    $jy = -1595 + 33 * intdiv($days, 12053); $days %= 12053;
    $jy += 4 * intdiv($days, 1461); $days %= 1461;
    if ($days > 365) { $jy += intdiv($days - 1, 365); $days = ($days - 1) % 365; }
    $jm = $days < 186 ? 1 + intdiv($days, 31) : 7 + intdiv($days - 186, 30);
    $jd = 1 + ($days < 186 ? $days % 31 : ($days - 186) % 30);
    return [(string)$jy, FIN_MONTHS[$jm - 1], (string)$jd];
}
// امروز به تقویم شمسی (ساعت تهران)
function getCurrentPersianYMD_server() { return jalali_of(new DateTime('now', new DateTimeZone('Asia/Tehran'))); }

// ---------- فرصت‌ها (0025): هپی‌کال ۶ ماه بعد از خرید و تکرار آن ----------
// تاریخ شمسی + n ماه: [سال, نام ماه, روز]؛ روز به طول ماه مقصد محدود می‌شود
function jalali_add_months($y, $m, $d, $n) {
    $mi = array_search($m, FIN_MONTHS, true); if ($mi === false) $mi = 0;
    $t = (int)fa2en((string)$y) * 12 + $mi + $n;
    $ny = intdiv($t, 12); $nm = $t % 12;
    return [(string)$ny, FIN_MONTHS[$nm], (string)min(max(1, (int)fa2en((string)$d)), routine_month_len($nm + 1))];
}
// هپی‌کال بعدی یک فرصت موفق: ۶ ماه بعد از تاریخ داده‌شده (یا اولین موعدِ ۶ماهه از امروز به بعد)، اگر هپی‌کال انجام‌نشده‌ای ندارد
function mk_schedule_happy(PDO $pdo, $leadId, $y, $m, $d, $userId, $futureOnly = false) {
    $st = $pdo->prepare("SELECT COUNT(*) FROM mk_interactions WHERE lead_id=? AND kind='هپی کال' AND done=0"); $st->execute([(int)$leadId]);
    if ((int)$st->fetchColumn() > 0 || !$y || !in_array($m, FIN_MONTHS, true)) return;
    [$ny, $nm, $nd] = jalali_add_months($y, $m, $d, 6);
    if ($futureOnly) {
        [$ty, $tm, $td] = getCurrentPersianYMD_server(); $today = fin_date_key($ty, $tm, $td);
        for ($i = 0; $i < 200 && fin_date_key($ny, $nm, $nd) < $today; $i++) [$ny, $nm, $nd] = jalali_add_months($ny, $nm, $nd, 6);
    }
    $pdo->prepare("INSERT INTO mk_interactions (lead_id, kind, text, due_year, due_month, due_day, done, user_id) VALUES (?,?,?,?,?,?,0,?)")
        ->execute([(int)$leadId, 'هپی کال', 'هپی‌کال ۶ ماه بعد از خرید', $ny, $nm, $nd, $userId]);
}

// ---------- سریال کالا (0026) ----------
// خطای قابل‌نمایش به کاربر از داخل یک تراکنش (تراکنش را صدا زننده برمی‌گرداند)
class DentikUserError extends RuntimeException {}
// کالاهای سریال‌دار از میان این شناسه‌ها
function serial_products(PDO $pdo, array $pids) {
    $pids = array_values(array_unique(array_filter(array_map('intval', $pids)))); if (!$pids) return [];
    try { return array_map('intval', $pdo->query("SELECT id FROM products WHERE is_serial=1 AND id IN (" . implode(',', $pids) . ")")->fetchAll(PDO::FETCH_COLUMN)); }
    catch (PDOException $e) { return []; }
}
// «سریال‌دار» در فرم کالا (فقط وقتی فرستاده شود)
function save_product_serial_flag(PDO $pdo, $pid, $in) {
    if (!array_key_exists('isSerial', $in)) return;
    try { $pdo->prepare("UPDATE products SET is_serial=? WHERE id=?")->execute([!empty($in['isSerial']) ? 1 : 0, $pid]); } catch (PDOException $e) {}
}
// سریال‌های یک ردیف: آرایه یا متن جداشده با ویرگول / خط تازه
function serial_parse($v) {
    $a = is_array($v) ? $v : preg_split('/[\n,،;]+/u', (string)$v);
    return array_values(array_unique(array_filter(array_map(fn($s) => mb_substr(trim(fa2en((string)$s)), 0, 100), $a), 'strlen')));
}
// همهٔ ورود/خروج سریال‌های یک سند ($ref) با فهرست تازه جایگزین می‌شود. $list: [[product_id, serial], ...]
// ورود: سریالی که الان در انبار است دوباره وارد نمی‌شود؛ خروج: سریالی که خارج شده دوباره خارج نمی‌شود (سریالِ ثبت‌نشده با $autoCreate ساخته می‌شود)
function serial_sync(PDO $pdo, $ref, $dir, $dk, $party, $wh, array $list, $autoCreate = false) {
    try { $st = $pdo->prepare("SELECT DISTINCT serial_id FROM product_serial_moves WHERE ref=?"); $st->execute([$ref]); }
    catch (PDOException $e) { return; }   // هنوز 0026 اجرا نشده
    $touched = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
    $pdo->prepare("DELETE FROM product_serial_moves WHERE ref=?")->execute([$ref]);
    $last = $pdo->prepare("SELECT dir FROM product_serial_moves WHERE serial_id=? ORDER BY date_key DESC, id DESC LIMIT 1");
    $find = $pdo->prepare("SELECT id FROM product_serials WHERE product_id=? AND serial=?");
    $insS = $pdo->prepare("INSERT INTO product_serials (product_id, serial, status, warehouse_id) VALUES (?,?,?,?)");
    $insM = $pdo->prepare("INSERT INTO product_serial_moves (serial_id, dir, ref, date_key, party_id) VALUES (?,?,?,?,?)");
    foreach ($list as [$pid, $serial]) {
        $find->execute([(int)$pid, $serial]); $sid = (int)$find->fetchColumn();
        if (!$sid) {
            if ($dir === 'out' && !$autoCreate) throw new DentikUserError("سریال «{$serial}» در انبار ثبت نشده است");
            $insS->execute([(int)$pid, $serial, $dir, $wh ?: null]); $sid = (int)$pdo->lastInsertId();
        } else {
            $last->execute([$sid]); $cur = $last->fetchColumn();
            if ($cur === $dir) throw new DentikUserError($dir === 'in' ? "سریال «{$serial}» همین الان در انبار است" : "سریال «{$serial}» قبلاً فروخته یا خارج شده است");
        }
        $insM->execute([$sid, $dir, $ref, (int)$dk, $party ?: null]);
        if ($dir === 'in' && $wh) $pdo->prepare("UPDATE product_serials SET warehouse_id=? WHERE id=?")->execute([(int)$wh, $sid]);
        $touched[] = $sid;
    }
    foreach (array_unique($touched) as $sid) {
        $last->execute([$sid]); $cur = $last->fetchColumn();
        if ($cur === false) $pdo->prepare("DELETE FROM product_serials WHERE id=?")->execute([$sid]);
        else $pdo->prepare("UPDATE product_serials SET status=? WHERE id=?")->execute([$cur, $sid]);
    }
}
// فهرست سریال‌های یک سند از ردیف‌ها؛ تعداد سریال هر کالای سریال‌دار باید با تعدادش برابر باشد
function serial_rows(PDO $pdo, array $items, $pidKey, $qtyKey, $serialKey, $label) {
    $ser = serial_products($pdo, array_map(fn($it) => $it[$pidKey] ?? 0, $items)); $out = [];
    foreach ($items as $n => $it) {
        $pid = (int)($it[$pidKey] ?? 0); if (!in_array($pid, $ser, true)) continue;
        $list = serial_parse($it[$serialKey] ?? []); $q = (int)round(abs((float)fa2en((string)($it[$qtyKey] ?? 0))));
        if (count($list) !== $q) throw new DentikUserError("ردیف " . ($n + 1) . " ($label): کالای سریال‌دار است؛ برای " . $q . " عدد، " . $q . " سریال لازم است (" . count($list) . " وارد شده)");
        foreach ($list as $s) $out[] = [$pid, $s];
    }
    return $out;
}

// ---------- کارهای دوره‌ای (0017): آخرین موعد هر کار تا امروز و ساختن تسک همان موعد ----------
function routine_month_len($mi) { return $mi <= 6 ? 31 : ($mi <= 11 ? 30 : 29); }
// [سال, نام ماه, روز, کلید تاریخ] آخرین موعد ≤ امروز، یا null
function routine_last_due($a, DateTime $now) {
    [$ty, $tm, $td] = jalali_of($now); $y = (int)$ty; $mi = array_search($tm, FIN_MONTHS, true) + 1; $d = (int)$td;
    $mk = fn($y, $mi, $d) => [(string)$y, FIN_MONTHS[$mi - 1], (string)$d, $y * 10000 + $mi * 100 + $d];
    switch ($a['schedule_type']) {
        case 'daily': {
            $set = array_filter(array_map('trim', explode(',', (string)($a['weekday'] ?? ''))));
            if (!$set) return $mk($y, $mi, $d);
            $wmap = ['یکشنبه' => 0, 'دوشنبه' => 1, 'سه‌شنبه' => 2, 'چهارشنبه' => 3, 'پنجشنبه' => 4, 'جمعه' => 5, 'شنبه' => 6];
            $ok = []; foreach ($set as $n) { if (isset($wmap[$n])) $ok[$wmap[$n]] = 1; }
            if (!$ok) return $mk($y, $mi, $d);
            for ($b = 0; $b < 7; $b++) { $dt = (clone $now)->modify("-$b day"); if (isset($ok[(int)$dt->format('w')])) { [$a1, $b1, $c1] = jalali_of($dt); return $mk((int)$a1, array_search($b1, FIN_MONTHS, true) + 1, (int)$c1); } }
            return null;
        }
        case 'weekly': {
            $w = ['یکشنبه' => 0, 'دوشنبه' => 1, 'سه‌شنبه' => 2, 'سه شنبه' => 2, 'سهشنبه' => 2, 'چهارشنبه' => 3, 'پنجشنبه' => 4, 'پنج‌شنبه' => 4, 'جمعه' => 5, 'شنبه' => 6];
            $target = $w[trim((string)$a['weekday'])] ?? null; if ($target === null) return null;
            $back = ((int)$now->format('w') - $target + 7) % 7;
            $dt = (clone $now)->modify("-$back day"); [$a1, $b1, $c1] = jalali_of($dt);
            return $mk((int)$a1, array_search($b1, FIN_MONTHS, true) + 1, (int)$c1);
        }
        case 'monthly': {
            $md = max(1, (int)fa2en((string)$a['month_day']));
            if ($d >= min($md, routine_month_len($mi))) return $mk($y, $mi, min($md, routine_month_len($mi)));
            $pm = $mi === 1 ? 12 : $mi - 1; $py = $mi === 1 ? $y - 1 : $y;
            return $mk($py, $pm, min($md, routine_month_len($pm)));
        }
        case 'yearly': {
            $ym = array_search((string)$a['sch_month'], FIN_MONTHS, true); if ($ym === false) return null; $ym++;
            $yd = max(1, (int)fa2en((string)($a['month_day'] ?: $a['sch_day'])));
            return ($mi > $ym || ($mi === $ym && $d >= $yd)) ? $mk($y, $ym, $yd) : $mk($y - 1, $ym, $yd);
        }
        case 'once': {
            $oy = (int)fa2en((string)$a['sch_year']); $om = array_search((string)$a['sch_month'], FIN_MONTHS, true); $od = (int)fa2en((string)$a['sch_day']);
            if (!$oy || $om === false || !$od) return null;
            $k = $oy * 10000 + ($om + 1) * 100 + $od; $tk = $y * 10000 + $mi * 100 + $d;
            return $k <= $tk ? $mk($oy, $om + 1, $od) : null;
        }
    }
    return null;
}
// کاربرهای کارمندان فعالِ یک سمت
function position_users($pdo, $posId) {
    if (!$posId) return [];
    try { $st = $pdo->prepare("SELECT user_id FROM hr_employees WHERE position_id=? AND active=1 AND user_id IS NOT NULL"); $st->execute([(int)$posId]); return array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN)); }
    catch (PDOException $e) { return []; }
}
// سمت‌های کاربر فعلی
function my_position_ids($pdo) {
    try { $st = $pdo->prepare("SELECT position_id FROM hr_employees WHERE user_id=? AND active=1 AND position_id IS NOT NULL"); $st->execute([(int)($_SESSION['user_id'] ?? 0)]); return array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN)); }
    catch (PDOException $e) { return []; }
}
// مسئول تسکِ یک فعالیت: سمت (یک نفر = خودش، چند نفر = صف مشترک)؛ وگرنه شخص تعیین‌شده؛ وگرنه کاربر فعلی
function routine_owner($pdo, $a) {
    $owner = 0; $queue = null; $queued = 0;
    $fallback = (int)($a['owner_user_id'] ?: (ctype_digit((string)$a['owner_role_id']) ? $a['owner_role_id'] : 0));
    if (!empty($a['position_id'])) {
        $u = position_users($pdo, $a['position_id']); $queue = (int)$a['position_id'];
        if (count($u) === 1) $owner = $u[0];
        else { $queued = 1; $owner = $u[0] ?? ($fallback ?: (int)($_SESSION['user_id'] ?? 0)); }   // صف: owner فقط به‌خاطر قید ستون
    } else $owner = $fallback;
    return [$owner, $queue, $queued];
}
// برای هر کار دوره‌ای که موعدش رسیده و تسکش ساخته نشده، یک تسک بساز (فقط آخرین موعد؛ موعدهای پیش از فعال‌شدن ساخته نمی‌شوند)
function routines_materialize($pdo) {
    try {
        $rows = $pdo->query("SELECT a.* FROM activities a WHERE a.parent_id IS NULL AND a.active=1 AND a.schedule_type IN ('daily','weekly','monthly','yearly','once')
            AND NOT EXISTS (SELECT 1 FROM activities c WHERE c.parent_id = a.id)")->fetchAll();
    } catch (PDOException $e) { return; }
    $now = new DateTime('now', new DateTimeZone('Asia/Tehran'));
    [$ty, $tm, $td] = jalali_of($now); $tk = fin_date_key($ty, $tm, $td);
    $ex = $pdo->prepare("SELECT 1 FROM meeting_actions WHERE source_activity_id=? AND origin_type='activity_process' AND sch_year=? AND sch_month=? AND sch_day=? LIMIT 1");
    $ins = $pdo->prepare("INSERT INTO meeting_actions (source_activity_id, origin_type, department, title, description, protocol, kpi, owner_user_id, queue_position_id, queued, schedule_type, sch_year, sch_month, sch_day, sch_time, status)
        VALUES (?, 'activity_process', ?, ?, ?, '', ?, ?, ?, ?, 'on', ?, ?, ?, ?, 'pending')");
    foreach ($rows as $a) {
        try {
            $from = (int)($a['routine_from_key'] ?? 0);
            if (!$from) { $pdo->prepare("UPDATE activities SET routine_from_key=? WHERE id=?")->execute([$tk, $a['id']]); $from = $tk; }
            $due = routine_last_due($a, $now); if (!$due || $due[3] < $from) continue;
            $ex->execute([$a['id'], $due[0], $due[1], $due[2]]); if ($ex->fetchColumn()) continue;
            [$owner, $queue, $queued] = routine_owner($pdo, $a);
            if (!$owner) continue;
            $ins->execute([$a['id'], $a['department'], $a['title'], $a['title'], $a['kpi'] ?? '', $owner, $queue, $queued, $due[0], $due[1], $due[2], $a['time_from'] ?: null]);
        } catch (PDOException $e) { /* ستون‌های 0017 هنوز نیستند */ return; }
    }
}
// واحد کاربر = واحدی که نامش با «واحد/دپارتمان» کاربر یکی است
function fin_my_unit($pdo) {
    static $u = null;
    if ($u === null) {
        $st = $pdo->prepare("SELECT b.id FROM users u JOIN business_units b ON b.name = u.department WHERE u.id=?");
        $st->execute([$_SESSION['user_id'] ?? 0]);
        $u = (int)($st->fetchColumn() ?: 0);
    }
    return $u;
}
// برنامهٔ خرید (0015): حداقل موجودی، زمان تأمین، حداقل سفارش و تأمین‌کنندهٔ اصلی — فقط وقتی کلاینت بفرستد
function save_product_planning($pdo, $id, $in) {
    if (!array_key_exists('minStock', $in)) return;
    $num = fn($v) => ($v === '' || $v === null) ? null : max(0, (float)fa2en((string)$v));
    try { $pdo->prepare("UPDATE products SET min_stock=?, lead_days=?, min_order=?, supplier_id=? WHERE id=?")
        ->execute([$num($in['minStock']), ($in['leadDays'] ?? '') === '' ? null : max(0, (int)fa2en((string)$in['leadDays'])), $num($in['minOrder'] ?? ''), !empty($in['supplierId']) ? (int)$in['supplierId'] : null, $id]); }
    catch (PDOException $e) { /* 0015 هنوز اجرا نشده */ }
}
// کار دوره‌ای و مرحلهٔ فرایند (0017، 0018): سمت مسئول و «هم‌زمان با مرحلهٔ قبل» — فقط وقتی کلاینت بفرستد
function save_activity_routine($pdo, $id, $in) {
    if (array_key_exists('positionId', $in)) { try { $pdo->prepare("UPDATE activities SET position_id=? WHERE id=?")->execute([!empty($in['positionId']) ? (int)$in['positionId'] : null, $id]); } catch (PDOException $e) {} }
    if (array_key_exists('parallelPrev', $in)) { try { $pdo->prepare("UPDATE activities SET parallel_prev=? WHERE id=?")->execute([!empty($in['parallelPrev']) ? 1 : 0, $id]); } catch (PDOException $e) {} }
    // مهلت مرحله (0040): روز بعد از شروع اجرا
    if (array_key_exists('dueDays', $in)) { $v = trim(fa2en((string)$in['dueDays'])); try { $pdo->prepare("UPDATE activities SET due_days=? WHERE id=?")->execute([$v === '' ? null : max(0, (int)$v), $id]); } catch (PDOException $e) {} }
}
// products.is_stock (add_purchases_inventory.sql): کالای انباری یا خدمت
function save_product_stock_flag($pdo, $id, $in, $recode = true) {
    if (!array_key_exists('isStock', $in)) return;
    try {
        // تغییر نوع (کالا ↔ خدمات) کد را هم به بازهٔ همان نوع می‌برد
        $st = $pdo->prepare("SELECT is_stock, category FROM products WHERE id=?"); $st->execute([$id]); $old = $st->fetch();
        $new = !empty($in['isStock']) ? 1 : 0;
        $pdo->prepare("UPDATE products SET is_stock=? WHERE id=?")->execute([$new, $id]);
        if ($recode && $old && (int)$old['is_stock'] !== $new) { $code = product_next_code($pdo, (string)$old['category'], (bool)$new); if ($code !== '') $pdo->prepare("UPDATE products SET code=? WHERE id=?")->execute([$code, $id]); }
    } catch (PDOException $e) {}
    // انبارهای کالا (0013): فهرست شناسه‌ها با کاما؛ خالی = همه
    if (array_key_exists('warehouseIds', $in)) {
        $ids = implode(',', array_values(array_unique(array_filter(array_map('intval', (array)$in['warehouseIds'])))));
        try { $pdo->prepare("UPDATE products SET warehouse_ids=? WHERE id=?")->execute([$ids !== '' && !empty($in['isStock']) ? $ids : null, $id]); } catch (PDOException $e) {}
    }
}
function fin_all_units($pdo) { return has_cap($pdo, 'finScope.allUnits'); }
function fin_account_ok($pdo, $accountId) {
    $st = $pdo->prepare("SELECT unit_id FROM fin_accounts WHERE id=?");
    $st->execute([(int)$accountId]);
    $row = $st->fetch();
    if (!$row) return false;
    // حساب مرکزی (بدون واحد) برای همه؛ حساب یک واحد فقط برای همان واحد
    return fin_all_units($pdo) || $row['unit_id'] === null || ((int)$row['unit_id'] === fin_my_unit($pdo) && fin_my_unit($pdo) > 0);
}
// پرداخت به تأمین‌کننده بابت فاکتور خرید (ستون purchase_id از add_purchases_inventory.sql)
function fin_txn_link_purchase($pdo, $id, $kind, $in) {
    if (!array_key_exists('purchaseId', $in)) return;
    try { $pdo->prepare("UPDATE fin_transactions SET purchase_id=? WHERE id=?")->execute([$kind === 'payment' && !empty($in['purchaseId']) ? (int)$in['purchaseId'] : null, $id]); }
    catch (PDOException $e) {}
}
function fin_lock_key($pdo) {
    try {
        $rows = $pdo->query("SELECT k, v FROM fin_settings WHERE k IN ('lockYear','lockMonth','lockDay')")->fetchAll(PDO::FETCH_KEY_PAIR);
        return !empty($rows['lockYear']) ? fin_date_key($rows['lockYear'], $rows['lockMonth'] ?? '', $rows['lockDay'] ?? '0') : 0;
    } catch (PDOException $e) { return 0; }
}
// پرداخت یا خرید از سرفصلِ «کنترلی» بیش از بودجهٔ انباشتهٔ واحد تا پایان همان ماه مجاز نیست (مگر با دسترسی پرداخت بیش از بودجه)
// مصرف = پرداخت‌ها با همان سرفصل + ردیف‌های فاکتور خرید (هزینه با همان سرفصل؛ کالا برای سرفصل «خرید کالا») بدون مالیات
// $fam = شناسهٔ سرفصل بودجه و زیرسرفصل‌هایش؛ اسناد بدون واحد زیر واحد ۰ (بودجهٔ کل شرکت) حساب می‌شوند
function fin_budget_spent($pdo, $cat, $unitId, $year, $uptoKey, $txnId, $purchaseId, $fam = null, $fromKey = 0) {
    $fam = implode(',', array_map('intval', $fam ?: [(int)$cat['id']]));
    $st = $pdo->prepare("SELECT COALESCE(SUM(amount),0) FROM fin_transactions WHERE kind='payment' AND category_id IN ($fam) AND COALESCE(unit_id,0)=? AND year=? AND date_key>=? AND date_key<=? AND id<>?");
    $st->execute([(int)$unitId, $year, (int)$fromKey, $uptoKey, (int)$txnId]);
    $spent = (int)$st->fetchColumn();
    try {
        $cond = $cat['sys'] === 'stock' ? "i.kind='stock'" : "i.kind='expense' AND i.category_id IN ($fam)";
        $st = $pdo->prepare("SELECT COALESCE(SUM(i.qty*i.unit_cost - i.discount),0) FROM fin_purchase_items i JOIN fin_purchases p ON p.id=i.purchase_id WHERE $cond AND COALESCE(p.unit_id,0)=? AND p.year=? AND p.date_key>=? AND p.date_key<=? AND p.id<>?");
        $st->execute([(int)$unitId, $year, (int)$fromKey, $uptoKey, (int)$purchaseId]);
        $spent += (int)round($st->fetchColumn());
    } catch (PDOException $e) {}
    return $spent;
}
// سرفصلی که بودجه ندارد ولی والدش بودجه دارد، زیر بودجهٔ والد کنترل می‌شود
function fin_budget_guard($pdo, $catId, $unitId, $year, $dk, $amount, $id, $purchaseId = 0) {
    if (!$catId || has_cap($pdo, 'payment.overbudget')) return;
    $get = $pdo->prepare("SELECT id, parent_id, ctrl, type, name, sys FROM fin_categories WHERE id=?");
    $has = $pdo->prepare("SELECT COUNT(*) FROM fin_budgets WHERE year=? AND category_id=? AND unit_id=?");
    $get->execute([$catId]); $cat = $get->fetch();
    if (!$cat || !in_array($cat['type'], ['expense', 'purchase'], true)) return;
    $has->execute([$year, $cat['id'], (int)$unitId]);
    if (!(int)$has->fetchColumn()) {
        if (empty($cat['parent_id'])) return;
        $get->execute([(int)$cat['parent_id']]); $cat = $get->fetch();
        if (!$cat) return;
        $has->execute([$year, $cat['id'], (int)$unitId]);
        if (!(int)$has->fetchColumn()) return;
    }
    if ((int)$cat['ctrl'] !== 1) return;
    $fam = [(int)$cat['id']];
    if ($cat['type'] === 'expense') { $q = $pdo->prepare("SELECT id FROM fin_categories WHERE parent_id=?"); $q->execute([(int)$cat['id']]); foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $k) $fam[] = (int)$k; }
    $m = intdiv($dk % 10000, 100);
    $st = $pdo->prepare("SELECT COALESCE(SUM(amount),0) FROM fin_budgets WHERE year=? AND category_id=? AND unit_id=? AND month<=?");
    $st->execute([$year, $cat['id'], (int)$unitId, $m]);
    $budget = (int)$st->fetchColumn();
    // از اولین ماهِ بودجه‌دار شمرده می‌شود (بودجه‌ای که از میانهٔ سال گذاشته شده، هزینه‌های ماه‌های قبل را نمی‌شمارد)
    $st = $pdo->prepare("SELECT MIN(month) FROM fin_budgets WHERE year=? AND category_id=? AND unit_id=?");
    $st->execute([$year, $cat['id'], (int)$unitId]);
    $m0 = (int)$st->fetchColumn() ?: 1;
    if ($m < $m0) return;
    $spent = fin_budget_spent($pdo, $cat, $unitId, $year, (int)$year * 10000 + $m * 100 + 99, $id, $purchaseId, $fam, (int)$year * 10000 + $m0 * 100);
    if ($spent + $amount > $budget) fail('این مبلغ از بودجهٔ «' . $cat['name'] . '» بیشتر است — مانده: ' . number_format(max(0, $budget - $spent) * 10) . ' ریال');   // نرم‌افزار به ریال نمایش می‌دهد (ذخیره تومان)
}

// ---------- انبارها (database/migrations/0007) ----------
// warehouse_id = NULL در خرید، فروش و اسناد انبار یعنی انبار اصلی (کوچک‌ترین id)
function inv_main_wh($pdo) {
    static $w = null;
    if ($w === null) { try { $w = (int)($pdo->query("SELECT MIN(id) FROM warehouses")->fetchColumn() ?: 0); } catch (PDOException $e) { $w = 0; } }
    return $w;
}
function inv_wh_ok($pdo, $id) {
    $st = $pdo->prepare("SELECT 1 FROM warehouses WHERE id=?"); $st->execute([(int)$id]);
    return (bool)$st->fetchColumn();
}
// موجودی یک کالا در یک انبار تا پایان روز $dk (اسناد سند $skip — [year, doc_no] — حساب نمی‌شوند)
function inv_wh_qty($pdo, $pid, $wh, $dk, $skip = null) {
    $main = inv_main_wh($pdo);
    $q = 0.0;
    $st = $pdo->prepare("SELECT qty, date_key, year, doc_no, kind, COALESCE(warehouse_id, ?) AS wh, to_warehouse_id AS toWh FROM fin_stock_adjust WHERE product_id=? AND date_key<=?");
    $st->execute([$main, $pid, $dk]);
    foreach ($st->fetchAll() as $r) {
        if ($skip && (string)$r['year'] === (string)$skip[0] && (int)$r['doc_no'] === (int)$skip[1] && $r['doc_no'] !== null) continue;
        if ($r['kind'] === 'transfer') { if ((int)$r['wh'] === $wh) $q -= (float)$r['qty']; if ((int)$r['toWh'] === $wh) $q += (float)$r['qty']; }
        elseif ((int)$r['wh'] === $wh) $q += (float)$r['qty'];
    }
    $st = $pdo->prepare("SELECT SUM(i.qty) FROM fin_purchase_items i JOIN fin_purchases p ON p.id=i.purchase_id WHERE i.kind='stock' AND COALESCE(p.stock_move,1)=1 AND i.product_id=? AND p.date_key<=? AND COALESCE(p.warehouse_id, ?)=?");
    $st->execute([$pid, $dk, $main, $wh]);
    $q += (float)$st->fetchColumn();
    try {   // پیش‌فاکتورها اثری بر موجودی ندارند (0011)
        $st = $pdo->prepare("SELECT si.qty, s.year, s.month, s.day FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE si.product_id=? AND COALESCE(s.warehouse_id, ?)=? AND s.doc_type<>'proforma' AND s.stock_move=1");
        $st->execute([$pid, $main, $wh]);
    } catch (PDOException $e) {
        $st = $pdo->prepare("SELECT si.qty, s.year, s.month, s.day FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE si.product_id=? AND COALESCE(s.warehouse_id, ?)=?");
        $st->execute([$pid, $main, $wh]);
    }
    foreach ($st->fetchAll() as $r) if (fin_date_key($r['year'], $r['month'], $r['day']) <= $dk) $q -= (float)$r['qty'];
    return round($q, 2);
}

// «امکان خرید و فروش کالا با موجودی منفی» (حسابداری › تنظیمات)؛ پیش‌فرض خاموش
function neg_stock_allowed($pdo) {
    try { return (string)$pdo->query("SELECT v FROM fin_settings WHERE k='allowNegStock'")->fetchColumn() === '1'; } catch (PDOException $e) { return false; }
}
// کد محصول تازه: کالا = کد دسته + شمارهٔ چهاررقمی بعدی در همان دسته (مثلاً ۴۰۰۵۳)؛ خدمات = ۹ + شمارهٔ چهاررقمی (۹۰۰۰۱)
function product_next_code($pdo, $category, $isStock = true) {
    try {
        if (!$isStock) {
            $st = $pdo->query("SELECT MAX(CAST(SUBSTRING(code, 2) AS UNSIGNED)) FROM products WHERE is_stock=0 AND code LIKE '9%' AND LENGTH(code)=5");
            return '9' . str_pad((string)((int)$st->fetchColumn() + 1), 4, '0', STR_PAD_LEFT);
        }
        $st = $pdo->prepare("SELECT code FROM product_categories WHERE name=?"); $st->execute([$category]);
        $cc = (string)$st->fetchColumn();
        if ($cc === '') return '';
        $st = $pdo->prepare("SELECT MAX(CAST(SUBSTRING(code, ?) AS UNSIGNED)) FROM products WHERE category=? AND code LIKE ? AND LENGTH(code)=? AND is_stock=1");
        $st->execute([strlen($cc) + 1, $category, $cc . '%', strlen($cc) + 4]);
        return $cc . str_pad((string)((int)$st->fetchColumn() + 1), 4, '0', STR_PAD_LEFT);
    } catch (PDOException $e) { return ''; }
}


// ---------- فرایندهای چندمرحله‌ای (0018): گام‌ها، کارهای هم‌زمان، ارجاع خودکار ----------
// مسئول یک مرحله: سمت (صاحب پرونده اگر آن سمت را دارد، یک نفر = خودش، چند نفر = صف)، وگرنه شخص یا نقش تعیین‌شده، وگرنه صاحب پرونده
// خروجی: [owner, queue_position_id|null, queued]
function step_owner($pdo, $step, $caseOwner) {
    if (!empty($step['position_id'])) {
        $u = position_users($pdo, $step['position_id']); $q = (int)$step['position_id'];
        if ($caseOwner && in_array($caseOwner, $u, true)) return [$caseOwner, $q, 0];
        if (count($u) === 1) return [$u[0], $q, 0];
        if (count($u) > 1) return [$u[0], $q, 1];
    }
    $o = (string)($step['owner_role_id'] ?? '');
    if ($o !== '' && ctype_digit($o)) { $st = $pdo->prepare("SELECT id FROM users WHERE id=? AND active=1"); $st->execute([(int)$o]); if ($st->fetchColumn()) return [(int)$o, null, 0]; }
    if ($o !== '' && !ctype_digit($o)) {
        $st = $pdo->prepare("SELECT id FROM users WHERE role_id=? AND active=1"); $st->execute([$o]); $u = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
        if ($caseOwner && in_array($caseOwner, $u, true)) return [$caseOwner, null, 0];
        if (count($u) === 1) return [$u[0], null, 0];
    }
    return [$caseOwner, null, 0];
}
// شمارهٔ گام هر مرحله (مراحل به ترتیب؛ «هم‌زمان با قبلی» همان گام قبل را می‌گیرد)
function process_stages($pdo, $procId) {
    $st = $pdo->prepare("SELECT * FROM activities WHERE parent_id=? ORDER BY step_order IS NULL, step_order, id"); $st->execute([(int)$procId]);
    $out = []; $g = 0;
    foreach ($st->fetchAll() as $i => $a) { if ($i === 0 || empty($a['parallel_prev'])) $g++; $a['stage'] = $g; $out[(int)$a['id']] = $a; }
    return $out;
}
// اجراهای باز فرایندهای چندمرحله‌ای را جلو می‌برد: مرحلهٔ انجام‌شده (تسکش انجام شده و رد نشده) ثبت می‌شود،
// برای مراحل گام جاری که تسک ندارند تسک ساخته می‌شود، و با تمام شدن همهٔ مراحل اجرا «انجام‌شده» می‌شود. تکرارپذیر و بی‌خطر.
// steps of processes worked on their own page (0024): their automatic step tasks stay out of the task lists
function run_page_step_ids($pdo) {
    try { return array_map('intval', $pdo->query("SELECT c.id FROM activities c JOIN activities p ON p.id=c.parent_id WHERE p.run_place='page'")->fetchAll(PDO::FETCH_COLUMN)); }
    catch (PDOException $e) { return []; }
}
function tasks_without_page_runs($pdo, $rows) {
    $hide = array_flip(run_page_step_ids($pdo)); if (!$hide) return $rows;
    return array_values(array_filter($rows, fn($r) => !(($r['case_type'] ?? '') === 'run' && isset($hide[(int)$r['source_activity_id']]))));
}
// اجرای فرایند (0032): نتیجهٔ بزرگ‌تر از ~۶۰KB در result_big، و در result فقط خلاصه (وضعیت) تا جست‌وجوها کار کنند
function act_result($row) { return !empty($row['result_big']) ? $row['result_big'] : ($row['result'] ?? ''); }
function act_result_write($pdo, $id, $json) {
    $json = (string)$json;
    if (strlen($json) > 60000) {
        $d = json_decode($json, true);
        $stub = json_encode(['status' => is_array($d) ? ($d['status'] ?? '') : '', 'title' => is_array($d) ? ($d['title'] ?? '') : '', 'big' => 1], JSON_UNESCAPED_UNICODE);
        try { $pdo->prepare("UPDATE activity_logs SET result=?, result_big=? WHERE id=?")->execute([$stub, $json, (int)$id]); return; }
        catch (PDOException $e) { fail('اطلاعات این اجرا خیلی بزرگ است — به‌روزرسانی دیتابیس ۰۰۳۲ را از تنظیمات › سیستم › دیتابیس اجرا کنید', 500); }
    }
    $pdo->prepare("UPDATE activity_logs SET result=? WHERE id=?")->execute([$json, (int)$id]);
    try { $pdo->prepare("UPDATE activity_logs SET result_big=NULL WHERE id=? AND result_big IS NOT NULL")->execute([(int)$id]); } catch (PDOException $e) {}
}
function runs_advance($pdo) {
    try { $logs = $pdo->query("SELECT * FROM activity_logs WHERE result LIKE '%\"status\":\"in_progress\"%'")->fetchAll(); } catch (PDOException $e) { return; }
    $now = new DateTime('now', new DateTimeZone('Asia/Tehran')); [$ty, $tm, $td] = jalali_of($now);
    $getTask = $pdo->prepare("SELECT id, status, reject_reason, form_data, owner_user_id FROM meeting_actions WHERE id=?");
    $findTask = $pdo->prepare("SELECT id FROM meeting_actions WHERE case_type='run' AND case_id=? AND source_activity_id=? AND status<>'done' ORDER BY id DESC LIMIT 1");
    try {
        $ins = $pdo->prepare("INSERT INTO meeting_actions (source_activity_id, origin_type, department, title, description, protocol, kpi, owner_user_id, observer_user_id, created_by_user_id, queue_position_id, queued, case_type, case_id, schedule_type, sch_year, sch_month, sch_day, status, form_data)
            VALUES (?, 'activity_process', ?, ?, '', '', '', ?, ?, ?, ?, ?, 'run', ?, 'on', ?, ?, ?, 'pending', ?)");
    } catch (PDOException $e) { return; }
    foreach ($logs as $log) {
        $data = json_decode(act_result($log), true);
        if (!is_array($data) || ($data['status'] ?? '') !== 'in_progress' || !is_array($data['steps'] ?? null)) continue;
        $defs = process_stages($pdo, $log['activity_id']); if (!$defs) continue;   // فرایند تک‌مرحله‌ای: دستی
        $st = $pdo->prepare("SELECT * FROM activities WHERE id=?"); $st->execute([(int)$log['activity_id']]); $proc = $st->fetch() ?: ['title' => '', 'department' => null];
        $onPage = ($proc['run_place'] ?? 'tasks') === 'page';   // 0024: worked on its own page — no tasks are made for its steps
        $starter = (int)$log['user_id']; $caseOwner = (int)($data['caseOwnerId'] ?? 0) ?: $starter;
        $runTitle = trim((string)($data['title'] ?? '')) ?: $proc['title'];
        $changed = false; $open = [];
        foreach ($data['steps'] as $i => &$s) {
            $sid = (int)($s['id'] ?? 0);
            if (!isset($defs[$sid])) continue;   // سرفصل اجرا (خود فرایند) = فرم شروع
            $s['stage'] = $defs[$sid]['stage'];
            if (!empty($s['manualDone'])) continue;
            if (!empty($s['delegatedTaskId'])) {
                $getTask->execute([(int)$s['delegatedTaskId']]); $t = $getTask->fetch();
                if ($t && $t['status'] === 'done' && !$t['reject_reason']) {
                    $fd = json_decode($t['form_data'] ?? '', true) ?: [];
                    if (isset($fd['fieldValues'])) $s['fieldValues'] = $fd['fieldValues']; if (isset($fd['checklistDone'])) $s['checklistDone'] = $fd['checklistDone'];
                    $s['manualDone'] = true; $s['doneAt'] = "$ty-$tm-$td"; $changed = true; continue;
                }
                if ($t && $t['status'] === 'done' && $t['reject_reason'] && empty($s['blocked'])) { $s['blocked'] = true; $s['rejected'] = $t['reject_reason']; $changed = true; }
            }
            $open[] = $i;
        }
        unset($s);
        if (!$open) { $data['status'] = 'done'; $data['finishedAt'] = "$ty-$tm-$td"; $changed = true; }
        else {
            $cur = min(array_map(fn($i) => $data['steps'][$i]['stage'], $open));
            foreach ($open as $i) {
                if ($onPage) break;
                $s = &$data['steps'][$i];
                if ($s['stage'] !== $cur || !empty($s['delegatedTaskId']) || !empty($s['blocked'])) { unset($s); continue; }
                $def = $defs[(int)$s['id']];
                $findTask->execute([(int)$log['id'], (int)$s['id']]); $exist = $findTask->fetchColumn();
                if ($exist) { $s['delegatedTaskId'] = (int)$exist; $changed = true; unset($s); continue; }
                [$owner, $queue, $queued] = step_owner($pdo, $def, $caseOwner);
                if (!$owner) { unset($s); continue; }
                $fd = json_encode(['fieldValues' => (object)($s['fieldValues'] ?? []), 'checklistDone' => $s['checklistDone'] ?? [], 'note' => ''], JSON_UNESCAPED_UNICODE);
                $ins->execute([(int)$s['id'], $proc['department'], $def['title'] . ' — ' . $runTitle, $owner, $starter && $starter !== $owner ? $starter : null, $starter ?: null, $queue, $queued, (int)$log['id'], $ty, $tm, $td, $fd]);
                $s['delegatedTaskId'] = (int)$pdo->lastInsertId(); $s['assignedUserId'] = $queued ? '' : (string)$owner; $changed = true;
                unset($s);
            }
        }
        if ($changed) act_result_write($pdo, (int)$log['id'], json_encode($data, JSON_UNESCAPED_UNICODE));
    }
}

/* حذفِ هر مورد (حساب، کالا، شخص، فاکتور، …) که سند یا گردش مرتبط دارد ممنوع است: هشدار با فهرست اسناد مرتبط.
   checks = [[برچسب، "SELECT COUNT(*) ...", [params], "SELECT متن-نمونه ... LIMIT 8" ]] */
function block_if_related($pdo, $title, array $checks) {
    $lines = [];
    foreach ($checks as $c) {
        try {
            $st = $pdo->prepare($c[1]); $st->execute($c[2]); $n = (int)$st->fetchColumn();
            if ($n <= 0) continue;
            $ex = '';
            if (!empty($c[3])) { $s2 = $pdo->prepare($c[3]); $s2->execute($c[2]); $ex = implode('، ', array_map('strval', $s2->fetchAll(PDO::FETCH_COLUMN))); }
            $lines[] = '• ' . $c[0] . ': ' . $n . ' مورد' . ($ex !== '' ? ' (' . $ex . ($n > 8 ? ' …' : '') . ')' : '');
        } catch (PDOException $e) {}
    }
    if ($lines) fail("«{$title}» اسناد یا گردش مرتبط دارد و حذف نمی‌شود؛ اول اسناد مرتبط را اصلاح کنید یا به‌جای حذف، غیرفعالش کنید:\n" . implode("\n", $lines), 409);
}
