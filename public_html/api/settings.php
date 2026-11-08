<?php
// Dentik API — تنظیمات: جدول‌ها، بازخوردها، واحدها، دیتابیس
// Included by api.php; reply() and fail() end the request, so the first matching case is the only one that runs.

// پیوست تیکت: فقط مسیرهای خود پوشهٔ uploads
function fb_clean_files($files) { $out = []; foreach (array_slice($files, 0, 8) as $f) { $p = (string)($f['path'] ?? ''); if (preg_match('#^uploads/[A-Za-z0-9_/\-]+\.[A-Za-z0-9]{2,5}$#', $p)) $out[] = ['path' => $p, 'name' => mb_substr((string)($f['name'] ?? basename($p)), 0, 120)]; } return $out; }
switch ($action) {
    // ---------- TABLE SETTINGS (تنظیمات جدول‌ها — needs add_table_settings.sql) ----------
    case 'table_settings_list': {
        require_login();
        try { reply($pdo->query("SELECT * FROM table_settings")->fetchAll()); }
        catch (PDOException $e) { reply([]); }
    }

    case 'menu_settings_save': {
        need($pdo, 'system.edit');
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
        if (!empty($cfg['orderVer'])) $clean['orderVer'] = (int)$cfg['orderVer'];
        try { $pdo->prepare("INSERT INTO table_settings (table_key, config) VALUES (?,?) ON DUPLICATE KEY UPDATE config=VALUES(config)")->execute(['menu:main', json_encode($clean, JSON_UNESCAPED_UNICODE)]); }
        catch (PDOException $e) { fail('جدول table_settings ساخته نشده — add_table_settings.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }

    // ---------- تنظیمات کلید/مقدار (0026): اطلاعات شرکت، پنل پیامک، پیام تولد ----------
    // ---- تست سرعت (تنظیمات › سیستم): سنجش خود هاست، جدا از اینترنت کاربر ----
    case 'speed_ping': { require_login(); reply(['t' => microtime(true)]); }
    case 'speed_blob': {   // دادهٔ بی‌معنی برای سنجش سرعت دانلود (فشرده‌نشدنی)
        require_login();
        $kb = max(16, min(4096, (int)($_GET['kb'] ?? 512)));
        header('Content-Type: application/octet-stream'); header('Cache-Control: no-store');
        echo random_bytes($kb * 1024); exit;
    }
    case 'speed_test': {
        require_login();
        if (!is_admin_session() && !has_cap($pdo, 'system.view')) fail('دسترسی ندارید', 403);
        $R = [];
        $t = microtime(true); $x = 0; for ($i = 0; $i < 3000000; $i++) { $x += $i % 7; } $R['cpu_ms'] = round((microtime(true) - $t) * 1000);
        $t = microtime(true); for ($i = 0; $i < 30; $i++) $pdo->query("SELECT 1")->fetchColumn(); $R['db_roundtrip_ms'] = round((microtime(true) - $t) * 1000 / 30, 2);
        $t = microtime(true); $pdo->query("SELECT COUNT(*), SUM(i.price*i.qty) FROM sale_items i JOIN sales s ON s.id=i.sale_id")->fetch(); $R['db_join_ms'] = round((microtime(true) - $t) * 1000);
        $t = microtime(true); $n = count($pdo->query("SELECT * FROM customers")->fetchAll()); $R['db_customers_ms'] = round((microtime(true) - $t) * 1000); $R['customers'] = $n;
        $t = microtime(true); json_encode($pdo->query("SELECT * FROM fin_transactions")->fetchAll(), JSON_UNESCAPED_UNICODE); $R['db_fin_json_ms'] = round((microtime(true) - $t) * 1000);
        $f = sys_get_temp_dir() . '/dentik_speed_' . getmypid();
        $t = microtime(true); file_put_contents($f, random_bytes(4 * 1048576)); $d = file_get_contents($f); @unlink($f); $R['disk_4mb_ms'] = round((microtime(true) - $t) * 1000);
        $R['php'] = PHP_VERSION;
        $R['opcache'] = function_exists('opcache_get_status') && ($st = @opcache_get_status(false)) && !empty($st['opcache_enabled']);
        $R['memory_limit'] = ini_get('memory_limit');
        $R['output_compression'] = ini_get('zlib.output_compression') ? 'on' : 'off';
        $R['server'] = $_SERVER['SERVER_SOFTWARE'] ?? '';
        try { $R['db_version'] = $pdo->query("SELECT VERSION()")->fetchColumn(); } catch (PDOException $e) {}
        try { $R['db_size_mb'] = round((float)$pdo->query("SELECT SUM(data_length+index_length)/1048576 FROM information_schema.tables WHERE table_schema=DATABASE()")->fetchColumn(), 1); } catch (PDOException $e) {}
        $R['load'] = function_exists('sys_getloadavg') ? (sys_getloadavg() ?: null) : null;
        reply($R);
    }
    case 'app_settings_get': {
        require_login();
        $out = [];
        try { foreach ($pdo->query("SELECT k, v FROM app_settings")->fetchAll() as $r) $out[$r['k']] = json_decode((string)$r['v'], true); }
        catch (PDOException $e) { reply(['ready' => false]); }
        // کلید پنل پیامک هیچ‌وقت به مرورگر برنمی‌گردد
        if (isset($out['sms']) && is_array($out['sms'])) { $out['sms']['hasKey'] = !empty($out['sms']['apiKey']); unset($out['sms']['apiKey']); }
        unset($out['backup']);
        if (isset($out['ceoWeekly']) && !can($pdo, ['smsSettings.view', 'dash.ceo'])) unset($out['ceoWeekly']);   // شمارهٔ موبایل مدیران   // مقصد بکاپ بیرونی (با رمز FTP) فقط از db_offsite_get و فقط برای مدیر سیستم
        $out['ready'] = true;
        reply($out);
    }
    case 'app_settings_save': {
        $in = input(); $k = (string)($in['key'] ?? '');
        $caps = ['company' => ['company.edit'], 'sms' => ['smsSettings.edit'], 'birthday' => ['smsMessage.birthday'], 'invoicePrint' => ['invoiceTemplate.edit'], 'fiscal' => ['finSettings.edit'], 'seeds' => ['process.create'], 'auth' => ['role.permissions'], 'ceoWeekly' => ['smsSettings.edit']];
        if (!isset($caps[$k])) fail('تنظیم نامعتبر');
        need($pdo, $caps[$k]);
        $v = is_array($in['value'] ?? null) ? $in['value'] : [];
        if ($k === 'sms') {   // کلید خالی = همان کلید قبلی
            $st = $pdo->prepare("SELECT v FROM app_settings WHERE k='sms'"); $st->execute(); $old = json_decode((string)$st->fetchColumn(), true) ?: [];
            if (trim((string)($v['apiKey'] ?? '')) === '') $v['apiKey'] = $old['apiKey'] ?? '';
            unset($v['hasKey']);
        }
        $json = json_encode($v, JSON_UNESCAPED_UNICODE);
        if (strlen($json) > 1500000) fail('اطلاعات خیلی بزرگ است (تصویرها را کوچک‌تر کنید)');
        try { $pdo->prepare("INSERT INTO app_settings (k, v, updated_by) VALUES (?,?,?) ON DUPLICATE KEY UPDATE v=VALUES(v), updated_by=VALUES(updated_by)")->execute([$k, $json, $_SESSION['user_id'] ?? null]); }
        catch (PDOException $e) { fail('اول به‌روزرسانی دیتابیس 0026 را اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    case 'invoice_template_save': {
        need($pdo, 'invoiceTemplate.edit');
        $in = input();
        $html = (string)($in['html'] ?? '');
        if (strlen($html) > 200000) fail('قالب خیلی بزرگ است');
        // اسکریپت و رویدادهای on* از قالب حذف می‌شوند
        $html = preg_replace('#<script\b[^>]*>.*?</script>#is', '', $html);
        $html = preg_replace('#\son[a-z]+\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)#i', '', $html);
        try { $pdo->prepare("INSERT INTO table_settings (table_key, config) VALUES (?,?) ON DUPLICATE KEY UPDATE config=VALUES(config)")->execute([($in['version'] ?? '') === '2' ? 'tpl:saleInvoice2' : 'tpl:saleInvoice', json_encode(['html' => $html], JSON_UNESCAPED_UNICODE)]); }
        catch (PDOException $e) { fail('جدول table_settings ساخته نشده — add_table_settings.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }

    case 'table_settings_save': {
        require_login();
        $in = input();
        need($pdo, 'system.edit');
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

    // ---------- FEEDBACK (گزارش بهبود نرم‌افزار) ----------
    case 'feedback_save': {
        require_login();
        $in = input();
        if (!empty($in['id'])) {
            need($pdo, 'ticket.status');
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
        // پیوست‌ها (0122)
        if (isset($in['files']) && is_array($in['files'])) { try { $pdo->prepare("UPDATE feedback SET files=? WHERE id=?")->execute([json_encode(fb_clean_files($in['files']), JSON_UNESCAPED_UNICODE), $savedId]); } catch (PDOException $e) {} }
        // اولویت (0089): کم / متوسط / زیاد
        if (isset($in['priority']) && in_array($in['priority'], ['low', 'medium', 'high'], true)) { try { $pdo->prepare("UPDATE feedback SET priority=? WHERE id=?")->execute([$in['priority'], $savedId]); } catch (PDOException $e) {} }
        reply(['ok' => true, 'id' => $savedId]);
    }
    case 'feedback_delete': {
        need($pdo, 'ticket.delete');
        $in = input();
        $pdo->prepare("DELETE FROM feedback WHERE id=?")->execute([(int)$in['id']]);
        reply(['ok' => true]);
    }
    case 'feedback_list': {
        need($pdo, 'ticket.view');
        $rows = $pdo->query("
            SELECT f.*, u.full_name,
                   (SELECT COUNT(*) FROM feedback_msgs m WHERE m.feedback_id=f.id AND m.files IS NOT NULL AND m.files NOT IN ('', '[]', 'null')) AS n_msg_files
            FROM feedback f LEFT JOIN users u ON u.id = f.user_id
            ORDER BY f.id DESC
        ")->fetchAll();
        reply($rows);
    }
    // تعداد تیکت‌های تازه (در حال بررسی) برای عدد قرمز کنار «تیکت» در منو
    case 'feedback_new_count': {
        need($pdo, 'ticket.view');
        try { reply(['n' => (int)$pdo->query("SELECT COUNT(*) FROM feedback WHERE status IN ('review','user_replied')")->fetchColumn()]); } catch (PDOException $e) { reply(['n' => 0]); }
    }
    // تیکت دوطرفه (0109): پیام‌های پشتیبانی و درخواست‌دهنده
    case 'feedback_msgs': {
        require_login();
        $id = (int)($_GET['id'] ?? 0);
        $st = $pdo->prepare("SELECT user_id FROM feedback WHERE id=?"); $st->execute([$id]); $own = $st->fetchColumn();
        if ($own === false) fail('تیکت پیدا نشد', 404);
        if ((int)$own !== (int)$_SESSION['user_id'] && !has_cap($pdo, 'ticket.view')) fail('دسترسی ندارید', 403);
        try {
            $st = $pdo->prepare("SELECT m.id, m.is_staff, m.body, m.files, m.created_at, u.full_name FROM feedback_msgs m LEFT JOIN users u ON u.id=m.user_id WHERE m.feedback_id=? ORDER BY m.id");
            $st->execute([$id]); reply($st->fetchAll());
        } catch (PDOException $e) {
            try { $st = $pdo->prepare("SELECT m.id, m.is_staff, m.body, m.created_at, u.full_name FROM feedback_msgs m LEFT JOIN users u ON u.id=m.user_id WHERE m.feedback_id=? ORDER BY m.id"); $st->execute([$id]); reply($st->fetchAll()); } catch (PDOException $e2) { reply([]); }
        }
    }
    case 'feedback_reply': {
        require_login();
        $in = input(); $id = (int)($in['id'] ?? 0); $body = trim((string)($in['body'] ?? ''));
        if ($body === '' && empty($in['files'])) fail('متن پاسخ را بنویسید');
        $st = $pdo->prepare("SELECT user_id, status FROM feedback WHERE id=?"); $st->execute([$id]); $f = $st->fetch();
        if (!$f) fail('تیکت پیدا نشد', 404);
        $isOwner = (int)$f['user_id'] === (int)$_SESSION['user_id'];
        if (!$isOwner) need($pdo, 'ticket.status');
        $staff = $isOwner ? 0 : 1;
        $fj = !empty($in['files']) && is_array($in['files']) ? json_encode(fb_clean_files($in['files']), JSON_UNESCAPED_UNICODE) : null;
        try { $pdo->prepare("INSERT INTO feedback_msgs (feedback_id, user_id, is_staff, body, files) VALUES (?,?,?,?,?)")->execute([$id, $_SESSION['user_id'], $staff, mb_substr($body, 0, 5000), $fj]); }
        catch (PDOException $e) { $pdo->prepare("INSERT INTO feedback_msgs (feedback_id, user_id, is_staff, body) VALUES (?,?,?,?)")->execute([$id, $_SESSION['user_id'], $staff, mb_substr($body, 0, 5000)]); }
        if ($staff) {
            $ns = in_array($in['status'] ?? '', ['review', 'in_progress', 'waiting_user', 'done', 'cancelled'], true) ? $in['status'] : 'waiting_user';
        } else {
            // پاسخ کاربر: تیکتِ در انتظار پاسخ یا بسته‌شده دوباره باز می‌شود و «پاسخ کاربر» می‌گیرد
            $ns = in_array($f['status'], ['waiting_user', 'done', 'cancelled'], true) ? 'user_replied' : $f['status'];
        }
        if ($ns !== $f['status']) $pdo->prepare("UPDATE feedback SET status=? WHERE id=?")->execute([$ns, $id]);
        reply(['ok' => true, 'status' => $ns]);
    }
    case 'feedback_list_mine': {
        require_login();
        try {
            $stmt = $pdo->prepare("SELECT f.*, (SELECT COUNT(*) FROM feedback_msgs m WHERE m.feedback_id=f.id) AS n_msgs, (SELECT m.is_staff FROM feedback_msgs m WHERE m.feedback_id=f.id ORDER BY m.id DESC LIMIT 1) AS last_staff FROM feedback f WHERE f.user_id=? ORDER BY f.id DESC");
            $stmt->execute([$_SESSION['user_id']]);
        } catch (PDOException $e) {
            $stmt = $pdo->prepare("SELECT * FROM feedback WHERE user_id=? ORDER BY id DESC");
            $stmt->execute([$_SESSION['user_id']]);
        }
        reply($stmt->fetchAll());
    }
    case 'feedback_changelog': {
        require_login();
        $rows = $pdo->query("SELECT id, resolution_note, resolved_year, resolved_month, resolved_day FROM feedback WHERE status='done' AND resolution_note IS NOT NULL AND resolution_note != ''")->fetchAll();
        reply($rows);
    }
    case 'feedback_set_status': {
        need($pdo, 'ticket.status');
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
        need($pdo, !empty(input()['id']) ? 'businessUnit.edit' : 'businessUnit.create');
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
        need($pdo, 'businessUnit.delete');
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
        need($pdo, 'businessUnit.edit');
        $in = input();
        $stmt = $pdo->prepare("UPDATE business_units SET sort_order=? WHERE id=?");
        foreach ($in['order'] as $item) {
            $stmt->execute([(int)$item['sortOrder'], (int)$item['id']]);
        }
        reply(['ok' => true]);
    }

    // ---------- DATABASE MAINTENANCE (Settings > Database — admin only; engine in database/lib.php) ----------
    case 'db_status': {
        require_role('admin');
        require_once dirname(__DIR__) . '/database/lib.php';
        try { reply(dk_status($pdo) + ['backups' => dk_backups_list()]); }
        catch (Throwable $e) { fail($e->getMessage(), 500); }
    }
    case 'db_backup': {
        require_role('admin');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        require_once dirname(__DIR__) . '/database/lib.php';
        @set_time_limit(600);
        try { $b = dk_backup($pdo, 'manual'); unset($b['path'], $b['counts']); reply($b); }
        catch (Throwable $e) { fail('بکاپ گرفته نشد: ' . $e->getMessage(), 500); }
    }
    // تاریخچهٔ یک رکورد (0019) برای آیکون «تاریخچه» در سربرگ فرم‌ها
    case 'record_history': {
        require_login();
        $entity = preg_replace('/[^a-z_]/', '', (string)($_GET['entity'] ?? '')); $rid = mb_substr((string)($_GET['id'] ?? ''), 0, 40);
        // سوابق هر سند برای کسی که «تاریخچهٔ تغییرات» یا مشاهدهٔ همان نوع سند را دارد
        $hv = ['sales' => ['saleInvoice.view', 'proforma.view', 'saleReturn.view', 'serviceInvoice.view'], 'inv_purchase' => ['purchaseInvoice.view', 'purchaseReturn.view'],
            'fin_txn' => ['receipt.view', 'payment.view', 'transfer.view'], 'products' => ['product.view'], 'mk_leads' => ['opportunity.view'], 'mk_interactions' => ['crmAction.view'],
            'activities' => ['process.view'], 'activity_logs' => ['run.view', 'serviceForm.view', 'survey.view', 'campaign.view'], 'hr_leave' => ['leave.view'],
            'customers' => ['customer.view', 'lead.view', 'supplier.view'], 'fin_journal' => ['journal.view']];
        need($pdo, array_merge(['audit.view'], $hv[$entity] ?? []));
        if ($entity === '' || $rid === '') reply([]);
        try { $st = $pdo->prepare("SELECT a.action, a.label, a.created_at, a.snapshot, u.full_name FROM activity_audit_log a LEFT JOIN users u ON u.id=a.user_id WHERE a.entity=? AND a.record_id=? ORDER BY a.id DESC LIMIT 100");
            $st->execute([$entity, $rid]); reply($st->fetchAll()); }
        catch (PDOException $e) { reply([]); }
    }
    // بکاپ خودکار روزانه: کلاینت بعد از ورود یک بار صدا می‌زند؛ اگر امروز بکاپ نگرفته باشد می‌گیرد
    case 'db_daily_backup': {
        require_login();
        require_once dirname(__DIR__) . '/database/lib.php';
        // the session lock is released first: otherwise every other request of this user waits until the backup ends
        $isAdmin = ($_SESSION['role_id'] ?? '') === 'admin'; session_write_close();
        @set_time_limit(600); ignore_user_abort(true);
        try { $b = dk_daily_backup($pdo); } catch (Throwable $e) { reply(['ok' => false]); }
        $latest = dk_backups_list()[0] ?? null;
        reply(['ok' => true, 'made' => (bool)$b, 'latest' => $isAdmin ? $latest : null]);
    }
    // دانلود یک فایل بکاپ برای نگهداری آفلاین (فقط مدیر)
    case 'db_backup_download': {
        require_role('admin');
        require_once dirname(__DIR__) . '/database/lib.php';
        $f = dk_backup_file($_GET['file'] ?? ''); if (!$f) fail('فایل بکاپ یافت نشد', 404);
        header_remove('Content-Type'); header('Content-Type: application/gzip'); header('Content-Disposition: attachment; filename="' . basename($f) . '"'); header('Content-Length: ' . filesize($f));
        readfile($f); exit;
    }
    // بکاپ بیرون از هاست (FTP/FTPS) و بررسی سلامت بکاپ — فقط مدیر سیستم
    // ---------- گزارش خطاها (0049) ----------
    case 'app_error_log': {
        require_login();
        // حداکثر ۲۰ گزارش در دقیقه از هر نشست (حلقهٔ خطا جدول را پر نکند)
        $now = time(); $w = $_SESSION['err_win'] ?? [0, 0];
        if ($now - $w[0] > 60) $w = [$now, 0];
        if (++$w[1] > 20) { $_SESSION['err_win'] = $w; reply(['ok' => false]); }
        $_SESSION['err_win'] = $w;
        $in = input();
        dk_error_log($pdo, 'js', (string)($in['message'] ?? ''), (string)($in['detail'] ?? ''), (string)($in['url'] ?? ''));
        reply(['ok' => true]);
    }
    case 'app_errors_list': {
        require_role('admin');
        try { $rows = $pdo->query("SELECT e.id, e.kind, e.message, e.detail, e.url, e.n, e.first_at, e.last_at, u.full_name user_name FROM app_errors e LEFT JOIN users u ON u.id = e.user_id ORDER BY e.last_at DESC LIMIT 300")->fetchAll(); }
        catch (PDOException $e) { reply(['ready' => false, 'rows' => []]); }
        reply(['ready' => true, 'rows' => $rows]);
    }
    case 'app_errors_clear': {
        require_role('admin');
        try { $pdo->exec("DELETE FROM app_errors"); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }
    case 'db_offsite_get': {
        require_role('admin'); require_once dirname(__DIR__) . '/database/lib.php';
        $c = dk_offsite_cfg($pdo); $hasPass = !empty($c['pass']); unset($c['pass']);
        reply(['cfg' => $c + ['hasPass' => $hasPass], 'status' => dk_offsite_status(), 'ftp' => function_exists('ftp_connect'), 'testDb' => defined('BACKUP_TEST_DB') && BACKUP_TEST_DB ? BACKUP_TEST_DB : '']);
    }
    case 'db_offsite_save': {
        require_role('admin'); require_once dirname(__DIR__) . '/database/lib.php';
        $in = input(); $old = dk_offsite_cfg($pdo);
        $v = ['host' => mb_substr(trim((string)($in['host'] ?? '')), 0, 120), 'port' => (int)($in['port'] ?? 21) ?: 21, 'user' => mb_substr(trim((string)($in['user'] ?? '')), 0, 120),
              'dir' => mb_substr(trim((string)($in['dir'] ?? '')), 0, 200), 'ssl' => !empty($in['ssl'])];
        $v['pass'] = trim((string)($in['pass'] ?? '')) !== '' ? (string)$in['pass'] : ($old['pass'] ?? '');   // خالی = همان رمز قبلی
        $pdo->prepare("INSERT INTO app_settings (k, v, updated_by) VALUES ('backup', ?, ?) ON DUPLICATE KEY UPDATE v=VALUES(v), updated_by=VALUES(updated_by)")->execute([json_encode($v, JSON_UNESCAPED_UNICODE), $_SESSION['user_id'] ?? null]);
        reply(['ok' => true]);
    }
    case 'db_offsite_send': {
        require_role('admin'); if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        require_once dirname(__DIR__) . '/database/lib.php'; @set_time_limit(600);
        $name = (string)(input()['file'] ?? ''); $f = $name !== '' ? dk_backup_file($name) : null;
        if (!$f) { $l = dk_backups_list()[0] ?? null; $f = $l ? dk_backup_file($l['file']) : null; }
        if (!$f) fail('هنوز بکاپی نیست؛ اول «بکاپ همین حالا» را بزنید');
        try { reply(dk_offsite_send($pdo, $f)); } catch (Throwable $e) { dk_offsite_fail($e->getMessage()); fail($e->getMessage(), 502); }
    }
    case 'db_backup_verify': {
        require_role('admin'); require_once dirname(__DIR__) . '/database/lib.php'; @set_time_limit(900);
        $f = dk_backup_file(input()['file'] ?? ($_GET['file'] ?? '')); if (!$f) fail('فایل بکاپ یافت نشد', 404);
        try { reply(dk_backup_verify($pdo, $f)); } catch (Throwable $e) { fail('بررسی نشد: ' . $e->getMessage(), 500); }
    }
    case 'db_migrate': {
        require_role('admin');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        require_once dirname(__DIR__) . '/database/lib.php';
        @set_time_limit(600);
        try { reply(dk_migrate($pdo, (int)$_SESSION['user_id'])); }
        catch (Throwable $e) { fail($e->getMessage(), 500); }
    }
}
