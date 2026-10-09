<?php
// Dentik API — shared helpers (input, replies, audit log, permissions, finance/inventory helpers). Included by api.php.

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
    $allowed = array_column($stmt->fetchAll(), 'page_id');
    // app_permissions (migration 0004): a key marked 'inherit' that this role has no row for follows its page
    foreach (perm_inherit_rows($pdo, $roleId) as $r) {
        if (in_array($r['parent_key'], $allowed, true)) $allowed[] = $r['perm_key'];
    }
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
function has_cap($pdo, $key) {
    if (($_SESSION['role_id'] ?? null) === 'admin') return true;
    $stmt = $pdo->prepare("SELECT allowed FROM role_permissions WHERE role_id=? AND page_id=?");
    $stmt->execute([$_SESSION['role_id'] ?? '', $key]);
    $row = $stmt->fetch();
    if ($row) return (int)$row['allowed'] === 1;
    // no row: an 'inherit' key follows its page; everything else stays denied (as before)
    foreach (perm_inherit_rows($pdo, $_SESSION['role_id'] ?? '') as $r) {
        if ($r['perm_key'] === $key) return has_cap($pdo, $r['parent_key']);
    }
    return false;
}
// Fine-grained capability check (keys are the "page__cap" ids from the permissions page); any one of $keys is enough.
function require_cap($pdo, $keys) {
    require_login();
    foreach ((array)$keys as $k) if (has_cap($pdo, $k)) return;
    fail('دسترسی این کار را ندارید', 403);
}
// customers.person_type / referrer_id — only touched when the client sends them.
function save_person_extras($pdo, $id, $in) {
    if (array_key_exists('personType', $in))
        $pdo->prepare("UPDATE customers SET person_type=? WHERE id=?")->execute([in_array($in['personType'] ?? '', ['lead', 'customer', 'supplier', 'employee'], true) ? $in['personType'] : null, $id]);
    if (array_key_exists('referrerId', $in))
        $pdo->prepare("UPDATE customers SET referrer_id=? WHERE id=?")->execute([!empty($in['referrerId']) && (int)$in['referrerId'] !== (int)$id ? (int)$in['referrerId'] : null, $id]);
}
// activities.checklist_id is optional (needs processes_four_entities.sql); only touched when the client sends it.
function save_activity_checklist($pdo, $id, $in) {
    if (array_key_exists('checklistId', $in)) {
        try { $pdo->prepare("UPDATE activities SET checklist_id=? WHERE id=?")->execute([!empty($in['checklistId']) ? (int)$in['checklistId'] : null, $id]); }
        catch (PDOException $e) {}
    }
    // activities.advance_mode (migration 0005): 'manual' = tick each step, 'auto' = step done when its form and checklist are complete
    if (array_key_exists('advanceMode', $in)) {
        try { $pdo->prepare("UPDATE activities SET advance_mode=? WHERE id=?")->execute([$in['advanceMode'] === 'auto' ? 'auto' : 'manual', $id]); }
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

// ---------- کارهای دوره‌ای (0017): آخرین موعد هر کار تا امروز و ساختن تسک همان موعد ----------
function routine_month_len($mi) { return $mi <= 6 ? 31 : ($mi <= 11 ? 30 : 29); }
// [سال, نام ماه, روز, کلید تاریخ] آخرین موعد ≤ امروز، یا null
function routine_last_due($a, DateTime $now) {
    [$ty, $tm, $td] = jalali_of($now); $y = (int)$ty; $mi = array_search($tm, FIN_MONTHS, true) + 1; $d = (int)$td;
    $mk = fn($y, $mi, $d) => [(string)$y, FIN_MONTHS[$mi - 1], (string)$d, $y * 10000 + $mi * 100 + $d];
    switch ($a['schedule_type']) {
        case 'daily': return $mk($y, $mi, $d);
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
            // مسئول: سمت (یک نفر = خودش، چند نفر = صف مشترک)؛ وگرنه شخص تعیین‌شده
            $owner = 0; $queue = null; $queued = 0;
            $fallback = (int)($a['owner_user_id'] ?: (ctype_digit((string)$a['owner_role_id']) ? $a['owner_role_id'] : 0));
            if (!empty($a['position_id'])) {
                $u = position_users($pdo, $a['position_id']); $queue = (int)$a['position_id'];
                if (count($u) === 1) $owner = $u[0];
                else { $queued = 1; $owner = $u[0] ?? ($fallback ?: (int)($_SESSION['user_id'] ?? 0)); }   // صف: owner فقط به‌خاطر قید ستون
            } else $owner = $fallback;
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
// کار دوره‌ای (0017): سمت مسئول — فقط وقتی کلاینت بفرستد
function save_activity_routine($pdo, $id, $in) {
    if (!array_key_exists('positionId', $in)) return;
    try { $pdo->prepare("UPDATE activities SET position_id=? WHERE id=?")->execute([!empty($in['positionId']) ? (int)$in['positionId'] : null, $id]); } catch (PDOException $e) {}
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
    $st = $pdo->prepare("SELECT SUM(i.qty) FROM fin_purchase_items i JOIN fin_purchases p ON p.id=i.purchase_id WHERE i.kind='stock' AND i.product_id=? AND p.date_key<=? AND COALESCE(p.warehouse_id, ?)=?");
    $st->execute([$pid, $dk, $main, $wh]);
    $q += (float)$st->fetchColumn();
    try {   // پیش‌فاکتورها اثری بر موجودی ندارند (0011)
        $st = $pdo->prepare("SELECT si.qty, s.year, s.month, s.day FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE si.product_id=? AND COALESCE(s.warehouse_id, ?)=? AND s.doc_type<>'proforma'");
        $st->execute([$pid, $main, $wh]);
    } catch (PDOException $e) {
        $st = $pdo->prepare("SELECT si.qty, s.year, s.month, s.day FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE si.product_id=? AND COALESCE(s.warehouse_id, ?)=?");
        $st->execute([$pid, $main, $wh]);
    }
    foreach ($st->fetchAll() as $r) if (fin_date_key($r['year'], $r['month'], $r['day']) <= $dk) $q -= (float)$r['qty'];
    return round($q, 2);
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
