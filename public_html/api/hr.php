<?php
// Dentik API — منابع انسانی (migration 0014): کارکنان، چارت سازمانی، حضور و غیاب، مرخصی، مساعده، حقوق، پاداش خلق ارزش.
// دید هر کاربر: با «مدیریت کارکنان»، «حقوق» یا «تأیید همه» همهٔ کارکنان؛ وگرنه خودش و زیرمجموعه‌اش در چارت (سمت‌های زیر سمت‌های خودش).
// Included by api.php; reply() and fail() end the request.

function hr_me($pdo) {
    $uid = (int)($_SESSION['user_id'] ?? 0);
    if (!$uid) return null;
    try { $st = $pdo->prepare("SELECT * FROM hr_employees WHERE user_id=? AND active=1 ORDER BY id LIMIT 1"); $st->execute([$uid]); return $st->fetch() ?: null; }
    catch (PDOException $e) { return null; }
}
// دامنهٔ هر بخش منابع انسانی (کارمند، حضور، مرخصی، مساعده): «همه»، «تیم» (خودش و زیرمجموعه در چارت) یا فقط خودش
function hr_emp_scope($pdo, $entity) {
    if (has_cap($pdo, "$entity.all")) return null;
    $me = hr_me($pdo); $ids = $me ? [(int)$me['id']] : [];
    if (has_cap($pdo, "$entity.team")) $ids = array_values(array_unique(array_merge($ids, hr_subordinates($pdo, $me))));
    return $ids;
}
// کار روی پروندهٔ یک کارمند: دسترسی همان فعالیت و کارمند در دامنهٔ آن بخش
function hr_can($pdo, $entity, $act, $empId) {
    if (!has_cap($pdo, "$entity.$act")) return false;
    // پروندهٔ خودش را (جز درخواست مرخصی و مساعده که جدا بررسی می‌شود) فقط کسی که «همه» را دارد تغییر می‌دهد یا تأیید می‌کند
    $me = hr_me($pdo); if ($me && (int)$me['id'] === (int)$empId && !has_cap($pdo, "$entity.all")) return false;
    $sc = hr_emp_scope($pdo, $entity);
    return $sc === null || in_array((int)$empId, $sc, true);
}
function hr_all_scope($pdo) { return has_cap($pdo, 'employee.all'); }
// شناسهٔ کارکنان زیرمجموعهٔ یک کارمند (همهٔ سمت‌های زیر سمت او، تا هر عمق)
function hr_subordinates($pdo, $me) {
    if (!$me || !$me['position_id']) return [];
    $pos = $pdo->query("SELECT id, parent_id FROM hr_positions")->fetchAll();
    $under = []; $queue = [(int)$me['position_id']];
    while ($queue) { $p = array_shift($queue); foreach ($pos as $r) if ((int)$r['parent_id'] === $p && !isset($under[(int)$r['id']])) { $under[(int)$r['id']] = 1; $queue[] = (int)$r['id']; } }
    if (!$under) return [];
    $ids = implode(',', array_map('intval', array_keys($under)));
    return array_map('intval', $pdo->query("SELECT id FROM hr_employees WHERE position_id IN ($ids)")->fetchAll(PDO::FETCH_COLUMN));
}
// کارمندانی که کاربر فعلی می‌بیند؛ null = همه
function hr_scope($pdo) {
    if (hr_all_scope($pdo)) return null;
    $me = hr_me($pdo);
    return array_values(array_unique(array_merge($me ? [(int)$me['id']] : [], hr_subordinates($pdo, $me))));
}
// مدیر کارمند (یا کسی که تأیید همه دارد) می‌تواند حضور و درخواست‌هایش را مدیریت کند
function hr_can_manage($pdo, $empId, $entity = 'attendance', $act = 'edit') { return hr_can($pdo, $entity, $act, $empId); }
function hr_is_me($pdo, $empId) { $me = hr_me($pdo); return $me && (int)$me['id'] === (int)$empId; }
// نقش کاربر از سمتش می‌آید
function hr_sync_role($pdo, $empId) {
    $st = $pdo->prepare("SELECT e.user_id, p.role_id FROM hr_employees e JOIN hr_positions p ON p.id=e.position_id WHERE e.id=? AND e.active=1");
    $st->execute([(int)$empId]); $r = $st->fetch();
    if ($r && $r['user_id'] && $r['role_id']) $pdo->prepare("UPDATE users SET role_id=? WHERE id=?")->execute([$r['role_id'], (int)$r['user_id']]);
}
function hr_in_list($ids) { return $ids === null ? '' : ($ids ? ' WHERE employee_id IN (' . implode(',', array_map('intval', $ids)) . ')' : ' WHERE 0'); }
function hr_date3($in, $p) { if ($p === '') return [fa2en((string)($in['year'] ?? $in['Year'] ?? '')), (string)($in['month'] ?? $in['Month'] ?? ''), fa2en((string)($in['day'] ?? $in['Day'] ?? ''))]; return [fa2en((string)($in[$p.'Year'] ?? '')), (string)($in[$p.'Month'] ?? ''), fa2en((string)($in[$p.'Day'] ?? ''))]; }


/* آی‌پی اینترنت شرکت: هر خط می‌تواند «آی‌پی دقیق»، «بلوک CIDR» (مثل 5.62.10.0/24 یا 2a01:db8:1::/64)، «ستاره‌دار» (5.62.10.*) یا «نام دامنه» (DDNS شرکت، هر بار دوباره تفسیر می‌شود) باشد.
   با «$loose» هر آی‌پی ساده هم به بلوک شبکه‌اش (IPv4: /24، IPv6: /64) باز می‌شود تا تغییر آی‌پی پویای اینترنت یا جابه‌جایی بین IPv4 و IPv6 ورود را رد نکند. */
function hr_ip_bin($ip) { $b = @inet_pton((string)$ip); return $b === false ? null : $b; }
function hr_ip_in_cidr($ip, $net, $bits) {
    $a = hr_ip_bin($ip); $b = hr_ip_bin($net); if ($a === null || $b === null || strlen($a) !== strlen($b)) return false;
    $bits = max(0, min($bits, strlen($a) * 8)); $full = intdiv($bits, 8); $rem = $bits % 8;
    if ($full && substr($a, 0, $full) !== substr($b, 0, $full)) return false;
    if ($rem) { $mask = (0xFF << (8 - $rem)) & 0xFF; if ((ord($a[$full]) & $mask) !== (ord($b[$full]) & $mask)) return false; }
    return true;
}
function hr_ip_allowed($ip, array $rules, $loose = false) {
    $ip = trim((string)$ip); if ($ip === '' || hr_ip_bin($ip) === null) return false;
    if (strpos($ip, '::ffff:') === 0 && hr_ip_bin(substr($ip, 7)) !== null) $ip = substr($ip, 7);   // IPv4 که به شکل IPv6 دیده می‌شود
    foreach ($rules as $r) {
        $r = trim((string)$r); if ($r === '') continue;
        if (strpos($r, '/') !== false) { [$net, $bits] = explode('/', $r, 2); if (hr_ip_in_cidr($ip, $net, (int)$bits)) return true; continue; }
        if (strpos($r, '*') !== false) { $pre = rtrim(substr($r, 0, strpos($r, '*')), '.:'); if ($pre !== '' && strpos($ip, $pre) === 0) return true; continue; }
        if (hr_ip_bin($r) !== null) { if ($r === $ip || hr_ip_bin($r) === hr_ip_bin($ip)) return true; if ($loose) { $v6 = strpos($r, ':') !== false; if (hr_ip_in_cidr($ip, $r, $v6 ? 64 : 24)) return true; } continue; }
        if (preg_match('/^[a-z0-9.-]+\.[a-z]{2,}$/i', $r)) {   // نام دامنه (DDNS)
            $ips = @gethostbynamel($r) ?: []; try { foreach ((array)@dns_get_record($r, DNS_AAAA) as $d) if (!empty($d['ipv6'])) $ips[] = $d['ipv6']; } catch (Throwable $e) {}
            foreach ($ips as $x) { if (hr_ip_bin($x) === hr_ip_bin($ip)) return true; if ($loose && hr_ip_in_cidr($ip, $x, strpos($x, ':') !== false ? 64 : 24)) return true; }
        }
    }
    return false;
}
switch ($action) {
    case 'hr_data': {
        require_login();
        $scope = hr_emp_scope($pdo, 'employee'); $pay = has_cap($pdo, 'payroll.view'); $manage = has_cap($pdo, 'employee.edit');
        $me = hr_me($pdo);
        $out = ['ready' => true, 'me' => $me ? (int)$me['id'] : 0, 'all' => $scope === null, 'pay' => $pay, 'manage' => $manage,
            'approveAll' => (has_cap($pdo, 'leave.approve') && has_cap($pdo, 'leave.all')) || (has_cap($pdo, 'advance.approve') && has_cap($pdo, 'advance.all'))];
        try {
            $out['settings'] = $pdo->query("SELECT k, v FROM hr_settings")->fetchAll(PDO::FETCH_KEY_PAIR);
            $out['positions'] = $pdo->query("SELECT * FROM hr_positions ORDER BY sort_order, id")->fetchAll();
            // شیفت‌ها (0026)؛ اگر هنوز ساخته نشده‌اند خالی
            try { $out['shifts'] = $pdo->query("SELECT * FROM hr_shifts ORDER BY sort_order, id")->fetchAll(); $out['shiftDays'] = $pdo->query("SELECT * FROM hr_shift_days")->fetchAll(); }
            catch (PDOException $e) { $out['shifts'] = []; $out['shiftDays'] = []; }
            // شیفت هر نفر و تعطیلات رسمی (0028)
            try { $out['empWeek'] = $pdo->query("SELECT * FROM hr_emp_week")->fetchAll(); $out['empDays'] = $pdo->query("SELECT * FROM hr_emp_shift_days")->fetchAll(); $out['holidays'] = $pdo->query("SELECT * FROM hr_holidays ORDER BY date_key")->fetchAll(); }
            catch (PDOException $e) { $out['empWeek'] = []; $out['empDays'] = []; $out['holidays'] = []; }
            $out['myIp'] = $_SERVER['REMOTE_ADDR'] ?? '';
            // پروندهٔ کارمندِ بدون «شخص» (یا شخصِ حذف‌شده) خودکار به یک شخص از نوع کارمند وصل می‌شود تا در فهرست‌هایی مثل تنخواه‌دار بیاید
            try {
                foreach ($pdo->query("SELECT e.id, e.full_name, e.phone FROM hr_employees e LEFT JOIN customers c ON c.id=e.person_id WHERE c.id IS NULL AND COALESCE(e.status, 'active') <> 'terminated' AND e.active=1")->fetchAll() as $o) {
                    $t = getCurrentPersianYMD_server();
                    $pdo->prepare("INSERT INTO customers (name, phone, city, address, acq_year, acq_month, acq_day, person_type) VALUES (?,?,?,?,?,?,?,?)")->execute([$o['full_name'], (string)($o['phone'] ?? ''), '', '', $t[0], $t[1], $t[2], 'employee']);
                    $pdo->prepare("UPDATE hr_employees SET person_id=? WHERE id=?")->execute([(int)$pdo->lastInsertId(), (int)$o['id']]);
                }
            } catch (PDOException $e) { /* تا اجرای 0021 */ }
            $emps = $pdo->query("SELECT * FROM hr_employees ORDER BY full_name")->fetchAll();
            // پرونده: همه نام و سمت همکاران را برای چارت می‌بینند؛ جزئیات (حقوق، حساب، …) فقط در محدودهٔ خودش و حقوق فقط با دسترسی حقوق
            foreach ($emps as &$e) {
                $mine = $scope === null || in_array((int)$e['id'], $scope, true);
                if (!$mine) $e = ['id' => $e['id'], 'full_name' => $e['full_name'], 'position_id' => $e['position_id'], 'user_id' => $e['user_id'], 'active' => $e['active'], 'person_id' => $e['person_id'] ?? null, 'status' => $e['status'] ?? null, 'limited' => 1];
                elseif (!$pay && !($me && (int)$me['id'] === (int)$e['id']) && !$manage) { unset($e['salary'], $e['commission_pct'], $e['bank_account']); }
            } unset($e);
            $out['employees'] = $emps;
            $out['attendance'] = $pdo->query("SELECT * FROM hr_attendance" . hr_in_list(hr_emp_scope($pdo, 'attendance')) . " ORDER BY date_key DESC, id DESC")->fetchAll();
            $out['leaves'] = $pdo->query("SELECT * FROM hr_leaves" . hr_in_list(hr_emp_scope($pdo, 'leave')) . " ORDER BY from_key DESC, id DESC")->fetchAll();
            $out['advances'] = $pdo->query("SELECT * FROM hr_advances" . hr_in_list(hr_emp_scope($pdo, 'advance')) . " ORDER BY id DESC")->fetchAll();
            $own = $me ? ' WHERE employee_id=' . (int)$me['id'] . ' AND approved=1' : ' WHERE 0';
            $out['payroll'] = $pdo->query("SELECT * FROM hr_payroll" . ($pay ? '' : $own) . " ORDER BY date_key DESC, employee_id")->fetchAll();
            $out['bonusPeriods'] = $pdo->query("SELECT * FROM hr_bonus_periods" . ($pay ? '' : ' WHERE approved=1') . " ORDER BY year DESC, id DESC")->fetchAll();
            $out['bonus'] = $pdo->query("SELECT * FROM hr_bonus" . ($pay ? '' : ($me ? ' WHERE employee_id=' . (int)$me['id'] : ' WHERE 0')) )->fetchAll();
        } catch (PDOException $e) { $out = ['ready' => false]; }
        reply($out);
    }

    // ---------- چارت سازمانی ----------
    case 'hr_position_save': {
        need($pdo, !empty(input()['id']) ? 'position.edit' : 'position.create');
        $in = input(); $id = (int)($in['id'] ?? 0);
        $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 120); if ($title === '') fail('عنوان سمت را وارد کنید');
        $parent = !empty($in['parentId']) ? (int)$in['parentId'] : null;
        if ($id && $parent) {   // جلوگیری از حلقه در چارت
            $p = $parent; $guard = 0;
            while ($p && $guard++ < 100) { if ($p === $id) fail('سمت نمی‌تواند زیرمجموعهٔ خودش باشد'); $st = $pdo->prepare("SELECT parent_id FROM hr_positions WHERE id=?"); $st->execute([$p]); $p = (int)$st->fetchColumn(); }
        }
        $vals = [$title, $parent, !empty($in['unitId']) ? (int)$in['unitId'] : null, ($in['roleId'] ?? '') !== '' ? mb_substr((string)$in['roleId'], 0, 30) : null];
        if ($id) { $vals[] = $id; $pdo->prepare("UPDATE hr_positions SET title=?, parent_id=?, unit_id=?, role_id=? WHERE id=?")->execute($vals); }
        else { $vals[] = (int)$pdo->query("SELECT COALESCE(MAX(sort_order),0)+1 FROM hr_positions")->fetchColumn(); $pdo->prepare("INSERT INTO hr_positions (title, parent_id, unit_id, role_id, sort_order) VALUES (?,?,?,?,?)")->execute($vals); $id = (int)$pdo->lastInsertId(); }
        // شرح شغل، مهارت‌ها، پروتکل‌ها، استراتژی‌ها و مسیر آموزش سمت (0128)
        if (array_key_exists('learnPath', $in)) {
            $ids = fn($k, $re) => implode(',', array_slice(array_values(array_unique(array_filter(array_map(fn($x) => trim((string)$x), (array)($in[$k] ?? [])), fn($x) => preg_match($re, $x)))), 0, 200));
            try { $pdo->prepare("UPDATE hr_positions SET job_desc=?, skill_ids=?, protocol_ids=?, strategy_ids=?, learn_path=? WHERE id=?")
                ->execute([mb_substr(trim((string)($in['jobDesc'] ?? '')), 0, 20000), $ids('skillIds', '/^\d+$/'), $ids('protocolIds', '/^\d+$/'), $ids('strategyIds', '/^\d+$/'), $ids('learnPath', '/^[mp]\d+$/'), $id]); }
            catch (PDOException $e) { fail('اول مایگریشن 0128 را از «تنظیمات › دیتابیس» اجرا کنید'); }
        }
        // نقش همهٔ کسانی که روی این سمت‌اند
        $st = $pdo->prepare("SELECT id FROM hr_employees WHERE position_id=?"); $st->execute([$id]);
        foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $eid) hr_sync_role($pdo, $eid);
        reply(['ok' => true, 'id' => $id]);
    }
    case 'hr_position_delete': {
        need($pdo, 'position.delete');
        $id = (int)(input()['id'] ?? 0);
        $st = $pdo->prepare("SELECT (SELECT COUNT(*) FROM hr_positions WHERE parent_id=?) + (SELECT COUNT(*) FROM hr_employees WHERE position_id=?)"); $st->execute([$id, $id]);
        if ((int)$st->fetchColumn()) fail('این سمت زیرمجموعه یا کارمند دارد و حذف نمی‌شود');
        $pdo->prepare("DELETE FROM hr_positions WHERE id=?")->execute([$id]);
        reply(['ok' => true]);
    }

    // ---------- کارکنان ----------
    case 'hr_employee_save': {
        need($pdo, !empty(input()['id']) ? 'employee.edit' : 'employee.create');
        $in = input(); $id = (int)($in['id'] ?? 0);
        $name = mb_substr(trim((string)($in['fullName'] ?? '')), 0, 150); if ($name === '') fail('نام کارمند را وارد کنید');
        $userId = !empty($in['userId']) ? (int)$in['userId'] : null;
        // کاربر تازه برای همین کارمند (فقط مدیر سیستم): نام کاربری، رمز و نقش (پیش‌فرض نقشِ سمت)
        if (!empty($in['newUser'])) {
            need($pdo, 'user.create');   // مدیر سیستم یا هر کسی که «ساختن کاربر» دارد (نقش‌دادن هم با قاعدهٔ users_guard_admin_target)
            // کاربر = همین کارمند؛ نام کاربری ورود = شمارهٔ موبایل کارمند (تلفن جدا لازم نیست)
            $nu = $in['newUser']; $un = user_mobile($in['phone'] ?? ''); $pw = (string)($nu['password'] ?? '');
            if ($un === '') fail('شمارهٔ موبایل کارمند را درست وارد کنید (مثلاً 09121234567)؛ همان نام کاربری ورود است');
            if (strlen($pw) < 6) fail('رمز عبور دست‌کم ۶ حرف باشد');
            $st = $pdo->prepare("SELECT COUNT(*) FROM users WHERE username=?"); $st->execute([$un]); if ((int)$st->fetchColumn()) fail('این نام کاربری قبلاً استفاده شده است');
            $rid = (string)($nu['roleId'] ?? '');
            if ($rid === '' && !empty($in['positionId'])) { $st = $pdo->prepare("SELECT role_id FROM hr_positions WHERE id=?"); $st->execute([(int)$in['positionId']]); $rid = (string)$st->fetchColumn(); }
            if ($rid === '') fail('نقش کاربر را انتخاب کنید');
            users_guard_admin_target($pdo, null, $rid);
            $st = $pdo->prepare("SELECT u.name FROM hr_positions p LEFT JOIN business_units u ON u.id=p.unit_id WHERE p.id=?"); $st->execute([(int)($in['positionId'] ?? 0)]); $dept = $st->fetchColumn() ?: null;
            $pdo->prepare("INSERT INTO users (full_name, username, password_hash, role_id, active, department, level) VALUES (?,?,?,?,1,?, 'staff')")->execute([$name, $un, password_hash($pw, PASSWORD_DEFAULT), $rid, $dept]);
            $userId = (int)$pdo->lastInsertId();
        }
        if ($userId) { $st = $pdo->prepare("SELECT COUNT(*) FROM hr_employees WHERE user_id=? AND id<>? AND active=1"); $st->execute([$userId, $id]); if ((int)$st->fetchColumn()) fail('این کاربر به کارمند دیگری وصل است'); }
        // کاربر و کارمند یکی‌اند: موبایل کارمند نام کاربری ورود همان کاربر می‌شود (اگر درست و تکراری‌نبودن)
        if ($userId && ($mob = user_mobile($in['phone'] ?? ''))) {
            $st = $pdo->prepare("SELECT COUNT(*) FROM users WHERE username=? AND id<>?"); $st->execute([$mob, $userId]);
            if ((int)$st->fetchColumn()) fail('این شمارهٔ موبایل نام کاربری کاربر دیگری است');
            $pdo->prepare("UPDATE users SET username=? WHERE id=?")->execute([$mob, $userId]);
        }
        [$hy, $hm, $hd] = hr_date3($in, 'hire'); [$cy, $cm, $cd] = hr_date3($in, 'contractEnd');
        $vals = [$name, $userId, !empty($in['positionId']) ? (int)$in['positionId'] : null, mb_substr(fa2en((string)($in['nationalId'] ?? '')), 0, 20) ?: null, mb_substr(fa2en((string)($in['phone'] ?? '')), 0, 30) ?: null,
            $hy ?: null, $hm ?: null, $hd ?: null, in_array($in['contractType'] ?? '', ['full', 'part', 'project', 'intern'], true) ? $in['contractType'] : 'full', $cy ?: null, $cm ?: null, $cd ?: null,
            max(0, (int)($in['salary'] ?? 0)), max(0, min(100, (float)fa2en((string)($in['commissionPct'] ?? 0)))), mb_substr(fa2en((string)($in['bankAccount'] ?? '')), 0, 60) ?: null,
            mb_substr(fa2en((string)($in['insuranceNo'] ?? '')), 0, 40) ?: null, isset($in['active']) && !$in['active'] ? 0 : 1, (string)($in['note'] ?? ''),
            mb_substr((string)($in['filePath'] ?? ''), 0, 255) ?: null, mb_substr((string)($in['fileName'] ?? ''), 0, 255) ?: null];
        $status = in_array($in['status'] ?? '', ['active', 'probation', 'leave', 'terminated'], true) ? $in['status'] : (isset($in['active']) && !$in['active'] ? 'terminated' : 'active');
        $vals[16] = $status === 'terminated' ? 0 : 1;
        if ($id) { $vals[] = $id; $pdo->prepare("UPDATE hr_employees SET full_name=?, user_id=?, position_id=?, national_id=?, phone=?, hire_year=?, hire_month=?, hire_day=?, contract_type=?, contract_end_year=?, contract_end_month=?, contract_end_day=?, salary=?, commission_pct=?, bank_account=?, insurance_no=?, active=?, note=?, file_path=?, file_name=? WHERE id=?")->execute($vals); }
        else { $pdo->prepare("INSERT INTO hr_employees (full_name, user_id, position_id, national_id, phone, hire_year, hire_month, hire_day, contract_type, contract_end_year, contract_end_month, contract_end_day, salary, commission_pct, bank_account, insurance_no, active, note, file_path, file_name) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")->execute($vals); $id = (int)$pdo->lastInsertId(); }
        // پروندهٔ کامل (0021): مشخصات فردی، محل کار، وضعیت همکاری و پایان همکاری
        [$by, $bm, $bd] = hr_date3($in, 'birth'); [$ly, $lm, $ld] = hr_date3($in, 'left');
        try {
            $pdo->prepare("UPDATE hr_employees SET emp_code=COALESCE(NULLIF(?, ''), emp_code), email=?, birth_year=?, birth_month=?, birth_day=?, address=?, emergency_contact=?, work_mode=?, status=?, left_year=?, left_month=?, left_day=?, left_reason=? WHERE id=?")
                ->execute([mb_substr(fa2en((string)($in['empCode'] ?? '')), 0, 20), mb_substr(trim((string)($in['email'] ?? '')), 0, 120) ?: null, $by ?: null, $bm ?: null, $bd ?: null,
                    (string)($in['address'] ?? '') ?: null, mb_substr((string)($in['emergencyContact'] ?? ''), 0, 150) ?: null,
                    in_array($in['workMode'] ?? '', ['onsite', 'remote', 'hybrid'], true) ? $in['workMode'] : 'onsite', $status,
                    $status === 'terminated' && $ly ? $ly : null, $status === 'terminated' && $ly ? $lm : null, $status === 'terminated' && $ly ? $ld : null,
                    $status === 'terminated' ? (mb_substr((string)($in['leftReason'] ?? ''), 0, 255) ?: null) : null, $id]);
            $st = $pdo->prepare("SELECT COALESCE(emp_code,'') FROM hr_employees WHERE id=?"); $st->execute([$id]);
            if ($st->fetchColumn() === '') { $n = (int)$pdo->query("SELECT COALESCE(MAX(CAST(emp_code AS UNSIGNED)), 1000) FROM hr_employees WHERE emp_code REGEXP '^[0-9]+$'")->fetchColumn(); $pdo->prepare("UPDATE hr_employees SET emp_code=? WHERE id=?")->execute([(string)($n + 1), $id]); }
        } catch (PDOException $e) { /* تا اجرای 0021 */ }
        if ($userId) { $pdo->prepare("UPDATE users SET full_name=? WHERE id=?")->execute([$name, $userId]); }
        // کارمند یک «شخص» از نوع کارمند هم هست (حساب حقوق و مساعده در گزارش‌های اشخاص)
        $st = $pdo->prepare("SELECT person_id FROM hr_employees WHERE id=?"); $st->execute([$id]); $pid = (int)$st->fetchColumn();
        if ($pid) $pdo->prepare("UPDATE customers SET name=?, phone=COALESCE(NULLIF(?, ''), phone) WHERE id=?")->execute([$name, (string)($vals[4] ?? ''), $pid]);
        else {
            $t = getCurrentPersianYMD_server();
            $pdo->prepare("INSERT INTO customers (name, phone, city, address, acq_year, acq_month, acq_day, person_type) VALUES (?,?,?,?,?,?,?,?)")->execute([$name, $vals[4] ?? '', '', '', $t[0], $t[1], $t[2], 'employee']);
            $pdo->prepare("UPDATE hr_employees SET person_id=? WHERE id=?")->execute([(int)$pdo->lastInsertId(), $id]);
        }
        hr_sync_role($pdo, $id);
        reply(['ok' => true, 'id' => $id]);
    }

    // ---------- حضور و غیاب ----------
    case 'hr_punch': {   // ورود / خروج خود کارمند با ساعت سرور
        require_login();
        $me = hr_me($pdo); if (!$me) fail('پروندهٔ کارمندی شما ثبت نشده است');
        // فقط از اینترنت شرکت (0026): کارمند حضوری فقط از آی‌پی‌های ثبت‌شده؛ دورکار و ترکیبی از هر جا (بیرون از شرکت = دورکاری)
        $set = $pdo->query("SELECT k, v FROM hr_settings WHERE k IN ('officeIps','ipRestrict','ipLoose')")->fetchAll(PDO::FETCH_KEY_PAIR);
        $ip = $_SERVER['REMOTE_ADDR'] ?? '';
        $ips = array_values(array_filter(array_map('trim', preg_split('/[\s,،]+/u', (string)($set['officeIps'] ?? '')))));
        $inOffice = !$ips || hr_ip_allowed($ip, $ips, !empty($set['ipLoose']));
        $mode = $me['work_mode'] ?? 'onsite';
        if (!empty($set['ipRestrict']) && $ips && !$inOffice && !in_array($mode, ['remote', 'hybrid'], true)) fail('ورود و خروج فقط از اینترنت شرکت ثبت می‌شود (آی‌پی شما: ' . $ip . '). اگر در شرکت هستید، مدیر منابع انسانی در «منابع انسانی › تنظیمات › ورود و خروج» همین آی‌پی را اضافه کند یا «پذیرش شبکهٔ هم‌بلوک» را روشن کند.');
        $t = getCurrentPersianYMD_server(); $dk = fin_date_key($t[0], $t[1], $t[2]); $now = (new DateTime('now', new DateTimeZone('Asia/Tehran')))->format('H:i');
        $st = $pdo->prepare("SELECT * FROM hr_attendance WHERE employee_id=? AND date_key=?"); $st->execute([(int)$me['id'], $dk]); $row = $st->fetch();
        if (!$row) {
            $pdo->prepare("INSERT INTO hr_attendance (employee_id, year, month, day, date_key, time_in, kind, created_by) VALUES (?,?,?,?,?,?,?,?)")->execute([(int)$me['id'], $t[0], $t[1], $t[2], $dk, $now, $ips && !$inOffice ? 'remote' : 'present', $_SESSION['user_id']]);
            try { $pdo->prepare("UPDATE hr_attendance SET ip_in=? WHERE id=?")->execute([$ip, (int)$pdo->lastInsertId()]); } catch (PDOException $e) {}
        } elseif (!$row['time_out']) {
            $pdo->prepare("UPDATE hr_attendance SET time_out=? WHERE id=?")->execute([$now, (int)$row['id']]);
            try { $pdo->prepare("UPDATE hr_attendance SET ip_out=? WHERE id=?")->execute([$ip, (int)$row['id']]); } catch (PDOException $e) {}
        } else fail('ورود و خروج امروز ثبت شده است؛ برای اصلاح به مدیرتان بگویید');
        reply(['ok' => true, 'time' => $now]);
    }
    case 'hr_attendance_save': {
        require_login();
        $in = input(); $emp = (int)($in['employeeId'] ?? 0);
        if (!hr_can($pdo, 'attendance', !empty($in['id']) ? 'edit' : 'create', $emp)) fail('دسترسی ثبت حضور این کارمند را ندارید', 403);
        [$y, $m, $d] = hr_date3($in, ''); if (!$y || !$m || !$d) fail('تاریخ را انتخاب کنید');
        $dk = fin_date_key($y, $m, $d);
        $kind = in_array($in['kind'] ?? '', ['present', 'absent', 'mission', 'remote', 'leave'], true) ? $in['kind'] : 'present';
        $tm = fn($v) => preg_match('/^\d{1,2}:\d{2}$/', fa2en((string)$v)) ? str_pad(fa2en((string)$v), 5, '0', STR_PAD_LEFT) : null;
        $id = (int)($in['id'] ?? 0);
        $vals = [$emp, $y, $m, $d, $dk, $tm($in['timeIn'] ?? ''), $tm($in['timeOut'] ?? ''), $kind, mb_substr((string)($in['note'] ?? ''), 0, 255) ?: null];
        try {
            if ($id) { $vals[] = $id; $pdo->prepare("UPDATE hr_attendance SET employee_id=?, year=?, month=?, day=?, date_key=?, time_in=?, time_out=?, kind=?, note=? WHERE id=?")->execute($vals); }
            else { $vals[] = $_SESSION['user_id']; $pdo->prepare("INSERT INTO hr_attendance (employee_id, year, month, day, date_key, time_in, time_out, kind, note, created_by) VALUES (?,?,?,?,?,?,?,?,?,?)")->execute($vals); $id = (int)$pdo->lastInsertId(); }
        } catch (PDOException $e) { fail('برای این کارمند در این روز حضور ثبت شده است'); }
        reply(['ok' => true, 'id' => $id]);
    }
    case 'hr_attendance_delete': {
        require_login();
        $id = (int)(input()['id'] ?? 0);
        $st = $pdo->prepare("SELECT employee_id FROM hr_attendance WHERE id=?"); $st->execute([$id]); $emp = $st->fetchColumn();
        if ($emp === false || !hr_can($pdo, 'attendance', 'delete', $emp)) fail('دسترسی ندارید', 403);
        $pdo->prepare("DELETE FROM hr_attendance WHERE id=?")->execute([$id]);
        reply(['ok' => true]);
    }

    // ---------- مرخصی و مساعده: درخواست (خود کارمند یا مدیر) و تصمیم (مدیر بالادست یا تأیید همه) ----------
    case 'hr_leave_save': {
        require_login();
        $in = input(); $emp = (int)($in['employeeId'] ?? 0); $id = (int)($in['id'] ?? 0);
        if (!hr_is_me($pdo, $emp) && !hr_can($pdo, 'leave', $id ? 'edit' : 'create', $emp)) fail('دسترسی ندارید', 403);
        if ($id) { $st = $pdo->prepare("SELECT status FROM hr_leaves WHERE id=?"); $st->execute([$id]); if ($st->fetchColumn() !== 'pending' && !hr_can($pdo, 'leave', 'edit', $emp)) fail('درخواست بررسی‌شده قابل ویرایش نیست'); }
        [$fy, $fm, $fd] = hr_date3($in, 'from'); [$ty, $tm, $td] = hr_date3($in, 'to');
        if (!$fy || !$fm || !$fd) fail('تاریخ شروع را انتخاب کنید');
        if (!$ty) { $ty = $fy; $tm = $fm; $td = $fd; }
        $fk = fin_date_key($fy, $fm, $fd); $tk = fin_date_key($ty, $tm, $td); if ($tk < $fk) fail('تاریخ پایان پیش از شروع است');
        $kind = in_array($in['kind'] ?? '', ['annual', 'sick', 'unpaid', 'hourly'], true) ? $in['kind'] : 'annual';
        $days = max(0, round((float)fa2en((string)($in['days'] ?? 0)), 2)); $hours = $kind === 'hourly' ? max(0, round((float)fa2en((string)($in['hours'] ?? 0)), 2)) : 0;
        $vals = [$emp, $kind, $fy, $fm, $fd, $fk, $ty, $tm, $td, $tk, $days, $hours, mb_substr((string)($in['note'] ?? ''), 0, 255) ?: null];
        if ($id) { $vals[] = $id; $pdo->prepare("UPDATE hr_leaves SET employee_id=?, kind=?, from_year=?, from_month=?, from_day=?, from_key=?, to_year=?, to_month=?, to_day=?, to_key=?, days=?, hours=?, note=? WHERE id=?")->execute($vals); }
        else { $vals[] = $_SESSION['user_id']; $pdo->prepare("INSERT INTO hr_leaves (employee_id, kind, from_year, from_month, from_day, from_key, to_year, to_month, to_day, to_key, days, hours, note, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")->execute($vals); $id = (int)$pdo->lastInsertId(); }
        // مرخصی ساعتی (0036): بازهٔ ساعت در همان روز
        $tm = fn($v) => preg_match('/^\d{1,2}:\d{2}$/', fa2en((string)$v)) ? str_pad(fa2en((string)$v), 5, '0', STR_PAD_LEFT) : null;
        try { $pdo->prepare("UPDATE hr_leaves SET from_time=?, to_time=? WHERE id=?")->execute([$kind === 'hourly' ? $tm($in['fromTime'] ?? '') : null, $kind === 'hourly' ? $tm($in['toTime'] ?? '') : null, $id]); } catch (PDOException $e) {}
        reply(['ok' => true, 'id' => $id]);
    }
    case 'hr_advance_save': {
        require_login();
        $in = input(); $emp = (int)($in['employeeId'] ?? 0); $id = (int)($in['id'] ?? 0);
        if (!hr_is_me($pdo, $emp) && !hr_can($pdo, 'advance', $id ? 'edit' : 'create', $emp)) fail('دسترسی ندارید', 403);
        if ($id) { $st = $pdo->prepare("SELECT status FROM hr_advances WHERE id=?"); $st->execute([$id]); if ($st->fetchColumn() !== 'pending' && !hr_can($pdo, 'advance', 'edit', $emp)) fail('درخواست بررسی‌شده قابل ویرایش نیست'); }
        $amount = max(0, (int)($in['amount'] ?? 0)); if (!$amount) fail('مبلغ مساعده را وارد کنید');
        $inst = max(1, min(36, (int)($in['installments'] ?? 1)));
        if (empty($in['year']) || empty($in['month'])) fail('ماه شروع کسر اقساط را انتخاب کنید');
        $vals = [$emp, $amount, $inst, fa2en((string)$in['year']), (string)$in['month'], mb_substr((string)($in['note'] ?? ''), 0, 255) ?: null];
        if ($id) { $vals[] = $id; $pdo->prepare("UPDATE hr_advances SET employee_id=?, amount=?, installments=?, year=?, month=?, note=? WHERE id=?")->execute($vals); }
        else { $vals[] = $_SESSION['user_id']; $pdo->prepare("INSERT INTO hr_advances (employee_id, amount, installments, year, month, note, created_by) VALUES (?,?,?,?,?,?,?)")->execute($vals); $id = (int)$pdo->lastInsertId(); }
        reply(['ok' => true, 'id' => $id]);
    }
    case 'hr_request_decide': {   // تأیید یا رد مرخصی / مساعده
        require_login();
        $in = input(); $table = ($in['type'] ?? '') === 'advance' ? 'hr_advances' : 'hr_leaves';
        $id = (int)($in['id'] ?? 0); $status = in_array($in['status'] ?? '', ['approved', 'rejected', 'pending'], true) ? $in['status'] : fail('وضعیت نامعتبر است');
        $st = $pdo->prepare("SELECT employee_id FROM $table WHERE id=?"); $st->execute([$id]); $emp = $st->fetchColumn();
        if ($emp === false) fail('درخواست یافت نشد', 404);
        $re = $table === 'hr_advances' ? 'advance' : 'leave';
        if (hr_is_me($pdo, $emp) && !has_cap($pdo, "$re.all")) fail('درخواست خودتان را نمی‌توانید تأیید کنید', 403);
        if (!hr_can($pdo, $re, 'approve', $emp)) fail('تأیید این درخواست با مدیر بالادست است', 403);
        $pdo->prepare("UPDATE $table SET status=?, approver_id=? WHERE id=?")->execute([$status, $_SESSION['user_id'], $id]);
        reply(['ok' => true]);
    }
    case 'hr_request_delete': {
        require_login();
        $in = input(); $table = ($in['type'] ?? '') === 'advance' ? 'hr_advances' : 'hr_leaves'; $id = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT employee_id, status FROM $table WHERE id=?"); $st->execute([$id]); $r = $st->fetch();
        if (!$r) fail('درخواست یافت نشد', 404);
        if (!(hr_is_me($pdo, $r['employee_id']) && $r['status'] === 'pending') && !hr_can($pdo, $table === 'hr_advances' ? 'advance' : 'leave', 'delete', $r['employee_id'])) fail('دسترسی ندارید', 403);
        $pdo->prepare("DELETE FROM $table WHERE id=?")->execute([$id]);
        reply(['ok' => true]);
    }

    // ---------- حقوق ماهانه ----------
    // اطلاعات پرداخت کارمند (ماژول مستقل «حقوق»): حقوق پایه، درصد پورسانت، شماره حساب/شبا، شمارهٔ بیمه
    case 'hr_pay_info_save': {
        need($pdo, 'payroll.edit'); $in = input(); $id = (int)($in['id'] ?? 0); if (!$id) fail('کارمند را انتخاب کنید');
        $pdo->prepare("UPDATE hr_employees SET salary=?, commission_pct=?, bank_account=?, insurance_no=? WHERE id=?")->execute([max(0, (int)preg_replace('/\D/', '', fa2en((string)($in['salary'] ?? 0)))), max(0, min(100, (float)fa2en((string)($in['commissionPct'] ?? 0)))), mb_substr(trim((string)($in['bankAccount'] ?? '')), 0, 60), mb_substr(trim((string)($in['insuranceNo'] ?? '')), 0, 40), $id]);
        reply(['ok' => true]);
    }
    case 'hr_payroll_save': {   // ردیف‌های یک ماه (همه یکجا)
        need($pdo, 'payroll.edit');
        $in = input(); $y = fa2en((string)($in['year'] ?? '')); $m = (string)($in['month'] ?? '');
        if (!$y || !$m) fail('ماه را انتخاب کنید');
        $dk = fin_date_key($y, $m, '1');
        $lock = fin_lock_key($pdo); if ($lock && $dk <= $lock) fail('این ماه در دورهٔ قفل‌شده است');
        // تأیید (یا لغو تأیید) حقوق ماه
        $st = $pdo->prepare("SELECT COUNT(*) FROM hr_payroll WHERE year=? AND month=? AND approved=1"); $st->execute([$y, $m]);
        if (!empty($in['approved']) || (int)$st->fetchColumn()) need($pdo, 'payroll.approve');
        $st = $pdo->prepare("SELECT COUNT(*) FROM hr_payroll WHERE year=? AND month=? AND approved=1"); $st->execute([$y, $m]);
        if ((int)$st->fetchColumn() && empty($in['approved'])) { /* لغو تأیید با approved=false */ }
        $ins = $pdo->prepare("INSERT INTO hr_payroll (year, month, date_key, employee_id, salary, commission, bonus, advance, net, approved, note) VALUES (?,?,?,?,?,?,?,?,?,?,?)
            ON DUPLICATE KEY UPDATE salary=VALUES(salary), commission=VALUES(commission), bonus=VALUES(bonus), advance=VALUES(advance), net=VALUES(net), approved=VALUES(approved), note=VALUES(note), date_key=VALUES(date_key)");
        $pdo->beginTransaction();
        foreach ((array)($in['rows'] ?? []) as $r) {
            $s = (int)($r['salary'] ?? 0); $c = (int)($r['commission'] ?? 0); $b = (int)($r['bonus'] ?? 0); $a = max(0, (int)($r['advance'] ?? 0));
            $ins->execute([$y, $m, $dk, (int)$r['employeeId'], $s, $c, $b, $a, $s + $c + $b - $a, !empty($in['approved']) ? 1 : 0, mb_substr((string)($r['note'] ?? ''), 0, 255) ?: null]);
        }
        $pdo->commit();
        reply(['ok' => true]);
    }

    // ---------- پاداش خلق ارزش ----------
    case 'hr_bonus_save': {
        need($pdo, !empty(input()['id']) ? 'bonus.edit' : 'bonus.create');
        $in = input(); $id = (int)($in['id'] ?? 0);
        $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 120); if ($title === '') fail('عنوان دوره را وارد کنید');
        if (!empty($in['approved'])) need($pdo, 'bonus.approve');
        $vals = [$title, fa2en((string)($in['year'] ?? '')), (string)($in['fromMonth'] ?? ''), (string)($in['toMonth'] ?? ''), max(0, (int)($in['pool'] ?? 0)), json_encode($in['weights'] ?? new stdClass(), JSON_UNESCAPED_UNICODE), !empty($in['approved']) ? 1 : 0];
        $pdo->beginTransaction();
        if ($id) { $vals[] = $id; $pdo->prepare("UPDATE hr_bonus_periods SET title=?, year=?, from_month=?, to_month=?, pool=?, weights=?, approved=? WHERE id=?")->execute($vals); }
        else { $pdo->prepare("INSERT INTO hr_bonus_periods (title, year, from_month, to_month, pool, weights, approved) VALUES (?,?,?,?,?,?,?)")->execute($vals); $id = (int)$pdo->lastInsertId(); }
        $ins = $pdo->prepare("INSERT INTO hr_bonus (period_id, employee_id, metrics, manager_score, score, amount) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE metrics=VALUES(metrics), manager_score=VALUES(manager_score), score=VALUES(score), amount=VALUES(amount)");
        foreach ((array)($in['rows'] ?? []) as $r) $ins->execute([$id, (int)$r['employeeId'], json_encode($r['metrics'] ?? new stdClass()), isset($r['managerScore']) && $r['managerScore'] !== '' ? max(0, min(100, (int)$r['managerScore'])) : null, round((float)($r['score'] ?? 0), 2), max(0, (int)($r['amount'] ?? 0))]);
        $pdo->commit();
        reply(['ok' => true, 'id' => $id]);
    }
    case 'hr_bonus_delete': {
        need($pdo, 'bonus.delete');
        $id = (int)(input()['id'] ?? 0);
        $pdo->prepare("DELETE FROM hr_bonus WHERE period_id=?")->execute([$id]);
        $pdo->prepare("DELETE FROM hr_bonus_periods WHERE id=? AND approved=0")->execute([$id]);
        reply(['ok' => true]);
    }
    // ---------- شیفت‌ها (0026) ----------
    case 'hr_shift_save': {
        need($pdo, !empty(input()['id']) ? 'shift.edit' : 'shift.create');
        $in = input(); $id = (int)($in['id'] ?? 0);
        $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 80); if ($title === '') fail('عنوان شیفت را وارد کنید');
        $tm = fn($v) => preg_match('/^\d{1,2}:\d{2}$/', fa2en((string)$v)) ? str_pad(fa2en((string)$v), 5, '0', STR_PAD_LEFT) : null;
        $off = !empty($in['off']) ? 1 : 0;
        if (!$off && (!$tm($in['start'] ?? '') || !$tm($in['end'] ?? ''))) fail('ساعت شروع و پایان را مثل ۰۸:۰۰ بنویسید');
        $vals = [$title, $off ? null : $tm($in['start']), $off ? null : $tm($in['end']), max(0, (int)fa2en((string)($in['grace'] ?? 0))), $off, mb_substr((string)($in['color'] ?? ''), 0, 10) ?: null];
        if ($id) { $vals[] = $id; $pdo->prepare("UPDATE hr_shifts SET title=?, start_time=?, end_time=?, grace_min=?, is_off=?, color=? WHERE id=?")->execute($vals); }
        else { $pdo->prepare("INSERT INTO hr_shifts (title, start_time, end_time, grace_min, is_off, color) VALUES (?,?,?,?,?,?)")->execute($vals); $id = (int)$pdo->lastInsertId(); }
        try { $pdo->prepare("UPDATE hr_shifts SET on_holiday=? WHERE id=?")->execute([!$off && (!empty($in['onHoliday']) || is_array($in['holiday'] ?? null)) ? 1 : 0, $id]); } catch (PDOException $e) {}
        // ساعت هر روز هفته (0031): ۷ خانه، null = تعطیل
        if (isset($in['week']) && is_array($in['week'])) {
            $wk = null;
            if (!$off) { $wk = [];
                for ($i = 0; $i < 7; $i++) { $r = $in['week'][$i] ?? null;
                    if (!is_array($r)) { $wk[] = null; continue; }
                    $s1 = $tm($r['s'] ?? ''); $e1 = $tm($r['e'] ?? '');
                    if (!$s1 || !$e1) fail('ساعت شروع و پایان ' . (['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'][$i]) . ' را مثل ۰۹:۰۰ بنویسید');
                    $wk[] = !empty($r['a']) ? ['s' => $s1, 'e' => $e1, 'a' => 1] : ['s' => $s1, 'e' => $e1]; }
                // خانهٔ ۸: ساعت کار در تعطیلات رسمی (null = تعطیل)؛ خانهٔ ۹: هفتهٔ کاریِ روزهای «یک هفته در میان» (کلید شنبهٔ آن هفته)
                $h = $in['holiday'] ?? null; $hs = is_array($h) ? $tm($h['s'] ?? '') : null; $he = is_array($h) ? $tm($h['e'] ?? '') : null;
                if (is_array($h) && (!$hs || !$he)) fail('ساعت شروع و پایان تعطیلات رسمی را مثل ۰۹:۰۰ بنویسید');
                $wk[] = $hs ? ['s' => $hs, 'e' => $he] : null;
                $wk[] = (int)($in['altAnchor'] ?? 0) ?: null;
            }
            try { $pdo->prepare("UPDATE hr_shifts SET week_hours=? WHERE id=?")->execute([$wk === null ? null : json_encode($wk), $id]); }
            catch (PDOException $e) { fail('برای ساعت جدای روزهای هفته، به‌روزرسانی دیتابیس ۰۰۳۱ را از تنظیمات › دیتابیس اجرا کنید', 500); }
        }
        reply(['ok' => true, 'id' => $id]);
    }
    case 'hr_shift_delete': {
        need($pdo, 'shift.delete');
        $id = (int)(input()['id'] ?? 0);
        $pdo->prepare("DELETE FROM hr_shift_days WHERE shift_id=?")->execute([$id]);
        $pdo->prepare("UPDATE hr_positions SET shift_id=NULL WHERE shift_id=?")->execute([$id]);
        try { $pdo->prepare("DELETE FROM hr_emp_shift_days WHERE shift_id=?")->execute([$id]); $pdo->prepare("DELETE FROM hr_emp_week WHERE shift_id=?")->execute([$id]); $pdo->prepare("UPDATE hr_emp_week SET alt_shift_id=NULL, anchor_key=NULL WHERE alt_shift_id=?")->execute([$id]); } catch (PDOException $e) {}
        $pdo->prepare("DELETE FROM hr_shifts WHERE id=?")->execute([$id]);
        reply(['ok' => true]);
    }
    // تقویم شیفت: چند روز یک واحد را یک‌جا (shiftId خالی = برگشت به شیفت سمت)
    case 'hr_shift_days_save': {
        need($pdo, 'shift.edit');
        $in = input(); $unit = max(0, (int)($in['unitId'] ?? 0)); $sid = (int)($in['shiftId'] ?? 0);
        $keys = array_values(array_filter(array_map('intval', (array)($in['keys'] ?? []))));
        if (count($keys) > 400) fail('روزهای انتخاب‌شده خیلی زیاد است');
        $del = $pdo->prepare("DELETE FROM hr_shift_days WHERE unit_id=? AND date_key=?");
        $ins = $pdo->prepare("INSERT INTO hr_shift_days (unit_id, date_key, shift_id) VALUES (?,?,?) ON DUPLICATE KEY UPDATE shift_id=VALUES(shift_id)");
        foreach ($keys as $k) { if ($sid) $ins->execute([$unit, $k, $sid]); else $del->execute([$unit, $k]); }
        reply(['ok' => true]);
    }
    case 'hr_position_shift': {
        need($pdo, 'shift.edit');
        $in = input();
        $pdo->prepare("UPDATE hr_positions SET shift_id=? WHERE id=?")->execute([!empty($in['shiftId']) ? (int)$in['shiftId'] : null, (int)($in['id'] ?? 0)]);
        reply(['ok' => true]);
    }
    // الگوی هفتگی یک نفر (همهٔ روزهای هفته یک‌جا؛ روز بدون شیفت = از سمت/تنظیمات)
    case 'hr_emp_week_save': {
        need($pdo, 'shift.edit');
        $in = input(); $emp = (int)($in['employeeId'] ?? 0); if (!$emp) fail('کارمند را انتخاب کنید');
        $pdo->beginTransaction();
        $pdo->prepare("DELETE FROM hr_emp_week WHERE employee_id=?")->execute([$emp]);
        $ins = $pdo->prepare("INSERT INTO hr_emp_week (employee_id, wd, shift_id, alt_shift_id, anchor_key) VALUES (?,?,?,?,?)");
        foreach ((array)($in['days'] ?? []) as $d) {
            $wd = (int)($d['wd'] ?? -1); $sid = (int)($d['shiftId'] ?? 0); if ($wd < 0 || $wd > 6 || !$sid) continue;
            $alt = (int)($d['altShiftId'] ?? 0); $anc = (int)($d['anchorKey'] ?? 0);
            $ins->execute([$emp, $wd, $sid, $alt && $anc ? $alt : null, $alt && $anc ? $anc : null]);
        }
        $pdo->commit();
        reply(['ok' => true]);
    }
    // تغییر شیفت یک نفر در چند روز (shiftId خالی = برگشت به الگو)
    case 'hr_emp_days_save': {
        need($pdo, 'shift.edit');
        $in = input(); $emp = (int)($in['employeeId'] ?? 0); $sid = (int)($in['shiftId'] ?? 0);
        $keys = array_values(array_filter(array_map('intval', (array)($in['keys'] ?? [])))); if (count($keys) > 400) fail('روزهای انتخاب‌شده خیلی زیاد است');
        $del = $pdo->prepare("DELETE FROM hr_emp_shift_days WHERE employee_id=? AND date_key=?");
        $ins = $pdo->prepare("INSERT INTO hr_emp_shift_days (employee_id, date_key, shift_id) VALUES (?,?,?) ON DUPLICATE KEY UPDATE shift_id=VALUES(shift_id)");
        foreach ($keys as $k) { if ($sid) $ins->execute([$emp, $k, $sid]); else $del->execute([$emp, $k]); }
        reply(['ok' => true]);
    }
    case 'hr_holiday_save': {
        need($pdo, 'shift.edit');
        $in = input(); $y = fa2en((string)($in['year'] ?? '')); $m = (string)($in['month'] ?? ''); $d = fa2en((string)($in['day'] ?? ''));
        if (!$y || !in_array($m, FIN_MONTHS, true) || !$d) fail('تاریخ را انتخاب کنید');
        $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 120) ?: 'تعطیل رسمی';
        $pdo->prepare("INSERT INTO hr_holidays (date_key, title, is_open) VALUES (?,?,?) ON DUPLICATE KEY UPDATE title=VALUES(title), is_open=VALUES(is_open)")->execute([fin_date_key($y, $m, $d), $title, !empty($in['open']) ? 1 : 0]);
        reply(['ok' => true]);
    }
    case 'hr_holiday_delete': {
        need($pdo, 'shift.delete');
        $pdo->prepare("DELETE FROM hr_holidays WHERE date_key=?")->execute([(int)(input()['key'] ?? 0)]);
        reply(['ok' => true]);
    }
    // ورود از اکسل سامانهٔ حضور و غیاب قبلی: حضورها (فقط روزهایی که ثبت نشده‌اند)، الگوی هفتگی و تعطیلات رسمی.
    // فایل در مرورگر خوانده می‌شود؛ اینجا فقط ردیف‌های آماده می‌آید. شیفتی که با همین نام نیست ساخته می‌شود.
    case 'hr_att_import': {
        need($pdo, 'attendance.import');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input();
        $norm = fn($t) => preg_replace('/[\s\x{200C}\x{200F}]+/u', '', str_replace(['ي', 'ك'], ['ی', 'ک'], (string)$t));
        $ids = []; foreach ($pdo->query("SELECT id, title FROM hr_shifts")->fetchAll() as $r) $ids[$norm($r['title'])] = (int)$r['id'];
        $made = 0;
        $sid = function ($name) use (&$ids, &$made, $norm, $pdo) {
            $k = $norm($name); if ($k === '') return 0; if (isset($ids[$k])) return $ids[$k];
            $off = mb_strpos($k, 'تعطیل') === 0 ? 1 : 0; $t = getCurrentPersianYMD_server();
            $pdo->prepare("INSERT INTO hr_shifts (title, start_time, end_time, is_off) VALUES (?,?,?,?)")->execute([mb_substr(trim((string)$name), 0, 80), $off ? null : '09:00', $off ? null : '18:00', $off]);
            $made++; return $ids[$k] = (int)$pdo->lastInsertId();
        };
        $tm = fn($v) => preg_match('/^\d{1,2}:\d{2}$/', fa2en((string)$v)) ? str_pad(fa2en((string)$v), 5, '0', STR_PAD_LEFT) : null;
        $kinds = ['present', 'absent', 'mission', 'remote', 'leave'];
        $R = ['attendance' => 0, 'skipped' => 0, 'weeks' => 0, 'holidays' => 0];
        $pdo->beginTransaction();
        try {
            $att = $pdo->prepare("INSERT IGNORE INTO hr_attendance (employee_id, year, month, day, date_key, time_in, time_out, kind, note, created_by) VALUES (?,?,?,?,?,?,?,?,?,?)");
            $empOk = $pdo->prepare("SELECT COUNT(*) FROM hr_employees WHERE id=?");
            foreach ((array)($in['people'] ?? []) as $p) {
                $emp = (int)($p['employeeId'] ?? 0); $empOk->execute([$emp]); if (!$emp || !(int)$empOk->fetchColumn()) continue;
                foreach ((array)($p['att'] ?? []) as $a) {
                    $y = fa2en((string)($a['year'] ?? '')); $m = (string)($a['month'] ?? ''); $d = fa2en((string)($a['day'] ?? ''));
                    if (!$y || !in_array($m, FIN_MONTHS, true) || !$d) continue;
                    $kind = in_array($a['kind'] ?? '', $kinds, true) ? $a['kind'] : 'present';
                    $att->execute([$emp, $y, $m, $d, fin_date_key($y, $m, $d), $tm($a['in'] ?? ''), $tm($a['out'] ?? ''), $kind, mb_substr((string)($a['note'] ?? ''), 0, 255) ?: null, $_SESSION['user_id']]);
                    if ($att->rowCount()) $R['attendance']++; else $R['skipped']++;
                }
                if (isset($p['week']) && is_array($p['week']) && $p['week']) {
                    $pdo->prepare("DELETE FROM hr_emp_week WHERE employee_id=?")->execute([$emp]);
                    $ins = $pdo->prepare("INSERT INTO hr_emp_week (employee_id, wd, shift_id, alt_shift_id, anchor_key) VALUES (?,?,?,?,?)");
                    foreach ($p['week'] as $w) {
                        $wd = (int)($w['wd'] ?? -1); $s1 = $sid($w['shift'] ?? ''); if ($wd < 0 || $wd > 6 || !$s1) continue;
                        $s2 = !empty($w['alt']) ? $sid($w['alt']) : 0; $anc = (int)($w['anchorKey'] ?? 0);
                        $ins->execute([$emp, $wd, $s1, $s2 && $anc ? $s2 : null, $s2 && $anc ? $anc : null]);
                    }
                    $R['weeks']++;
                }
            }
            $hol = $pdo->prepare("INSERT IGNORE INTO hr_holidays (date_key, title, is_open) VALUES (?,?,?)");
            foreach ((array)($in['holidays'] ?? []) as $h) { $k = (int)($h['key'] ?? 0); if ($k < 13000000) continue; $hol->execute([$k, mb_substr((string)($h['title'] ?? ''), 0, 120) ?: 'تعطیل رسمی', !empty($h['open']) ? 1 : 0]); $R['holidays'] += $hol->rowCount(); }
            $pdo->commit();
        } catch (PDOException $e) { $pdo->rollBack(); fail('ورود انجام نشد و چیزی ذخیره نشد: ' . $e->getMessage(), 500); }
        $R['shiftsMade'] = $made;
        reply($R);
    }
    case 'hr_my_ip': { require_login(); reply(['ip' => $_SERVER['REMOTE_ADDR'] ?? '']); }
    case 'hr_settings_save': {
        need($pdo, 'hrSettings.edit');
        $in = input(); $st = $pdo->prepare("INSERT INTO hr_settings (k, v) VALUES (?,?) ON DUPLICATE KEY UPDATE v=VALUES(v)");
        foreach (['leavePerMonth', 'sickPerYear', 'workStart', 'workEnd', 'defaultShiftId', 'bonusWeights', 'officeIps', 'ipRestrict', 'ipLoose'] as $k) if (array_key_exists($k, $in)) $st->execute([$k, is_array($in[$k]) ? json_encode($in[$k]) : mb_substr(fa2en((string)$in[$k]), 0, 500)]);
        reply(['ok' => true]);
    }
    // ---------- بانک رزومه (0041) ----------
    case 'hr_resumes_list': {
        need($pdo, 'resume.view');
        try { reply(['ready' => true, 'rows' => $pdo->query("SELECT * FROM hr_resumes ORDER BY id DESC")->fetchAll()]); }
        catch (PDOException $e) { reply(['ready' => false, 'rows' => []]); }
    }
    case 'hr_resume_save': {
        require_login();
        $in = input();
        $id = (int)($in['id'] ?? 0); $runId = (int)($in['runId'] ?? 0);
        // از فرم اجرای فرایند «ارزیابی داوطلب» (بدون دسترسی بانک رزومه): فقط ثبت تازه برای همان اجرا، یک بار
        $fromRun = !$id && $runId && !has_cap($pdo, 'resume.create');
        if ($fromRun) {
            // فقط شرکت‌کنندهٔ همان اجرا (شروع‌کننده یا مسئول یکی از مراحل)
            $st = $pdo->prepare("SELECT * FROM activity_logs WHERE id=?"); $st->execute([$runId]); $rl = $st->fetch();
            if (!$rl) fail('اجرای فرایند یافت نشد', 404);
            $rl['result'] = function_exists('act_result') ? act_result($rl) : ($rl['result'] ?? '');
            if (!in_array((int)$_SESSION['user_id'], array_map('intval', array_filter(run_owners($rl))), true)) fail('دسترسی این کار را ندارید', 403);
        } else need($pdo, $id ? 'resume.edit' : 'resume.create');
        $name = mb_substr(trim((string)($in['fullName'] ?? '')), 0, 150);
        if ($name === '') fail('نام داوطلب را بنویسید');
        if (!$id && $runId) {
            $st = $pdo->prepare("SELECT id FROM hr_resumes WHERE run_id=? LIMIT 1"); $st->execute([$runId]);
            $ex = (int)$st->fetchColumn(); if ($ex) { if ($fromRun) reply(['ok' => true, 'id' => $ex, 'existed' => true]); $id = $ex; }
        }
        $s = fn($k, $n) => mb_substr(trim((string)($in[$k] ?? '')), 0, $n) ?: null;
        $status = in_array($in['status'] ?? '', ['bank', 'contacted', 'hired', 'potential', 'archived'], true) ? $in['status'] : 'bank';
        $vals = [$name, $s('phone', 30) ? fa2en($s('phone', 30)) : null, $s('email', 120), $s('positionTitle', 150), (int)($in['positionId'] ?? 0) ?: null, $s('source', 80), $runId ?: null,
            $s('score', 20), $status, $s('note', 4000), $s('filePath', 255), $s('fileName', 255)];
        $cols = "full_name=?, phone=?, email=?, position_title=?, position_id=?, source=?, run_id=?, score=?, status=?, note=?, file_path=?, file_name=?";
        if ($id) { $vals[] = $id; $pdo->prepare("UPDATE hr_resumes SET $cols WHERE id=?")->execute($vals); }
        else { $vals[] = (int)$_SESSION['user_id']; $pdo->prepare("INSERT INTO hr_resumes SET $cols, created_by=?")->execute($vals); $id = (int)$pdo->lastInsertId(); }
        reply(['ok' => true, 'id' => $id]);
    }
    case 'hr_resume_delete': {
        need($pdo, 'resume.delete');
        $pdo->prepare("DELETE FROM hr_resumes WHERE id=?")->execute([(int)(input()['id'] ?? 0)]);
        reply(['ok' => true]);
    }
}
