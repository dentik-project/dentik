<?php
// Dentik — website connection (0027), shared by site.php (public, used by the WordPress site) and api/site.php (DENTIK panel).

function site_cfg(PDO $pdo) {
    try { $st = $pdo->prepare("SELECT v FROM app_settings WHERE k='site'"); $st->execute(); $c = json_decode((string)$st->fetchColumn(), true); }
    catch (PDOException $e) { $c = null; }
    $c = is_array($c) ? $c : [];
    return $c + ['enabled' => false, 'key' => '', 'webhookToken' => '', 'origins' => [], 'title' => 'گفتگو با دنتیک', 'greeting' => 'سلام! چطور می‌توانیم کمکتان کنیم؟',
        'offline' => 'کارشناسان ما به‌زودی پاسخ می‌دهند؛ برای تماس، شماره‌تان را بگذارید.', 'agentName' => 'پشتیبانی دنتیک', 'color' => '#111111',
        'products' => ['دوچرخه برقی', 'موتور برقی', 'اسکوتر برقی', 'دوچرخه', 'لوازم جانبی و قطعات', 'سایر'], 'ownerUserId' => 0, 'chat' => true, 'chatLimit' => 60, 'formLimit' => 20];
}
function site_ip_hash() { return substr(sha1(($_SERVER['REMOTE_ADDR'] ?? '') . '|dentik-site'), 0, 16); }
function site_day_key() { [$y, $m, $d] = getCurrentPersianYMD_server(); return fin_date_key($y, $m, $d); }
function site_mobile($s) {
    $d = preg_replace('/\D/', '', fa2en((string)$s));
    if (substr($d, 0, 4) === '0098') $d = substr($d, 4); elseif (substr($d, 0, 2) === '98' && strlen($d) === 12) $d = substr($d, 2);
    if (strlen($d) === 10 && $d[0] === '9') $d = '0' . $d;
    return preg_match('/^09\d{9}$/', $d) ? $d : '';
}
function site_clean($s, $n) { return mb_substr(trim(preg_replace('/\s+/u', ' ', strip_tags((string)$s))), 0, $n); }
// کانال «سایت» (اگر نیست ساخته می‌شود)
function site_channel(PDO $pdo) {
    $id = $pdo->query("SELECT id FROM mkt_channels WHERE TRIM(name)='سایت' ORDER BY id LIMIT 1")->fetchColumn();
    if ($id) return (int)$id;
    $pdo->prepare("INSERT INTO mkt_channels (name, is_acquisition, sort_order) VALUES ('سایت', 1, 99)")->execute();
    return (int)$pdo->lastInsertId();
}
// شخص (با موبایل) + فرصت تازه با منشأ «سایت - …»؛ اگر همین شخص در ۳۰ روز اخیر فرصت باز از سایت دارد، یادداشت به همان اضافه می‌شود
function site_make_lead(PDO $pdo, $name, $mobile, $product, $detail, $page) {
    $cfg = site_cfg($pdo); $ch = site_channel($pdo);
    [$y, $m, $d] = getCurrentPersianYMD_server();
    $cid = 0;
    foreach ($pdo->query("SELECT id, phone FROM customers WHERE merged_into IS NULL AND phone LIKE '%" . substr($mobile, -10) . "'")->fetchAll() as $c) {
        if (site_mobile($c['phone']) === $mobile) { $cid = (int)$c['id']; break; }
    }
    $owner = (int)($cfg['ownerUserId'] ?? 0) ?: null;
    if (!$cid) {
        $pdo->prepare("INSERT INTO customers (name, phone, source, channel_id, acq_year, acq_month, acq_day, entry_year, entry_month, entry_day, owner_user_id, note, person_type) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'lead')")
            ->execute([$name ?: ('بی‌نام ' . $mobile), $mobile, '', $ch, $y, $m, $d, $y, $m, $d, $owner, "از سایت ($detail)"]);
        $cid = (int)$pdo->lastInsertId();
    }
    $pname = (string)$pdo->query("SELECT name FROM customers WHERE id=$cid")->fetchColumn();
    $st = $pdo->prepare("SELECT id FROM mk_leads WHERE customer_id=? AND status='open' AND source_detail LIKE 'سایت%' AND created_at > NOW() - INTERVAL 30 DAY ORDER BY id DESC LIMIT 1");
    $st->execute([$cid]); $lid = (int)$st->fetchColumn();
    $info = trim(($product ? "کالای مورد نظر: $product" : '') . ($page ? "\nصفحه: $page" : ''));
    if ($lid) {
        $pdo->prepare("INSERT INTO notes (entity_type, entity_id, text, legacy_user) VALUES ('opportunity', ?, ?, ?)")->execute([$lid, "درخواست دوباره از $detail\n$info", 'سایت']);
        return [$cid, $lid, false];
    }
    $pdo->prepare("INSERT INTO mk_leads (name, phone, year, month, day, channel_id, owner_user_id, stage, status, customer_id, note, interest, source_detail, opp_kind) VALUES (?,?,?,?,?,?,?,'consult','open',?,'',?,?,?)")
        ->execute([$pname, $mobile, $y, $m, $d, $ch, $owner, $cid, $product ?: null, $detail,
            $pdo->query("SELECT COUNT(*) FROM sales WHERE customer_id=$cid AND doc_type='invoice'")->fetchColumn() ? 'repeat' : 'new']);
    $lid = (int)$pdo->lastInsertId();
    if ($info !== '') $pdo->prepare("INSERT INTO notes (entity_type, entity_id, text, legacy_user) VALUES ('opportunity', ?, ?, ?)")->execute([$lid, $info, 'سایت']);
    // اقدام «تماس» امروز برای مسئول، تا در پیگیری‌ها دیده شود
    $pdo->prepare("INSERT INTO mk_interactions (lead_id, kind, text, due_year, due_month, due_day, done, user_id) VALUES (?, 'تماس', ?, ?, ?, ?, 0, ?)")
        ->execute([$lid, "تماس با درخواست $detail", $y, $m, $d, $owner]);
    return [$cid, $lid, true];
}

// «در حال تایپ»: اگر ستون‌ها هنوز نیستند (مایگریشن 0055 اجرا نشده)، همان‌ها یک بار افزوده می‌شود (فقط افزودن ستون، بدون تغییر داده)
function site_typing_set(PDO $pdo, $col, $chatId) {
    if (!in_array($col, ['visitor_typing_at', 'agent_typing_at'], true)) return;
    try { $pdo->prepare("UPDATE site_chats SET $col=NOW() WHERE id=?")->execute([(int)$chatId]); return; } catch (PDOException $e) {}
    try {
        $pdo->exec("ALTER TABLE site_chats ADD COLUMN IF NOT EXISTS visitor_typing_at DATETIME NULL");
        $pdo->exec("ALTER TABLE site_chats ADD COLUMN IF NOT EXISTS agent_typing_at DATETIME NULL");
        $pdo->prepare("UPDATE site_chats SET $col=NOW() WHERE id=?")->execute([(int)$chatId]);
    } catch (PDOException $e) {}
}
function site_typing_get(PDO $pdo, $col, $chatId) {
    if (!in_array($col, ['visitor_typing_at', 'agent_typing_at'], true)) return false;
    try { $st = $pdo->prepare("SELECT $col > NOW() - INTERVAL 5 SECOND FROM site_chats WHERE id=?"); $st->execute([(int)$chatId]); return (bool)$st->fetchColumn(); }
    catch (PDOException $e) { return false; }
}
