<?php
// Dentik API — چند کسب‌وکار: انتخاب کسب‌وکار فعلی، تعریف کسب‌وکار تازه (دیتابیس جدا) و افزودن کاربر به کسب‌وکارها
// Included by api.php. دیتابیس فعلی همان کسب‌وکار ۱ («دنرو») است؛ ساختار و منطق در api/core.php (بخش «چند کسب‌وکار») آمده.

require_once dirname(__DIR__) . '/database/lib.php';

// تعریف و مدیریت کسب‌وکارها فقط با «مدیر سیستم» کسب‌وکار پیش‌فرض؛ نقش از دیتابیس اصلی تازه خوانده می‌شود (نه از نشست)
function biz_need_master_admin() {
    require_login();
    $a = dk_biz_accounts()[DK_DEFAULT_BIZ] ?? null; if (!$a) fail('دسترسی ندارید', 403);
    $st = get_db()->prepare("SELECT role_id, active FROM users WHERE id=?"); $st->execute([(int)$a['uid']]); $u = $st->fetch();
    if (!$u || (int)$u['active'] === 0 || $u['role_id'] !== 'admin') fail('تعریف کسب‌وکار فقط با مدیر سیستم است', 403);
}
function biz_empty_db(PDO $p) { return (int)$p->query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()")->fetchColumn() === 0; }
function biz_pending(PDO $p) { try { return (int)dk_status($p)['pending']; } catch (Throwable $e) { return null; } }
// دیتابیس خالی ← ساختار پایه + همهٔ migrationها (بدون بکاپ: چیزی برای بکاپ نیست)
function biz_provision(PDO $p) {
    $root = dirname(__DIR__);
    $p->exec('SET FOREIGN_KEY_CHECKS=0');
    foreach (dk_split_sql(file_get_contents($root . '/database/schema-baseline.sql')) as $st) $p->exec($st);
    $p->exec('SET FOREIGN_KEY_CHECKS=1');
    $r = dk_migrate($p, null, true);
    // migrationها برای دنرو داده‌ٔ نمونه هم گذاشته‌اند (کارمندان و اشخاص، دوره‌های آموزشی و پروتکل‌های فروش دنرو)؛ کسب‌وکار تازه از صفر شروع می‌کند.
    // ساختار پایه (حساب‌ها، دسته‌ها، فرم‌ها، پروتکل‌های متصل به فرم‌ها، چارت و واحدها) می‌ماند تا قابل‌ویرایش باشد.
    foreach (['hr_employees', 'customers', 'trn_lessons', 'trn_chapters', 'trn_courses'] as $t) { try { $p->exec("DELETE FROM `$t`"); } catch (PDOException $e) {} }
    try { $p->exec("DELETE FROM protocols WHERE id NOT IN (SELECT protocol_id FROM form_links WHERE protocol_id IS NOT NULL)"); } catch (PDOException $e) {}
    return $r;
}

switch ($action) {
    // کسب‌وکارهایی که این نشست به آن‌ها دسترسی دارد (برای انتخابگر کنار سال مالی)
    case 'biz_list': {
        require_login();
        reply(dk_biz_info());
    }
    case 'biz_switch': {
        require_login();
        need($pdo, 'business.view');
        $id = (int)(input()['id'] ?? 0); $accts = dk_biz_accounts(); $r = dk_biz_row($id);
        if (!$r || !(int)$r['active'] || !isset($accts[$id])) fail('به این کسب‌وکار دسترسی ندارید', 403);
        $uid = (int)$accts[$id]['uid'];
        $bp = dk_biz_pdo($id); $st = $bp->prepare("SELECT role_id, active FROM users WHERE id=?"); $st->execute([$uid]); $u = $st->fetch();
        if (!$u || (isset($u['active']) && (int)$u['active'] === 0)) fail('حساب شما در این کسب‌وکار غیرفعال است', 403);
        $_SESSION['biz'] = $id; $_SESSION['user_id'] = $uid; $_SESSION['role_id'] = $u['role_id']; $_SESSION['biz_accts'][$id]['rid'] = $u['role_id'];
        // دفعهٔ بعد که نشست از کوکی برمی‌گردد، همین کسب‌وکار باز شود
        if (preg_match('/^([0-9a-f]{18}):/', (string)($_COOKIE[REMEMBER_COOKIE] ?? ''), $m)) { try { get_db()->prepare("UPDATE user_remember_tokens SET biz_id=?, user_id=? WHERE selector=?")->execute([$id, $uid, $m[1]]); } catch (PDOException $e) {} }
        reply(['ok' => true] + dk_biz_info());
    }

    // ---------- تعریف کسب‌وکارها (تنظیمات › کسب‌وکارها) ----------
    case 'biz_manage_list': {
        biz_need_master_admin();
        $out = [];
        foreach (dk_biz_rows(false) as $r) {
            $id = (int)$r['id']; $ok = true; $pending = null; $users = null;
            try { $p = dk_biz_pdo($id); $pending = biz_pending($p); $users = (int)$p->query("SELECT COUNT(*) FROM users")->fetchColumn(); } catch (Throwable $e) { $ok = false; }
            $out[] = ['id' => $id, 'name' => $r['name'], 'dbName' => (int)$r['is_default'] ? (defined('DB_NAME') ? DB_NAME : '') : $r['db_name'], 'host' => (int)$r['is_default'] ? (defined('DB_HOST') ? DB_HOST : '') : $r['db_host'],
                'isDefault' => (int)$r['is_default'] === 1, 'active' => (int)$r['active'] === 1, 'reachable' => $ok, 'pending' => $pending, 'users' => $users, 'createdAt' => $r['created_at'] ?? ''];
        }
        reply(['businesses' => $out, 'masterDb' => defined('DB_NAME') ? DB_NAME : '', 'masterUser' => defined('DB_USER') ? DB_USER : '', 'masterHost' => defined('DB_HOST') ? DB_HOST : '']);
    }
    case 'biz_save': {
        biz_need_master_admin();
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $id = (int)($in['id'] ?? 0); $name = mb_substr(trim((string)($in['name'] ?? '')), 0, 150);
        if ($name === '') fail('نام کسب‌وکار را بنویسید');
        $m = get_db();
        if ($id) {
            $r = dk_biz_row($id); if (!$r) fail('کسب‌وکار پیدا نشد', 404);
            $active = !empty($in['active']) ? 1 : 0;
            if ((int)$r['is_default'] === 1) $active = 1;   // کسب‌وکار پیش‌فرض غیرفعال نمی‌شود
            $m->prepare("UPDATE businesses SET name=?, active=?, sort_order=? WHERE id=?")->execute([$name, $active, (int)($in['sortOrder'] ?? $r['sort_order']), $id]);
            reply(['ok' => true, 'id' => $id]);
        }
        // کسب‌وکار تازه: دیتابیس خالی (یا ساخته‌شدنی با همین دسترسی دیتابیس) + کاربر مدیر
        @set_time_limit(900); @ignore_user_abort(true);
        $host = trim((string)($in['host'] ?? '')) ?: DB_HOST; $dbName = trim((string)($in['dbName'] ?? '')); $dbUser = trim((string)($in['dbUser'] ?? '')) ?: DB_USER;
        $dbPass = (string)($in['dbPass'] ?? ''); if ($dbPass === '' && $dbUser === DB_USER) $dbPass = DB_PASS;
        if (!preg_match('/^[A-Za-z0-9_]{1,64}$/', $dbName)) fail('نام دیتابیس فقط حرف انگلیسی، عدد و _ باشد');
        if ($dbName === DB_NAME && $host === DB_HOST) fail('این همان دیتابیس دنرو است؛ برای کسب‌وکار جدید یک دیتابیس تازه بسازید');
        foreach (dk_biz_rows(false) as $r) if ($r['db_name'] === $dbName && ($r['db_host'] ?: DB_HOST) === $host) fail('این دیتابیس قبلاً برای کسب‌وکار دیگری ثبت شده');
        try { $p = dk_biz_connect($host, $dbName, $dbUser, $dbPass); }
        catch (PDOException $e) {
            if (empty($in['createDb'])) fail('اتصال به دیتابیس ممکن نشد: ' . $e->getMessage() . ' — دیتابیس را در هاست بسازید و کاربر را به آن وصل کنید، یا «ساختن خودکار دیتابیس» را بزنید');
            try { $root = new PDO("mysql:host=$host;charset=utf8mb4", $dbUser, $dbPass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]); $root->exec("CREATE DATABASE IF NOT EXISTS `$dbName` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci"); $p = dk_biz_connect($host, $dbName, $dbUser, $dbPass); }
            catch (PDOException $e2) { fail('ساختن دیتابیس با این دسترسی ممکن نیست (' . $e2->getMessage() . ') — در پنل هاست یک دیتابیس بسازید، کاربر را با همهٔ دسترسی‌ها به آن وصل کنید و دوباره امتحان کنید'); }
        }
        $adopt = false;
        if (!biz_empty_db($p)) {
            // دیتابیسی که خودش از قبل ساختار دنتیک دارد (مثلاً نسخهٔ جدا) همان‌طور که هست ثبت می‌شود؛ هیچ داده‌ای دست نمی‌خورد
            $has = false; try { $has = (int)$p->query("SELECT COUNT(*) FROM schema_migrations")->fetchColumn() > 0; } catch (PDOException $e) {}
            if (!$has) fail('این دیتابیس خالی نیست و ساختار دنتیک ندارد؛ یک دیتابیس خالی بدهید');
            $adopt = true;
        }
        $me = $pdo->prepare("SELECT full_name, username, password_hash FROM users WHERE id=?"); $me->execute([(int)$_SESSION['user_id']]); $meu = $me->fetch();
        $applied = 0;
        if (!$adopt) {
            try { $r = biz_provision($p); $applied = count($r['applied'] ?? []); }
            catch (Throwable $e) { fail('ساخت ساختار دیتابیس ناقص ماند: ' . $e->getMessage() . ' — دیتابیس را خالی کنید و دوباره امتحان کنید'); }
            $p->exec("INSERT IGNORE INTO roles (id, name) VALUES ('admin', 'مدیر سیستم')");
            if ($meu) $p->prepare("INSERT INTO users (full_name, username, password_hash, role_id, active, level) VALUES (?,?,?,'admin',1,'manager')")->execute([$meu['full_name'], $meu['username'], $meu['password_hash']]);
        }
        $m->prepare("INSERT INTO businesses (name, slug, db_host, db_name, db_user, db_pass, is_default, active, sort_order, created_by) VALUES (?,?,?,?,?,?,0,1,?,?)")
            ->execute([$name, $dbName, $host === DB_HOST ? '' : $host, $dbName, $dbUser === DB_USER ? '' : $dbUser, ($dbUser === DB_USER && $dbPass === DB_PASS) ? '' : dk_biz_enc($dbPass), (int)$m->query("SELECT COALESCE(MAX(sort_order),0)+1 FROM businesses")->fetchColumn(), (int)$_SESSION['user_id']]);
        $newId = (int)$m->lastInsertId();
        // این نشست حساب مدیر را در کسب‌وکار تازه هم دارد
        if (!$adopt && $meu) { $st = $p->prepare("SELECT id, role_id FROM users WHERE username=?"); $st->execute([$meu['username']]);
            if ($u = $st->fetch()) { $accts = dk_biz_accounts(); $accts[$newId] = ['uid' => (int)$u['id'], 'rid' => $u['role_id']];
                if (session_status() !== PHP_SESSION_ACTIVE) @session_start();   // نشست برای کارهای سنگین زودتر بسته شده بود
                $_SESSION['biz_accts'] = $accts; session_write_close();
                if (preg_match('/^([0-9a-f]{18}):/', (string)($_COOKIE[REMEMBER_COOKIE] ?? ''), $mm)) { $j = []; foreach ($accts as $b => $a) $j[$b] = (int)$a['uid']; try { $m->prepare("UPDATE user_remember_tokens SET accts=? WHERE selector=?")->execute([json_encode($j), $mm[1]]); } catch (PDOException $e) {} } } }
        reply(['ok' => true, 'id' => $newId, 'adopted' => $adopt, 'migrations' => $applied]);
    }
    // اجرای migrationهای در انتظارِ یک کسب‌وکار (دنرو هم از «تنظیمات › سیستم › دیتابیس» همین کار را می‌کند؛ این برای کسب‌وکارهای دیگر بدون عوض‌کردن کسب‌وکار است)
    case 'biz_migrate': {
        biz_need_master_admin();
        $id = (int)(input()['id'] ?? 0); if (!dk_biz_row($id)) fail('کسب‌وکار پیدا نشد', 404);
        @set_time_limit(900);
        try { $r = dk_migrate(dk_biz_pdo($id), (int)$_SESSION['user_id']); reply(['ok' => true, 'applied' => $r['applied'], 'message' => $r['message']]); }
        catch (Throwable $e) { fail($e->getMessage(), 500); }
    }
    // کاربران کسب‌وکار فعلی را به کسب‌وکار دیگری هم راه بده (با همان نام کاربری و رمز؛ نقش را در مقصد انتخاب می‌کنی)
    case 'biz_roles': {
        biz_need_master_admin();
        $id = (int)($_GET['id'] ?? 0); if (!dk_biz_row($id)) fail('کسب‌وکار پیدا نشد', 404);
        reply(['roles' => dk_biz_pdo($id)->query("SELECT id, name FROM roles ORDER BY name")->fetchAll()]);
    }
    case 'biz_add_users': {
        biz_need_master_admin();
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $id = (int)($in['id'] ?? 0); $role = (string)($in['roleId'] ?? ''); $ids = array_values(array_filter(array_map('intval', (array)($in['userIds'] ?? []))));
        if (!dk_biz_row($id) || $id === dk_biz_current()) fail('کسب‌وکار مقصد درست نیست');
        if (!$ids) fail('کاربری انتخاب نشده');
        $t = dk_biz_pdo($id); $st = $t->prepare("SELECT COUNT(*) FROM roles WHERE id=?"); $st->execute([$role]); if (!(int)$st->fetchColumn()) fail('نقش مقصد را انتخاب کنید');
        $added = 0; $skipped = [];
        foreach ($ids as $uid) {
            $st = $pdo->prepare("SELECT full_name, username, password_hash, department, level FROM users WHERE id=?"); $st->execute([$uid]); $u = $st->fetch(); if (!$u) continue;
            $ex = $t->prepare("SELECT COUNT(*) FROM users WHERE username=?"); $ex->execute([$u['username']]);
            if ((int)$ex->fetchColumn()) { $skipped[] = $u['full_name']; continue; }
            $t->prepare("INSERT INTO users (full_name, username, password_hash, role_id, active, department, level) VALUES (?,?,?,?,1,?,?)")->execute([$u['full_name'], $u['username'], $u['password_hash'], $role, $u['department'], $u['level'] ?: 'staff']); $added++;
        }
        reply(['ok' => true, 'added' => $added, 'skipped' => $skipped]);
    }
}
