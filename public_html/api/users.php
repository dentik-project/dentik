<?php
// Dentik API — ورود، کاربرها، نقش‌ها و دسترسی‌ها
// Included by api.php; reply() and fail() end the request, so the first matching case is the only one that runs.

// شمارهٔ موبایل ایران به شکل 09xxxxxxxxx (یا رشتهٔ خالی)
function user_mobile($s) {
    $d = preg_replace('/\D/', '', fa2en((string)$s));
    if (preg_match('/^0098(9\d{9})$/', $d, $m) || preg_match('/^98(9\d{9})$/', $d, $m) || preg_match('/^0?(9\d{9})$/', $d, $m)) return '0' . $m[1];
    return '';
}
// محدودیت تلاش ورود (0048): ۵ رمز اشتباه برای یک شماره یا ۲۰ تلاش ناموفق از یک نشانی در ۱۵ دقیقه ← ۱۵ دقیقه قفل.
// نشانی (IP) فقط به‌صورت هشِ نمک‌دار نگه داشته می‌شود؛ نمک از رمز دیتابیس (روی سرور) ساخته می‌شود و در مخزن نیست.
const LOGIN_WINDOW_MIN = 15, LOGIN_MAX_USER = 5, LOGIN_MAX_IP = 20;
function login_ip_hash() { return substr(hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . (defined('DB_PASS') ? DB_PASS : '') . '|dk-login'), 0, 16); }
function login_guard($pdo, $uname) {
    try {
        $since = date('Y-m-d H:i:s', time() - LOGIN_WINDOW_MIN * 60);
        $q = function ($col, $val) use ($pdo, $since) { $st = $pdo->prepare("SELECT COUNT(*), MAX(at) FROM login_attempts WHERE $col=? AND ok=0 AND at>=?"); $st->execute([$val, $since]); return $st->fetch(PDO::FETCH_NUM); };
        foreach ([['uname', $uname, LOGIN_MAX_USER], ['ip_hash', login_ip_hash(), LOGIN_MAX_IP]] as [$col, $val, $max]) {
            if ($val === '') continue;
            [$n, $last] = $q($col, $val);
            if ((int)$n >= $max) { $left = max(1, (int)ceil((strtotime($last) + LOGIN_WINDOW_MIN * 60 - time()) / 60)); fail("تلاش‌های ناموفق زیاد بود؛ $left دقیقهٔ دیگر دوباره امتحان کنید", 429); }
        }
    } catch (PDOException $e) {}   // پیش از 0048
}
function login_note($pdo, $uname, $ok) {
    try {
        $pdo->prepare("INSERT INTO login_attempts (uname, ip_hash, ok, at) VALUES (?,?,?,NOW())")->execute([mb_substr($uname, 0, 60), login_ip_hash(), $ok ? 1 : 0]);
        if ($ok) $pdo->prepare("DELETE FROM login_attempts WHERE uname=? AND ok=0")->execute([mb_substr($uname, 0, 60)]);
        if (mt_rand(1, 50) === 1) $pdo->exec("DELETE FROM login_attempts WHERE at < NOW() - INTERVAL 2 DAY");
    } catch (PDOException $e) {}
}
function login_sms_only($pdo) {
    try { $st = $pdo->prepare("SELECT v FROM app_settings WHERE k='auth'"); $st->execute(); $v = json_decode((string)$st->fetchColumn(), true); return !empty($v['smsOnly']); }
    catch (PDOException $e) { return false; }
}
// پایان ورود موفق (رمز یا پیامک): نشست تازه، «مرا به خاطر بسپار» و اطلاعات کاربر.
// $bizId = کسب‌وکاری که وارد آن می‌شود؛ $accts = همهٔ حساب‌های همین شخص در کسب‌وکارها [شناسه => ['user' => ردیف کاربر, 'pdo' => اتصال]]
function login_success($pdo, $user, $bizId = DK_DEFAULT_BIZ, $accts = null) {
    global $AUDIT_USER_ID;
    session_regenerate_id(true);
    $_SESSION['user_id'] = $user['id'];
    $_SESSION['role_id'] = $user['role_id'];
    $_SESSION['biz'] = (int)$bizId;
    $_SESSION['biz_accts'] = [];
    foreach ((array)($accts ?: [(int)$bizId => ['user' => $user]]) as $b => $a) $_SESSION['biz_accts'][(int)$b] = ['uid' => (int)$a['user']['id'], 'rid' => $a['user']['role_id']];
    $AUDIT_USER_ID = $user['id'];
    remember_issue($pdo, $user['id']);   // تا خروج یا تغییر رمز روی همین دستگاه وارد می‌ماند
    reply([
        'id' => $user['id'], 'fullName' => $user['full_name'], 'username' => $user['username'],
        'roleId' => $user['role_id'], 'permissions' => user_permissions($pdo, $user['role_id']),
        'department' => $user['department'] ?? null,
    ] + dk_biz_info());
}
switch ($action) {
    // ---------- AUTH ----------
    case 'login': {
        $in = input();
        $username = trim($in['username'] ?? '');
        $password = $in['password'] ?? '';
        // ورود با شمارهٔ موبایل (۰۹۱۲…، ۹۱۲…، ‎+۹۸۹۱۲…، با ارقام فارسی)؛ نام کاربری قدیمیِ هنوز تبدیل‌نشده هم می‌پذیرد
        $mob = user_mobile($username);
        login_guard($pdo, $mob ?: $username);
        // همهٔ کسب‌وکارها گشته می‌شود (اول پیش‌فرض)؛ هر جا این نام کاربری با همین رمز حساب دارد، همان‌جا وارد می‌شود و فهرست کسب‌وکارها برایش می‌آید
        $names = array_values(array_unique([$mob ?: $username, $username]));
        $blockedBySms = false;
        $accts = dk_find_accounts($names, function ($u, $p) use ($password, &$blockedBySms) {
            if (!password_verify($password, $u['password_hash'])) return false;
            // «ورود فقط با پیامک» (تنظیمات › کاربران و دسترسی): رمز فقط برای مدیر سیستم (تا اگر پنل پیامک از کار افتاد، کسی پشت در نماند)
            if (login_sms_only($p) && $u['role_id'] !== 'admin') { $blockedBySms = true; return false; }
            return true;
        });
        if (!$accts) {
            if ($blockedBySms) fail('ورود با رمز غیرفعال است؛ «ورود با پیامک» را بزنید', 403);
            login_note($pdo, $mob ?: $username, false);
            fail('شماره موبایل یا رمز عبور اشتباه است', 401);
        }
        login_note($pdo, $mob ?: $username, true);
        $bizId = isset($accts[DK_DEFAULT_BIZ]) ? DK_DEFAULT_BIZ : (int)array_key_first($accts);
        login_success($accts[$bizId]['pdo'], $accts[$bizId]['user'], $bizId, $accts);
    }

    case 'logout':
        remember_clear($pdo);
        session_destroy();
        reply(['ok' => true]);

    case 'me': {
        require_login();
        $stmt = $pdo->prepare("SELECT * FROM users WHERE id=?");
        $stmt->execute([$_SESSION['user_id']]);
        $user = $stmt->fetch();
        if (!$user) fail('کاربر یافت نشد', 404);
        $layout = null;
        if (!empty($user['dashboard_layout'])) {
            $decoded = json_decode($user['dashboard_layout'], true);
            if (is_array($decoded)) $layout = $decoded;
        }
        reply([
            'id' => $user['id'], 'fullName' => $user['full_name'], 'username' => $user['username'],
            'roleId' => $user['role_id'], 'permissions' => user_permissions($pdo, $user['role_id']),
            'department' => $user['department'] ?? null,
            'dashboardLayout' => $layout,
        ] + dk_biz_info());
    }

    // نسخهٔ خوانده‌شدهٔ دستورالعمل هر مرحله برای کاربر (0046) — نشانهٔ «به‌روز شده» در فرم اجرا
    case 'protocol_reads': {
        require_login();
        try { $st = $pdo->prepare("SELECT ref, hash FROM protocol_reads WHERE user_id=?"); $st->execute([(int)$_SESSION['user_id']]); reply(['ready' => true, 'reads' => $st->fetchAll(PDO::FETCH_KEY_PAIR)]); }
        catch (PDOException $e) { reply(['ready' => false, 'reads' => new stdClass()]); }
    }
    case 'protocol_reads_mark': {
        require_login();
        $items = array_slice((array)(input()['items'] ?? []), 0, 500);
        try {
            $st = $pdo->prepare("INSERT INTO protocol_reads (user_id, ref, hash) VALUES (?,?,?) ON DUPLICATE KEY UPDATE hash=VALUES(hash)");
            foreach ($items as $it) {
                $ref = mb_substr((string)($it['ref'] ?? ''), 0, 40); $hash = substr(preg_replace('/[^a-z0-9]/', '', strtolower((string)($it['hash'] ?? ''))), 0, 16);
                if ($ref !== '' && $hash !== '') $st->execute([(int)$_SESSION['user_id'], $ref, $hash]);
            }
        } catch (PDOException $e) { fail('اول به‌روزرسانی دیتابیس 0046 را اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    case 'ui_filters_get': {
        require_login();
        try { $st = $pdo->prepare("SELECT ui_filters FROM users WHERE id=?"); $st->execute([$_SESSION['user_id']]); reply(['v' => $st->fetchColumn() ?: null]); }
        catch (PDOException $e) { reply(['v' => null]); }
    }
    case 'ui_filters_save': {
        require_login();
        $v = (string)(input()['v'] ?? '');
        if (strlen($v) > 200000) fail('حجم فیلترها زیاد است');
        try { $pdo->prepare("UPDATE users SET ui_filters=? WHERE id=?")->execute([$v, $_SESSION['user_id']]); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }
    case 'dashboard_layout_save': {
        require_login();
        $in = input();
        $rows = [];
        foreach ((array)($in['rows'] ?? []) as $row) {
            if (!is_array($row)) continue;
            $clean = array_values(array_filter(array_map('strval', $row), 'strlen'));
            if ($clean) $rows[] = array_slice($clean, 0, 3);
        }
        $layout = ['rows' => $rows, 'hidden' => array_values(array_map('strval', (array)($in['hidden'] ?? [])))];
        $stmt = $pdo->prepare("UPDATE users SET dashboard_layout=? WHERE id=?");
        $stmt->execute([json_encode($layout, JSON_UNESCAPED_UNICODE), $_SESSION['user_id']]);
        reply(['ok' => true]);
    }

    case 'change_password': {
        require_login();
        $in = input();
        $current = $in['currentPassword'] ?? '';
        $next = $in['newPassword'] ?? '';
        if (!$current || !$next) fail('لطفاً همهٔ فیلدها را پر کنید', 400);
        $stmt = $pdo->prepare("SELECT * FROM users WHERE id=?");
        $stmt->execute([$_SESSION['user_id']]);
        $user = $stmt->fetch();
        if (!$user || !password_verify($current, $user['password_hash'])) {
            fail('رمز فعلی درست نیست', 401);
        }
        $stmt = $pdo->prepare("UPDATE users SET password_hash=? WHERE id=?");
        $stmt->execute([password_hash($next, PASSWORD_DEFAULT), $user['id']]);
        remember_clear($pdo, $user['id']); remember_issue($pdo, $user['id']);   // دستگاه‌های دیگر باید دوباره وارد شوند
        reply(['ok' => true]);
    }

    case 'update_my_profile': {
        require_login();
        $in = input();
        $fullName = trim($in['fullName'] ?? '');
        if (!$fullName) fail('نام را وارد کنید', 400);
        $stmt = $pdo->prepare("UPDATE users SET full_name=? WHERE id=?");
        $stmt->execute([$fullName, $_SESSION['user_id']]);
        reply(['ok' => true, 'fullName' => $fullName]);
    }

    // ---------- USERS (admin only) ----------
    case 'users_list': {
        require_login();
        reply($pdo->query("SELECT id, full_name, username, role_id, active, department, level FROM users")->fetchAll());
    }

    // تبدیل نام کاربری‌های قدیمی به شمارهٔ موبایل: از پروندهٔ کارمندیِ همان کاربر (تلفن کارمند یا تلفن شخصِ وصل‌شده)
    case 'users_mobile_fill': {
        require_role('admin');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $users = $pdo->query("SELECT id, username, full_name FROM users")->fetchAll();
        $taken = []; foreach ($users as $u) if (user_mobile($u['username'])) $taken[user_mobile($u['username'])] = (int)$u['id'];
        $ph = $pdo->prepare("SELECT e.phone, c.phone cphone FROM hr_employees e LEFT JOIN customers c ON c.id=e.person_id WHERE e.user_id=? ORDER BY e.active DESC, e.id DESC LIMIT 1");
        $upd = $pdo->prepare("UPDATE users SET username=? WHERE id=?");
        $done = []; $left = [];
        foreach ($users as $u) {
            if (user_mobile($u['username']) === $u['username']) continue;
            $m = '';
            try { $ph->execute([(int)$u['id']]); $r = $ph->fetch(); if ($r) $m = user_mobile($r['phone'] ?? '') ?: user_mobile($r['cphone'] ?? ''); } catch (PDOException $e) {}
            if (!$m) { $left[] = $u['full_name'] . ' (' . $u['username'] . ')'; continue; }
            if (isset($taken[$m]) && $taken[$m] !== (int)$u['id']) { $left[] = $u['full_name'] . ' — موبایل تکراری'; continue; }
            $upd->execute([$m, (int)$u['id']]); $taken[$m] = (int)$u['id']; $done[] = $u['full_name'] . ': ' . $m;
        }
        reply(['ok' => true, 'done' => $done, 'left' => $left]);
    }
    case 'users_save': {
        $in = input();
        need($pdo, !empty($in['id']) ? 'user.edit' : 'user.create');
        // نام کاربری = شمارهٔ موبایل (برای ورود با پیامک در آینده)؛ نام کاربری قدیمیِ بدون تغییر هنوز پذیرفته می‌شود
        { $raw = trim((string)($in['username'] ?? '')); $mob = user_mobile($raw); $old = null;
          if (!empty($in['id'])) { $st = $pdo->prepare("SELECT username FROM users WHERE id=?"); $st->execute([(int)$in['id']]); $old = $st->fetchColumn(); }
          if ($mob) $in['username'] = $mob; elseif ($old === null || $raw !== $old) fail('شمارهٔ موبایل درست نیست (مثلاً 09121234567)');
          $st = $pdo->prepare("SELECT COUNT(*) FROM users WHERE username=? AND id<>?"); $st->execute([$in['username'], (int)($in['id'] ?? 0)]);
          if ((int)$st->fetchColumn()) fail('این شمارهٔ موبایل برای کاربر دیگری ثبت شده است'); }
        users_guard_admin_target($pdo, $in['id'] ?? null, $in['roleId'] ?? null);
        $department = $in['department'] ?? null;
        $level = $in['level'] ?? 'staff';
        if (!empty($in['id'])) {
            // edit
            if (!empty($in['password'])) {
                $stmt = $pdo->prepare("UPDATE users SET full_name=?, username=?, role_id=?, password_hash=?, department=?, level=? WHERE id=?");
                $stmt->execute([$in['fullName'], $in['username'], $in['roleId'], password_hash($in['password'], PASSWORD_DEFAULT), $department, $level, $in['id']]);
                remember_clear($pdo, (int)$in['id']);
            } else {
                $stmt = $pdo->prepare("UPDATE users SET full_name=?, username=?, role_id=?, department=?, level=? WHERE id=?");
                $stmt->execute([$in['fullName'], $in['username'], $in['roleId'], $department, $level, $in['id']]);
            }
        } else {
            // create
            $stmt = $pdo->prepare("INSERT INTO users (full_name, username, password_hash, role_id, active, department, level) VALUES (?,?,?,?,1,?,?)");
            $stmt->execute([$in['fullName'], $in['username'], password_hash($in['password'], PASSWORD_DEFAULT), $in['roleId'], $department, $level]);
        }
        reply(['ok' => true]);
    }

    case 'users_toggle_active': {
        need($pdo, 'user.status');
        $in = input();
        users_guard_admin_target($pdo, $in['id'] ?? null, null);
        $stmt = $pdo->prepare("UPDATE users SET active = NOT active WHERE id=?");
        $stmt->execute([$in['id']]);
        remember_clear($pdo, (int)$in['id']);
        reply(['ok' => true]);
    }

    case 'users_delete': {
        need($pdo, 'user.delete');
        $in = input();
        users_guard_admin_target($pdo, $in['id'] ?? null, null);
        $checks = [
            "SELECT COUNT(*) c FROM customers WHERE owner_user_id=?",
            "SELECT COUNT(*) c FROM activities WHERE owner_user_id=?",
            "SELECT COUNT(*) c FROM meeting_actions WHERE owner_user_id=? OR observer_user_id=?",
        ];
        foreach ($checks as $i => $sql) {
            $stmt = $pdo->prepare($sql);
            $stmt->execute($i === 2 ? [$in['id'], $in['id']] : [$in['id']]);
            if ($stmt->fetch()['c'] > 0) fail('این کاربر در رکوردهای دیگری استفاده شده و قابل حذف نیست', 409);
        }
        $stmt = $pdo->prepare("DELETE FROM users WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- ROLES & PERMISSIONS (admin only) ----------
    case 'permissions_registry': {
        // the central permission list (migration 0004); empty before it is applied, so the app falls back to its built-in list
        require_login();
        // ساختار تازه (0043): فقط بخش‌ها و فعالیت‌ها (scheme=2)؛ پیش از آن، فهرست قدیمی
        try { reply($pdo->query("SELECT perm_key, label, grp, grp_order, sort_order, parent_key, default_mode, scheme, note FROM app_permissions WHERE active=1 AND scheme=2 ORDER BY grp_order, sort_order")->fetchAll()); }
        catch (PDOException $e) {
            // before migration 0005 (no «active» column)
            try { reply($pdo->query("SELECT perm_key, label, grp, grp_order, sort_order, parent_key, default_mode FROM app_permissions ORDER BY grp_order, sort_order")->fetchAll()); }
            catch (PDOException $e2) { reply([]); }
        }
    }
    case 'roles_list': {
        require_login();
        $roles = $pdo->query("SELECT * FROM roles")->fetchAll();
        $perms = $pdo->query("SELECT * FROM role_permissions")->fetchAll();
        foreach ($roles as &$r) {
            $r['permissions'] = [];
            foreach ($perms as $p) {
                if ((string)$p['role_id'] === (string)$r['id']) $r['permissions'][$p['page_id']] = (bool)$p['allowed'];
            }
        }
        reply($roles);
    }

    case 'roles_save': {
        $in = input();
        need($pdo, !empty($in['id']) ? 'role.edit' : 'role.create');
        if (($in['id'] ?? '') === 'admin' && !is_admin_session()) fail('نقش «مدیر سیستم» را فقط خود مدیر سیستم تغییر می‌دهد', 403);
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE roles SET name=? WHERE id=?");
            $stmt->execute([$in['name'], $in['id']]);
        } else {
            $id = preg_replace('/[^a-z0-9_]/', '', strtolower(str_replace(' ', '_', $in['name']))) . '_' . substr(uniqid(), -4);
            $stmt = $pdo->prepare("INSERT INTO roles (id, name) VALUES (?, ?)");
            $stmt->execute([$id, $in['name']]);
            reply(['ok' => true, 'id' => $id]);
        }
        reply(['ok' => true]);
    }

    case 'roles_delete': {
        need($pdo, 'role.delete');
        $in = input();
        if (($in['id'] ?? '') === 'admin') fail('نقش «مدیر سیستم» حذف نمی‌شود', 403);
        $stmt = $pdo->prepare("SELECT COUNT(*) c FROM users WHERE role_id=?");
        $stmt->execute([$in['id']]);
        if ($stmt->fetch()['c'] > 0) fail('این نقش به یک یا چند کاربر اختصاص دارد', 409);
        $stmt = $pdo->prepare("DELETE FROM roles WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    case 'audit_log_list': {
        need($pdo, 'audit.view');
        $where = [];
        $params = [];
        if (!empty($_GET['userId'])) { $where[] = 'l.user_id=?'; $params[] = $_GET['userId']; }
        if (!empty($_GET['from'])) { $where[] = 'l.created_at >= ?'; $params[] = $_GET['from'] . ' 00:00:00'; }
        if (!empty($_GET['to'])) { $where[] = 'l.created_at <= ?'; $params[] = $_GET['to'] . ' 23:59:59'; }
        $sql = "SELECT l.*, u.full_name AS user_name, (SELECT p.snapshot FROM activity_audit_log p WHERE p.record_id IS NOT NULL AND p.entity=l.entity AND p.record_id=l.record_id AND p.id<l.id ORDER BY p.id DESC LIMIT 1) AS prev_snapshot FROM activity_audit_log l LEFT JOIN users u ON u.id=l.user_id";
        if ($where) $sql .= ' WHERE ' . implode(' AND ', $where);
        $sql .= ' ORDER BY l.id DESC LIMIT 500';
        try { $stmt = $pdo->prepare($sql); $stmt->execute($params); }
        catch (PDOException $e) {   // before 0019 (no record_id / snapshot): plain list
            $stmt = $pdo->prepare(str_replace(', (SELECT p.snapshot FROM activity_audit_log p WHERE p.record_id IS NOT NULL AND p.entity=l.entity AND p.record_id=l.record_id AND p.id<l.id ORDER BY p.id DESC LIMIT 1) AS prev_snapshot', '', $sql)); $stmt->execute($params);
        }
        $rows = $stmt->fetchAll();
        // snapshot سنگین (فاکتور بزرگ) در فهرست نمی‌آید؛ تاریخچهٔ همان رکورد کامل است
        foreach ($rows as &$r) { if (strlen((string)($r['snapshot'] ?? '')) > 20000 || strlen((string)($r['prev_snapshot'] ?? '')) > 20000) { $r['snapshot'] = null; $r['prev_snapshot'] = null; } }
        unset($r);
        reply($rows);
    }

    // تیک‌های دسترسی یک نقش (یکی یا چند تا با هم، در یک تراکنش). کسی که «تنظیم دسترسی‌ها» دارد ولی مدیر سیستم نیست:
    // نقش مدیر سیستم و نقش خودش را تغییر نمی‌دهد و دسترسی‌ای را که خودش ندارد به نقش دیگری نمی‌دهد (جلوی بالا بردن دسترسی)
    case 'permission_toggle':
    case 'permissions_save': {
        need($pdo, 'role.permissions');
        $in = input();
        $roleId = (string)($in['roleId'] ?? '');
        $perms = $action === 'permission_toggle' ? [(string)($in['pageId'] ?? '') => !empty($in['allowed'])] : (array)($in['perms'] ?? []);
        $st = $pdo->prepare("SELECT COUNT(*) FROM roles WHERE id=?"); $st->execute([$roleId]);
        if (!(int)$st->fetchColumn()) fail('نقش یافت نشد', 404);
        if (!is_admin_session()) {
            if ($roleId === 'admin') fail('دسترسی‌های نقش «مدیر سیستم» را فقط خود مدیر سیستم تغییر می‌دهد', 403);
            if ($roleId === ($_SESSION['role_id'] ?? '')) fail('دسترسی‌های نقش خودتان را نمی‌توانید تغییر دهید', 403);
            $mine = user_permissions($pdo, $_SESSION['role_id'] ?? '');
            foreach ($perms as $k => $v) {
                if ($v && $k !== '' && $k[0] !== '@' && !in_array($k, $mine, true)) fail('دسترسی‌ای را که خودتان ندارید نمی‌توانید به نقش دیگری بدهید', 403);
            }
        }
        $ins = $pdo->prepare("INSERT INTO role_permissions (role_id, page_id, allowed) VALUES (?,?,?) ON DUPLICATE KEY UPDATE allowed=VALUES(allowed)");
        $pdo->beginTransaction();
        foreach ($perms as $k => $v) {
            $k = (string)$k;
            if ($k === '' || mb_strlen($k) > 30) { $pdo->rollBack(); fail('کلید دسترسی نامعتبر است', 400); }
            $ins->execute([$roleId, $k, $v ? 1 : 0]);
        }
        $pdo->commit();
        reply(['ok' => true]);
    }
}
