<?php
// Dentik — API (single entry point)
// All requests go to api.php?action=... — see the action list at the bottom of this file.

session_start();
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/config.php';

// ارقام فارسی/عربی → انگلیسی
function fa2en($s) {
    return strtr((string)$s, ['۰'=>'0','۱'=>'1','۲'=>'2','۳'=>'3','۴'=>'4','۵'=>'5','۶'=>'6','۷'=>'7','۸'=>'8','۹'=>'9',
        '٠'=>'0','١'=>'1','٢'=>'2','٣'=>'3','٤'=>'4','٥'=>'5','٦'=>'6','٧'=>'7','٨'=>'8','٩'=>'9']);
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
        'fin_txn' => 'سند دریافت/پرداخت', 'fin_account' => 'حساب نقد و بانک', 'fin_category' => 'سرفصل مالی', 'fin_budget' => 'بودجه', 'fin_settings' => 'تنظیمات مالی', 'inv_purchase' => 'فاکتور خرید', 'inv_adjust' => 'اصلاح موجودی',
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
function log_audit($pdo, $userId, $action, $label) {
    if (!$userId || !$label) return;
    try {
        $in = input();
        $entityLabel = $in['title'] ?? $in['name'] ?? $in['fullName'] ?? $in['label'] ?? null;
        if (is_string($entityLabel)) $entityLabel = mb_substr($entityLabel, 0, 250);
        $stmt = $pdo->prepare("INSERT INTO activity_audit_log (user_id, action, label, entity_label) VALUES (?,?,?,?)");
        $stmt->execute([$userId, $action, $label, $entityLabel]);
    } catch (Exception $e) { /* never let audit logging break the real request */ }
}
function reply($data, $code = 200) {
    global $pdo, $action, $AUDIT_USER_ID;
    if ($code < 400 && isset($pdo) && isset($action)) {
        $label = humanize_audit_action($action);
        if ($label) log_audit($pdo, $AUDIT_USER_ID ?? null, $action, $label);
    }
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
function fail($message, $code = 400) { reply(['error' => $message], $code); }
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
    return array_column($stmt->fetchAll(), 'page_id');
}
function has_cap($pdo, $key) {
    if (($_SESSION['role_id'] ?? null) === 'admin') return true;
    $stmt = $pdo->prepare("SELECT allowed FROM role_permissions WHERE role_id=? AND page_id=?");
    $stmt->execute([$_SESSION['role_id'] ?? '', $key]);
    $row = $stmt->fetch();
    return $row && (int)$row['allowed'] === 1;
}
// Fine-grained capability check (keys are the "page__cap" ids from the permissions page); any one of $keys is enough.
function require_cap($pdo, $keys) {
    require_login();
    foreach ((array)$keys as $k) if (has_cap($pdo, $k)) return;
    fail('دسترسی این کار را ندارید', 403);
}
// customers.person_type / referrer_id (add_opportunities.sql) — only touched when the column exists and the client sends it.
function save_person_extras($pdo, $id, $in) {
    try {
        if (array_key_exists('personType', $in) && $pdo->query("SHOW COLUMNS FROM customers LIKE 'person_type'")->fetch())
            $pdo->prepare("UPDATE customers SET person_type=? WHERE id=?")->execute([$in['personType'] === 'supplier' ? 'supplier' : null, $id]);
        if (array_key_exists('referrerId', $in) && $pdo->query("SHOW COLUMNS FROM customers LIKE 'referrer_id'")->fetch())
            $pdo->prepare("UPDATE customers SET referrer_id=? WHERE id=?")->execute([!empty($in['referrerId']) && (int)$in['referrerId'] !== (int)$id ? (int)$in['referrerId'] : null, $id]);
    } catch (PDOException $e) {}
}
// activities.checklist_id is optional (needs processes_four_entities.sql); only touched when the client sends it.
function save_activity_checklist($pdo, $id, $in) {
    if (array_key_exists('checklistId', $in)) {
        try { $pdo->prepare("UPDATE activities SET checklist_id=? WHERE id=?")->execute([!empty($in['checklistId']) ? (int)$in['checklistId'] : null, $id]); }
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
// products.is_stock (add_purchases_inventory.sql): کالای انباری یا خدمت
function save_product_stock_flag($pdo, $id, $in) {
    if (!array_key_exists('isStock', $in)) return;
    try { $pdo->prepare("UPDATE products SET is_stock=? WHERE id=?")->execute([!empty($in['isStock']) ? 1 : 0, $id]); } catch (PDOException $e) {}
}
function fin_all_units($pdo) { return has_cap($pdo, 'finance__allunits'); }
function fin_account_ok($pdo, $accountId) {
    $st = $pdo->prepare("SELECT unit_id FROM fin_accounts WHERE id=?");
    $st->execute([(int)$accountId]);
    $row = $st->fetch();
    if (!$row) return false;
    return fin_all_units($pdo) || ((int)$row['unit_id'] === fin_my_unit($pdo) && fin_my_unit($pdo) > 0);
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
function fin_budget_spent($pdo, $cat, $unitId, $year, $uptoKey, $txnId, $purchaseId) {
    $st = $pdo->prepare("SELECT COALESCE(SUM(amount),0) FROM fin_transactions WHERE kind='payment' AND category_id=? AND unit_id=? AND year=? AND date_key<=? AND id<>?");
    $st->execute([$cat['id'], (int)$unitId, $year, $uptoKey, (int)$txnId]);
    $spent = (int)$st->fetchColumn();
    try {
        $cond = $cat['sys'] === 'stock' ? "i.kind='stock'" : "i.kind='expense' AND i.category_id=" . (int)$cat['id'];
        $st = $pdo->prepare("SELECT COALESCE(SUM(i.qty*i.unit_cost - i.discount),0) FROM fin_purchase_items i JOIN fin_purchases p ON p.id=i.purchase_id WHERE $cond AND p.unit_id=? AND p.year=? AND p.date_key<=? AND p.id<>?");
        $st->execute([(int)$unitId, $year, $uptoKey, (int)$purchaseId]);
        $spent += (int)round($st->fetchColumn());
    } catch (PDOException $e) {}
    return $spent;
}
function fin_budget_guard($pdo, $catId, $unitId, $year, $dk, $amount, $id, $purchaseId = 0) {
    if (!$catId || has_cap($pdo, 'finance__overbudget')) return;
    $st = $pdo->prepare("SELECT id, ctrl, type, name, sys FROM fin_categories WHERE id=?");
    $st->execute([$catId]);
    $cat = $st->fetch();
    if (!$cat || (int)$cat['ctrl'] !== 1 || !in_array($cat['type'], ['expense', 'purchase'], true)) return;
    $st = $pdo->prepare("SELECT COUNT(*) FROM fin_budgets WHERE year=? AND category_id=? AND unit_id=?");
    $st->execute([$year, $catId, (int)$unitId]);
    if (!(int)$st->fetchColumn()) return;
    $m = intdiv($dk % 10000, 100);
    $st = $pdo->prepare("SELECT COALESCE(SUM(amount),0) FROM fin_budgets WHERE year=? AND category_id=? AND unit_id=? AND month<=?");
    $st->execute([$year, $catId, (int)$unitId, $m]);
    $budget = (int)$st->fetchColumn();
    $spent = fin_budget_spent($pdo, $cat, $unitId, $year, (int)$year * 10000 + $m * 100 + 99, $id, $purchaseId);
    if ($spent + $amount > $budget) fail('این مبلغ از بودجهٔ «' . $cat['name'] . '» بیشتر است — مانده: ' . number_format(max(0, $budget - $spent)) . ' تومان');
}

$pdo = get_db();
$action = $_GET['action'] ?? '';
$AUDIT_USER_ID = $_SESSION['user_id'] ?? null;

switch ($action) {

    // ---------- AUTH ----------
    case 'login': {
        $in = input();
        $username = trim($in['username'] ?? '');
        $password = $in['password'] ?? '';
        $stmt = $pdo->prepare("SELECT * FROM users WHERE username=? AND active=1");
        $stmt->execute([$username]);
        $user = $stmt->fetch();
        if (!$user || !password_verify($password, $user['password_hash'])) {
            fail('نام کاربری یا رمز عبور اشتباه است', 401);
        }
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['role_id'] = $user['role_id'];
        $AUDIT_USER_ID = $user['id'];
        reply([
            'id' => $user['id'], 'fullName' => $user['full_name'], 'username' => $user['username'],
            'roleId' => $user['role_id'], 'permissions' => user_permissions($pdo, $user['role_id']),
            'department' => $user['department'] ?? null,
        ]);
    }

    case 'logout':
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
        ]);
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

    // ---------- CHANNEL DATA (funnel entry + reports) ----------
    case 'channel_data_get': {
        require_login();
        $year = (int)($_GET['year'] ?? 0);
        if ($year) {
            $stmt = $pdo->prepare("SELECT * FROM channel_data WHERE year=?");
            $stmt->execute([$year]);
        } else {
            $stmt = $pdo->query("SELECT * FROM channel_data");
        }
        reply($stmt->fetchAll());
    }

    case 'channel_data_save': {
        require_login();
        $rows = input(); // array of {channel, year, month, ad_spend, visitors, leads, sales_count, sales_amount}
        $stmt = $pdo->prepare("
            INSERT INTO channel_data (channel, year, month, ad_spend, visitors, leads, sales_count, sales_amount)
            VALUES (:channel, :year, :month, :ad_spend, :visitors, :leads, :sales_count, :sales_amount)
            ON DUPLICATE KEY UPDATE
              ad_spend=VALUES(ad_spend), visitors=VALUES(visitors), leads=VALUES(leads),
              sales_count=VALUES(sales_count), sales_amount=VALUES(sales_amount)
        ");
        $pdo->beginTransaction();
        foreach ($rows as $r) {
            $stmt->execute([
                'channel' => $r['channel'], 'year' => (int)$r['year'], 'month' => (int)$r['month'],
                'ad_spend' => (int)($r['ad_spend'] ?? 0),
                'visitors' => (int)($r['visitors'] ?? 0), 'leads' => (int)($r['leads'] ?? 0),
                'sales_count' => (int)($r['sales_count'] ?? 0), 'sales_amount' => (int)($r['sales_amount'] ?? 0),
            ]);
        }
        $pdo->commit();
        reply(['ok' => true, 'saved' => count($rows)]);
    }

    // ---------- USERS (admin only) ----------
    case 'users_list': {
        require_login();
        reply($pdo->query("SELECT id, full_name, username, role_id, active, department, level FROM users")->fetchAll());
    }

    case 'users_save': {
        require_role('admin');
        $in = input();
        $department = $in['department'] ?? null;
        $level = $in['level'] ?? 'staff';
        if (!empty($in['id'])) {
            // edit
            if (!empty($in['password'])) {
                $stmt = $pdo->prepare("UPDATE users SET full_name=?, username=?, role_id=?, password_hash=?, department=?, level=? WHERE id=?");
                $stmt->execute([$in['fullName'], $in['username'], $in['roleId'], password_hash($in['password'], PASSWORD_DEFAULT), $department, $level, $in['id']]);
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
        require_role('admin');
        $in = input();
        $stmt = $pdo->prepare("UPDATE users SET active = NOT active WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    case 'users_delete': {
        require_role('admin');
        $in = input();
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
        require_role('admin');
        $in = input();
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE roles SET name=? WHERE id=?");
            $stmt->execute([$in['name'], $in['id']]);
        } else {
            $id = preg_replace('/[^a-z0-9_]/', '', strtolower(str_replace(' ', '_', $in['name']))) . '_' . substr(uniqid(), -4);
            $stmt = $pdo->prepare("INSERT INTO roles (id, name) VALUES (?, ?)");
            $stmt->execute([$id, $in['name']]);
        }
        reply(['ok' => true]);
    }

    case 'roles_delete': {
        require_role('admin');
        $in = input();
        $stmt = $pdo->prepare("SELECT COUNT(*) c FROM users WHERE role_id=?");
        $stmt->execute([$in['id']]);
        if ($stmt->fetch()['c'] > 0) fail('این نقش به یک یا چند کاربر اختصاص دارد', 409);
        $stmt = $pdo->prepare("DELETE FROM roles WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    case 'audit_log_list': {
        require_role('admin');
        $where = [];
        $params = [];
        if (!empty($_GET['userId'])) { $where[] = 'l.user_id=?'; $params[] = $_GET['userId']; }
        if (!empty($_GET['from'])) { $where[] = 'l.created_at >= ?'; $params[] = $_GET['from'] . ' 00:00:00'; }
        if (!empty($_GET['to'])) { $where[] = 'l.created_at <= ?'; $params[] = $_GET['to'] . ' 23:59:59'; }
        $sql = "SELECT l.*, u.full_name AS user_name FROM activity_audit_log l LEFT JOIN users u ON u.id=l.user_id";
        if ($where) $sql .= ' WHERE ' . implode(' AND ', $where);
        $sql .= ' ORDER BY l.id DESC LIMIT 500';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        reply($stmt->fetchAll());
    }

    case 'permission_toggle': {
        require_role('admin');
        $in = input(); // {roleId, pageId, allowed}
        $stmt = $pdo->prepare("
            INSERT INTO role_permissions (role_id, page_id, allowed) VALUES (?,?,?)
            ON DUPLICATE KEY UPDATE allowed=VALUES(allowed)
        ");
        $stmt->execute([$in['roleId'], $in['pageId'], $in['allowed'] ? 1 : 0]);
        reply(['ok' => true]);
    }

    // ---------- ACTIVITIES (definition, reports, logs) ----------
    case 'activities_list': {
        require_login();
        reply($pdo->query("SELECT * FROM activities ORDER BY department, title")->fetchAll());
    }

    case 'activities_save': {
        require_login();
        $in = input();
        if (!empty($in['id'])) require_cap($pdo, ['activities__edit', 'activities__protocol']); else require_cap($pdo, !empty($in['parentId']) ? 'activities__addstep' : 'activities__add');
        $parentId = !empty($in['parentId']) ? (int)$in['parentId'] : null;
        $stepOrder = isset($in['stepOrder']) && $in['stepOrder'] !== '' ? (int)$in['stepOrder'] : null;
        $protocolId = !empty($in['protocolId']) ? (int)$in['protocolId'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("
                UPDATE activities SET parent_id=?, type=?, run_mode=?, exec_mode=?, department=?, title=?, purpose=?, protocol=?, protocol_id=?, schedule_type=?, sch_year=?, sch_month=?, sch_day=?, weekday=?, month_day=?, time_from=?, time_to=?, process_start_condition=?, step_order=?,
                    owner_role_id=?, kpi=?, active=?, checklist=?, form_fields=? WHERE id=?
            ");
            $stmt->execute([
                $parentId, $in['type'] ?? null, $in['runMode'] ?: 'staged', $in['execMode'] ?: 'parallel', $in['department'], $in['title'], $in['purpose'] ?? '', $in['protocol'] ?? '', $protocolId, $in['scheduleType'] ?? null,
                $in['schYear'] ?: null, $in['schMonth'] ?: null, $in['schDay'] ?: null, $in['weekday'] ?: null, $in['monthDay'] ?: null,
                $in['timeFrom'] ?: null, $in['timeTo'] ?: null, $in['processStartCondition'] ?? null, $stepOrder,
                $in['ownerRoleId'] ?? null, $in['kpi'] ?? '', !empty($in['active']) ? 1 : 0, $in['checklist'] ?? null, $in['formFields'] ?? null, $in['id'],
            ]);
            save_activity_checklist($pdo, (int)$in['id'], $in);
            reply(['ok' => true, 'id' => (int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("
                INSERT INTO activities (parent_id, type, run_mode, exec_mode, department, title, purpose, protocol, protocol_id, schedule_type, sch_year, sch_month, sch_day, weekday, month_day, time_from, time_to, process_start_condition, step_order, owner_role_id, kpi, active, checklist, form_fields)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            ");
            $stmt->execute([
                $parentId, $in['type'] ?? null, $in['runMode'] ?: 'staged', $in['execMode'] ?: 'parallel', $in['department'], $in['title'], $in['purpose'] ?? '', $in['protocol'] ?? '', $protocolId, $in['scheduleType'] ?? null,
                $in['schYear'] ?: null, $in['schMonth'] ?: null, $in['schDay'] ?: null, $in['weekday'] ?: null, $in['monthDay'] ?: null,
                $in['timeFrom'] ?: null, $in['timeTo'] ?: null, $in['processStartCondition'] ?? null, $stepOrder,
                $in['ownerRoleId'] ?? null, $in['kpi'] ?? '', !empty($in['active']) ? 1 : 0, $in['checklist'] ?? null, $in['formFields'] ?? null,
            ]);
            $newId = (int)$pdo->lastInsertId();
            save_activity_checklist($pdo, $newId, $in);
            reply(['ok' => true, 'id' => $newId]);
        }
    }

    case 'activities_delete': {
        require_login();
        $in = input();
        require_cap($pdo, 'activities__delete');
        $chk = $pdo->prepare("SELECT COUNT(*) c FROM activity_logs WHERE activity_id=? AND result LIKE '%\"status\":\"in_progress\"%'");
        $chk->execute([$in['id']]);
        if ($chk->fetch()['c'] > 0) fail('این فرایند در حال اجراست و قابل حذف نیست — ابتدا اجرای آن را لغو کنید', 409);
        $stmt = $pdo->prepare("DELETE FROM activities WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    case 'protocols_list': {
        require_login();
        reply($pdo->query("SELECT * FROM protocols ORDER BY title")->fetchAll());
    }

    case 'protocols_save': {
        require_login();
        $in = input();
        require_cap($pdo, 'activities__protocol');
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE protocols SET title=?, body=? WHERE id=?");
            $stmt->execute([$in['title'], $in['body'] ?? '', $in['id']]);
            $savedId = (int)$in['id'];
        } else {
            $stmt = $pdo->prepare("INSERT INTO protocols (title, body) VALUES (?,?)");
            $stmt->execute([$in['title'], $in['body'] ?? '']);
            $savedId = (int)$pdo->lastInsertId();
        }
        // form_key is optional (needs add_form_key_to_protocols.sql); only touched when the client sends it.
        if (array_key_exists('formKey', $in)) {
            $formKey = trim((string)($in['formKey'] ?? ''));
            try {
                $pdo->prepare("UPDATE protocols SET form_key=? WHERE id=?")->execute([$formKey !== '' ? mb_substr($formKey, 0, 60) : null, $savedId]);
            } catch (Exception $e) {
                fail('ستون form_key در جدول protocols وجود ندارد — مایگریشن add_form_key_to_protocols.sql را اجرا کنید', 500);
            }
        }
        reply(['ok' => true, 'id' => $savedId]);
    }

    case 'protocols_set_form': {
        require_login();
        $in = input();
        require_cap($pdo, 'activities__protocol');
        $formKey = trim((string)($in['formKey'] ?? ''));
        try {
            $pdo->prepare("UPDATE protocols SET form_key=? WHERE id=?")->execute([$formKey !== '' ? mb_substr($formKey, 0, 60) : null, (int)($in['id'] ?? 0)]);
        } catch (Exception $e) {
            fail('ستون form_key در جدول protocols وجود ندارد — مایگریشن add_form_key_to_protocols.sql را اجرا کنید', 500);
        }
        reply(['ok' => true]);
    }

    case 'protocols_delete': {
        require_login();
        $in = input();
        require_cap($pdo, 'activities__protocol');
        $chk = $pdo->prepare("SELECT COUNT(*) c FROM activities WHERE protocol_id=?");
        $chk->execute([$in['id']]);
        if ($chk->fetch()['c'] > 0) fail('این پروتکل روی یک یا چند فعالیت استفاده شده است — ابتدا آن‌ها را جدا کنید', 409);
        try {
            $chk = $pdo->prepare("SELECT COUNT(*) c FROM form_links WHERE protocol_id=?");
            $chk->execute([$in['id']]);
            if ($chk->fetch()['c'] > 0) fail('این پروتکل روی یک یا چند فرم استفاده شده است — ابتدا آن‌ها را جدا کنید', 409);
        } catch (PDOException $e) {}
        $stmt = $pdo->prepare("DELETE FROM protocols WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- TABLE SETTINGS (تنظیمات جدول‌ها — needs add_table_settings.sql) ----------
    case 'table_settings_list': {
        require_login();
        try { reply($pdo->query("SELECT * FROM table_settings")->fetchAll()); }
        catch (PDOException $e) { reply([]); }
    }

    case 'menu_settings_save': {
        require_cap($pdo, 'menuSettings');
        $in = input();
        $cfg = is_array($in['config'] ?? null) ? $in['config'] : [];
        $clean = ['items' => [], 'tabs' => new stdClass()];
        foreach ((array)($cfg['items'] ?? []) as $it) {
            $id = mb_substr((string)($it['id'] ?? ''), 0, 60);
            if (!preg_match('/^[pf]:[A-Za-z0-9_]+$/', $id)) continue;
            $row = ['id' => $id];
            if (!empty($it['label'])) $row['label'] = mb_substr((string)$it['label'], 0, 60);
            if (!empty($it['hidden'])) $row['hidden'] = true;
            $clean['items'][] = $row;
        }
        $tabs = [];
        foreach ((array)($cfg['tabs'] ?? []) as $setter => $list) {
            if (!preg_match('/^set[A-Za-z]+$/', (string)$setter)) continue;
            $tabs[$setter] = [];
            foreach ((array)$list as $t) {
                $tid = (string)($t['id'] ?? '');
                if (!preg_match('/^[A-Za-z0-9_]+$/', $tid)) continue;
                $row = ['id' => $tid];
                if (!empty($t['label'])) $row['label'] = mb_substr((string)$t['label'], 0, 60);
                if (!empty($t['hidden'])) $row['hidden'] = true;
                $tabs[$setter][] = $row;
            }
        }
        if ($tabs) $clean['tabs'] = $tabs;
        try { $pdo->prepare("INSERT INTO table_settings (table_key, config) VALUES (?,?) ON DUPLICATE KEY UPDATE config=VALUES(config)")->execute(['menu:main', json_encode($clean, JSON_UNESCAPED_UNICODE)]); }
        catch (PDOException $e) { fail('جدول table_settings ساخته نشده — add_table_settings.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }

    case 'invoice_template_save': {
        require_cap($pdo, 'sales__invoicetpl');
        $in = input();
        $html = (string)($in['html'] ?? '');
        if (strlen($html) > 200000) fail('قالب خیلی بزرگ است');
        // اسکریپت و رویدادهای on* از قالب حذف می‌شوند
        $html = preg_replace('#<script\b[^>]*>.*?</script>#is', '', $html);
        $html = preg_replace('#\son[a-z]+\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)#i', '', $html);
        try { $pdo->prepare("INSERT INTO table_settings (table_key, config) VALUES (?,?) ON DUPLICATE KEY UPDATE config=VALUES(config)")->execute(['tpl:saleInvoice', json_encode(['html' => $html], JSON_UNESCAPED_UNICODE)]); }
        catch (PDOException $e) { fail('جدول table_settings ساخته نشده — add_table_settings.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }

    case 'table_settings_save': {
        require_login();
        $in = input();
        require_cap($pdo, 'tablesSettings');
        $key = mb_substr(trim((string)($in['key'] ?? '')), 0, 60);
        if ($key === '') fail('کلید جدول لازم است');
        $config = json_encode(is_array($in['config'] ?? null) ? $in['config'] : new stdClass(), JSON_UNESCAPED_UNICODE);
        $pdo->prepare("INSERT INTO table_settings (table_key, config) VALUES (?,?) ON DUPLICATE KEY UPDATE config=VALUES(config)")->execute([$key, $config]);
        reply(['ok' => true]);
    }

    // Print settings (which fields/columns a form or table prints) — shared by all users, stored per form/table.
    case 'print_settings_save': {
        require_login();
        $in = input();
        $key = mb_substr(trim((string)($in['key'] ?? '')), 0, 60);
        if (strpos($key, 'print:') !== 0) fail('کلید نامعتبر است');
        $hidden = array_values(array_map('strval', (array)(($in['config'] ?? [])['hidden'] ?? [])));
        $config = json_encode(['hidden' => $hidden], JSON_UNESCAPED_UNICODE);
        try {
            $pdo->prepare("INSERT INTO table_settings (table_key, config) VALUES (?,?) ON DUPLICATE KEY UPDATE config=VALUES(config)")->execute([$key, $config]);
        } catch (PDOException $e) { fail('جدول table_settings وجود ندارد — مایگریشن add_table_settings.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }

    // ---------- CHECKLISTS (بانک چک‌لیست‌ها — needs processes_four_entities.sql) ----------
    case 'checklists_list': {
        require_login();
        try { reply($pdo->query("SELECT * FROM checklists ORDER BY title")->fetchAll()); }
        catch (PDOException $e) { reply([]); }
    }

    case 'checklists_save': {
        require_login();
        $in = input();
        require_cap($pdo, 'activities__protocol');
        $items = is_array($in['items'] ?? null) ? json_encode(array_values($in['items']), JSON_UNESCAPED_UNICODE) : '[]';
        if (!empty($in['id'])) {
            $pdo->prepare("UPDATE checklists SET title=?, items=? WHERE id=?")->execute([$in['title'], $items, (int)$in['id']]);
            $savedId = (int)$in['id'];
        } else {
            $pdo->prepare("INSERT INTO checklists (title, items) VALUES (?,?)")->execute([$in['title'], $items]);
            $savedId = (int)$pdo->lastInsertId();
        }
        reply(['ok' => true, 'id' => $savedId]);
    }

    case 'checklists_delete': {
        require_login();
        $in = input();
        require_cap($pdo, 'activities__protocol');
        $chk = $pdo->prepare("SELECT (SELECT COUNT(*) FROM activities WHERE checklist_id=?) + (SELECT COUNT(*) FROM form_links WHERE checklist_id=?) c");
        $chk->execute([$in['id'], $in['id']]);
        if ($chk->fetch()['c'] > 0) fail('این چک‌لیست روی یک یا چند فعالیت یا فرم استفاده شده است — ابتدا آن‌ها را جدا کنید', 409);
        $pdo->prepare("DELETE FROM checklists WHERE id=?")->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- CUSTOM FORMS (فرم‌های ساخته‌شده در تب فرم‌ها — needs add_custom_forms.sql) ----------
    case 'custom_forms_list': {
        require_login();
        try { reply($pdo->query("SELECT * FROM custom_forms ORDER BY title")->fetchAll()); }
        catch (PDOException $e) { reply([]); }
    }

    case 'custom_forms_save': {
        require_login();
        $in = input();
        require_cap($pdo, ['activityForms', 'activities__edit']);
        $fields = json_encode(array_values(is_array($in['fields'] ?? null) ? $in['fields'] : []), JSON_UNESCAPED_UNICODE);
        if (!empty($in['id'])) {
            $pdo->prepare("UPDATE custom_forms SET title=?, fields=? WHERE id=?")->execute([$in['title'], $fields, (int)$in['id']]);
            $savedId = (int)$in['id'];
        } else {
            $pdo->prepare("INSERT INTO custom_forms (title, fields) VALUES (?,?)")->execute([$in['title'], $fields]);
            $savedId = (int)$pdo->lastInsertId();
        }
        reply(['ok' => true, 'id' => $savedId]);
    }

    case 'custom_forms_delete': {
        require_login();
        $in = input();
        require_cap($pdo, ['activityForms', 'activities__delete']);
        $pdo->prepare("DELETE FROM custom_forms WHERE id=?")->execute([(int)$in['id']]);
        try { $pdo->prepare("DELETE FROM form_links WHERE form_key=?")->execute(['cf:' . (int)$in['id']]); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }

    // ---------- APP FORM EXTRA FIELDS + VALUES (فیلدهای اضافهٔ فرم‌های نرم‌افزار) ----------
    case 'app_form_fields_list': {
        require_login();
        try { reply($pdo->query("SELECT * FROM app_form_fields")->fetchAll()); }
        catch (PDOException $e) { reply([]); }
    }
    case 'app_form_fields_save': {
        require_login();
        $in = input();
        require_cap($pdo, ['activityForms', 'activities__edit']);
        $key = mb_substr(trim((string)($in['formKey'] ?? '')), 0, 60);
        if ($key === '') fail('کلید فرم لازم است');
        $fields = json_encode(array_values(is_array($in['fields'] ?? null) ? $in['fields'] : []), JSON_UNESCAPED_UNICODE);
        $pdo->prepare("INSERT INTO app_form_fields (form_key, fields) VALUES (?,?) ON DUPLICATE KEY UPDATE fields=VALUES(fields)")->execute([$key, $fields]);
        reply(['ok' => true]);
    }
    case 'form_values_list': {
        require_login();
        $key = mb_substr(trim((string)($_GET['formKey'] ?? '')), 0, 60);
        try {
            $stmt = $pdo->prepare("SELECT record_id, data FROM form_values WHERE form_key=?");
            $stmt->execute([$key]);
            reply($stmt->fetchAll());
        } catch (PDOException $e) { reply([]); }
    }
    case 'form_values_save': {
        require_login();
        $in = input();
        $key = mb_substr(trim((string)($in['formKey'] ?? '')), 0, 60);
        $rid = mb_substr(trim((string)($in['recordId'] ?? '')), 0, 40);
        if ($key === '' || $rid === '') fail('کلید فرم و شناسهٔ رکورد لازم است');
        $data = json_encode(is_array($in['data'] ?? null) ? $in['data'] : new stdClass(), JSON_UNESCAPED_UNICODE);
        $pdo->prepare("INSERT INTO form_values (form_key, record_id, data) VALUES (?,?,?) ON DUPLICATE KEY UPDATE data=VALUES(data)")->execute([$key, $rid, $data]);
        reply(['ok' => true]);
    }

    // ---------- FORM LINKS: هر فرم نرم‌افزار ← یک پروتکل و یک چک‌لیست ----------
    case 'form_links_list': {
        require_login();
        try { reply($pdo->query("SELECT * FROM form_links")->fetchAll()); }
        catch (PDOException $e) { reply([]); }
    }

    case 'form_links_set': {
        require_login();
        $in = input();
        require_cap($pdo, 'activities__protocol');
        $key = mb_substr(trim((string)($in['formKey'] ?? '')), 0, 60);
        if ($key === '') fail('کلید فرم لازم است');
        $field = ($in['kind'] ?? '') === 'checklist' ? 'checklist_id' : 'protocol_id';
        $val = !empty($in['id']) ? (int)$in['id'] : null;
        $pdo->prepare("INSERT INTO form_links (form_key, $field) VALUES (?,?) ON DUPLICATE KEY UPDATE $field=VALUES($field)")->execute([$key, $val]);
        reply(['ok' => true]);
    }

    case 'activity_logs_list': {
        require_login();
        reply($pdo->query("SELECT * FROM activity_logs ORDER BY id")->fetchAll());
    }

    case 'activity_logs_save': {
        require_login();
        $in = input();
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE activity_logs SET activity_id=?, log_date=?, note=?, result=? WHERE id=?");
            $stmt->execute([$in['activityId'], $in['date'], $in['note'] ?? '', $in['result'] ?? '', $in['id']]);
            reply(['ok' => true, 'id' => (int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO activity_logs (activity_id, log_date, user_id, note, result) VALUES (?,?,?,?,?)");
            $stmt->execute([$in['activityId'], $in['date'], $_SESSION['user_id'], $in['note'] ?? '', $in['result'] ?? '']);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        }
    }

    case 'activity_logs_delete': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("DELETE FROM activity_logs WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- ADS (تبلیغات) ----------
    case 'ads_list': {
        require_login();
        reply($pdo->query("SELECT * FROM ads ORDER BY year DESC, id DESC")->fetchAll());
    }

    case 'ads_save': {
        require_login();
        $in = input();
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE ads SET year=?, month=?, day=?, channel=?, cost=?, type=?, output=?, note=? WHERE id=?");
            $stmt->execute([$in['year'], $in['month'], $in['day'], $in['channel'], (int)$in['cost'], $in['type'] ?? '', (int)($in['output'] ?? 0), $in['note'] ?? '', $in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO ads (year, month, day, channel, cost, type, output, note) VALUES (?,?,?,?,?,?,?,?)");
            $stmt->execute([$in['year'], $in['month'], $in['day'], $in['channel'], (int)$in['cost'], $in['type'] ?? '', (int)($in['output'] ?? 0), $in['note'] ?? '']);
        }
        reply(['ok' => true]);
    }

    case 'ads_delete': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("DELETE FROM ads WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- CUSTOMERS (مشتریان) ----------
    case 'customers_list': {
        require_login();
        reply($pdo->query("SELECT * FROM customers ORDER BY id DESC")->fetchAll());
    }

    case 'customers_save': {
        require_login();
        $in = input();
        require_cap($pdo, !empty($in['id']) ? 'persons__edit' : ['persons__add', 'sales__add']);
        $ownerId = !empty($in['ownerId']) ? (int)$in['ownerId'] : null;
        $channelId = !empty($in['channelId']) ? (int)$in['channelId'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("
                UPDATE customers SET name=?, phone=?, city=?, address=?, channel_id=?, birth_year=?, birth_month=?, birth_day=?,
                    acq_year=?, acq_month=?, acq_day=?, owner_user_id=?, occupation=?, national_id=?, note=?
                WHERE id=?
            ");
            $stmt->execute([
                $in['name'], $in['phone'] ?? '', $in['city'] ?? '', $in['address'] ?? '', $channelId, $in['birthYear'] ?: null, $in['birthMonth'] ?: null, $in['birthDay'] ?: null,
                $in['acqYear'], $in['acqMonth'], $in['acqDay'],
                $ownerId, $in['occupation'] ?? '', $in['nationalId'] ?? '', $in['note'] ?? '', $in['id'],
            ]);
            save_person_extras($pdo, (int)$in['id'], $in);
            reply(['ok' => true, 'id' => (int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("
                INSERT INTO customers (name, phone, city, address, channel_id, birth_year, birth_month, birth_day, acq_year, acq_month, acq_day, owner_user_id, occupation, national_id, note)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            ");
            $stmt->execute([
                $in['name'], $in['phone'] ?? '', $in['city'] ?? '', $in['address'] ?? '', $channelId, $in['birthYear'] ?: null, $in['birthMonth'] ?: null, $in['birthDay'] ?: null,
                $in['acqYear'], $in['acqMonth'], $in['acqDay'],
                $ownerId, $in['occupation'] ?? '', $in['nationalId'] ?? '', $in['note'] ?? '',
            ]);
            $newId = (int)$pdo->lastInsertId();
            save_person_extras($pdo, $newId, $in);
            reply(['ok' => true, 'id' => $newId]);
        }
    }

    case 'customers_delete': {
        require_login();
        $in = input();
        require_cap($pdo, 'persons__delete');
        $stmt = $pdo->prepare("DELETE FROM customers WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    case 'purchases_list': {
        require_login();
        reply($pdo->query("SELECT * FROM customer_purchases ORDER BY id DESC")->fetchAll());
    }

    case 'purchases_save': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("INSERT INTO customer_purchases (customer_id, amount, product, year, month, day) VALUES (?,?,?,?,?,?)");
        $stmt->execute([(int)$in['customerId'], (int)$in['amount'], $in['product'] ?? '', $in['year'], $in['month'], $in['day']]);
        reply(['ok' => true]);
    }

    case 'purchases_delete': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("DELETE FROM customer_purchases WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- PRODUCTS (لیست محصولات) ----------
    case 'products_list': {
        require_login();
        reply($pdo->query("SELECT * FROM products ORDER BY category, name")->fetchAll());
    }
    case 'products_save': {
        require_login();
        $in = input();
        require_cap($pdo, !empty($in['id']) ? 'products__edit' : ['products__add', 'sales__add']);
        $priceUsd = ($in['priceUsd'] ?? '') !== '' ? $in['priceUsd'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE products SET category=?, name=?, price=?, price_usd=? WHERE id=?");
            $stmt->execute([$in['category'], $in['name'], (int)$in['price'], $priceUsd, $in['id']]);
            save_product_stock_flag($pdo, (int)$in['id'], $in);
            reply(['ok' => true, 'id' => (int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO products (category, code, name, price, price_usd) VALUES (?,?,?,?,?)");
            $stmt->execute([$in['category'], $in['code'] ?? '', $in['name'], (int)$in['price'], $priceUsd]);
            $pid = (int)$pdo->lastInsertId();
            save_product_stock_flag($pdo, $pid, $in);
            reply(['ok' => true, 'id' => $pid]);
        }
    }
    case 'price_settings_get': {
        require_login();
        $row = $pdo->query("SELECT * FROM price_settings WHERE id=1")->fetch();
        reply($row ?: []);
    }
    case 'bulk_price_update': {
        require_login();
        $in = input(); // {rate, prices: [{id, price}], year, month, day}
        require_cap($pdo, 'products__edit');
        $stmt = $pdo->prepare("UPDATE products SET price=? WHERE id=?");
        foreach ($in['prices'] as $p) {
            $stmt->execute([(int)$p['price'], (int)$p['id']]);
        }
        $pdo->prepare("UPDATE price_settings SET last_rate=?, updated_year=?, updated_month=?, updated_day=? WHERE id=1")
            ->execute([$in['rate'], $in['year'], $in['month'], $in['day']]);
        reply(['ok' => true]);
    }
    case 'products_delete': {
        require_login();
        $in = input();
        require_cap($pdo, 'products__delete');
        $stmt = $pdo->prepare("DELETE FROM products WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- PRODUCT CATEGORIES ----------
    case 'product_categories_list': {
        require_login();
        reply($pdo->query("SELECT * FROM product_categories ORDER BY name")->fetchAll());
    }
    case 'product_categories_save': {
        require_login();
        $in = input();
        require_cap($pdo, ['products__add', 'products__edit']);
        if (!empty($in['id'])) {
            $old = $pdo->prepare("SELECT name FROM product_categories WHERE id=?");
            $old->execute([$in['id']]);
            $oldName = $old->fetchColumn();
            $stmt = $pdo->prepare("UPDATE product_categories SET name=? WHERE id=?");
            $stmt->execute([$in['name'], $in['id']]);
            if ($oldName !== false && $oldName !== $in['name']) {
                $upd = $pdo->prepare("UPDATE products SET category=? WHERE category=?");
                $upd->execute([$in['name'], $oldName]);
            }
            reply(['ok' => true, 'id' => (int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO product_categories (name) VALUES (?)");
            $stmt->execute([$in['name']]);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        }
    }
    case 'product_categories_delete': {
        require_login();
        $in = input();
        require_cap($pdo, 'products__edit');
        $row = $pdo->prepare("SELECT name FROM product_categories WHERE id=?");
        $row->execute([$in['id']]);
        $name = $row->fetchColumn();
        if ($name !== false) {
            $clear = $pdo->prepare("UPDATE products SET category='' WHERE category=?");
            $clear->execute([$name]);
        }
        $stmt = $pdo->prepare("DELETE FROM product_categories WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- SALES (فروش — فاکتوری) ----------
    case 'sales_list': {
        require_login();
        reply($pdo->query("
            SELECT s.*, c.name AS customer_name, u.full_name AS owner_name
            FROM sales s LEFT JOIN customers c ON c.id = s.customer_id LEFT JOIN users u ON u.id = s.owner_user_id
            ORDER BY s.id DESC
        ")->fetchAll());
    }
    case 'sale_items_list': {
        require_login();
        reply($pdo->query("SELECT * FROM sale_items")->fetchAll());
    }
    case 'sales_save': {
        require_login();
        $in = input();
        require_cap($pdo, !empty($in['id']) ? 'sales__edit' : ['sales__add', 'persons__purchase']);
        if (empty($in['items']) || !is_array($in['items'])) fail('حداقل یک ردیف کالا لازم است', 400);
        $pdo->beginTransaction();
        try {
            if (!empty($in['id'])) {
                $saleId = (int)$in['id'];
                $stmt = $pdo->prepare("UPDATE sales SET customer_id=?, owner_user_id=?, year=?, month=?, day=?, product_reason=?, why_us_reason=? WHERE id=?");
                $stmt->execute([(int)$in['customerId'], !empty($in['ownerId']) ? (int)$in['ownerId'] : null, $in['year'], $in['month'], $in['day'], $in['productReason'] ?? '', $in['whyUsReason'] ?? '', $saleId]);
                $pdo->prepare("DELETE FROM sale_items WHERE sale_id=?")->execute([$saleId]);
            } else {
                $stmt = $pdo->prepare("INSERT INTO sales (customer_id, owner_user_id, year, month, day, product_reason, why_us_reason) VALUES (?,?,?,?,?,?,?)");
                $stmt->execute([(int)$in['customerId'], !empty($in['ownerId']) ? (int)$in['ownerId'] : null, $in['year'], $in['month'], $in['day'], $in['productReason'] ?? '', $in['whyUsReason'] ?? '']);
                $saleId = (int)$pdo->lastInsertId();
                // شمارهٔ فاکتور پشت‌سرهم (فقط اگر add_sale_invoice_no.sql اجرا شده باشد)
                if ($pdo->query("SHOW COLUMNS FROM sales LIKE 'invoice_no'")->fetch()) {
                    $pdo->prepare("UPDATE sales SET invoice_no = (SELECT n FROM (SELECT COALESCE(MAX(invoice_no), 0) + 1 AS n FROM sales) x) WHERE id=?")->execute([$saleId]);
                }
            }
            // تخفیف/مالیات فقط اگر add_sale_discount_tax.sql اجرا شده باشد
            $hasAdj = (bool)$pdo->query("SHOW COLUMNS FROM sale_items LIKE 'discount'")->fetch();
            $modeOf = function ($v) { return in_array($v, ['amount', 'percent'], true) ? $v : null; };
            $discMode = $modeOf($in['discountMode'] ?? null);
            $taxMode = $modeOf($in['taxMode'] ?? null);
            if ($hasAdj) $pdo->prepare("UPDATE sales SET discount_mode=?, tax_mode=? WHERE id=?")->execute([$discMode, $taxMode, $saleId]);
            // توضیحات فاکتور فقط اگر add_sale_note.sql اجرا شده باشد
            if ($pdo->query("SHOW COLUMNS FROM sales LIKE 'note'")->fetch()) $pdo->prepare("UPDATE sales SET note=? WHERE id=?")->execute([mb_substr((string)($in['note'] ?? ''), 0, 2000), $saleId]);
            $itemStmt = $hasAdj
                ? $pdo->prepare("INSERT INTO sale_items (sale_id, product_id, product_name, serial, price, qty, discount, tax) VALUES (?,?,?,?,?,?,?,?)")
                : $pdo->prepare("INSERT INTO sale_items (sale_id, product_id, product_name, serial, price, qty) VALUES (?,?,?,?,?,?)");
            $total = 0;
            $names = [];
            foreach ($in['items'] as $item) {
                $productId = !empty($item['productId']) ? (int)$item['productId'] : null;
                $price = (int)$item['price'];
                $qty = max(1, (int)$item['qty']);
                $serial = mb_substr((string)($item['serial'] ?? ''), 0, $hasAdj ? 255 : 100);
                // همان محاسبهٔ saleLineCalc در index.php: تخفیف از مبلغ ردیف، مالیات روی مبلغ پس از تخفیف
                $base = $price * $qty;
                $dv = max(0, (float)($item['discount'] ?? 0));
                $tv = max(0, (float)($item['tax'] ?? 0));
                if (!$hasAdj) { $dv = 0; $tv = 0; }
                $disc = $discMode === null ? 0 : (int)min($base, round($discMode === 'percent' ? $base * min($dv, 100) / 100 : $dv));
                $tax = $taxMode === null ? 0 : (int)round($taxMode === 'percent' ? ($base - $disc) * $tv / 100 : $tv);
                if ($hasAdj) $itemStmt->execute([$saleId, $productId, $item['productName'], $serial, $price, $qty, $discMode ? $dv : 0, $taxMode ? $tv : 0]);
                else $itemStmt->execute([$saleId, $productId, $item['productName'], $serial, $price, $qty]);
                $total += $base - $disc + $tax;
                $names[] = $item['productName'];
            }
            if (empty($in['id'])) {
                $legacyStmt = $pdo->prepare("INSERT INTO customer_purchases (customer_id, sale_id, amount, product, year, month, day) VALUES (?,?,?,?,?,?,?)");
                $legacyStmt->execute([(int)$in['customerId'], $saleId, $total, implode('، ', $names), $in['year'], $in['month'], $in['day']]);
            } else {
                $existing = $pdo->prepare("SELECT id FROM customer_purchases WHERE sale_id=?");
                $existing->execute([$saleId]);
                if ($existing->fetch()) {
                    $legacyStmt = $pdo->prepare("UPDATE customer_purchases SET customer_id=?, amount=?, product=?, year=?, month=?, day=? WHERE sale_id=?");
                    $legacyStmt->execute([(int)$in['customerId'], $total, implode('، ', $names), $in['year'], $in['month'], $in['day'], $saleId]);
                } else {
                    $legacyStmt = $pdo->prepare("INSERT INTO customer_purchases (customer_id, sale_id, amount, product, year, month, day) VALUES (?,?,?,?,?,?,?)");
                    $legacyStmt->execute([(int)$in['customerId'], $saleId, $total, implode('، ', $names), $in['year'], $in['month'], $in['day']]);
                }
            }
            $pdo->commit();
            reply(['ok' => true, 'id' => $saleId]);
        } catch (Exception $e) {
            $pdo->rollBack();
            fail('خطا در ثبت فروش', 500);
        }
    }
    case 'sales_delete': {
        require_login();
        $in = input();
        require_cap($pdo, 'sales__delete');
        // دریافت‌های این فاکتور حذف نمی‌شوند؛ پیش‌دریافتِ مشتری می‌مانند
        try { $pdo->prepare("UPDATE fin_transactions SET sale_id=NULL WHERE sale_id=?")->execute([$in['id']]); } catch (PDOException $e) {}
        $pdo->prepare("DELETE FROM customer_purchases WHERE sale_id=?")->execute([$in['id']]);
        $stmt = $pdo->prepare("DELETE FROM sales WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- MARKETING CHANNELS (dynamic list) ----------
    case 'mkt_channels_list': {
        require_login();
        reply($pdo->query("SELECT * FROM mkt_channels ORDER BY sort_order, name")->fetchAll());
    }

    case 'mkt_channels_reorder': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("UPDATE mkt_channels SET sort_order=? WHERE id=?");
        foreach ($in['order'] as $item) {
            $stmt->execute([(int)$item['sortOrder'], (int)$item['id']]);
        }
        reply(['ok' => true]);
    }

    case 'mkt_channels_save': {
        require_login();
        $in = input();
        $isAcq = array_key_exists('isAcquisition', $in) ? (!empty($in['isAcquisition']) ? 1 : 0) : 1;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE mkt_channels SET name=?, is_acquisition=? WHERE id=?");
            $stmt->execute([$in['name'], $isAcq, $in['id']]);
        } else {
            $maxRow = $pdo->query("SELECT COALESCE(MAX(sort_order),0) mx FROM mkt_channels")->fetch();
            $stmt = $pdo->prepare("INSERT INTO mkt_channels (name, is_acquisition, sort_order) VALUES (?,?,?)");
            $stmt->execute([$in['name'], $isAcq, (int)$maxRow['mx'] + 1]);
        }
        reply(['ok' => true]);
    }

    case 'mkt_channels_delete': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("SELECT COUNT(*) c FROM customers WHERE channel_id=?");
        $stmt->execute([$in['id']]);
        if ($stmt->fetch()['c'] > 0) fail('این کانال برای مشتریان استفاده شده و قابل حذف نیست', 409);
        $stmt = $pdo->prepare("SELECT COUNT(*) c FROM mkt_ads WHERE channel_id=?");
        $stmt->execute([$in['id']]);
        if ($stmt->fetch()['c'] > 0) fail('این کانال در تبلیغات استفاده شده و قابل حذف نیست', 409);
        $stmt = $pdo->prepare("DELETE FROM mkt_channels WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- CHANNEL STATS (visitors/leads per channel per month) ----------
    case 'channel_stats_list': {
        require_login();
        reply($pdo->query("SELECT * FROM channel_stats")->fetchAll());
    }

    case 'channel_stats_save': {
        require_login();
        $in = input();
        require_cap($pdo, ['customers__channelstats', 'customers__chupload']);
        // ردیف قدیمیِ همین ماه که سالش با ارقام فارسی ذخیره شده، به ارقام انگلیسی منتقل می‌شود تا تکراری ساخته نشود
        $faYear = strtr((string)$in['year'], ['0'=>'۰','1'=>'۱','2'=>'۲','3'=>'۳','4'=>'۴','5'=>'۵','6'=>'۶','7'=>'۷','8'=>'۸','9'=>'۹']);
        if ($faYear !== $in['year']) {
            try { $pdo->prepare("UPDATE IGNORE channel_stats SET year=? WHERE channel_id=? AND year=? AND month=?")->execute([$in['year'], (int)$in['channelId'], $faYear, $in['month']]); }
            catch (PDOException $e) {}
        }
        $stmt = $pdo->prepare("
            INSERT INTO channel_stats (channel_id, year, month, visitors, leads) VALUES (?,?,?,?,?)
            ON DUPLICATE KEY UPDATE visitors=VALUES(visitors), leads=VALUES(leads)
        ");
        $stmt->execute([(int)$in['channelId'], $in['year'], $in['month'], (int)($in['visitors'] ?? 0), (int)($in['leads'] ?? 0)]);
        reply(['ok' => true]);
    }

    // ---------- MARKETING ADS (تبلیغات — واحد بازاریابی و فروش) ----------
    case 'mkt_ads_list': {
        require_login();
        reply($pdo->query("SELECT * FROM mkt_ads ORDER BY year DESC, id DESC")->fetchAll());
    }

    case 'mkt_ads_save': {
        require_login();
        $in = input();
        require_cap($pdo, !empty($in['id']) ? ['ads__edit', 'customers__editad'] : ['ads__add', 'customers__addad', 'customers__adupload']);
        $campaignId = !empty($in['campaignId']) ? (int)$in['campaignId'] : null;
        $inputVal = ($in['input'] !== '' && isset($in['input'])) ? (int)$in['input'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE mkt_ads SET year=?, month=?, day=?, year_to=?, month_to=?, day_to=?, title=?, channel_id=?, campaign_id=?, type=?, input=?, input_type=?, cost=?, output=?, output_type=?, note=? WHERE id=?");
            $stmt->execute([$in['year'], $in['month'], $in['day'], $in['yearTo'] ?: null, $in['monthTo'] ?: null, $in['dayTo'] ?: null, $in['title'] ?? '', (int)$in['channelId'], $campaignId, $in['type'] ?? '', $inputVal, $in['inputType'] ?? '', (int)$in['cost'], (int)($in['output'] ?? 0), $in['outputType'] ?? '', $in['note'] ?? '', $in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO mkt_ads (year, month, day, year_to, month_to, day_to, title, channel_id, campaign_id, type, input, input_type, cost, output, output_type, note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
            $stmt->execute([$in['year'], $in['month'], $in['day'], $in['yearTo'] ?: null, $in['monthTo'] ?: null, $in['dayTo'] ?: null, $in['title'] ?? '', (int)$in['channelId'], $campaignId, $in['type'] ?? '', $inputVal, $in['inputType'] ?? '', (int)$in['cost'], (int)($in['output'] ?? 0), $in['outputType'] ?? '', $in['note'] ?? '']);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        }
        reply(['ok' => true, 'id' => (int)$in['id']]);
    }

    // ---------- AD TYPES (انواع تبلیغات) ----------
    case 'ad_types_list': {
        require_login();
        reply($pdo->query("SELECT * FROM ad_types ORDER BY sort_order, name")->fetchAll());
    }
    case 'ad_types_reorder': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("UPDATE ad_types SET sort_order=? WHERE id=?");
        foreach ($in['order'] as $item) {
            $stmt->execute([(int)$item['sortOrder'], (int)$item['id']]);
        }
        reply(['ok' => true]);
    }
    case 'ad_types_save': {
        require_login();
        $in = input();
        if (!empty($in['id'])) {
            $old = $pdo->prepare("SELECT name FROM ad_types WHERE id=?");
            $old->execute([$in['id']]);
            $oldName = $old->fetchColumn();
            $stmt = $pdo->prepare("UPDATE ad_types SET name=? WHERE id=?");
            $stmt->execute([$in['name'], $in['id']]);
            if ($oldName !== false && $oldName !== $in['name']) {
                $upd = $pdo->prepare("UPDATE mkt_ads SET type=? WHERE type=?");
                $upd->execute([$in['name'], $oldName]);
            }
            reply(['ok' => true, 'id' => (int)$in['id']]);
        } else {
            $maxRow = $pdo->query("SELECT COALESCE(MAX(sort_order),0) mx FROM ad_types")->fetch();
            $stmt = $pdo->prepare("INSERT INTO ad_types (name, sort_order) VALUES (?,?)");
            $stmt->execute([$in['name'], (int)$maxRow['mx'] + 1]);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        }
    }
    case 'ad_types_delete': {
        require_login();
        $in = input();
        $row = $pdo->prepare("SELECT name FROM ad_types WHERE id=?");
        $row->execute([$in['id']]);
        $name = $row->fetchColumn();
        if ($name !== false && $name !== '') {
            $chk = $pdo->prepare("SELECT COUNT(*) c FROM mkt_ads WHERE type=?");
            $chk->execute([$name]);
            if ($chk->fetch()['c'] > 0) fail('این روش تبلیغ در تبلیغات ثبت‌شده استفاده شده و قابل حذف نیست', 409);
        }
        $stmt = $pdo->prepare("DELETE FROM ad_types WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    case 'mkt_ads_delete': {
        require_login();
        $in = input();
        require_cap($pdo, ['ads__delete', 'customers__deletead']);
        $stmt = $pdo->prepare("DELETE FROM mkt_ads WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- CAMPAIGNS (کمپین — فعلاً سبک) ----------
    case 'campaigns_list': {
        require_login();
        try {
            reply($pdo->query("SELECT c.*, (SELECT GROUP_CONCAT(channel_id) FROM campaign_channels WHERE campaign_id=c.id) AS channel_ids FROM campaigns c ORDER BY c.name")->fetchAll());
        } catch (Exception $e) {
            reply($pdo->query("SELECT * FROM campaigns ORDER BY name")->fetchAll());
        }
    }
    case 'campaigns_save': {
        require_login();
        $in = input();
        if (!empty($in['id'])) {
            $id = (int)$in['id'];
            $pdo->prepare("UPDATE campaigns SET name=? WHERE id=?")->execute([$in['name'], $id]);
        } else {
            $pdo->prepare("INSERT INTO campaigns (name) VALUES (?)")->execute([$in['name']]);
            $id = (int)$pdo->lastInsertId();
        }
        // Optional parts: only touched when the caller sends them (the ads page sends just a name).
        if (array_key_exists('processId', $in)) {
            $pdo->prepare("UPDATE campaigns SET process_id=? WHERE id=?")->execute([!empty($in['processId']) ? (int)$in['processId'] : null, $id]);
        }
        if (array_key_exists('extra', $in)) {
            $pdo->prepare("UPDATE campaigns SET extra=? WHERE id=?")->execute([$in['extra'], $id]);
        }
        if (array_key_exists('channelIds', $in) && is_array($in['channelIds'])) {
            $pdo->prepare("DELETE FROM campaign_channels WHERE campaign_id=?")->execute([$id]);
            $ins = $pdo->prepare("INSERT IGNORE INTO campaign_channels (campaign_id, channel_id) VALUES (?,?)");
            foreach ($in['channelIds'] as $cid) $ins->execute([$id, (int)$cid]);
        }
        reply(['ok' => true, 'id' => $id]);
    }
    case 'campaign_fields_list': {
        require_login();
        reply($pdo->query("SELECT * FROM campaign_fields ORDER BY sort_order, id")->fetchAll());
    }
    case 'campaign_fields_save': {
        require_login();
        $in = input();
        $fields = is_array($in['fields'] ?? null) ? $in['fields'] : [];
        $keep = [];
        foreach ($fields as $i => $f) {
            $opts = isset($f['options']) ? json_encode($f['options'], JSON_UNESCAPED_UNICODE) : null;
            if (!empty($f['id'])) {
                $pdo->prepare("UPDATE campaign_fields SET label=?, type=?, options=?, required=?, sort_order=? WHERE id=?")
                    ->execute([$f['label'], $f['type'], $opts, !empty($f['required']) ? 1 : 0, $i, (int)$f['id']]);
                $keep[] = (int)$f['id'];
            } else {
                $pdo->prepare("INSERT INTO campaign_fields (label, type, options, required, sort_order) VALUES (?,?,?,?,?)")
                    ->execute([$f['label'], $f['type'], $opts, !empty($f['required']) ? 1 : 0, $i]);
                $keep[] = (int)$pdo->lastInsertId();
            }
        }
        if ($keep) {
            $pdo->exec("DELETE FROM campaign_fields WHERE id NOT IN (" . implode(',', $keep) . ")");
        } else {
            $pdo->exec("DELETE FROM campaign_fields");
        }
        reply(['ok' => true]);
    }
    case 'campaigns_delete': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("DELETE FROM campaigns WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- MEETINGS (صورتجلسات) ----------
    case 'meetings_list': {
        require_login();
        reply($pdo->query("SELECT * FROM meetings ORDER BY year DESC, id DESC")->fetchAll());
    }

    case 'meetings_save': {
        require_login();
        $in = input();
        require_cap($pdo, !empty($in['id']) ? 'meetings__edit' : 'meetings__add');
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE meetings SET year=?, month=?, day=?, department=?, title=?, attendees=?, summary=? WHERE id=?");
            $stmt->execute([$in['year'], $in['month'], $in['day'], $in['department'], $in['title'] ?? '', $in['attendees'] ?? '', $in['summary'] ?? '', $in['id']]);
            reply(['ok' => true, 'id' => (int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO meetings (year, month, day, department, title, attendees, summary) VALUES (?,?,?,?,?,?,?)");
            $stmt->execute([$in['year'], $in['month'], $in['day'], $in['department'], $in['title'] ?? '', $in['attendees'] ?? '', $in['summary'] ?? '']);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        }
    }

    case 'meetings_delete': {
        require_login();
        $in = input();
        require_cap($pdo, 'meetings__delete');
        $stmt = $pdo->prepare("DELETE FROM meetings WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    case 'meeting_actions_list': {
        require_login();
        if (has_cap($pdo, 'meetingActionsAdmin__viewall')) reply($pdo->query("SELECT * FROM meeting_actions ORDER BY id DESC")->fetchAll());
        // Without «مشاهدهٔ تسک‌های همه»: own/observed/created tasks, plus tasks that belong to a meeting/process/objective
        // (those pages are gated by their own permissions and show every participant's tasks).
        $uid = (int)$_SESSION['user_id'];
        try {
            $stmt = $pdo->prepare("SELECT * FROM meeting_actions WHERE owner_user_id=? OR observer_user_id=? OR created_by_user_id=? OR origin_type IS NOT NULL ORDER BY id DESC");
            $stmt->execute([$uid, $uid, $uid]);
        } catch (Exception $e) {
            // created_by_user_id missing (add_created_by_to_meeting_actions.sql not run yet)
            $stmt = $pdo->prepare("SELECT * FROM meeting_actions WHERE owner_user_id=? OR observer_user_id=? OR origin_type IS NOT NULL ORDER BY id DESC");
            $stmt->execute([$uid, $uid]);
        }
        reply($stmt->fetchAll());
    }

    case 'meeting_actions_save': {
        require_login();
        $in = input();
        if (!empty($in['id'])) require_cap($pdo, ['meetingActionsAdmin__edit', 'meetingActionsAdmin__status', 'meetings__addaction', 'meetings__status', 'myMeetingActions__status']);
        elseif (($in['originType'] ?? null) !== 'activity_process' || !empty($in['observerId'])) require_cap($pdo, ['meetingActionsAdmin__add', 'myMeetingActions__add', 'meetings__addaction', 'okr__addaction', 'activities__refer']);
        $meetingId = !empty($in['meetingId']) ? (int)$in['meetingId'] : null;
        $processId = !empty($in['processId']) ? (int)$in['processId'] : null;
        $krId = !empty($in['krId']) ? (int)$in['krId'] : null;
        $sourceActivityId = !empty($in['sourceActivityId']) ? (int)$in['sourceActivityId'] : null;
        $observerId = !empty($in['observerId']) ? (int)$in['observerId'] : null;
        $stepOrder = isset($in['stepOrder']) && $in['stepOrder'] !== '' ? (int)$in['stepOrder'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("
                UPDATE meeting_actions SET meeting_id=?, process_id=?, kr_id=?, source_activity_id=?, origin_type=?, department=?, title=?, description=?, protocol=?, checklist=?, kpi=?, owner_user_id=?, observer_user_id=?, step_order=?, schedule_type=?, sch_year=?, sch_month=?, sch_day=?, weekday=?, month_day=?, sch_time=?, status=?
                WHERE id=?
            ");
            $stmt->execute([$meetingId, $processId, $krId, $sourceActivityId, $in['originType'] ?? null, $in['department'] ?? null, $in['title'] ?? '', $in['description'] ?? '', $in['protocol'] ?? '', $in['checklist'] ?? null, $in['kpi'] ?? '', (int)$in['ownerId'], $observerId, $stepOrder, $in['scheduleType'], $in['schYear'] ?: null, $in['schMonth'] ?: null, $in['schDay'] ?: null, $in['weekday'] ?: null, $in['monthDay'] ?: null, $in['schTime'] ?: null, $in['status'] ?? 'pending', $in['id']]);
        } else {
            $stmt = $pdo->prepare("
                INSERT INTO meeting_actions (meeting_id, process_id, kr_id, source_activity_id, origin_type, department, title, description, protocol, checklist, kpi, owner_user_id, observer_user_id, step_order, schedule_type, sch_year, sch_month, sch_day, weekday, month_day, sch_time, status)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            ");
            $stmt->execute([$meetingId, $processId, $krId, $sourceActivityId, $in['originType'] ?? null, $in['department'] ?? null, $in['title'] ?? '', $in['description'] ?? '', $in['protocol'] ?? '', $in['checklist'] ?? null, $in['kpi'] ?? '', (int)$in['ownerId'], $observerId, $stepOrder, $in['scheduleType'], $in['schYear'] ?: null, $in['schMonth'] ?: null, $in['schDay'] ?: null, $in['weekday'] ?: null, $in['monthDay'] ?: null, $in['schTime'] ?: null, $in['status'] ?? 'pending']);
        }
        $savedId = (int)($in['id'] ?? $pdo->lastInsertId());
        // created_by_user_id is optional (needs add_created_by_to_meeting_actions.sql); set once, on insert only.
        if (empty($in['id'])) {
            try { $pdo->prepare("UPDATE meeting_actions SET created_by_user_id=? WHERE id=?")->execute([(int)$_SESSION['user_id'], $savedId]); } catch (Exception $e) {}
        }
        // done_at is optional (needs add_done_at_to_meeting_actions.sql); never let it break saving.
        try {
            $pdo->prepare("UPDATE meeting_actions SET done_at = IF(?='done', COALESCE(done_at, NOW()), NULL) WHERE id=?")->execute([$in['status'] ?? 'pending', $savedId]);
        } catch (Exception $e) {}
        reply(['ok' => true, 'id' => $savedId]);
    }

    case 'meeting_action_form_save': {
        require_login();
        $in = input();
        require_cap($pdo, ['myMeetingActions__report', 'meetingActionsAdmin__report', 'meetings__report']);
        if (empty($in['id'])) reply(['error' => 'شناسه لازم است'], 400);
        $stmt = $pdo->prepare("UPDATE meeting_actions SET form_data=? WHERE id=?");
        $stmt->execute([$in['formData'] ?? null, (int)$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- PROCESSES (فرایندها) ----------
    case 'processes_list': {
        require_login();
        reply($pdo->query("SELECT * FROM processes ORDER BY id DESC")->fetchAll());
    }
    case 'processes_save': {
        require_login();
        $in = input();
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE processes SET department=?, title=?, description=? WHERE id=?");
            $stmt->execute([$in['department'], $in['title'], $in['description'] ?? '', $in['id']]);
            reply(['ok'=>true, 'id'=>(int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO processes (department, title, description) VALUES (?,?,?)");
            $stmt->execute([$in['department'], $in['title'], $in['description'] ?? '']);
            reply(['ok'=>true, 'id'=>(int)$pdo->lastInsertId()]);
        }
    }
    case 'processes_delete': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("DELETE FROM processes WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok'=>true]);
    }

    // ---------- PROCESS RUNS (اجرای فرایند + سوابق) ----------
    case 'process_runs_list': {
        require_login();
        $processId = !empty($_GET['process_id']) ? (int)$_GET['process_id'] : null;
        $sql = "
            SELECT r.*, u.full_name AS started_by_name,
                (SELECT COUNT(*) FROM process_run_steps WHERE run_id=r.id) AS steps_total,
                (SELECT COUNT(*) FROM process_run_steps WHERE run_id=r.id AND done=1) AS steps_done
            FROM process_runs r LEFT JOIN users u ON u.id = r.started_by
        ";
        if ($processId) {
            $stmt = $pdo->prepare($sql . " WHERE r.process_id=? ORDER BY r.id DESC");
            $stmt->execute([$processId]);
        } else {
            $stmt = $pdo->query($sql . " ORDER BY r.id DESC");
        }
        reply($stmt->fetchAll());
    }

    case 'process_run_start': {
        require_login();
        $in = input();
        $processId = (int)($in['processId'] ?? 0);
        $process = $pdo->prepare("SELECT * FROM processes WHERE id=?");
        $process->execute([$processId]);
        if (!$process->fetch()) fail('فرایند یافت نشد', 404);

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare("INSERT INTO process_runs (process_id, started_by, start_year, start_month, start_day) VALUES (?,?,?,?,?)");
            $stmt->execute([$processId, $_SESSION['user_id'], $in['year'], $in['month'], $in['day']]);
            $runId = (int)$pdo->lastInsertId();

            $steps = $pdo->prepare("SELECT * FROM meeting_actions WHERE process_id=? AND origin_type='process' ORDER BY step_order, id");
            $steps->execute([$processId]);
            $stepStmt = $pdo->prepare("INSERT INTO process_run_steps (run_id, step_id, title, step_order) VALUES (?,?,?,?)");
            foreach ($steps->fetchAll() as $s) {
                $stepStmt->execute([$runId, $s['id'], $s['title'] ?: $s['description'], $s['step_order']]);
            }
            $pdo->commit();
        } catch (Exception $e) {
            $pdo->rollBack();
            fail('خطا در شروع اجرا', 500);
        }
        reply(get_process_run($pdo, $runId));
    }

    case 'process_run_get': {
        require_login();
        $runId = (int)($_GET['id'] ?? 0);
        $run = get_process_run($pdo, $runId);
        if (!$run) fail('اجرا یافت نشد', 404);
        reply($run);
    }

    case 'process_run_step_update': {
        require_login();
        $in = input();
        $stepRowId = (int)($in['id'] ?? 0);
        if (array_key_exists('done', $in)) {
            if (!empty($in['done'])) {
                $pdo->prepare("UPDATE process_run_steps SET done=1, done_by=?, done_at=NOW() WHERE id=?")
                    ->execute([$_SESSION['user_id'], $stepRowId]);
            } else {
                $pdo->prepare("UPDATE process_run_steps SET done=0, done_by=NULL, done_at=NULL WHERE id=?")
                    ->execute([$stepRowId]);
            }
        }
        if (array_key_exists('note', $in)) {
            $pdo->prepare("UPDATE process_run_steps SET note=? WHERE id=?")->execute([$in['note'], $stepRowId]);
        }
        reply(['ok' => true]);
    }

    case 'process_run_finish': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("UPDATE process_runs SET status='done', finished_year=?, finished_month=?, finished_day=? WHERE id=?");
        $stmt->execute([$in['year'], $in['month'], $in['day'], $in['id']]);
        reply(get_process_run($pdo, (int)$in['id']));
    }

    case 'process_run_delete': {
        require_login();
        $in = input();
        $pdo->prepare("DELETE FROM process_runs WHERE id=?")->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- OKR (اهداف) ----------
    case 'okr_objectives_list': {
        require_login();
        reply($pdo->query("SELECT * FROM okr_objectives ORDER BY sort_order, id DESC")->fetchAll());
    }
    case 'okr_objectives_save': {
        require_login();
        $in = input();
        require_cap($pdo, !empty($in['id']) ? 'okr__editobj' : 'okr__addobj');
        $baseline = ($in['baseline'] ?? '') !== '' ? $in['baseline'] : null;
        $target = ($in['target'] ?? '') !== '' ? $in['target'] : null;
        $current = ($in['current'] ?? '') !== '' ? $in['current'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE okr_objectives SET department=?, title=?, unit=?, baseline=?, target=?, current_value=?, due_year=?, due_month=?, due_day=?, status=? WHERE id=?");
            $stmt->execute([$in['department'], $in['title'], $in['unit'] ?? '', $baseline, $target, $current, ($in['dueYear'] ?? '') ?: null, ($in['dueMonth'] ?? '') ?: null, ($in['dueDay'] ?? '') ?: null, ($in['status'] ?? '') ?: null, $in['id']]);
            reply(['ok'=>true, 'id'=>(int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO okr_objectives (department, title, unit, baseline, target, current_value, due_year, due_month, due_day, status) VALUES (?,?,?,?,?,?,?,?,?,?)");
            $stmt->execute([$in['department'], $in['title'], $in['unit'] ?? '', $baseline, $target, $current, ($in['dueYear'] ?? '') ?: null, ($in['dueMonth'] ?? '') ?: null, ($in['dueDay'] ?? '') ?: null, ($in['status'] ?? '') ?: null]);
            reply(['ok'=>true, 'id'=>(int)$pdo->lastInsertId()]);
        }
    }
    case 'okr_objectives_delete': {
        require_login();
        $in = input();
        require_cap($pdo, 'okr__deleteobj');
        $stmt = $pdo->prepare("DELETE FROM okr_objectives WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok'=>true]);
    }
    case 'okr_objectives_reorder': {
        require_login();
        $in = input();
        require_cap($pdo, 'okr__editobj');
        $stmt = $pdo->prepare("UPDATE okr_objectives SET sort_order=? WHERE id=?");
        foreach ($in['order'] as $item) {
            $stmt->execute([(int)$item['sortOrder'], (int)$item['id']]);
        }
        reply(['ok' => true]);
    }

    // ---------- CUSTOMER SEGMENTS ----------
    case 'segment_groups_list': {
        require_login();
        reply($pdo->query("SELECT * FROM segment_groups ORDER BY sort_order, id")->fetchAll());
    }
    case 'segment_groups_save': {
        require_login();
        $in = input();
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE segment_groups SET name=? WHERE id=?");
            $stmt->execute([$in['name'], $in['id']]);
            reply(['ok'=>true, 'id'=>(int)$in['id']]);
        } else {
            $maxRow = $pdo->query("SELECT COALESCE(MAX(sort_order),0) mx FROM segment_groups")->fetch();
            $stmt = $pdo->prepare("INSERT INTO segment_groups (name, sort_order) VALUES (?,?)");
            $stmt->execute([$in['name'], (int)$maxRow['mx']+1]);
            reply(['ok'=>true, 'id'=>(int)$pdo->lastInsertId()]);
        }
    }
    case 'segment_groups_delete': {
        require_login();
        $in = input();
        $segIds = $pdo->prepare("SELECT id FROM customer_segments WHERE group_id=?");
        $segIds->execute([$in['id']]);
        foreach ($segIds->fetchAll() as $row) {
            $pdo->prepare("DELETE FROM customer_segment_members WHERE segment_id=?")->execute([$row['id']]);
        }
        $pdo->prepare("DELETE FROM customer_segments WHERE group_id=?")->execute([$in['id']]);
        $pdo->prepare("DELETE FROM segment_groups WHERE id=?")->execute([$in['id']]);
        reply(['ok'=>true]);
    }
    case 'segment_groups_reorder': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("UPDATE segment_groups SET sort_order=? WHERE id=?");
        foreach ($in['order'] as $item) {
            $stmt->execute([(int)$item['sortOrder'], (int)$item['id']]);
        }
        reply(['ok' => true]);
    }
    case 'segments_list': {
        require_login();
        $segments = $pdo->query("SELECT * FROM customer_segments ORDER BY sort_order, id")->fetchAll();
        reply($segments);
    }
    case 'segments_reorder': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("UPDATE customer_segments SET sort_order=? WHERE id=?");
        foreach ($in['order'] as $item) {
            $stmt->execute([(int)$item['sortOrder'], (int)$item['id']]);
        }
        reply(['ok' => true]);
    }
    case 'segments_save': {
        require_login();
        $in = input();
        $groupId = !empty($in['groupId']) ? (int)$in['groupId'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE customer_segments SET group_id=?, name=?, needs=?, value_proposition=? WHERE id=?");
            $stmt->execute([$groupId, $in['name'], $in['needs'] ?? '', $in['valueProposition'] ?? '', $in['id']]);
            reply(['ok'=>true, 'id'=>(int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO customer_segments (group_id, name, needs, value_proposition, status) VALUES (?,?,?,?,'active')");
            $stmt->execute([$groupId, $in['name'], $in['needs'] ?? '', $in['valueProposition'] ?? '']);
            reply(['ok'=>true, 'id'=>(int)$pdo->lastInsertId()]);
        }
    }
    case 'segments_delete': {
        require_login();
        $in = input();
        $pdo->prepare("DELETE FROM customer_segment_members WHERE segment_id=?")->execute([$in['id']]);
        $pdo->prepare("DELETE FROM customer_segments WHERE id=?")->execute([$in['id']]);
        reply(['ok'=>true]);
    }

    // ---------- BRANDING ----------
    case 'branding_get': {
        require_login();
        $row = $pdo->query("SELECT * FROM branding_doc WHERE id=1")->fetch() ?: [];
        // Dynamic field titles (branding_fields); needs add_branding_fields.sql. Degrades to the old fixed fields if not run yet.
        try {
            $fields = $pdo->query("SELECT * FROM branding_fields ORDER BY sort_order, id")->fetchAll();
            $row['fields'] = $fields;
            if (!empty($row['extra'])) {
                $row['extra_obj'] = json_decode($row['extra'], true) ?: [];
            } else {
                // first run after the migration: seed extra from the old fixed columns, keyed by the default field ids (1..7)
                $row['extra_obj'] = [
                    '1' => $row['mission'] ?? '', '2' => $row['vision'] ?? '', '3' => $row['core_values'] ?? '',
                    '4' => $row['uvp'] ?? '', '5' => $row['persona'] ?? '', '6' => $row['tone'] ?? '', '7' => $row['visual_identity'] ?? '',
                ];
            }
        } catch (Exception $e) {
            $row['fields'] = [];
            $row['extra_obj'] = [];
        }
        reply($row);
    }
    case 'branding_save': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("UPDATE branding_doc SET extra=?, updated_year=?, updated_month=?, updated_day=? WHERE id=1");
        $stmt->execute([
            $in['extra'] ?? null, $in['updatedYear'] ?? '', $in['updatedMonth'] ?? '', $in['updatedDay'] ?? '',
        ]);
        reply(['ok'=>true]);
    }
    case 'branding_fields_list': {
        require_login();
        reply($pdo->query("SELECT * FROM branding_fields ORDER BY sort_order, id")->fetchAll());
    }
    case 'branding_fields_save': {
        require_login();
        $in = input();
        $fields = is_array($in['fields'] ?? null) ? $in['fields'] : [];
        $keep = [];
        foreach ($fields as $i => $f) {
            if (!empty($f['id'])) {
                $pdo->prepare("UPDATE branding_fields SET label=?, sort_order=? WHERE id=?")->execute([$f['label'], $i, (int)$f['id']]);
                $keep[] = (int)$f['id'];
            } else {
                $pdo->prepare("INSERT INTO branding_fields (label, sort_order) VALUES (?,?)")->execute([$f['label'], $i]);
                $keep[] = (int)$pdo->lastInsertId();
            }
        }
        if ($keep) {
            $pdo->exec("DELETE FROM branding_fields WHERE id NOT IN (" . implode(',', $keep) . ")");
        } else {
            $pdo->exec("DELETE FROM branding_fields");
        }
        reply(['ok'=>true]);
    }

    // ---------- PRODUCT SOURCING DECISIONS ----------
    case 'sourcing_list': {
        require_login();
        reply($pdo->query("SELECT * FROM sourcing_decisions ORDER BY id DESC")->fetchAll());
    }
    case 'sourcing_save': {
        require_login();
        $in = input();
        $productId = !empty($in['productId']) ? (int)$in['productId'] : null;
        $segmentId = !empty($in['segmentId']) ? (int)$in['segmentId'] : null;
        $actionId = !empty($in['actionId']) ? (int)$in['actionId'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE sourcing_decisions SET product_id=?, segment_id=?, decision=?, decision_amount=?, reason=?, year=?, month=?, day=?, status=?, action_id=? WHERE id=?");
            $stmt->execute([$productId, $segmentId, $in['decision'], $in['decisionAmount'] ?? '', $in['reason'] ?? '', $in['year'], $in['month'], $in['day'], $in['status'] ?? 'pending', $actionId, $in['id']]);
            reply(['ok'=>true, 'id'=>(int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO sourcing_decisions (product_id, segment_id, decision, decision_amount, reason, year, month, day, status, action_id) VALUES (?,?,?,?,?,?,?,?,?,?)");
            $stmt->execute([$productId, $segmentId, $in['decision'], $in['decisionAmount'] ?? '', $in['reason'] ?? '', $in['year'], $in['month'], $in['day'], $in['status'] ?? 'pending', $actionId]);
            reply(['ok'=>true, 'id'=>(int)$pdo->lastInsertId()]);
        }
    }
    case 'sourcing_delete': {
        require_login();
        $in = input();
        $pdo->prepare("DELETE FROM sourcing_decisions WHERE id=?")->execute([$in['id']]);
        reply(['ok'=>true]);
    }
    case 'sourcing_set_status': {
        require_login();
        $in = input();
        $pdo->prepare("UPDATE sourcing_decisions SET status=? WHERE id=?")->execute([$in['status'], $in['id']]);
        reply(['ok'=>true]);
    }
    case 'okr_krs_list': {
        require_login();
        reply($pdo->query("SELECT * FROM okr_key_results ORDER BY id")->fetchAll());
    }
    case 'okr_krs_save': {
        require_login();
        $in = input();
        require_cap($pdo, !empty($in['id']) ? 'okr__editkr' : 'okr__addkr');
        $ownerId = !empty($in['ownerId']) ? (int)$in['ownerId'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE okr_key_results SET title=?, unit=?, baseline=?, target=?, current_value=?, owner_user_id=?, from_year=?, from_month=?, from_day=?, to_year=?, to_month=?, to_day=? WHERE id=?");
            $stmt->execute([$in['title'], $in['unit'] ?? '', $in['baseline'], $in['target'], $in['current'], $ownerId, ($in['fromYear'] ?? '') ?: null, ($in['fromMonth'] ?? '') ?: null, ($in['fromDay'] ?? '') ?: null, ($in['toYear'] ?? '') ?: null, ($in['toMonth'] ?? '') ?: null, ($in['toDay'] ?? '') ?: null, $in['id']]);
            reply(['ok'=>true, 'id'=>(int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO okr_key_results (objective_id, title, unit, baseline, target, current_value, owner_user_id, from_year, from_month, from_day, to_year, to_month, to_day) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)");
            $stmt->execute([(int)$in['objectiveId'], $in['title'], $in['unit'] ?? '', $in['baseline'], $in['target'], $in['current'], $ownerId, ($in['fromYear'] ?? '') ?: null, ($in['fromMonth'] ?? '') ?: null, ($in['fromDay'] ?? '') ?: null, ($in['toYear'] ?? '') ?: null, ($in['toMonth'] ?? '') ?: null, ($in['toDay'] ?? '') ?: null]);
            reply(['ok'=>true, 'id'=>(int)$pdo->lastInsertId()]);
        }
    }
    case 'okr_krs_delete': {
        require_login();
        $in = input();
        require_cap($pdo, 'okr__deletekr');
        $stmt = $pdo->prepare("DELETE FROM okr_key_results WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok'=>true]);
    }

    case 'meeting_action_logs_list': {
        require_login();
        reply($pdo->query("SELECT * FROM meeting_action_logs ORDER BY id")->fetchAll());
    }

    case 'meeting_action_logs_save': {
        require_login();
        $in = input();
        require_cap($pdo, ['myMeetingActions__report', 'meetingActionsAdmin__report', 'meetings__report']);
        $stmt = $pdo->prepare("INSERT INTO meeting_action_logs (action_id, year, month, day, note) VALUES (?,?,?,?,?)");
        $stmt->execute([(int)$in['actionId'], $in['year'], $in['month'], $in['day'], $in['note']]);
        reply(['ok' => true]);
    }

    case 'meeting_actions_delete': {
        require_login();
        $in = input();
        $row = $pdo->prepare("SELECT * FROM meeting_actions WHERE id=?");
        $row->execute([$in['id']]);
        $task = $row->fetch();
        if (!$task) fail('تسک پیدا نشد', 404);
        if (!empty($task['origin_type'])) fail('این تسک از جای دیگری ارجاع داده شده و قابل حذف نیست', 409);
        // A user may always delete a task they created; anyone else's needs «حذف تسک دیگران».
        $isCreator = isset($task['created_by_user_id']) && (int)$task['created_by_user_id'] === (int)$_SESSION['user_id'];
        if (!$isCreator) require_cap($pdo, 'meetingActionsAdmin__delete');
        $stmt = $pdo->prepare("DELETE FROM meeting_actions WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- FEEDBACK (گزارش بهبود نرم‌افزار) ----------
    case 'feedback_save': {
        require_login();
        $in = input();
        if (!empty($in['id'])) {
            require_role('admin');
            $pdo->prepare("UPDATE feedback SET text=? WHERE id=?")->execute([$in['text'], (int)$in['id']]);
            $savedId = (int)$in['id'];
        } else {
            $stmt = $pdo->prepare("INSERT INTO feedback (user_id, text, year, month, day, status) VALUES (?,?,?,?,?,?)");
            $stmt->execute([$_SESSION['user_id'], $in['text'], $in['year'] ?? '', $in['month'] ?? '', $in['day'] ?? '', 'review']);
            $savedId = (int)$pdo->lastInsertId();
        }
        // title / assignee are optional columns (forms_everywhere_and_feedback.sql)
        try {
            $assignee = !empty($in['assigneeId']) ? (int)$in['assigneeId'] : null;
            if ($assignee === null && empty($in['id'])) {
                $row = $pdo->query("SELECT id FROM users WHERE role_id='admin' ORDER BY id LIMIT 1")->fetch();
                if ($row) $assignee = (int)$row['id'];
            }
            $pdo->prepare("UPDATE feedback SET title=?, assignee_user_id=COALESCE(?, assignee_user_id) WHERE id=?")->execute([$in['title'] ?? null, $assignee, $savedId]);
        } catch (PDOException $e) {}
        reply(['ok' => true, 'id' => $savedId]);
    }
    case 'feedback_delete': {
        require_role('admin');
        $in = input();
        $pdo->prepare("DELETE FROM feedback WHERE id=?")->execute([(int)$in['id']]);
        reply(['ok' => true]);
    }
    case 'feedback_list': {
        require_role('admin');
        $rows = $pdo->query("
            SELECT f.*, u.full_name
            FROM feedback f LEFT JOIN users u ON u.id = f.user_id
            ORDER BY f.id DESC
        ")->fetchAll();
        reply($rows);
    }
    case 'feedback_list_mine': {
        require_login();
        $stmt = $pdo->prepare("SELECT id, text, status, year, month, day FROM feedback WHERE user_id=? ORDER BY id DESC");
        $stmt->execute([$_SESSION['user_id']]);
        reply($stmt->fetchAll());
    }
    case 'feedback_changelog': {
        require_login();
        $rows = $pdo->query("SELECT id, resolution_note, resolved_year, resolved_month, resolved_day FROM feedback WHERE status='done' AND resolution_note IS NOT NULL AND resolution_note != ''")->fetchAll();
        reply($rows);
    }
    case 'feedback_set_status': {
        require_role('admin');
        $in = input();
        if ($in['status'] === 'done') {
            $stmt = $pdo->prepare("UPDATE feedback SET status=?, resolution_note=?, resolved_year=?, resolved_month=?, resolved_day=? WHERE id=?");
            $stmt->execute([$in['status'], $in['resolutionNote'] ?? '', $in['resolvedYear'] ?? '', $in['resolvedMonth'] ?? '', $in['resolvedDay'] ?? '', $in['id']]);
        } else {
            $stmt = $pdo->prepare("UPDATE feedback SET status=? WHERE id=?");
            $stmt->execute([$in['status'], $in['id']]);
        }
        reply(['ok' => true]);
    }

    // ---------- BUSINESS UNITS (واحدهای کسب‌وکار) ----------
    case 'business_units_list': {
        require_login();
        reply($pdo->query("SELECT * FROM business_units ORDER BY sort_order, id")->fetchAll());
    }
    case 'business_units_save': {
        require_login();
        $in = input();
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE business_units SET name=? WHERE id=?");
            $stmt->execute([$in['name'], $in['id']]);
        } else {
            $maxRow = $pdo->query("SELECT COALESCE(MAX(sort_order),0) mx FROM business_units")->fetch();
            $nextOrder = (int)$maxRow['mx'] + 1;
            $stmt = $pdo->prepare("INSERT INTO business_units (name, sort_order) VALUES (?,?)");
            $stmt->execute([$in['name'], $nextOrder]);
        }
        reply(['ok' => true]);
    }
    case 'business_units_delete': {
        require_login();
        $in = input();
        $row = $pdo->prepare("SELECT name FROM business_units WHERE id=?");
        $row->execute([$in['id']]);
        $name = $row->fetchColumn();
        if ($name !== false) {
            foreach (['activities', 'meetings', 'meeting_actions', 'okr_objectives', 'processes', 'users'] as $tbl) {
                $chk = $pdo->prepare("SELECT COUNT(*) c FROM `$tbl` WHERE department=?");
                $chk->execute([$name]);
                if ($chk->fetch()['c'] > 0) fail('این واحد در جای دیگری استفاده شده و قابل حذف نیست', 409);
            }
        }
        $stmt = $pdo->prepare("DELETE FROM business_units WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }
    case 'business_units_reorder': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("UPDATE business_units SET sort_order=? WHERE id=?");
        foreach ($in['order'] as $item) {
            $stmt->execute([(int)$item['sortOrder'], (int)$item['id']]);
        }
        reply(['ok' => true]);
    }

    // ---------- FILE UPLOAD (فیلد نوع فایل در فرم اجرا) ----------
    case 'upload_file': {
        require_login();
        if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) fail('آپلود فایل ناموفق بود', 400);
        $file = $_FILES['file'];
        if ($file['size'] > 10 * 1024 * 1024) fail('حجم فایل نباید بیشتر از ۱۰ مگابایت باشد', 400);

        $allowedExt = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'txt', 'zip'];
        $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        if (!in_array($ext, $allowedExt, true)) fail('نوع فایل مجاز نیست', 400);

        $uploadDir = __DIR__ . '/uploads';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);
        $htaccess = $uploadDir . '/.htaccess';
        if (!file_exists($htaccess)) {
            file_put_contents($htaccess, "php_flag engine off\n<FilesMatch \"\\.(php|phtml|php[0-9]|pht|phar|cgi|pl)\$\">\nDeny from all\n</FilesMatch>\n");
        }

        $safeName = bin2hex(random_bytes(16)) . '.' . $ext;
        if (!move_uploaded_file($file['tmp_name'], $uploadDir . '/' . $safeName)) fail('ذخیره فایل ناموفق بود', 500);

        reply(['ok' => true, 'path' => 'uploads/' . $safeName, 'name' => $file['name']]);
    }

    // ---------- مالی: دریافت و پرداخت، حساب‌ها، سرفصل‌ها، بودجه (add_finance.sql) ----------
    // کاربری که «همهٔ واحدها» ندارد فقط حساب‌ها، تراکنش‌ها و بودجهٔ واحد خودش را می‌بیند و ثبت می‌کند.
    case 'fin_data': {
        require_cap($pdo, 'finance');
        $all = fin_all_units($pdo);
        $my = fin_my_unit($pdo);
        $out = ['ready' => true, 'myUnit' => $my, 'allUnits' => $all];
        try {
            $out['categories'] = $pdo->query("SELECT * FROM fin_categories ORDER BY sort_order, id")->fetchAll();
            $out['settings'] = $pdo->query("SELECT k, v FROM fin_settings")->fetchAll(PDO::FETCH_KEY_PAIR);
            if ($all) {
                $out['accounts'] = $pdo->query("SELECT * FROM fin_accounts ORDER BY sort_order, id")->fetchAll();
                $out['transactions'] = $pdo->query("SELECT * FROM fin_transactions ORDER BY date_key DESC, id DESC")->fetchAll();
                $out['budgets'] = $pdo->query("SELECT * FROM fin_budgets")->fetchAll();
            } else {
                $st = $pdo->prepare("SELECT * FROM fin_accounts WHERE unit_id=? ORDER BY sort_order, id"); $st->execute([$my]);
                $out['accounts'] = $st->fetchAll();
                $st = $pdo->prepare("SELECT t.* FROM fin_transactions t WHERE t.unit_id=? OR t.account_id IN (SELECT id FROM fin_accounts WHERE unit_id=?) OR t.to_account_id IN (SELECT id FROM fin_accounts WHERE unit_id=?) ORDER BY t.date_key DESC, t.id DESC");
                $st->execute([$my, $my, $my]);
                $out['transactions'] = $st->fetchAll();
                $st = $pdo->prepare("SELECT * FROM fin_budgets WHERE unit_id=?"); $st->execute([$my]);
                $out['budgets'] = $st->fetchAll();
            }
        } catch (PDOException $e) {
            $out = ['ready' => false, 'myUnit' => $my, 'allUnits' => $all, 'categories' => [], 'settings' => [], 'accounts' => [], 'transactions' => [], 'budgets' => []];
        }
        reply($out);
    }
    // نرخ مالیات بر ارزش افزوده برای فرم فروش (کاربر فروش ممکن است دسترسی مالی نداشته باشد)
    case 'fin_vat_get': {
        require_login();
        try { $v = $pdo->query("SELECT v FROM fin_settings WHERE k='vatRate'")->fetchColumn(); } catch (PDOException $e) { $v = false; }
        reply(['vatRate' => $v === false ? null : (float)$v]);
    }
    case 'fin_txn_save': {
        $in = input();
        $id = (int)($in['id'] ?? 0);
        $old = null;
        if ($id) {
            require_cap($pdo, ['finance__edit', 'finance__record']);
            $st = $pdo->prepare("SELECT * FROM fin_transactions WHERE id=?"); $st->execute([$id]);
            $old = $st->fetch();
            if (!$old) fail('سند یافت نشد', 404);
            if (!has_cap($pdo, 'finance__edit') && (int)$old['created_by'] !== (int)$_SESSION['user_id']) fail('فقط سندهای ثبت‌شدهٔ خودتان را می‌توانید ویرایش کنید', 403);
            if ($old['unit_id'] !== null && !fin_all_units($pdo) && (int)$old['unit_id'] !== fin_my_unit($pdo)) fail('این سند مربوط به واحد دیگری است', 403);
        } else require_cap($pdo, 'finance__record');
        $kind = in_array($in['kind'] ?? '', ['receipt', 'payment', 'transfer'], true) ? $in['kind'] : fail('نوع سند نامعتبر است');
        $amount = (int)($in['amount'] ?? 0);
        if ($amount <= 0) fail('مبلغ را وارد کنید');
        if (empty($in['year']) || empty($in['month']) || empty($in['day'])) fail('تاریخ را انتخاب کنید');
        $dk = fin_date_key($in['year'], $in['month'], $in['day']);
        $lock = fin_lock_key($pdo);
        if ($lock && ($dk <= $lock || ($old && (int)$old['date_key'] <= $lock))) fail('اسناد تا تاریخ قفل دوره بسته شده‌اند و قابل ثبت یا تغییر نیستند');
        $acc = (int)($in['accountId'] ?? 0);
        if (!$acc || !fin_account_ok($pdo, $acc)) fail('حساب را انتخاب کنید');
        $to = null;
        if ($kind === 'transfer') {
            $to = (int)($in['toAccountId'] ?? 0);
            if (!$to || $to === $acc || !fin_account_ok($pdo, $to)) fail('حساب مقصد انتقال را انتخاب کنید');
        }
        $unit = !empty($in['unitId']) ? (int)$in['unitId'] : null;
        if (!fin_all_units($pdo)) $unit = fin_my_unit($pdo) ?: fail('واحد شما در پروفایل کاربر مشخص نیست');
        if ($kind === 'transfer') $unit = null;
        $cat = ($kind !== 'transfer' && !empty($in['categoryId'])) ? (int)$in['categoryId'] : null;
        $person = ($kind !== 'transfer' && !empty($in['personId'])) ? (int)$in['personId'] : null;
        $sale = ($kind === 'receipt' && !empty($in['saleId'])) ? (int)$in['saleId'] : null;
        if ($kind !== 'transfer' && !$cat && !$person) fail('«بابت» یا «طرف حساب» را مشخص کنید');
        $status = in_array($in['status'] ?? '', ['pending', 'in_progress', 'done'], true) ? $in['status'] : 'done';
        $method = in_array($in['method'] ?? '', ['cash', 'card', 'transfer', 'cheque'], true) ? $in['method'] : 'transfer';
        $year = fa2en($in['year']);
        if ($kind === 'payment') fin_budget_guard($pdo, $cat, $unit, $year, $dk, $amount, $id);
        $vals = [$kind, $year, $in['month'], fa2en($in['day']), $dk, $amount, $acc, $to, $person, $cat, $unit, $sale, $method,
            mb_substr((string)($in['refNo'] ?? ''), 0, 60) ?: null, $method === 'cheque' ? (mb_substr((string)($in['chequeNo'] ?? ''), 0, 40) ?: null) : null,
            $method === 'cheque' && !empty($in['dueYear']) ? $in['dueYear'] : null, $method === 'cheque' && !empty($in['dueMonth']) ? $in['dueMonth'] : null, $method === 'cheque' && !empty($in['dueDay']) ? $in['dueDay'] : null,
            $status, (string)($in['note'] ?? ''), mb_substr((string)($in['filePath'] ?? ''), 0, 255) ?: null, mb_substr((string)($in['fileName'] ?? ''), 0, 255) ?: null, !empty($in['reconciled']) ? 1 : 0];
        try {
            if ($id) {
                $vals[] = $_SESSION['user_id'] ?? null; $vals[] = $id;
                $pdo->prepare("UPDATE fin_transactions SET kind=?, year=?, month=?, day=?, date_key=?, amount=?, account_id=?, to_account_id=?, person_id=?, category_id=?, unit_id=?, sale_id=?, method=?, ref_no=?, cheque_no=?, due_year=?, due_month=?, due_day=?, status=?, note=?, file_path=?, file_name=?, reconciled=?, updated_by=? WHERE id=?")->execute($vals);
                if ((string)$old['year'] !== (string)$year) {
                    $st = $pdo->prepare("SELECT COALESCE(MAX(doc_no),0)+1 FROM fin_transactions WHERE year=? AND id<>?"); $st->execute([$year, $id]);
                    $pdo->prepare("UPDATE fin_transactions SET doc_no=? WHERE id=?")->execute([(int)$st->fetchColumn(), $id]);
                }
                fin_txn_link_purchase($pdo, $id, $kind, $in);
                reply(['ok' => true, 'id' => $id]);
            }
            $st = $pdo->prepare("SELECT COALESCE(MAX(doc_no),0)+1 FROM fin_transactions WHERE year=?"); $st->execute([$year]);
            $vals[] = (int)$st->fetchColumn(); $vals[] = $_SESSION['user_id'] ?? null;
            $pdo->prepare("INSERT INTO fin_transactions (kind, year, month, day, date_key, amount, account_id, to_account_id, person_id, category_id, unit_id, sale_id, method, ref_no, cheque_no, due_year, due_month, due_day, status, note, file_path, file_name, reconciled, doc_no, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")->execute($vals);
            $newId = (int)$pdo->lastInsertId();
            fin_txn_link_purchase($pdo, $newId, $kind, $in);
            reply(['ok' => true, 'id' => $newId]);
        } catch (PDOException $e) { fail('جدول‌های مالی ساخته نشده‌اند — add_finance.sql را اجرا کنید', 500); }
    }
    case 'fin_txn_delete': {
        require_cap($pdo, ['finance__edit', 'finance__record']);
        $in = input();
        $st = $pdo->prepare("SELECT * FROM fin_transactions WHERE id=?"); $st->execute([(int)($in['id'] ?? 0)]);
        $old = $st->fetch();
        if (!$old) reply(['ok' => true]);
        if (!has_cap($pdo, 'finance__edit') && (int)$old['created_by'] !== (int)$_SESSION['user_id']) fail('فقط سندهای ثبت‌شدهٔ خودتان را می‌توانید حذف کنید', 403);
        if ($old['unit_id'] !== null && !fin_all_units($pdo) && (int)$old['unit_id'] !== fin_my_unit($pdo)) fail('این سند مربوط به واحد دیگری است', 403);
        $lock = fin_lock_key($pdo);
        if ($lock && (int)$old['date_key'] <= $lock) fail('اسناد تا تاریخ قفل دوره بسته شده‌اند و قابل حذف نیستند');
        $pdo->prepare("DELETE FROM fin_transactions WHERE id=?")->execute([(int)$old['id']]);
        reply(['ok' => true]);
    }
    case 'fin_account_save': {
        require_cap($pdo, 'finance__settings');
        $in = input();
        $name = mb_substr(trim((string)($in['name'] ?? '')), 0, 120);
        if ($name === '') fail('نام حساب را وارد کنید');
        $vals = [$name, in_array($in['kind'] ?? '', ['cash', 'bank', 'petty'], true) ? $in['kind'] : 'bank', !empty($in['unitId']) ? (int)$in['unitId'] : null,
            mb_substr(fa2en((string)($in['accountNo'] ?? '')), 0, 60) ?: null, (int)($in['opening'] ?? 0), isset($in['active']) && !$in['active'] ? 0 : 1];
        try {
            if (!empty($in['id'])) {
                $vals[] = (int)$in['id'];
                $pdo->prepare("UPDATE fin_accounts SET name=?, kind=?, unit_id=?, account_no=?, opening_balance=?, active=? WHERE id=?")->execute($vals);
                reply(['ok' => true, 'id' => (int)$in['id']]);
            }
            $vals[] = (int)$pdo->query("SELECT COALESCE(MAX(sort_order),0)+1 FROM fin_accounts")->fetchColumn();
            $pdo->prepare("INSERT INTO fin_accounts (name, kind, unit_id, account_no, opening_balance, active, sort_order) VALUES (?,?,?,?,?,?,?)")->execute($vals);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        } catch (PDOException $e) { fail('جدول‌های مالی ساخته نشده‌اند — add_finance.sql را اجرا کنید', 500); }
    }
    case 'fin_account_delete': {
        require_cap($pdo, 'finance__settings');
        $in = input();
        $st = $pdo->prepare("SELECT COUNT(*) FROM fin_transactions WHERE account_id=? OR to_account_id=?"); $st->execute([(int)$in['id'], (int)$in['id']]);
        if ((int)$st->fetchColumn()) fail('این حساب گردش دارد و حذف نمی‌شود — به‌جای حذف، غیرفعالش کنید');
        $pdo->prepare("DELETE FROM fin_accounts WHERE id=?")->execute([(int)$in['id']]);
        reply(['ok' => true]);
    }
    case 'fin_category_save': {
        require_cap($pdo, 'finance__settings');
        $in = input();
        $name = mb_substr(trim((string)($in['name'] ?? '')), 0, 120);
        if ($name === '') fail('نام سرفصل را وارد کنید');
        $vals = [$name, in_array($in['type'] ?? '', ['expense', 'income', 'balance'], true) ? $in['type'] : 'expense', !empty($in['parentId']) ? (int)$in['parentId'] : null,
            mb_substr(fa2en((string)($in['code'] ?? '')), 0, 20) ?: null, !empty($in['ctrl']) ? 1 : 0, isset($in['active']) && !$in['active'] ? 0 : 1];
        try {
            if (!empty($in['id'])) {
                $vals[] = (int)$in['id'];
                $pdo->prepare("UPDATE fin_categories SET name=?, type=IF(sys IS NULL, ?, type), parent_id=?, code=?, ctrl=?, active=? WHERE id=?")->execute($vals);
                reply(['ok' => true, 'id' => (int)$in['id']]);
            }
            $vals[] = (int)$pdo->query("SELECT COALESCE(MAX(sort_order),0)+1 FROM fin_categories")->fetchColumn();
            $pdo->prepare("INSERT INTO fin_categories (name, type, parent_id, code, ctrl, active, sort_order) VALUES (?,?,?,?,?,?,?)")->execute($vals);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        } catch (PDOException $e) { fail('جدول‌های مالی ساخته نشده‌اند — add_finance.sql را اجرا کنید', 500); }
    }
    case 'fin_category_delete': {
        require_cap($pdo, 'finance__settings');
        $in = input();
        $cid = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT (SELECT COUNT(*) FROM fin_transactions WHERE category_id=?) + (SELECT COUNT(*) FROM fin_categories WHERE parent_id=?) + (SELECT COUNT(*) FROM fin_categories WHERE id=? AND sys IS NOT NULL)");
        $st->execute([$cid, $cid, $cid]);
        if ((int)$st->fetchColumn()) fail('این سرفصل استفاده شده (یا زیرمجموعه دارد) و حذف نمی‌شود — به‌جای حذف، غیرفعالش کنید');
        $pdo->prepare("DELETE FROM fin_budgets WHERE category_id=?")->execute([$cid]);
        $pdo->prepare("DELETE FROM fin_categories WHERE id=?")->execute([$cid]);
        reply(['ok' => true]);
    }
    case 'fin_category_reorder': {
        require_cap($pdo, 'finance__settings');
        $in = input();
        $st = $pdo->prepare("UPDATE fin_categories SET sort_order=? WHERE id=?");
        foreach ((array)($in['order'] ?? []) as $i => $cid) $st->execute([$i + 1, (int)$cid]);
        reply(['ok' => true]);
    }
    case 'fin_account_reorder': {
        require_cap($pdo, 'finance__settings');
        $in = input();
        $st = $pdo->prepare("UPDATE fin_accounts SET sort_order=? WHERE id=?");
        foreach ((array)($in['order'] ?? []) as $i => $aid) $st->execute([$i + 1, (int)$aid]);
        reply(['ok' => true]);
    }
    // بودجه: چند خانه (سرفصل × ماه) از یک سال و یک واحد؛ unitId = 0 → کل شرکت (بودجهٔ درآمد)
    case 'fin_budget_save': {
        require_cap($pdo, 'finance__budget');
        $in = input();
        $year = fa2en($in['year'] ?? '');
        $unit = (int)($in['unitId'] ?? 0);
        if (!preg_match('/^\d{4}$/', $year)) fail('سال نامعتبر است');
        if (!fin_all_units($pdo) && ($unit === 0 || $unit !== fin_my_unit($pdo))) fail('فقط بودجهٔ واحد خودتان را می‌توانید تنظیم کنید', 403);
        try {
            $up = $pdo->prepare("INSERT INTO fin_budgets (year, month, category_id, unit_id, amount) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE amount=VALUES(amount)");
            $del = $pdo->prepare("DELETE FROM fin_budgets WHERE year=? AND month=? AND category_id=? AND unit_id=?");
            foreach ((array)($in['cells'] ?? []) as $c) {
                $m = (int)($c['month'] ?? 0); $cat = (int)($c['catId'] ?? 0); $amt = max(0, (int)($c['amount'] ?? 0));
                if ($m < 1 || $m > 12 || !$cat) continue;
                if ($amt) $up->execute([$year, $m, $cat, $unit, $amt]); else $del->execute([$year, $m, $cat, $unit]);
            }
        } catch (PDOException $e) { fail('جدول‌های مالی ساخته نشده‌اند — add_finance.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    case 'fin_settings_save': {
        require_cap($pdo, 'finance__settings');
        $in = input();
        $allowed = ['vatRate', 'lockYear', 'lockMonth', 'lockDay'];
        try {
            $st = $pdo->prepare("INSERT INTO fin_settings (k, v) VALUES (?,?) ON DUPLICATE KEY UPDATE v=VALUES(v)");
            foreach ((array)($in['values'] ?? []) as $k => $v) if (in_array($k, $allowed, true)) $st->execute([$k, fa2en((string)$v)]);
        } catch (PDOException $e) { fail('جدول‌های مالی ساخته نشده‌اند — add_finance.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }

    // ---------- خرید و انبار (add_purchases_inventory.sql) ----------
    case 'inv_data': {
        require_cap($pdo, ['purchasing', 'finance']);
        $out = ['ready' => true];
        try {
            $out['purchases'] = $pdo->query("SELECT * FROM fin_purchases ORDER BY date_key DESC, id DESC")->fetchAll();
            $out['items'] = $pdo->query("SELECT * FROM fin_purchase_items ORDER BY purchase_id, id")->fetchAll();
            $out['adjust'] = $pdo->query("SELECT * FROM fin_stock_adjust ORDER BY date_key, id")->fetchAll();
            $out['paid'] = $pdo->query("SELECT purchase_id, SUM(IF(status='done', amount, 0)) AS paid, SUM(IF(status='done', 0, amount)) AS open FROM fin_transactions WHERE purchase_id IS NOT NULL GROUP BY purchase_id")->fetchAll();
        } catch (PDOException $e) { $out = ['ready' => false, 'purchases' => [], 'items' => [], 'adjust' => [], 'paid' => []]; }
        $out['allUnits'] = fin_all_units($pdo);
        $out['myUnit'] = fin_my_unit($pdo);
        try {
            $out['categories'] = $pdo->query("SELECT * FROM fin_categories ORDER BY sort_order, id")->fetchAll();
            $v = $pdo->query("SELECT v FROM fin_settings WHERE k='vatRate'")->fetchColumn();
            $out['vatRate'] = $v === false ? null : (float)$v;
        } catch (PDOException $e) { $out['categories'] = []; }
        reply($out);
    }
    // موجودی هر کالا (برای هشدار فروش بیش از موجودی؛ کاربر فروش هم می‌خواند)
    case 'stock_levels': {
        require_login();
        try {
            $rows = $pdo->query("SELECT p.id,
                COALESCE((SELECT SUM(a.qty) FROM fin_stock_adjust a WHERE a.product_id=p.id),0)
              + COALESCE((SELECT SUM(i.qty) FROM fin_purchase_items i WHERE i.kind='stock' AND i.product_id=p.id),0)
              - COALESCE((SELECT SUM(si.qty) FROM sale_items si WHERE si.product_id=p.id),0) AS qty
              FROM products p WHERE p.is_stock=1")->fetchAll(PDO::FETCH_KEY_PAIR);
        } catch (PDOException $e) { $rows = null; }
        reply(['levels' => $rows]);
    }
    case 'inv_purchase_save': {
        require_cap($pdo, 'purchasing__record');
        $in = input();
        $id = (int)($in['id'] ?? 0);
        $supplier = (int)($in['supplierId'] ?? 0);
        if (!$supplier) fail('تأمین‌کننده را انتخاب کنید');
        if (empty($in['year']) || empty($in['month']) || empty($in['day'])) fail('تاریخ را انتخاب کنید');
        $dk = fin_date_key($in['year'], $in['month'], $in['day']);
        $year = fa2en($in['year']);
        $unit = !empty($in['unitId']) ? (int)$in['unitId'] : null;
        if (!fin_all_units($pdo)) $unit = fin_my_unit($pdo) ?: fail('واحد شما در پروفایل کاربر مشخص نیست');
        if (!$unit) fail('واحد را انتخاب کنید');
        $lock = fin_lock_key($pdo);
        if ($lock && $dk <= $lock) fail('اسناد تا تاریخ قفل دوره بسته شده‌اند');
        if ($id) {
            $st = $pdo->prepare("SELECT date_key FROM fin_purchases WHERE id=?"); $st->execute([$id]);
            $oldKey = $st->fetchColumn();
            if ($oldKey === false) fail('فاکتور یافت نشد', 404);
            if ($lock && (int)$oldKey <= $lock) fail('این فاکتور در دورهٔ قفل‌شده است');
        }
        $items = [];
        foreach ((array)($in['items'] ?? []) as $it) {
            $kind = ($it['kind'] ?? '') === 'expense' ? 'expense' : 'stock';
            $qty = round((float)fa2en($it['qty'] ?? 0), 2);
            $cost = (int)($it['unitCost'] ?? 0);
            if ($qty <= 0 || $cost < 0) continue;
            $pid = $kind === 'stock' ? (int)($it['productId'] ?? 0) : null;
            $cid = $kind === 'expense' ? (int)($it['categoryId'] ?? 0) : null;
            if ($kind === 'stock' && !$pid) fail('برای هر ردیف کالا، کالا را انتخاب کنید');
            if ($kind === 'expense' && !$cid) fail('برای هر ردیف هزینه، سرفصل را انتخاب کنید');
            $items[] = [$kind, $pid, $cid, mb_substr((string)($it['description'] ?? ''), 0, 255), $qty, $cost, max(0, (int)($it['discount'] ?? 0)), max(0, (int)($it['tax'] ?? 0))];
        }
        if (!$items) fail('حداقل یک ردیف با تعداد و مبلغ وارد کنید');
        // کنترل بودجه: کالا ← «خرید کالا»، هزینه ← سرفصل خودش (بدون مالیات)
        $byCat = [];
        try { $stockCat = (int)$pdo->query("SELECT id FROM fin_categories WHERE sys='stock'")->fetchColumn(); } catch (PDOException $e) { $stockCat = 0; }
        foreach ($items as $it) { $c = $it[0] === 'stock' ? $stockCat : $it[2]; if ($c) $byCat[$c] = ($byCat[$c] ?? 0) + (int)round($it[4] * $it[5] - $it[6]); }
        foreach ($byCat as $c => $amt) fin_budget_guard($pdo, $c, $unit, $year, $dk, $amt, 0, $id);
        try {
            $pdo->beginTransaction();
            $vals = [$supplier, $unit, $year, $in['month'], fa2en($in['day']), $dk, mb_substr(fa2en((string)($in['refNo'] ?? '')), 0, 60) ?: null, (string)($in['note'] ?? ''),
                mb_substr((string)($in['filePath'] ?? ''), 0, 255) ?: null, mb_substr((string)($in['fileName'] ?? ''), 0, 255) ?: null];
            if ($id) {
                $vals[] = $id;
                $pdo->prepare("UPDATE fin_purchases SET supplier_id=?, unit_id=?, year=?, month=?, day=?, date_key=?, ref_no=?, note=?, file_path=?, file_name=? WHERE id=?")->execute($vals);
                $pdo->prepare("DELETE FROM fin_purchase_items WHERE purchase_id=?")->execute([$id]);
            } else {
                $st = $pdo->prepare("SELECT COALESCE(MAX(doc_no),0)+1 FROM fin_purchases WHERE year=?"); $st->execute([$year]);
                $vals[] = (int)$st->fetchColumn(); $vals[] = $_SESSION['user_id'] ?? null;
                $pdo->prepare("INSERT INTO fin_purchases (supplier_id, unit_id, year, month, day, date_key, ref_no, note, file_path, file_name, doc_no, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")->execute($vals);
                $id = (int)$pdo->lastInsertId();
            }
            $ins = $pdo->prepare("INSERT INTO fin_purchase_items (purchase_id, kind, product_id, category_id, description, qty, unit_cost, discount, tax) VALUES (?,?,?,?,?,?,?,?,?)");
            foreach ($items as $it) $ins->execute(array_merge([$id], $it));
            $pdo->commit();
        } catch (PDOException $e) { if ($pdo->inTransaction()) $pdo->rollBack(); fail('جدول‌های خرید ساخته نشده‌اند — add_purchases_inventory.sql را اجرا کنید', 500); }
        reply(['ok' => true, 'id' => $id]);
    }
    case 'inv_purchase_delete': {
        require_cap($pdo, 'purchasing__record');
        $in = input();
        $pid = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT date_key FROM fin_purchases WHERE id=?"); $st->execute([$pid]);
        $dk = $st->fetchColumn();
        $lock = fin_lock_key($pdo);
        if ($dk !== false && $lock && (int)$dk <= $lock) fail('این فاکتور در دورهٔ قفل‌شده است و حذف نمی‌شود');
        $pdo->prepare("DELETE FROM fin_purchase_items WHERE purchase_id=?")->execute([$pid]);
        $pdo->prepare("DELETE FROM fin_purchases WHERE id=?")->execute([$pid]);
        // پرداخت‌های این فاکتور حذف نمی‌شوند؛ پیش‌پرداخت به تأمین‌کننده می‌مانند
        try { $pdo->prepare("UPDATE fin_transactions SET purchase_id=NULL WHERE purchase_id=?")->execute([$pid]); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }
    case 'inv_adjust_save': {
        require_cap($pdo, 'purchasing__adjust');
        $in = input();
        $qty = round((float)fa2en($in['qty'] ?? 0), 2);
        if (!(int)($in['productId'] ?? 0) || !$qty) fail('کالا و تعداد را وارد کنید');
        if (empty($in['year']) || empty($in['month']) || empty($in['day'])) fail('تاریخ را انتخاب کنید');
        $dk = fin_date_key($in['year'], $in['month'], $in['day']);
        $lock = fin_lock_key($pdo);
        if ($lock && $dk <= $lock) fail('اسناد تا تاریخ قفل دوره بسته شده‌اند');
        $kind = ($in['kind'] ?? '') === 'opening' ? 'opening' : 'adjust';
        $vals = [$kind, (int)$in['productId'], fa2en($in['year']), $in['month'], fa2en($in['day']), $dk, $qty, max(0, (int)($in['unitCost'] ?? 0)), mb_substr((string)($in['note'] ?? ''), 0, 255)];
        try {
            if (!empty($in['id'])) {
                $vals[] = (int)$in['id'];
                $pdo->prepare("UPDATE fin_stock_adjust SET kind=?, product_id=?, year=?, month=?, day=?, date_key=?, qty=?, unit_cost=?, note=? WHERE id=?")->execute($vals);
                reply(['ok' => true, 'id' => (int)$in['id']]);
            }
            $vals[] = $_SESSION['user_id'] ?? null;
            $pdo->prepare("INSERT INTO fin_stock_adjust (kind, product_id, year, month, day, date_key, qty, unit_cost, note, created_by) VALUES (?,?,?,?,?,?,?,?,?,?)")->execute($vals);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        } catch (PDOException $e) { fail('جدول‌های انبار ساخته نشده‌اند — add_purchases_inventory.sql را اجرا کنید', 500); }
    }
    case 'inv_adjust_delete': {
        require_cap($pdo, 'purchasing__adjust');
        $in = input();
        $st = $pdo->prepare("SELECT date_key FROM fin_stock_adjust WHERE id=?"); $st->execute([(int)($in['id'] ?? 0)]);
        $dk = $st->fetchColumn();
        $lock = fin_lock_key($pdo);
        if ($dk !== false && $lock && (int)$dk <= $lock) fail('این سند در دورهٔ قفل‌شده است');
        $pdo->prepare("DELETE FROM fin_stock_adjust WHERE id=?")->execute([(int)($in['id'] ?? 0)]);
        reply(['ok' => true]);
    }

    // ---------- بازاریابی (آزمایشی): جدول‌های جانبی mk_* (database/migrations/add_marketing_lab.sql) ----------
    case 'mk_data': {
        require_cap($pdo, 'marketingLab');
        $out = ['ready' => true];
        foreach (['leads' => 'SELECT * FROM mk_leads ORDER BY id DESC', 'channel_meta' => 'SELECT * FROM mk_channel_meta', 'ad_meta' => 'SELECT * FROM mk_ad_meta',
                  'campaign_meta' => 'SELECT * FROM mk_campaign_meta', 'attribution' => 'SELECT * FROM mk_attribution', 'settings' => 'SELECT * FROM mk_settings',
                  'interactions' => 'SELECT * FROM mk_interactions ORDER BY id', 'notes' => 'SELECT * FROM notes ORDER BY id'] as $k => $sql) {
            try { $out[$k] = $pdo->query($sql)->fetchAll(); }
            catch (PDOException $e) { $out[$k] = []; $out['ready'] = false; }
        }
        reply($out);
    }
    case 'mk_leads_save': {
        require_cap($pdo, ['marketingLab__leads', 'marketingLab__manage']);
        $in = input();
        $name = mb_substr(trim((string)($in['name'] ?? '')), 0, 150);
        if ($name === '' && !empty($in['customerId'])) {
            $st = $pdo->prepare("SELECT name FROM customers WHERE id=?"); $st->execute([(int)$in['customerId']]); $name = (string)($st->fetchColumn() ?: '');
        }
        if ($name === '') fail('شخص فرصت مشخص نیست');
        $stages = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'];
        $stage = in_array($in['stage'] ?? '', $stages, true) ? $in['stage'] : 'new';
        $intOrNull = function ($v) { return !empty($v) ? (int)$v : null; };
        $vals = [$name, mb_substr((string)($in['phone'] ?? ''), 0, 30), $in['year'] ?? null, $in['month'] ?? null, $in['day'] ?? null,
            $intOrNull($in['channelId'] ?? null), $intOrNull($in['campaignId'] ?? null), $intOrNull($in['adId'] ?? null), $intOrNull($in['productId'] ?? null),
            $intOrNull($in['ownerId'] ?? null), $stage, $stage === 'lost' ? mb_substr((string)($in['lostReason'] ?? ''), 0, 150) : null,
            $intOrNull($in['customerId'] ?? null), (string)($in['note'] ?? '')];
        // فرصت: چند محصول و نوع (جدید / خرید مجدد) — فقط اگر add_opportunities.sql اجرا شده باشد
        $hasOpp = false;
        try { $hasOpp = (bool)$pdo->query("SHOW COLUMNS FROM mk_leads LIKE 'product_ids'")->fetch(); } catch (PDOException $e) {}
        $pids = implode(',', array_filter(array_map('intval', is_array($in['productIds'] ?? null) ? $in['productIds'] : [])));
        $kind = ($in['oppKind'] ?? '') === 'repeat' ? 'repeat' : 'new';
        try {
            if (!empty($in['id'])) {
                $vals[] = (int)$in['id'];
                $pdo->prepare("UPDATE mk_leads SET name=?, phone=?, year=?, month=?, day=?, channel_id=?, campaign_id=?, ad_id=?, product_id=?, owner_user_id=?, stage=?, lost_reason=?, customer_id=?, note=? WHERE id=?")->execute($vals);
                $leadId = (int)$in['id'];
            } else {
                $vals[] = $_SESSION['user_id'] ?? null;
                $pdo->prepare("INSERT INTO mk_leads (name, phone, year, month, day, channel_id, campaign_id, ad_id, product_id, owner_user_id, stage, lost_reason, customer_id, note, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")->execute($vals);
                $leadId = (int)$pdo->lastInsertId();
            }
            if ($hasOpp && array_key_exists('productIds', $in)) $pdo->prepare("UPDATE mk_leads SET product_ids=?, opp_kind=? WHERE id=?")->execute([$pids ?: null, $kind, $leadId]);
            reply(['ok' => true, 'id' => $leadId]);
        } catch (PDOException $e) { fail('جدول‌های بازاریابی آزمایشی ساخته نشده‌اند — add_marketing_lab.sql را اجرا کنید', 500); }
    }
    case 'mk_leads_delete': {
        require_cap($pdo, ['marketingLab__leads', 'marketingLab__manage']);
        $in = input();
        $lid = (int)($in['id'] ?? 0);
        $pdo->prepare("DELETE FROM mk_leads WHERE id=?")->execute([$lid]);
        try { $pdo->prepare("DELETE FROM mk_interactions WHERE lead_id=?")->execute([$lid]); } catch (PDOException $e) {}
        try { $pdo->prepare("DELETE FROM notes WHERE entity_type='opportunity' AND entity_id=?")->execute([$lid]); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }
    // تعامل‌های یک فرصت (تماس، مراجعه، جلسه، واتس‌آپ، پیگیری)
    case 'mk_interactions_save': {
        require_cap($pdo, ['marketingLab__leads', 'marketingLab__manage']);
        $in = input();
        $kinds = ['تماس', 'مراجعه', 'جلسه', 'واتس‌آپ', 'پیگیری'];
        $kind = in_array($in['kind'] ?? '', $kinds, true) ? $in['kind'] : 'تماس';
        $done = !empty($in['done']) ? 1 : 0;
        $vals = [(int)($in['oppId'] ?? 0), $kind, (string)($in['text'] ?? ''), $in['dueYear'] ?: null, $in['dueMonth'] ?: null, $in['dueDay'] ?: null,
            preg_match('/^\d{2}:\d{2}$/', (string)($in['dueTime'] ?? '')) ? $in['dueTime'] : null, $done];
        try {
            if (!empty($in['id'])) {
                $vals[] = (int)$in['id'];
                $pdo->prepare("UPDATE mk_interactions SET lead_id=?, kind=?, text=?, due_year=?, due_month=?, due_day=?, due_time=?, done=?, done_at=IF(?=1, IFNULL(done_at, NOW()), NULL) WHERE id=?")
                    ->execute([$vals[0], $vals[1], $vals[2], $vals[3], $vals[4], $vals[5], $vals[6], $vals[7], $done, $vals[8]]);
                reply(['ok' => true, 'id' => (int)$in['id']]);
            }
            $pdo->prepare("INSERT INTO mk_interactions (lead_id, kind, text, due_year, due_month, due_day, due_time, done, done_at, user_id) VALUES (?,?,?,?,?,?,?,?,IF(?=1,NOW(),NULL),?)")
                ->execute([$vals[0], $vals[1], $vals[2], $vals[3], $vals[4], $vals[5], $vals[6], $vals[7], $done, $_SESSION['user_id'] ?? null]);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        } catch (PDOException $e) { fail('جدول تعامل‌ها ساخته نشده — add_opportunities.sql را اجرا کنید', 500); }
    }
    case 'mk_interactions_delete': {
        require_cap($pdo, ['marketingLab__leads', 'marketingLab__manage']);
        $in = input();
        try { $pdo->prepare("DELETE FROM mk_interactions WHERE id=?")->execute([(int)($in['id'] ?? 0)]); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }
    // بانک یادداشت‌ها: هر یادداشت به یک موجودیت وصل است (فعلاً فرصت و شخص)
    case 'notes_save': {
        require_cap($pdo, ['marketingLab__leads', 'marketingLab__manage']);
        $in = input();
        $type = in_array($in['entityType'] ?? '', ['opportunity', 'person'], true) ? $in['entityType'] : null;
        $text = trim((string)($in['text'] ?? ''));
        if (!$type || $text === '') fail('یادداشت نامعتبر است');
        try {
            if (!empty($in['id'])) {
                $pdo->prepare("UPDATE notes SET text=? WHERE id=?")->execute([$text, (int)$in['id']]);
                reply(['ok' => true, 'id' => (int)$in['id']]);
            }
            $pdo->prepare("INSERT INTO notes (entity_type, entity_id, text, user_id) VALUES (?,?,?,?)")->execute([$type, (int)($in['entityId'] ?? 0), $text, $_SESSION['user_id'] ?? null]);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        } catch (PDOException $e) { fail('جدول یادداشت‌ها ساخته نشده — add_opportunities.sql را اجرا کنید', 500); }
    }
    case 'notes_delete': {
        require_cap($pdo, ['marketingLab__leads', 'marketingLab__manage']);
        $in = input();
        try { $pdo->prepare("DELETE FROM notes WHERE id=?")->execute([(int)($in['id'] ?? 0)]); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }
    case 'mk_channel_meta_save': {
        require_cap($pdo, 'marketingLab__manage');
        $in = input();
        try {
            $pdo->prepare("INSERT INTO mk_channel_meta (channel_id, grp, is_paid) VALUES (?,?,?) ON DUPLICATE KEY UPDATE grp=VALUES(grp), is_paid=VALUES(is_paid)")
                ->execute([(int)$in['channelId'], mb_substr((string)($in['grp'] ?? ''), 0, 30), !empty($in['isPaid']) ? 1 : 0]);
        } catch (PDOException $e) { fail('جدول‌های بازاریابی آزمایشی ساخته نشده‌اند — add_marketing_lab.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    case 'mk_ad_meta_save': {
        require_cap($pdo, 'marketingLab__manage');
        $in = input();
        try {
            $pdo->prepare("INSERT INTO mk_ad_meta (ad_id, campaign_id, impressions, clicks) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE campaign_id=VALUES(campaign_id), impressions=VALUES(impressions), clicks=VALUES(clicks)")
                ->execute([(int)$in['adId'], !empty($in['campaignId']) ? (int)$in['campaignId'] : null, max(0, (int)($in['impressions'] ?? 0)), max(0, (int)($in['clicks'] ?? 0))]);
        } catch (PDOException $e) { fail('جدول‌های بازاریابی آزمایشی ساخته نشده‌اند — add_marketing_lab.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    case 'mk_campaign_meta_save': {
        require_cap($pdo, 'marketingLab__manage');
        $in = input();
        $ids = function ($v) { return implode(',', array_filter(array_map('intval', is_array($v) ? $v : []))); };
        try {
            $pdo->prepare("INSERT INTO mk_campaign_meta (run_id, objective, start_year, start_month, start_day, end_year, end_month, end_day, budget, channel_ids, segment_id, product_ids, target_leads, target_revenue, manual_leads, owner_user_id)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                ON DUPLICATE KEY UPDATE objective=VALUES(objective), start_year=VALUES(start_year), start_month=VALUES(start_month), start_day=VALUES(start_day),
                  end_year=VALUES(end_year), end_month=VALUES(end_month), end_day=VALUES(end_day), budget=VALUES(budget), channel_ids=VALUES(channel_ids),
                  segment_id=VALUES(segment_id), product_ids=VALUES(product_ids), target_leads=VALUES(target_leads), target_revenue=VALUES(target_revenue),
                  manual_leads=VALUES(manual_leads), owner_user_id=VALUES(owner_user_id)")
                ->execute([(int)$in['runId'], mb_substr((string)($in['objective'] ?? ''), 0, 20),
                    $in['startYear'] ?: null, $in['startMonth'] ?: null, $in['startDay'] ?: null, $in['endYear'] ?: null, $in['endMonth'] ?: null, $in['endDay'] ?: null,
                    max(0, (int)($in['budget'] ?? 0)), $ids($in['channelIds'] ?? []), !empty($in['segmentId']) ? (int)$in['segmentId'] : null, $ids($in['productIds'] ?? []),
                    max(0, (int)($in['targetLeads'] ?? 0)), max(0, (int)($in['targetRevenue'] ?? 0)), max(0, (int)($in['manualLeads'] ?? 0)),
                    !empty($in['ownerId']) ? (int)$in['ownerId'] : null]);
        } catch (PDOException $e) { fail('جدول‌های بازاریابی آزمایشی ساخته نشده‌اند — add_marketing_lab.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    case 'mk_attribution_save': {
        require_cap($pdo, 'marketingLab__manage');
        $in = input();
        $cid = (int)($in['customerId'] ?? 0);
        $ch = !empty($in['channelId']) ? (int)$in['channelId'] : null;
        $cp = !empty($in['campaignId']) ? (int)$in['campaignId'] : null;
        try {
            if ($ch === null && $cp === null) $pdo->prepare("DELETE FROM mk_attribution WHERE customer_id=?")->execute([$cid]);
            else $pdo->prepare("INSERT INTO mk_attribution (customer_id, channel_id, campaign_id) VALUES (?,?,?) ON DUPLICATE KEY UPDATE channel_id=VALUES(channel_id), campaign_id=VALUES(campaign_id)")->execute([$cid, $ch, $cp]);
        } catch (PDOException $e) { fail('جدول‌های بازاریابی آزمایشی ساخته نشده‌اند — add_marketing_lab.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    case 'mk_settings_save': {
        require_cap($pdo, 'marketingLab__manage');
        $in = input();
        $k = mb_substr(trim((string)($in['key'] ?? '')), 0, 60);
        if ($k === '') fail('کلید لازم است');
        try { $pdo->prepare("INSERT INTO mk_settings (k, v) VALUES (?,?) ON DUPLICATE KEY UPDATE v=VALUES(v)")->execute([$k, json_encode($in['value'] ?? null, JSON_UNESCAPED_UNICODE)]); }
        catch (PDOException $e) { fail('جدول‌های بازاریابی آزمایشی ساخته نشده‌اند — add_marketing_lab.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }

    // ---------- DATABASE MAINTENANCE (Settings > Database — admin only; engine in database/lib.php) ----------
    case 'db_status': {
        require_role('admin');
        require_once __DIR__ . '/database/lib.php';
        try { reply(dk_status($pdo) + ['backups' => dk_backups_list()]); }
        catch (Throwable $e) { fail($e->getMessage(), 500); }
    }
    case 'db_backup': {
        require_role('admin');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        require_once __DIR__ . '/database/lib.php';
        @set_time_limit(600);
        try { $b = dk_backup($pdo, 'manual'); unset($b['path'], $b['counts']); reply($b); }
        catch (Throwable $e) { fail('بکاپ گرفته نشد: ' . $e->getMessage(), 500); }
    }
    case 'db_migrate': {
        require_role('admin');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        require_once __DIR__ . '/database/lib.php';
        @set_time_limit(600);
        try { reply(dk_migrate($pdo, (int)$_SESSION['user_id'])); }
        catch (Throwable $e) { fail($e->getMessage(), 500); }
    }

    default:
        fail('عملیات نامعتبر', 404);
}
