<?php
// ستون ویرایش پیام چت (0127)؛ اگر مایگریشن هنوز اجرا نشده، با اولین ویرایش ساخته می‌شود
function site_chat_edcol($pdo) { try { $pdo->exec("ALTER TABLE site_chat_messages ADD COLUMN IF NOT EXISTS edited_at DATETIME NULL"); } catch (PDOException $e) {} }
// Dentik API — منوی «سایت» (0027): پنل پاسخ به گفتگوی آنلاین، فرم‌های سایت، گزارش بازدید و تنظیمات اتصال.
// The public side (what the website calls) is ../site.php. Included by api.php; reply() and fail() end the request.
require_once __DIR__ . '/site_lib.php';

switch ($action) {
    case 'site_unread': {   // تعداد پیام‌های خوانده‌نشده برای نشان روی منو
        need($pdo, 'siteChat.reply');
        try { reply(['n' => (int)$pdo->query("SELECT COALESCE(SUM(unread_agent),0) FROM site_chats WHERE status='open'")->fetchColumn(),
            'chats' => (int)$pdo->query("SELECT COUNT(*) FROM site_chats WHERE status='open' AND unread_agent>0")->fetchColumn()]); }
        catch (PDOException $e) { reply(['n' => 0, 'chats' => 0]); }
    }
    case 'site_chats_list': {
        need($pdo, 'siteChat.view');
        try {
            $rows = $pdo->query("SELECT c.*, (SELECT text FROM site_chat_messages m WHERE m.chat_id=c.id ORDER BY m.id DESC LIMIT 1) AS last_text,
                (SELECT COUNT(*) FROM site_chat_messages m WHERE m.chat_id=c.id) AS n FROM site_chats c ORDER BY c.last_at DESC LIMIT 500")->fetchAll();
            foreach ($rows as &$r) unset($r['visitor'], $r['ip_hash']); unset($r);
            reply($rows);
        } catch (PDOException $e) { reply([]); }
    }
    case 'site_chat_get': {
        need($pdo, 'siteChat.view');
        $id = (int)($_GET['id'] ?? 0); $after = (int)($_GET['after'] ?? 0);
        try { $st = $pdo->prepare("SELECT id, sender, user_id, kind, text, created_at, edited_at FROM site_chat_messages WHERE chat_id=? AND id>? ORDER BY id"); $st->execute([$id, $after]); }
        catch (PDOException $e) { $st = $pdo->prepare("SELECT id, sender, user_id, kind, text, created_at FROM site_chat_messages WHERE chat_id=? AND id>? ORDER BY id"); $st->execute([$id, $after]); }   // تا مایگریشن 0127 اجرا نشده
        if (has_cap($pdo, 'siteChat.reply')) $pdo->prepare("UPDATE site_chats SET unread_agent=0 WHERE id=?")->execute([$id]);
        $msgsOut = $st->fetchAll();
        $typing = site_typing_get($pdo, 'visitor_typing_at', $id);
        $edl = []; try { $ed = $pdo->prepare("SELECT id, text, edited_at FROM site_chat_messages WHERE chat_id=? AND edited_at IS NOT NULL ORDER BY edited_at DESC LIMIT 60"); $ed->execute([$id]); $edl = $ed->fetchAll(); } catch (PDOException $e) {}
        reply(['messages' => $msgsOut, 'edits' => $edl, 'typing' => $typing]);
    }
    case 'site_chat_reply': {
        need($pdo, 'siteChat.reply');
        $in = input(); $id = (int)($in['id'] ?? 0);
        $kind = ($in['kind'] ?? '') === 'form_request' ? 'form_request' : 'text';
        $text = mb_substr(trim((string)($in['text'] ?? '')), 0, 2000);
        $text = fix_url_digits($text);
        if ($kind === 'form_request' && $text === '') $text = 'لطفاً نام و شماره‌تان را وارد کنید تا کارشناس ما با شما تماس بگیرد.';
        if ($text === '') fail('پیام خالی است');
        $pdo->prepare("INSERT INTO site_chat_messages (chat_id, sender, user_id, kind, text) VALUES (?, 'agent', ?, ?, ?)")->execute([$id, (int)$_SESSION['user_id'], $kind, $text]);
        $pdo->prepare("UPDATE site_chats SET last_at=NOW(), unread_visitor=unread_visitor+1, unread_agent=0, status='open', assigned_user_id=COALESCE(assigned_user_id, ?) WHERE id=?")->execute([(int)$_SESSION['user_id'], $id]);
        reply(['ok' => true]);
    }
    // ویرایش پیام ارسال‌شدهٔ خودِ کارشناس
    case 'site_chat_edit': {
        need($pdo, 'siteChat.reply');
        $in = input(); $text = fix_url_digits(mb_substr(trim((string)($in['text'] ?? '')), 0, 2000)); if ($text === '') fail('پیام خالی است');
        site_chat_edcol($pdo);
        $st = $pdo->prepare("UPDATE site_chat_messages SET text=?, edited_at=NOW() WHERE id=? AND sender='agent' AND kind='text' AND user_id=?");
        $st->execute([$text, (int)($in['id'] ?? 0), (int)$_SESSION['user_id']]);
        $c = $pdo->prepare("SELECT COUNT(*) FROM site_chat_messages WHERE id=? AND sender='agent' AND kind='text' AND user_id=?"); $c->execute([(int)($in['id'] ?? 0), (int)$_SESSION['user_id']]);
        if (!(int)$c->fetchColumn()) fail('فقط پیام‌های خودتان قابل ویرایش است', 403);
        reply(['ok' => true]);
    }
    // «در حال تایپ…» کارشناس
    case 'site_chat_typing': {
        need($pdo, 'siteChat.reply');
        $in = input(); site_typing_set($pdo, 'agent_typing_at', (int)($in['id'] ?? 0));
        reply(['ok' => true]);
    }
    case 'site_chat_status': {
        need($pdo, 'siteChat.reply');
        $in = input();
        $pdo->prepare("UPDATE site_chats SET status=? WHERE id=?")->execute([($in['status'] ?? '') === 'closed' ? 'closed' : 'open', (int)($in['id'] ?? 0)]);
        reply(['ok' => true]);
    }
    // حذف گفتگو (تکی یا گروهی) با همهٔ پیام‌هایش؛ فرصت یا شخصی که از آن ساخته شده می‌ماند
    case 'site_chat_delete': {
        need($pdo, 'siteChat.delete');
        $in = input();
        $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', (array)($in['ids'] ?? [$in['id'] ?? 0]))))), 0, 500);
        $n = 0;
        foreach ($ids as $id) {
            try {
                $pdo->prepare("DELETE FROM site_chat_messages WHERE chat_id=?")->execute([$id]);
                $pdo->prepare("DELETE FROM site_chats WHERE id=?")->execute([$id]);
                $n++;
            } catch (PDOException $e) {}
        }
        reply(['ok' => true, 'deleted' => $n]);
    }
    // حذف فرم‌های رسیده از سایت (تکی یا گروهی)؛ شخص و فرصتی که از آن ساخته شده می‌ماند
    case 'site_form_delete': {
        need($pdo, 'siteForm.delete');
        $in = input();
        $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', (array)($in['ids'] ?? [$in['id'] ?? 0]))))), 0, 500);
        $n = 0;
        foreach ($ids as $id) { try { $st = $pdo->prepare("DELETE FROM site_forms WHERE id=?"); $st->execute([$id]); $n += $st->rowCount(); } catch (PDOException $e) {} }
        reply(['ok' => true, 'deleted' => $n]);
    }
    // خروجی گفتگوها برای تحلیل: همهٔ گفتگوها با پیام‌هایشان (حداکثر ۵۰۰۰ گفتگو و ۶۰۰۰۰ پیام)
    case 'site_chats_export': {
        need($pdo, 'siteChat.view');
        try {
            $chats = $pdo->query("SELECT id, created_at, name, mobile, page, referrer, device, status, assigned_user_id, lead_id FROM site_chats ORDER BY id DESC LIMIT 5000")->fetchAll();
            $msgs = $pdo->query("SELECT chat_id, sender, text, created_at FROM site_chat_messages WHERE kind<>'form' ORDER BY chat_id, id LIMIT 60000")->fetchAll();
            reply(['chats' => $chats, 'messages' => $msgs]);
        } catch (PDOException $e) { reply(['chats' => [], 'messages' => []]); }
    }
    // ثبت دستی لید از یک گفتگو (وقتی مشتری شماره را در متن گفتگو داده)
    case 'site_chat_lead': {
        need($pdo, 'siteChat.lead');
        $in = input(); $id = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT * FROM site_chats WHERE id=?"); $st->execute([$id]); $chat = $st->fetch();
        if (!$chat) fail('چت پیدا نشد', 404);
        if (!empty($chat['lead_id'])) reply(['ok' => true, 'leadId' => (int)$chat['lead_id'], 'existing' => true]);
        $mobile = site_mobile($in['mobile'] ?? ($chat['mobile'] ?? '')); if ($mobile === '') fail('شمارهٔ موبایل درست نیست');
        $name = site_clean($in['name'] ?? ($chat['name'] ?? ''), 150); $product = site_clean($in['product'] ?? '', 150);
        $pdo->beginTransaction();
        [$cid, $lid] = site_make_lead($pdo, $name, $mobile, $product, 'سایت - چت آنلاین', (string)($chat['page'] ?? ''));
        $pdo->prepare("UPDATE site_chats SET name=COALESCE(NULLIF(?, ''), name), mobile=?, customer_id=?, lead_id=? WHERE id=?")->execute([$name, $mobile, $cid, $lid, $id]);
        $pdo->prepare("INSERT INTO site_forms (kind, name, mobile, product, page, chat_id, customer_id, lead_id, day_key) VALUES ('chat',?,?,?,?,?,?,?,?)")->execute([$name ?: null, $mobile, $product ?: null, ($chat['page'] ?? null) ?: null, $id, $cid, $lid, site_day_key()]);
        $pdo->commit();
        reply(['ok' => true, 'leadId' => $lid, 'customerId' => $cid]);
    }
    case 'site_forms_list': {
        need($pdo, 'siteForm.view');
        try { reply($pdo->query("SELECT f.id, f.kind, f.name, f.mobile, f.product, f.page, f.chat_id, f.customer_id, f.lead_id, f.day_key, f.created_at, f.form_id, f.data, d.name AS form_name
                FROM site_forms f LEFT JOIN site_form_defs d ON d.id=f.form_id ORDER BY f.id DESC LIMIT 2000")->fetchAll()); }
        catch (PDOException $e) {
            try { reply($pdo->query("SELECT id, kind, name, mobile, product, page, chat_id, customer_id, lead_id, day_key, created_at FROM site_forms ORDER BY id DESC LIMIT 2000")->fetchAll()); }
            catch (PDOException $e2) { reply([]); }
        }
    }
    // گزارش سایت در بازهٔ [a, b] (کلید تاریخ شمسی)
    case 'site_report': {
        need($pdo, ['report.site', 'siteForm.view']);
        $a = (int)($_GET['a'] ?? 0); $b = (int)($_GET['b'] ?? 99999999);
        $q = function ($sql) use ($pdo, $a, $b) { $st = $pdo->prepare($sql); $st->execute([$a, $b]); return $st->fetchAll(); };
        try {
            reply([
                'days' => $q("SELECT day_key, SUM(views) AS views FROM site_visits_daily WHERE day_key BETWEEN ? AND ? GROUP BY day_key ORDER BY day_key"),
                'visitors' => $q("SELECT day_key, COUNT(*) AS n FROM site_visitors_daily WHERE day_key BETWEEN ? AND ? GROUP BY day_key"),
                'pages' => $q("SELECT path, SUM(views) AS views FROM site_visits_daily WHERE day_key BETWEEN ? AND ? GROUP BY path ORDER BY views DESC LIMIT 100"),
                'sources' => $q("SELECT source, SUM(views) AS views FROM site_visits_daily WHERE day_key BETWEEN ? AND ? GROUP BY source ORDER BY views DESC LIMIT 50"),
                'sourceVisitors' => $q("SELECT COALESCE(source,'') AS source, COUNT(*) AS n FROM site_visitors_daily WHERE day_key BETWEEN ? AND ? GROUP BY source"),
                'devices' => $q("SELECT device, SUM(views) AS views FROM site_visits_daily WHERE day_key BETWEEN ? AND ? GROUP BY device"),
                'forms' => $q("SELECT day_key, kind, COUNT(*) AS n FROM site_forms WHERE day_key BETWEEN ? AND ? GROUP BY day_key, kind"),
            ]);
        } catch (PDOException $e) { reply(['ready' => false]); }
    }
    // گزارش عملکرد گفتگو: هر گفتگو با زمان اولین پیام بازدیدکننده و اولین پاسخ کارشناس (بازهٔ میلادی from..to)
    case 'site_chat_stats': {
        need($pdo, ['report.site', 'siteChat.view']);
        $from = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($_GET['from'] ?? '')) ? $_GET['from'] : '2000-01-01';
        $to = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($_GET['to'] ?? '')) ? $_GET['to'] : '2100-01-01';
        try {
            $st = $pdo->prepare("SELECT c.id, c.created_at, c.lead_id, c.mobile IS NOT NULL AND c.mobile<>'' AS has_contact, c.assigned_user_id, c.device, c.status,
                  (SELECT MIN(created_at) FROM site_chat_messages m WHERE m.chat_id=c.id AND m.sender='visitor') AS first_visitor,
                  (SELECT MIN(created_at) FROM site_chat_messages m WHERE m.chat_id=c.id AND m.sender='agent') AS first_agent,
                  (SELECT COUNT(*) FROM site_chat_messages m WHERE m.chat_id=c.id) AS n
                FROM site_chats c WHERE c.created_at BETWEEN ? AND ? ORDER BY c.id DESC LIMIT 5000");
            $st->execute([$from . ' 00:00:00', $to . ' 23:59:59']);
            reply($st->fetchAll());
        } catch (PDOException $e) { reply([]); }
    }
    // عیب‌یابی اتصال: آخرین مشکل‌های ثبت‌شده (دامنه، کلید، توکن) و زمان آخرین فرم/گفتگو
    case 'site_diag': {
        need($pdo, ['siteSettings.view', 'siteChat.view']);
        $out = ['errors' => [], 'lastForm' => null, 'lastChat' => null];
        try { $out['errors'] = $pdo->query("SELECT message, detail, n, last_at FROM app_errors WHERE kind='site' ORDER BY last_at DESC LIMIT 8")->fetchAll(); } catch (PDOException $e) {}
        try { $out['lastForm'] = $pdo->query("SELECT MAX(created_at) FROM site_forms")->fetchColumn() ?: null; $out['lastChat'] = $pdo->query("SELECT MAX(last_at) FROM site_chats")->fetchColumn() ?: null; } catch (PDOException $e) {}
        reply($out);
    }
    // ---- فرم‌ساز ----
    case 'site_form_defs_list': {
        need($pdo, 'formBuilder.view');
        try {
            try { $rows = $pdo->query("SELECT id, code, name, fields, settings, active, created_at, updated_at FROM site_form_defs ORDER BY (code='consult') DESC, id")->fetchAll(); }
            catch (PDOException $e0) { site_forms_ensure($pdo); $rows = $pdo->query("SELECT id, code, name, fields, settings, active, created_at, updated_at FROM site_form_defs ORDER BY (code='consult') DESC, id")->fetchAll(); }
            $cnt = []; foreach ($pdo->query("SELECT form_id, COUNT(*) n FROM site_forms WHERE form_id IS NOT NULL GROUP BY form_id")->fetchAll() as $c) $cnt[(int)$c['form_id']] = (int)$c['n'];
            foreach ($rows as &$r) { $r['fields'] = json_decode((string)$r['fields'], true) ?: []; $r['settings'] = json_decode((string)$r['settings'], true) ?: []; $r['submissions'] = $cnt[(int)$r['id']] ?? 0; } unset($r);
            reply($rows);
        } catch (PDOException $e) { reply(['ready' => false]); }
    }
    case 'site_form_def_save': {
        $in = input(); $id = (int)($in['id'] ?? 0);
        need($pdo, $id ? 'formBuilder.edit' : 'formBuilder.create');
        $name = site_clean($in['name'] ?? '', 150); if ($name === '') fail('نام فرم را بنویسید');
        $fields = site_form_clean_fields($in['fields'] ?? []);
        if (!$fields) fail('دست‌کم یک فیلد لازم است');
        $builtin = false;
        if ($id) { $st = $pdo->prepare("SELECT code, settings FROM site_form_defs WHERE id=?"); $st->execute([$id]); $cur = $st->fetch(); if (!$cur) fail('فرم پیدا نشد', 404); $builtin = !empty((json_decode((string)$cur['settings'], true) ?: [])['builtin']); }
        $set = site_form_clean_settings($in['settings'] ?? [], $builtin);
        if (!empty($set['createLead']) && !array_filter($fields, fn($f) => $f['role'] === 'mobile')) fail('برای ساخت فرصت، یک فیلد با نقش «موبایل» لازم است');
        $fj = json_encode($fields, JSON_UNESCAPED_UNICODE); $sj = json_encode($set, JSON_UNESCAPED_UNICODE); $act = array_key_exists('active', $in) ? (!empty($in['active']) ? 1 : 0) : 1;
        if ($id) { $pdo->prepare("UPDATE site_form_defs SET name=?, fields=?, settings=?, active=?, updated_at=NOW() WHERE id=?")->execute([$name, $fj, $sj, $act, $id]); reply(['ok' => true, 'id' => $id]); }
        $code = bin2hex(random_bytes(6));
        $pdo->prepare("INSERT INTO site_form_defs (code, name, fields, settings, active, created_by) VALUES (?,?,?,?,?,?)")->execute([$code, $name, $fj, $sj, $act, $_SESSION['user_id'] ?? null]);
        reply(['ok' => true, 'id' => (int)$pdo->lastInsertId(), 'code' => $code]);
    }
    case 'site_form_def_delete': {
        need($pdo, 'formBuilder.delete');
        $in = input(); $id = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT settings FROM site_form_defs WHERE id=?"); $st->execute([$id]); $cur = $st->fetch(); if (!$cur) fail('فرم پیدا نشد', 404);
        if (!empty((json_decode((string)$cur['settings'], true) ?: [])['builtin'])) fail('فرم پیش‌فرض حذف نمی‌شود؛ می‌توانید آن را غیرفعال کنید');
        $pdo->prepare("DELETE FROM site_form_defs WHERE id=?")->execute([$id]);
        reply(['ok' => true]);
    }
    case 'site_settings_save': {
        need($pdo, 'siteSettings.edit');
        $in = input(); $cur = site_cfg($pdo);
        $v = [
            'enabled' => !empty($in['enabled']), 'chat' => !empty($in['chat']),
            'key' => !empty($in['newKey']) || $cur['key'] === '' ? bin2hex(random_bytes(12)) : $cur['key'],
            'webhookToken' => !empty($in['newWebhook']) || ($cur['webhookToken'] ?? '') === '' ? bin2hex(random_bytes(20)) : $cur['webhookToken'],
            'origins' => array_values(array_filter(array_map(fn($o) => rtrim(strtolower(trim((string)$o)), '/'), (array)($in['origins'] ?? [])), fn($o) => preg_match('#^https?://[a-z0-9.\-]+(:\d+)?$#', $o))),
            'title' => site_clean($in['title'] ?? '', 80), 'greeting' => site_clean($in['greeting'] ?? '', 300), 'offline' => site_clean($in['offline'] ?? '', 300),
            'agentName' => site_clean($in['agentName'] ?? '', 60), 'color' => preg_match('/^#[0-9a-fA-F]{6}$/', (string)($in['color'] ?? '')) ? $in['color'] : '#111111',
            'products' => array_values(array_filter(array_map(fn($p) => site_clean($p, 80), (array)($in['products'] ?? [])))),
            'ownerUserId' => (int)($in['ownerUserId'] ?? 0),
            'chatLimit' => max(0, min(10000, (int)($in['chatLimit'] ?? 60))), 'formLimit' => max(0, min(10000, (int)($in['formLimit'] ?? 20))),
            'hours' => (function ($h) {
                $h = is_array($h) ? $h : []; $t = fn($x, $d) => preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', (string)$x) ? (string)$x : $d;
                return ['on' => !empty($h['on']), 'days' => array_values(array_unique(array_filter(array_map('intval', (array)($h['days'] ?? [])), fn($d) => $d >= 0 && $d <= 6))), 'from' => $t($h['from'] ?? '', '09:00'), 'to' => $t($h['to'] ?? '', '17:00')];
            })($in['hours'] ?? []),
        ];
        $pdo->prepare("INSERT INTO app_settings (k, v, updated_by) VALUES ('site', ?, ?) ON DUPLICATE KEY UPDATE v=VALUES(v), updated_by=VALUES(updated_by)")->execute([json_encode($v, JSON_UNESCAPED_UNICODE), $_SESSION['user_id'] ?? null]);
        reply(['ok' => true]);
    }
    case 'site_settings_get': {
        need($pdo, ['siteSettings.view', 'siteChat.view', 'formBuilder.view']);
        $c = site_cfg($pdo); if (!has_cap($pdo, 'siteSettings.edit')) { unset($c['key']); unset($c['webhookToken']); }
        reply($c);
    }
}
