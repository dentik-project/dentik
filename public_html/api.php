<?php
// Dentik — API (single entry point)
// All requests go to api.php?action=... ; the actions live in api/<domain>.php, one switch per domain.

// فشرده‌سازی پاسخ‌ها در reply() (api/core.php) است؛ اینجا دوباره فشرده نشود (روی سرور با output_buffering دوبار فشرده و ناخوانا می‌شد)
session_start();
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/config.php';
require __DIR__ . '/api/core.php';

$pdo = get_db();
$action = $_GET['action'] ?? '';

// ماندن در حساب: نشست تمام شده ولی کوکی «مرا به خاطر بسپار» معتبر است (وب‌اپ روی گوشی بسته نمی‌شود)
if (empty($_SESSION['user_id']) && !empty($_COOKIE[REMEMBER_COOKIE]) && !in_array($action, ['login', 'otp_login'], true)) remember_restore($pdo);
// چند کسب‌وکار: از اینجا به بعد همه‌چیز روی دیتابیس کسب‌وکارِ انتخاب‌شدهٔ نشست اجرا می‌شود (بدون نشست = کسب‌وکار پیش‌فرض)
$pdo = dk_db();

// خطای پیش‌بینی‌نشده (استثنای گرفته‌نشده یا خطای مرگبار PHP) در «گزارش خطاها» ثبت می‌شود؛ کاربر پیام کلی می‌بیند
set_exception_handler(function ($e) use ($pdo, $action) {
    dk_error_log($pdo, 'php', get_class($e) . ': ' . $e->getMessage(), basename($e->getFile()) . ':' . $e->getLine() . "\naction=$action\n" . mb_substr($e->getTraceAsString(), 0, 2500));
    if (!headers_sent()) { http_response_code(500); header('Content-Type: application/json; charset=utf-8'); }
    echo json_encode(['error' => 'خطای داخلی سرور — در گزارش خطاها ثبت شد'], JSON_UNESCAPED_UNICODE);
});
register_shutdown_function(function () use ($pdo, $action) {
    $e = error_get_last();
    if ($e && in_array($e['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true))
        dk_error_log($pdo, 'php', $e['message'], basename($e['file']) . ':' . $e['line'] . "\naction=$action");
});
$AUDIT_USER_ID = $_SESSION['user_id'] ?? null;

// دسترسی «آنلاین»: نقش و فعال‌بودن کاربر در هر درخواست از دیتابیس خوانده می‌شود؛ تغییر نقش یا غیرفعال‌شدن بدون خروج و ورود دوباره اعمال می‌شود
if (!empty($_SESSION['user_id'])) {
    try {
        $st = $pdo->prepare("SELECT role_id, active FROM users WHERE id=?"); $st->execute([(int)$_SESSION['user_id']]); $u = $st->fetch();
        if (!$u || (isset($u['active']) && $u['active'] !== null && (int)$u['active'] === 0)) { $_SESSION = []; session_destroy(); if (!in_array($action, ['login', 'otp_login', 'otp_send', 'login_options'], true)) fail('حساب کاربری شما غیرفعال شده است', 401); }
        elseif ($u['role_id'] !== ($_SESSION['role_id'] ?? null)) $_SESSION['role_id'] = $u['role_id'];
    } catch (PDOException $e) {}
}

// پیش‌نمایش دسترسی («مشاهده با نمای این کاربر»): تب پیش‌نمایش هدر X-Dentik-Preview را با شناسهٔ کاربر می‌فرستد و
// همهٔ خواندن‌ها دقیقاً با کاربر و نقش همان شخص انجام می‌شود (داشبورد، تسک‌ها و دسترسی‌های خود او). فقط‌خواندنی است و نشست واقعی دست نمی‌خورد.
$PREVIEW_USER = (int)($_SERVER['HTTP_X_DENTIK_PREVIEW'] ?? 0);
if ($PREVIEW_USER && !empty($_SESSION['user_id'])) {
    session_write_close();   // changes below stay in this request only
    if (!has_cap($pdo, 'role.preview')) fail('پیش‌نمایش دسترسی فقط برای کسی است که «تنظیم دسترسی‌ها» را دارد', 403);
    $st = $pdo->prepare("SELECT id, role_id FROM users WHERE id=?"); $st->execute([$PREVIEW_USER]); $pu = $st->fetch();
    if (!$pu) fail('کاربر پیش‌نمایش یافت نشد', 404);
    if (!is_admin_session()) {
        if ($pu['role_id'] === 'admin') fail('پیش‌نمایش «مدیر سیستم» فقط برای خود مدیر سیستم است', 403);
        /* دارندهٔ «پیش‌نمایش» می‌تواند نمای هر کاربرِ غیرمدیرسیستم را (فقط‌خواندنی) ببیند؛ قبلاً فقط کاربرانی با دسترسی‌های کمتر از خودش مجاز بودند و مدیر اجرایی به صفحهٔ ورود برمی‌گشت */
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'GET' || in_array($action, ['logout', 'login', 'otp_login'], true)) fail('در پیش‌نمایش چیزی ذخیره یا تغییر داده نمی‌شود', 403);
    $_SESSION['user_id'] = (int)$pu['id']; $_SESSION['role_id'] = $pu['role_id'];
}

// قفل نشست آزاد می‌شود: PHP فایل نشست را تا پایان درخواست قفل نگه می‌دارد و درخواست‌های هم‌زمان یک کاربر (ده‌ها فهرست در شروع برنامه)
// پشت سر هم اجرا می‌شدند. جز ورود و خروج هیچ عملی نشست را تغییر نمی‌دهد؛ $_SESSION بعد از این هم خواندنی است.
if (!in_array($action, ['login', 'otp_login', 'logout', 'app_error_log', 'biz_switch'], true) && session_status() === PHP_SESSION_ACTIVE) session_write_close();

// اسناد منتقل‌شده از نرم‌افزار قبلی مثل هر سند دیگر قابل ویرایش و حذف‌اند؛ فقط سند قفل‌شده (تأیید مدیر مالی) تغییر نمی‌کند
$LEGACY_GUARD = ['fin_txn_save' => 'fin_transactions', 'fin_txn_delete' => 'fin_transactions', 'fin_journal_save' => 'fin_journals', 'fin_journal_delete' => 'fin_journals',
    'inv_purchase_save' => 'fin_purchases', 'inv_purchase_delete' => 'fin_purchases', 'inv_adjust_save' => 'fin_stock_adjust', 'inv_adjust_delete' => 'fin_stock_adjust',
    'sales_save' => 'sales', 'sales_delete' => 'sales'];

// سند تأییدشده (قفل مدیر مالی، 0039) قابل تغییر یا حذف نیست؛ قفل و باز کردن فقط با دسترسی «قفل اسناد»
$LOCK_GUARD = $LEGACY_GUARD + ['inv_move_save' => 'fin_stock_adjust', 'inv_move_delete' => 'fin_stock_adjust', 'sale_meta_save' => 'sales'];
if (isset($LOCK_GUARD[$action]) && $_SERVER['REQUEST_METHOD'] === 'POST' && ($lid = (int)(input()['id'] ?? 0))) {
    try { $st = $pdo->prepare("SELECT locked_at FROM {$LOCK_GUARD[$action]} WHERE id=?"); $st->execute([$lid]); $isLocked = !empty($st->fetchColumn()); }
    catch (PDOException $e) { $isLocked = false; }
    if ($isLocked) fail('این سند توسط مدیر مالی تأیید و قفل شده و قابل تغییر نیست', 403);
}
// دریافت و پرداختِ «تأییدشده» (تأیید اسناد) تا لغو تأیید قابل ویرایش یا حذف نیست
if (in_array($action, ['fin_txn_save', 'fin_txn_delete'], true) && $_SERVER['REQUEST_METHOD'] === 'POST' && ($rid = (int)(input()['id'] ?? 0))) {
    try { $st = $pdo->prepare("SELECT reconciled FROM fin_transactions WHERE id=?"); $st->execute([$rid]); $isRec = (int)$st->fetchColumn() === 1; } catch (PDOException $e) { $isRec = false; }
    if ($isRec) fail('این سند تأیید شده است؛ برای ویرایش یا حذف، اول در «حسابداری › تأیید اسناد» تأییدش را لغو کنید', 403);
}
if ($action === 'doc_lock') {
    need($pdo, 'approval.lock');
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
    $in = input(); $T = ['sale' => 'sales', 'purchase' => 'fin_purchases', 'txn' => 'fin_transactions', 'journal' => 'fin_journals', 'stock' => 'fin_stock_adjust'];
    $t = $T[$in['type'] ?? ''] ?? fail('نوع سند نامعتبر است');
    $ids = array_values(array_filter(array_map('intval', (array)($in['ids'] ?? []))));
    if (!$ids) fail('سندی انتخاب نشده');
    $ph = implode(',', array_fill(0, count($ids), '?'));
    if (!empty($in['lock'])) $pdo->prepare("UPDATE $t SET locked_at=NOW(), locked_by=? WHERE locked_at IS NULL AND id IN ($ph)")->execute(array_merge([(int)$_SESSION['user_id']], $ids));
    else $pdo->prepare("UPDATE $t SET locked_at=NULL, locked_by=NULL WHERE id IN ($ph)")->execute($ids);
    reply(['ok' => true, 'count' => count($ids)]);
}

// تأیید حسابداری: مستقل از تأیید فاکتور/دریافت‌وپرداخت؛ برای همهٔ اسناد (دریافت/پرداخت با ستون reconciled)
if ($action === 'doc_acct_approve') {
    need($pdo, 'approval.reconcile');
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
    $in = input(); $T = ['sale' => 'sales', 'purchase' => 'fin_purchases', 'txn' => 'fin_transactions', 'journal' => 'fin_journals', 'stock' => 'fin_stock_adjust'];
    $t = $T[$in['type'] ?? ''] ?? fail('نوع سند نامعتبر است');
    $ids = array_values(array_filter(array_map('intval', (array)($in['ids'] ?? []))));
    if (!$ids) fail('سندی انتخاب نشده');
    $ph = implode(',', array_fill(0, count($ids), '?'));
    $col = $t === 'fin_transactions' ? 'reconciled' : 'acct_ok_at';
    $val = $t === 'fin_transactions' ? (!empty($in['approved']) ? '1' : '0') : (!empty($in['approved']) ? 'NOW()' : 'NULL');
    try { $pdo->prepare("UPDATE $t SET $col=$val WHERE id IN ($ph)")->execute($ids); }
    catch (PDOException $e) { fail('اول مایگریشن 0113 را اجرا کنید', 500); }
    reply(['ok' => true, 'count' => count($ids)]);
}

foreach (['users', 'performance', 'product', 'marketing', 'sales', 'finance', 'assets', 'settings', 'hr', 'training', 'learn', 'business', 'chat', 'legacy', 'didar', 'sarabi', 'bpm', 'sms', 'site'] as $domain) {
    require __DIR__ . "/api/$domain.php";
}
fail('عملیات نامعتبر', 404);
