<?php
// Dentik API — عملکرد: فعالیت‌ها و فرایندها، اجراها، فرم‌ها، چک‌لیست‌ها، جلسات و تسک‌ها، اهداف، آپلود فایل
// Included by api.php; reply() and fail() end the request, so the first matching case is the only one that runs.

// کاربرهای زیرمجموعهٔ کاربر فعلی: کارکنانِ همهٔ سمت‌های زیر سمت او (تا هر عمق) که کاربر نرم‌افزار دارند
function task_sub_users(PDO $pdo) {
    try {
        $st = $pdo->prepare("SELECT position_id FROM hr_employees WHERE user_id=? AND active=1 AND position_id IS NOT NULL ORDER BY id DESC");
        $st->execute([(int)$_SESSION['user_id']]); $mine = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
        if (!$mine) return [];
        $pos = $pdo->query("SELECT id, parent_id FROM hr_positions")->fetchAll();
        $under = []; $queue = $mine;
        while ($queue) { $p = array_shift($queue); foreach ($pos as $r) if ((int)$r['parent_id'] === $p && !isset($under[(int)$r['id']])) { $under[(int)$r['id']] = 1; $queue[] = (int)$r['id']; } }
        if (!$under) return [];
        $ids = implode(',', array_map('intval', array_keys($under)));
        return $pdo->query("SELECT DISTINCT u.id, u.full_name name FROM hr_employees e JOIN users u ON u.id=e.user_id WHERE e.position_id IN ($ids) AND e.active=1 AND u.id<>" . (int)$_SESSION['user_id'])->fetchAll();
    } catch (PDOException $e) { return []; }
}
// یادداشت‌های تسک (0067): ستون‌های نویسنده و زمان اگر هنوز نیستند همین‌جا ساخته می‌شوند
// ارجاع تسک (0075): رکورد ساخت‌یافتهٔ «چه کسی، از چه کسی، به چه کسی»؛ برای ارجاع هنگام تعریف تسک متن سوابق هم همین‌جا ثبت می‌شود
function task_referral_add($pdo, $actionId, $from, $to, $by, $kind, $note = '', $logIt = false) {
    try {
        $pdo->prepare("INSERT INTO task_referrals (action_id, from_user_id, to_user_id, by_user_id, kind, note) VALUES (?,?,?,?,?,?)")->execute([(int)$actionId, $from ? (int)$from : null, (int)$to, $by ? (int)$by : null, $kind, $note !== '' ? mb_substr($note, 0, 500) : null]);
        if ($logIt) {
            $nm = function ($uid) use ($pdo) { $q = $pdo->prepare("SELECT full_name FROM users WHERE id=?"); $q->execute([(int)$uid]); return (string)($q->fetchColumn() ?: '—'); };
            [$y, $m, $d] = getCurrentPersianYMD_server(); ma_logs_ensure($pdo);
            $pdo->prepare("INSERT INTO meeting_action_logs (action_id, year, month, day, note, user_id, created_at) VALUES (?,?,?,?,?,?,NOW())")
                ->execute([(int)$actionId, $y, $m, $d, 'ارجاع از ' . $nm($from) . ' به ' . $nm($to) . ' (هنگام تعریف تسک)', $by ? (int)$by : null]);
        }
    } catch (PDOException $e) {}   // before migration 0075: nothing recorded
}
function ma_logs_ensure($pdo) {
    static $done = false; if ($done) return; $done = true;
    try { if ($pdo->query("SHOW COLUMNS FROM meeting_action_logs LIKE 'deleted_at'")->fetch()) return;
        $pdo->exec("ALTER TABLE meeting_action_logs ADD COLUMN IF NOT EXISTS user_id INT NULL"); $pdo->exec("ALTER TABLE meeting_action_logs ADD COLUMN IF NOT EXISTS created_at DATETIME NULL");
        $pdo->exec("ALTER TABLE meeting_action_logs ADD COLUMN IF NOT EXISTS deleted_at DATETIME NULL"); $pdo->exec("ALTER TABLE meeting_action_logs ADD COLUMN IF NOT EXISTS deleted_by INT NULL");
    } catch (PDOException $e) {}
}
switch ($action) {
    // ---------- ACTIVITIES (definition, reports, logs) ----------
    case 'activities_list': {
        require_login();
        reply($pdo->query("SELECT * FROM activities ORDER BY department, title")->fetchAll());
    }

    case 'activities_save': {
        require_login();
        $in = input();
        // ویرایش دستورالعملِ یک مرحله هم همین‌جا ذخیره می‌شود
        need($pdo, !empty($in['id']) ? ['process.edit', 'protocol.edit'] : 'process.create');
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
            save_activity_routine($pdo, (int)$in['id'], $in);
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
            save_activity_routine($pdo, $newId, $in);
            reply(['ok' => true, 'id' => $newId]);
        }
    }

    case 'activities_delete': {
        require_login();
        $in = input();
        need($pdo, 'process.delete');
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
        need($pdo, !empty($in['id']) ? 'protocol.edit' : 'protocol.create');
        if (!empty($in['id'])) {
            $oldBody = null; try { $q = $pdo->prepare("SELECT body FROM protocols WHERE id=?"); $q->execute([$in['id']]); $oldBody = $q->fetchColumn(); } catch (PDOException $e) {}
            $stmt = $pdo->prepare("UPDATE protocols SET title=?, body=? WHERE id=?");
            $stmt->execute([$in['title'], $in['body'] ?? '', $in['id']]);
            $savedId = (int)$in['id'];
            // تاریخ آخرین تغییر (0026) فقط وقتی متن یا عنوان واقعاً عوض شد
            if ($stmt->rowCount()) { try { $pdo->prepare("UPDATE protocols SET updated_at=NOW(), updated_by=? WHERE id=?")->execute([$_SESSION['user_id'] ?? null, $savedId]); } catch (PDOException $e) {} }
            if ($oldBody !== null && $oldBody !== false && (string)$oldBody !== (string)($in['body'] ?? '')) { try { $pdo->prepare("UPDATE protocols SET prev_body=? WHERE id=?")->execute([$oldBody, $savedId]); } catch (PDOException $e) {} }   /* متن قبلی برای هایلات جملات تغییرکرده */
        } else {
            $stmt = $pdo->prepare("INSERT INTO protocols (title, body) VALUES (?,?)");
            $stmt->execute([$in['title'], $in['body'] ?? '']);
            $savedId = (int)$pdo->lastInsertId();
            try { $pdo->prepare("UPDATE protocols SET created_at=NOW(), updated_at=NOW(), updated_by=? WHERE id=?")->execute([$_SESSION['user_id'] ?? null, $savedId]); } catch (PDOException $e) {}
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
        need($pdo, 'protocol.edit');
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
        need($pdo, 'protocol.delete');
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

    // ---------- CHECKLISTS (بانک چک‌لیست‌ها — needs processes_four_entities.sql) ----------
    case 'checklists_list': {
        require_login();
        try { reply($pdo->query("SELECT * FROM checklists ORDER BY title")->fetchAll()); }
        catch (PDOException $e) { reply([]); }
    }

    case 'checklists_save': {
        require_login();
        $in = input();
        need($pdo, !empty($in['id']) ? 'checklist.edit' : 'checklist.create');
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
        need($pdo, 'checklist.delete');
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
        need($pdo, !empty($in['id']) ? 'form.edit' : 'form.create');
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
        need($pdo, 'form.delete');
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
        need($pdo, 'form.edit');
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
    case 'form_values_save': {   // مقدار فیلدهای اضافهٔ فرم یک سند؛ ثبت‌کنندهٔ همان سند آن را می‌فرستد
        require_login();
        if (!perm_set($pdo) && ($_SESSION['role_id'] ?? '') !== 'admin') fail('دسترسی این کار را ندارید', 403);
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

    // بازبینی یک فرم (کنترل مدرک): نسخه یکی بالا می‌رود، تاریخ و بازبین ثبت می‌شود (0016)
    case 'form_review': {
        need($pdo, ['form.edit', 'protocol.edit']);
        $key = mb_substr(trim((string)(input()['formKey'] ?? '')), 0, 60);
        if ($key === '') fail('کلید فرم لازم است');
        $t = getCurrentPersianYMD_server(); $d = $t[0] . '/' . (array_search($t[1], FIN_MONTHS, true) + 1) . '/' . $t[2];
        try { $pdo->prepare("INSERT INTO form_links (form_key, version, reviewed_at, reviewed_by) VALUES (?,1,?,?) ON DUPLICATE KEY UPDATE version=version+1, reviewed_at=VALUES(reviewed_at), reviewed_by=VALUES(reviewed_by)")
            ->execute([$key, $d, $_SESSION['user_id']]); }
        catch (PDOException $e) { fail('به‌روزرسانی 0016 هنوز اجرا نشده است'); }
        reply(['ok' => true]);
    }
    case 'form_links_set': {
        require_login();
        $in = input();
        need($pdo, ['form.edit', 'protocol.edit', 'checklist.edit']);
        $key = mb_substr(trim((string)($in['formKey'] ?? '')), 0, 60);
        if ($key === '') fail('کلید فرم لازم است');
        $field = ($in['kind'] ?? '') === 'checklist' ? 'checklist_id' : 'protocol_id';
        $val = !empty($in['id']) ? (int)$in['id'] : null;
        $pdo->prepare("INSERT INTO form_links (form_key, $field) VALUES (?,?) ON DUPLICATE KEY UPDATE $field=VALUES($field)")->execute([$key, $val]);
        reply(['ok' => true]);
    }

    case 'activity_logs_list': {
        require_login();
        $rows = $pdo->query("SELECT * FROM activity_logs ORDER BY id")->fetchAll();
        foreach ($rows as &$r) { $r['result'] = act_result($r); unset($r['result_big']); } unset($r);
        // «_v» = در دامنهٔ مشاهدهٔ بخش همان اجرا (فرم خدمات، نظرسنجی، کمپین یا اجرای فرایند)
        reply(scope_flag($rows, fn($r) => run_entity($pdo, $r['activity_id']), fn($r) => run_owners($r)));
    }

    case 'activity_logs_save': {
        require_login();
        $in = input();
        $re = run_entity($pdo, (int)($in['activityId'] ?? 0));
        if (!empty($in['id'])) {
            $st = $pdo->prepare("SELECT * FROM activity_logs WHERE id=?"); $st->execute([(int)$in['id']]); $ol = $st->fetch();
            if (!$ol) fail('اجرا یافت نشد', 404);
            $ol['result'] = act_result($ol);
            // مسئولِ یک مرحله کار خودش را در اجرا ثبت می‌کند حتی بدون «ویرایش»
            $mine = in_array((int)$_SESSION['user_id'], array_map('intval', array_filter(run_owners($ol))), true);
            if (!$mine) { need($pdo, run_entity($pdo, $ol['activity_id']) . '.edit'); need_scope($pdo, run_entity($pdo, $ol['activity_id']), ...run_owners($ol)); }
            $stmt = $pdo->prepare("UPDATE activity_logs SET activity_id=?, log_date=?, note=? WHERE id=?");
            $stmt->execute([$in['activityId'], $in['date'], $in['note'] ?? '', $in['id']]);
            act_result_write($pdo, (int)$in['id'], $in['result'] ?? '');
            service_order_sync($pdo, (int)$in['id']);
            reply(['ok' => true, 'id' => (int)$in['id']]);
        } else {
            // اجرای فرایند «پایان همکاری» (منابع انسانی): با دسترسی «پایان همکاری › ثبت» هم شروع می‌شود
            $isTerm = false; if ($re === 'run') { try { $q = $pdo->prepare("SELECT title FROM activities WHERE id=?"); $q->execute([(int)($in['activityId'] ?? 0)]); $isTerm = mb_strpos((string)$q->fetchColumn(), 'پایان همکاری') !== false; } catch (PDOException $e) {} }
            if ($isTerm) need($pdo, ['run.create', 'termination.create']); else need($pdo, "$re.create");
            $stmt = $pdo->prepare("INSERT INTO activity_logs (activity_id, log_date, user_id, note, result) VALUES (?,?,?,?,?)");
            $stmt->execute([$in['activityId'], $in['date'], $_SESSION['user_id'], $in['note'] ?? '', '']);
            $nid = (int)$pdo->lastInsertId();
            act_result_write($pdo, $nid, $in['result'] ?? '');
            service_order_sync($pdo, $nid);
            reply(['ok' => true, 'id' => $nid]);
        }
    }

    // فرم‌های خدمات (0044): فهرست با دامنهٔ «فرم خدمات»؛ بار اول از اجراهای موجود ساخته می‌شود
    case 'service_orders_list': {
        need($pdo, 'serviceForm.view');
        try { $n = (int)$pdo->query("SELECT COUNT(*) FROM service_orders")->fetchColumn(); } catch (PDOException $e) { reply(['ready' => false, 'rows' => []]); }
        if (!$n) foreach ($pdo->query("SELECT id, activity_id FROM activity_logs ORDER BY id")->fetchAll() as $l) if (run_entity($pdo, $l['activity_id']) === 'serviceForm') service_order_sync($pdo, (int)$l['id']);
        $sc = scope_ids($pdo, 'serviceForm');
        $rows = $pdo->query("SELECT * FROM service_orders ORDER BY doc_no DESC")->fetchAll();
        if ($sc !== null) $rows = array_values(array_filter($rows, fn($r) => in_scope($sc, $r['created_by'], ...array_filter(explode(',', (string)$r['assignee_ids'])))));
        reply(['ready' => true, 'rows' => $rows]);
    }
    case 'activity_logs_delete': {
        require_login();
        $in = input();
        $st = $pdo->prepare("SELECT * FROM activity_logs WHERE id=?"); $st->execute([(int)($in['id'] ?? 0)]); $ol = $st->fetch();
        if (!$ol) reply(['ok' => true]);
        $ol['result'] = act_result($ol);
        need($pdo, run_entity($pdo, $ol['activity_id']) . '.delete'); need_scope($pdo, run_entity($pdo, $ol['activity_id']), ...run_owners($ol));
        $stmt = $pdo->prepare("DELETE FROM activity_logs WHERE id=?");
        $stmt->execute([$in['id']]);
        try { $pdo->prepare("DELETE FROM service_orders WHERE run_id=?")->execute([(int)$ol['id']]); } catch (PDOException $e) {}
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
        need($pdo, !empty($in['id']) ? 'meeting.edit' : 'meeting.create');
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
        need($pdo, 'meeting.delete');
        $stmt = $pdo->prepare("DELETE FROM meetings WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- کارهای من (0017): برداشتن از صف، ارجاع، رد با دلیل ----------
    case 'task_claim': {
        require_login();
        $id = (int)(input()['id'] ?? 0); $uid = (int)$_SESSION['user_id'];
        $st = $pdo->prepare("SELECT owner_user_id, queue_position_id, queued FROM meeting_actions WHERE id=?"); $st->execute([$id]); $t = $st->fetch();
        if (!$t) fail('کار یافت نشد', 404);
        if (!(int)$t['queued']) fail('این کار را همکار دیگری برداشته است');
        if (!in_array((int)$t['queue_position_id'], my_position_ids($pdo), true) && !has_cap($pdo, 'task.assign')) fail('این کار در صف سمت شما نیست', 403);
        $up = $pdo->prepare("UPDATE meeting_actions SET owner_user_id=?, queued=0 WHERE id=? AND queued=1"); $up->execute([$uid, $id]);
        if (!$up->rowCount()) fail('این کار را همکار دیگری برداشته است');
        reply(['ok' => true]);
    }
    case 'task_assign': {
        require_login();
        $in = input(); $id = (int)($in['id'] ?? 0); $to = (int)($in['userId'] ?? 0); $uid = (int)$_SESSION['user_id'];
        $st = $pdo->prepare("SELECT owner_user_id, queue_position_id, created_by_user_id FROM meeting_actions WHERE id=?"); $st->execute([$id]); $t = $st->fetch();
        if (!$t) fail('کار یافت نشد', 404);
        // صاحب کار، سازنده، مدیر سمتِ صف (دارندهٔ سمت بالادست) یا کسی که همهٔ تسک‌ها را می‌بیند
        $ok = (int)$t['owner_user_id'] === $uid || (int)$t['created_by_user_id'] === $uid || has_cap($pdo, 'task.assign');
        if (!$ok && $t['queue_position_id']) { try { $p = $pdo->prepare("SELECT parent_id FROM hr_positions WHERE id=?"); $p->execute([(int)$t['queue_position_id']]); $ok = in_array((int)$p->fetchColumn(), my_position_ids($pdo), true); } catch (PDOException $e) {} }
        if (!$ok) fail('ارجاع این کار با صاحب کار یا مدیر است', 403);
        if ($to) $pdo->prepare("UPDATE meeting_actions SET owner_user_id=?, queued=0 WHERE id=?")->execute([$to, $id]);
        elseif ($t['queue_position_id']) $pdo->prepare("UPDATE meeting_actions SET queued=1 WHERE id=?")->execute([$id]);   // برگرداندن به صف
        else fail('این کار صف ندارد');
        reply(['ok' => true]);
    }
    case 'task_reject': {
        require_login();
        $in = input(); $id = (int)($in['id'] ?? 0); $reason = trim((string)($in['reason'] ?? ''));
        if (mb_strlen($reason) < 3) fail('دلیل رد کار را بنویسید');
        $st = $pdo->prepare("SELECT owner_user_id FROM meeting_actions WHERE id=?"); $st->execute([$id]); $o = $st->fetchColumn();
        if ($o === false) fail('کار یافت نشد', 404);
        if ((int)$o !== (int)$_SESSION['user_id'] && !has_cap($pdo, 'task.assign')) fail('فقط مسئول کار می‌تواند آن را رد کند', 403);
        $pdo->prepare("UPDATE meeting_actions SET status='done', done_at=NOW(), reject_reason=? WHERE id=?")->execute([mb_substr($reason, 0, 1000), $id]);
        reply(['ok' => true]);
    }
    // برگرداندن کار یک مرحله به گام قبل (با دلیل): مراحل گام قبل دوباره به مسئولانشان می‌رسند (با همان مقدارها)
    case 'task_return': {
        require_login();
        $in = input(); $id = (int)($in['id'] ?? 0); $reason = trim((string)($in['reason'] ?? ''));
        if (mb_strlen($reason) < 3) fail('دلیل برگرداندن را بنویسید');
        $st = $pdo->prepare("SELECT * FROM meeting_actions WHERE id=?"); $st->execute([$id]); $t = $st->fetch();
        if (!$t || $t['case_type'] !== 'run') fail('این کار مرحلهٔ فرایند نیست');
        if ((int)$t['owner_user_id'] !== (int)$_SESSION['user_id'] && !has_cap($pdo, 'task.assign')) fail('فقط مسئول کار می‌تواند آن را برگرداند', 403);
        $st = $pdo->prepare("SELECT * FROM activity_logs WHERE id=?"); $st->execute([(int)$t['case_id']]); $log = $st->fetch();
        $data = $log ? json_decode(act_result($log), true) : null; if (!is_array($data)) fail('اجرای فرایند یافت نشد');
        $defs = process_stages($pdo, $log['activity_id']); $sid = (int)$t['source_activity_id'];
        $stage = $defs[$sid]['stage'] ?? 1; if ($stage <= 1) fail('این کار در گام اول است و گام قبلی ندارد');
        foreach ($data['steps'] as &$s) {
            $g = $defs[(int)($s['id'] ?? 0)]['stage'] ?? null; if ($g === null) continue;
            if ($g === $stage - 1) { $s['manualDone'] = false; $s['delegatedTaskId'] = null; $s['blocked'] = false; $s['returnedNote'] = $reason; }
            if ((int)$s['id'] === $sid) { $s['delegatedTaskId'] = null; $s['blocked'] = false; }
        }
        unset($s);
        $data['status'] = 'in_progress';
        act_result_write($pdo, (int)$log['id'], json_encode($data, JSON_UNESCAPED_UNICODE));
        $pdo->prepare("UPDATE meeting_actions SET status='done', done_at=NOW(), reject_reason=? WHERE id=?")->execute(['برگشت به گام قبل: ' . mb_substr($reason, 0, 900), $id]);
        runs_advance($pdo);
        reply(['ok' => true]);
    }
    // کاربرهای زیرمجموعهٔ کاربر فعلی (طبق چارت سمت‌ها در منابع انسانی)
    case 'task_sub_users': {
        require_login();
        reply(has_cap($pdo, 'task.team') || has_cap($pdo, 'task.all') ? task_sub_users($pdo) : []);
    }
    case 'meeting_actions_list': {
        require_login();
        routines_materialize($pdo);   // کارهای دوره‌ای که موعدشان رسیده (0017)
        runs_advance($pdo);           // گام بعدی فرایندهای در جریان (0018)
        if (has_cap($pdo, 'task.all')) reply(tasks_without_page_runs($pdo, $pdo->query("SELECT * FROM meeting_actions ORDER BY id DESC")->fetchAll()));
        // Without «مشاهدهٔ تسک‌های همه»: own/observed/created tasks, plus tasks that belong to a meeting/process/objective
        // (those pages are gated by their own permissions and show every participant's tasks).
        $uid = (int)$_SESSION['user_id'];
        // «مشاهدهٔ تسک‌های زیرمجموعه»: تسک‌هایی که مسئولشان در سمت‌های زیر سمت این کاربر است هم می‌آید
        $subs = has_cap($pdo, 'task.team') ? array_map(fn($u) => (int)$u['id'], task_sub_users($pdo)) : [];
        $subSql = $subs ? ' OR owner_user_id IN (' . implode(',', $subs) . ')' : '';
        try {
            $stmt = $pdo->prepare("SELECT * FROM meeting_actions WHERE owner_user_id=? OR observer_user_id=? OR created_by_user_id=? OR origin_type IS NOT NULL$subSql ORDER BY id DESC");
            $stmt->execute([$uid, $uid, $uid]);
        } catch (Exception $e) {
            // created_by_user_id missing (add_created_by_to_meeting_actions.sql not run yet)
            $stmt = $pdo->prepare("SELECT * FROM meeting_actions WHERE owner_user_id=? OR observer_user_id=? OR origin_type IS NOT NULL ORDER BY id DESC");
            $stmt->execute([$uid, $uid]);
        }
        reply(tasks_without_page_runs($pdo, $stmt->fetchAll()));
    }

    // ارجاع تسک به نفر دیگر: مسئول فعلی خود تسک یا کسی که ویرایش تسک‌ها را دارد؛ مسئول عوض می‌شود و در سوابق تسک ثبت می‌شود
    case 'meeting_action_refer': {
        require_login();
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $id = (int)($in['id'] ?? 0); $to = (int)($in['toUserId'] ?? 0); $note = mb_substr(trim((string)($in['note'] ?? '')), 0, 500);
        $st = $pdo->prepare("SELECT id, owner_user_id, status FROM meeting_actions WHERE id=?"); $st->execute([$id]); $a = $st->fetch();
        if (!$a) fail('تسک پیدا نشد', 404);
        $me = (int)$_SESSION['user_id'];
        if ((int)$a['owner_user_id'] !== $me && !has_cap($pdo, 'task.assign')) fail('فقط مسئول همین تسک یا کسی که ویرایش تسک‌ها را دارد می‌تواند ارجاع دهد', 403);
        if (($a['status'] ?? '') === 'done') fail('تسک انجام‌شده را نمی‌شود ارجاع داد');
        $u = $pdo->prepare("SELECT id, full_name FROM users WHERE id=? AND active=1"); $u->execute([$to]); $target = $u->fetch();
        if (!$target) fail('کاربر مقصد را انتخاب کنید');
        if ((int)$a['owner_user_id'] === $to) fail('تسک همین الان با همین نفر است');
        $nm = function ($uid) use ($pdo) { $q = $pdo->prepare("SELECT full_name FROM users WHERE id=?"); $q->execute([(int)$uid]); return (string)($q->fetchColumn() ?: '—'); };
        $pdo->prepare("UPDATE meeting_actions SET owner_user_id=? WHERE id=?")->execute([$to, $id]);
        [$y, $m, $d] = getCurrentPersianYMD_server();
        $text = 'ارجاع از ' . $nm($a['owner_user_id']) . ' به ' . $target['full_name'] . ' (توسط ' . $nm($me) . ')' . ($note !== '' ? ' — ' . $note : '');
        ma_logs_ensure($pdo);
        $pdo->prepare("INSERT INTO meeting_action_logs (action_id, year, month, day, note, user_id, created_at) VALUES (?,?,?,?,?,?,NOW())")->execute([$id, $y, $m, $d, $text, $me]);
        task_referral_add($pdo, $id, (int)$a['owner_user_id'], $to, $me, 'change', $note);
        reply(['ok' => true, 'note' => $text]);
    }
    // «اجرا» برای فرایند تک‌مرحله‌ای = همان تسک کارتابل: همین حالا برای مسئول فرایند تسک ساخته می‌شود (اگر امروز برای همین فعالیت تسک باز هست همان برمی‌گردد)
    case 'activity_task_now': {
        require_login();
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        need($pdo, ['run.create', 'task.create']);
        $in = input(); $aid = (int)($in['activityId'] ?? 0);
        $st = $pdo->prepare("SELECT * FROM activities WHERE id=?"); $st->execute([$aid]); $a = $st->fetch();
        if (!$a) fail('فرایند پیدا نشد', 404);
        $ch = $pdo->prepare("SELECT COUNT(*) FROM activities WHERE parent_id=?"); $ch->execute([$aid]);
        if ((int)$ch->fetchColumn() > 0 || !empty($a['parent_id'])) fail('این فرایند چند مرحله‌ای است');
        [$y, $m, $d] = getCurrentPersianYMD_server();
        $ex = $pdo->prepare("SELECT id FROM meeting_actions WHERE source_activity_id=? AND origin_type='activity_process' AND status<>'done' AND sch_year=? AND sch_month=? AND sch_day=? ORDER BY id DESC LIMIT 1");
        $ex->execute([$aid, $y, $m, $d]); $eid = (int)$ex->fetchColumn();
        if ($eid) reply(['ok' => true, 'id' => $eid, 'existing' => true]);
        [$owner, $queue, $queued] = routine_owner($pdo, $a);
        if (!$owner) $owner = (int)$_SESSION['user_id'];
        $pdo->prepare("INSERT INTO meeting_actions (source_activity_id, origin_type, department, title, description, protocol, kpi, owner_user_id, queue_position_id, queued, schedule_type, sch_year, sch_month, sch_day, sch_time, status, created_by_user_id)
            VALUES (?, 'activity_process', ?, ?, ?, '', ?, ?, ?, ?, 'on', ?, ?, ?, ?, 'pending', ?)")
            ->execute([$aid, $a['department'], $a['title'], $a['title'], $a['kpi'] ?? '', $owner, $queue, $queued, $y, $m, $d, $a['time_from'] ?: null, (int)$_SESSION['user_id']]);
        reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
    }
    // فهرست ارجاع‌ها: کسی که «همهٔ تسک‌ها» را می‌بیند همه را، بقیه فقط ارجاع‌هایی که خودشان در آن‌اند
    case 'task_referrals_list': {
        need($pdo, ['task.view', 'report.perf']);
        $all = has_cap($pdo, 'task.referralAll') || has_cap($pdo, 'report.perf'); $me = (int)$_SESSION['user_id'];
        try {
            $sql = "SELECT r.id, r.action_id, r.from_user_id, r.to_user_id, r.by_user_id, r.kind, r.note, r.created_at FROM task_referrals r" . ($all ? '' : " WHERE r.from_user_id=? OR r.to_user_id=? OR r.by_user_id=?") . " ORDER BY r.id DESC LIMIT 5000";
            $st = $pdo->prepare($sql); $st->execute($all ? [] : [$me, $me, $me]); reply($st->fetchAll());
        } catch (PDOException $e) { reply([]); }
    }
    // یادداشت تسک: متن با نام نویسنده و زمان؛ فهرست همراه ارجاع‌ها از meeting_action_logs_list می‌آید
    case 'task_note_add': {
        require_login();
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        need($pdo, ['task.report', 'task.edit', 'task.status']);
        $in = input(); $id = (int)($in['id'] ?? 0); $text = mb_substr(trim((string)($in['text'] ?? '')), 0, 2000);
        if ($text === '') fail('متن یادداشت را بنویسید');
        $st = $pdo->prepare("SELECT id FROM meeting_actions WHERE id=?"); $st->execute([$id]); if (!$st->fetch()) fail('تسک پیدا نشد', 404);
        ma_logs_ensure($pdo);
        [$y, $m, $d] = getCurrentPersianYMD_server();
        $pdo->prepare("INSERT INTO meeting_action_logs (action_id, year, month, day, note, user_id, created_at) VALUES (?,?,?,?,?,?,NOW())")->execute([$id, $y, $m, $d, $text, (int)$_SESSION['user_id']]);
        reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
    }
    // حذف یادداشت: نرم است (از فهرست یادداشت‌ها می‌رود ولی در تاریخچهٔ تسک می‌ماند)؛ نویسنده یا کسی که ویرایش تسک را دارد
    case 'task_note_delete': {
        require_login();
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        ma_logs_ensure($pdo);
        $in = input(); $id = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT id, user_id, note FROM meeting_action_logs WHERE id=? AND deleted_at IS NULL"); $st->execute([$id]); $l = $st->fetch();
        if (!$l || strpos((string)$l['note'], 'ارجاع از ') === 0) fail('یادداشت پیدا نشد', 404);
        if ((int)$l['user_id'] !== (int)$_SESSION['user_id'] && !has_cap($pdo, 'task.edit')) fail('فقط نویسندهٔ یادداشت یا کسی که ویرایش تسک را دارد می‌تواند آن را پاک کند', 403);
        $pdo->prepare("UPDATE meeting_action_logs SET deleted_at=NOW(), deleted_by=? WHERE id=?")->execute([(int)$_SESSION['user_id'], $id]);
        reply(['ok' => true]);
    }
    case 'meeting_actions_save': {
        require_login();
        $in = input();
        // کار در صف (0017) مسئول ندارد: ستون owner همان مقدار قبلی می‌ماند
        if (!empty($in['id']) && !(int)($in['ownerId'] ?? 0)) { $st = $pdo->prepare("SELECT owner_user_id FROM meeting_actions WHERE id=?"); $st->execute([(int)$in['id']]); $in['ownerId'] = (int)$st->fetchColumn(); }
        if (!empty($in['id'])) {
            // مسئول تسک وضعیت و گزارش خودش را عوض می‌کند (با «تغییر وضعیت»)؛ ویرایش بقیهٔ تسک‌ها «ویرایش» و دامنه می‌خواهد
            $st = $pdo->prepare("SELECT owner_user_id, created_by_user_id, observer_user_id FROM meeting_actions WHERE id=?"); $st->execute([(int)$in['id']]); $ot = $st->fetch();
            if (!$ot) fail('تسک پیدا نشد', 404);
            $mineT = in_array((int)$_SESSION['user_id'], [(int)$ot['owner_user_id'], (int)$ot['created_by_user_id']], true);
            if ($mineT) need($pdo, ['task.edit', 'task.status']);
            else { need($pdo, ['task.edit', 'task.status']); need_scope($pdo, 'task', $ot['owner_user_id'], $ot['created_by_user_id'], $ot['observer_user_id']); }
        }
        elseif (($in['originType'] ?? null) !== 'activity_process' || !empty($in['observerId'])) need($pdo, ['task.create', 'run.refer']);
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
            // تسکی که کاربر برای نفر دیگری تعریف کرده، ارجاع است (تسک‌های ساخته‌شدهٔ سیستم از مرحلهٔ فرایند ارجاع حساب نمی‌شوند)
            $ownerNew = (int)($in['ownerId'] ?? 0);
            if ($ownerNew && $ownerNew !== (int)$_SESSION['user_id'] && empty($in['sourceActivityId'])) task_referral_add($pdo, $savedId, (int)$_SESSION['user_id'], $ownerNew, (int)$_SESSION['user_id'], 'create', '', true);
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
        need($pdo, 'task.report');
        if (empty($in['id'])) reply(['error' => 'شناسه لازم است'], 400);
        $stmt = $pdo->prepare("UPDATE meeting_actions SET form_data=? WHERE id=?");
        $stmt->execute([$in['formData'] ?? null, (int)$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- PROCESSES (فرایندها) ----------
    case 'processes_list': {
        need($pdo, 'process.view');
        reply($pdo->query("SELECT * FROM processes ORDER BY id DESC")->fetchAll());
    }
    case 'processes_save': {
        need($pdo, 'process.edit');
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
        need($pdo, 'process.delete');
        $in = input();
        $stmt = $pdo->prepare("DELETE FROM processes WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok'=>true]);
    }

    // ---------- PROCESS RUNS (اجرای فرایند + سوابق) ----------
    case 'process_runs_list': {
        need($pdo, 'run.view');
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
        need($pdo, 'run.create');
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
        need($pdo, 'run.view');
        $runId = (int)($_GET['id'] ?? 0);
        $run = get_process_run($pdo, $runId);
        if (!$run) fail('اجرا یافت نشد', 404);
        reply($run);
    }

    case 'process_run_step_update': {
        need($pdo, 'run.edit');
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
        need($pdo, 'run.edit');
        $in = input();
        $stmt = $pdo->prepare("UPDATE process_runs SET status='done', finished_year=?, finished_month=?, finished_day=? WHERE id=?");
        $stmt->execute([$in['year'], $in['month'], $in['day'], $in['id']]);
        reply(get_process_run($pdo, (int)$in['id']));
    }

    case 'process_run_delete': {
        need($pdo, 'run.delete');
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
        need($pdo, !empty($in['id']) ? 'objective.edit' : 'objective.create');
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
        need($pdo, 'objective.delete');
        $stmt = $pdo->prepare("DELETE FROM okr_objectives WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok'=>true]);
    }
    case 'okr_objectives_reorder': {
        require_login();
        $in = input();
        need($pdo, 'objective.edit');
        $stmt = $pdo->prepare("UPDATE okr_objectives SET sort_order=? WHERE id=?");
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

        $uploadDir = dirname(__DIR__) . '/uploads';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);
        $bizDir = dk_biz_current() > DK_DEFAULT_BIZ ? 'b' . dk_biz_current() . '/' : '';   // فایل‌های هر کسب‌وکار در پوشهٔ جدا (دنرو مثل قبل)
        if ($bizDir !== '' && !is_dir("$uploadDir/$bizDir")) mkdir("$uploadDir/$bizDir", 0755, true);
        $htaccess = $uploadDir . '/.htaccess';
        if (!file_exists($htaccess)) {
            file_put_contents($htaccess, "php_flag engine off\n<FilesMatch \"\\.(php|phtml|php[0-9]|pht|phar|cgi|pl)\$\">\nDeny from all\n</FilesMatch>\n");
        }

        $safeName = bin2hex(random_bytes(16)) . '.' . $ext;
        if (!move_uploaded_file($file['tmp_name'], $uploadDir . '/' . $bizDir . $safeName)) fail('ذخیره فایل ناموفق بود', 500);

        reply(['ok' => true, 'path' => 'uploads/' . $bizDir . $safeName, 'name' => $file['name']]);
    }
}
