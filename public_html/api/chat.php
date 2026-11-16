<?php
// Dentik API — گفتگوی داخلی بین کاربران (سبک، بدون وب‌سوکت: پرس‌وجوی کوتاه و تطبیقی از مرورگر)
// گفتگوی دونفره و گروهی، رسید خواندن، «در حال نوشتن»، آنلاین، و فایل پیوست موقت: فایل بیرون از وب نگه داشته می‌شود و وقتی همهٔ گیرنده‌ها
// دانلودش کردند (یا بعد از ۷ روز) از سرور پاک می‌شود. همهٔ کارها فقط برای عضوهای همان گفتگو؛ هر کسب‌وکار دیتابیس و پوشهٔ فایل جدا دارد.

const CHAT_MAX_BODY = 4000, CHAT_MAX_FILE = 100 * 1048576, CHAT_FILE_TTL_DAYS = 7, CHAT_RATE_PER_MIN = 40;
const CHAT_EXT = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'txt', 'zip', 'mp3', 'mp4'];

function chat_dir() {
    $base = dirname(__DIR__, 2) . '/chat_files';   // کنار پوشهٔ بکاپ، بیرون از public_html
    if (!is_dir($base) && !@mkdir($base, 0700, true)) { $base = dirname(__DIR__) . '/uploads/_chat'; if (!is_dir($base)) @mkdir($base, 0755, true); }
    if (!file_exists("$base/.htaccess")) @file_put_contents("$base/.htaccess", "Require all denied\nDeny from all\n");
    $dir = $base . (dk_biz_current() > DK_DEFAULT_BIZ ? '/b' . dk_biz_current() : '');
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    return $dir;
}
function chat_uid() { return (int)($_SESSION['user_id'] ?? 0); }
// عضو فعال گفتگو؛ وگرنه ۴۰۳
function chat_member($pdo, $convId) {
    $st = $pdo->prepare("SELECT * FROM chat_members WHERE conv_id=? AND user_id=? AND left_at IS NULL"); $st->execute([(int)$convId, chat_uid()]);
    $m = $st->fetch(); if (!$m) fail('به این چت دسترسی ندارید', 403); return $m;
}
function chat_active_user($pdo, $uid) { $st = $pdo->prepare("SELECT COUNT(*) FROM users WHERE id=? AND active=1"); $st->execute([(int)$uid]); return (int)$st->fetchColumn() > 0; }
function chat_system_msg($pdo, $convId, $text) {
    $pdo->prepare("INSERT INTO chat_messages (conv_id, user_id, kind, body) VALUES (?,?, 'system', ?)")->execute([(int)$convId, chat_uid(), $text]);
    $id = (int)$pdo->lastInsertId(); $pdo->prepare("UPDATE chat_conversations SET last_msg_id=?, last_at=NOW() WHERE id=?")->execute([$id, (int)$convId]); return $id;
}
function chat_name($pdo, $uid) { $st = $pdo->prepare("SELECT full_name FROM users WHERE id=?"); $st->execute([(int)$uid]); return (string)$st->fetchColumn(); }
function chat_rate($pdo) {
    $st = $pdo->prepare("SELECT COUNT(*) FROM chat_messages WHERE user_id=? AND kind<>'system' AND created_at > NOW() - INTERVAL 1 MINUTE"); $st->execute([chat_uid()]);
    if ((int)$st->fetchColumn() >= CHAT_RATE_PER_MIN) fail('پیام‌ها خیلی سریع است؛ چند لحظه صبر کنید', 429);
}
function chat_file_remove($pdo, $fileId) {
    $st = $pdo->prepare("SELECT stored_name, deleted_at FROM chat_files WHERE id=?"); $st->execute([(int)$fileId]); $f = $st->fetch();
    if (!$f) return; $path = chat_dir() . '/' . basename($f['stored_name']);
    if (is_file($path)) @unlink($path);
    if (!$f['deleted_at']) $pdo->prepare("UPDATE chat_files SET deleted_at=NOW() WHERE id=?")->execute([(int)$fileId]);
}
// فایل‌های منقضی (بیش از ۷ روز) پاک می‌شوند؛ گاهی و هنگام آپلود صدا زده می‌شود
function chat_purge($pdo) {
    $st = $pdo->query("SELECT id FROM chat_files WHERE deleted_at IS NULL AND created_at < NOW() - INTERVAL " . CHAT_FILE_TTL_DAYS . " DAY");
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $id) chat_file_remove($pdo, $id);
}
function chat_msg_rows($pdo, $convId, $fromId, $afterId, $beforeId, $limit) {
    $where = "m.conv_id=? AND m.id>?"; $args = [(int)$convId, max((int)$fromId, (int)$afterId)];
    if ($beforeId) { $where .= " AND m.id<?"; $args[] = (int)$beforeId; }
    $order = $beforeId || !$afterId ? 'DESC' : 'ASC';
    $st = $pdo->prepare("SELECT m.id, m.conv_id, m.user_id, m.kind, m.body, m.created_at, m.deleted_at, f.id AS file_id, f.orig_name, f.size, f.deleted_at AS file_deleted
        FROM chat_messages m LEFT JOIN chat_files f ON f.message_id=m.id WHERE $where ORDER BY m.id $order LIMIT " . (int)$limit);
    $st->execute($args); $rows = $st->fetchAll(); if ($order === 'DESC') $rows = array_reverse($rows);
    $mine = []; if ($rows) { $ids = implode(',', array_map(fn($r) => (int)($r['file_id'] ?: 0), $rows)); if ($ids !== '0') { $d = $pdo->prepare("SELECT file_id FROM chat_file_downloads WHERE user_id=? AND file_id IN ($ids)"); $d->execute([chat_uid()]); $mine = array_flip($d->fetchAll(PDO::FETCH_COLUMN)); } }
    return array_map(function ($r) use ($mine) {
        $del = !empty($r['deleted_at']);
        $o = ['id' => (int)$r['id'], 'conv' => (int)$r['conv_id'], 'user' => (int)$r['user_id'], 'kind' => $r['kind'], 'body' => $del ? '' : (string)$r['body'], 'at' => $r['created_at'], 'deleted' => $del];
        if ($r['file_id'] && !$del) $o['file'] = ['id' => (int)$r['file_id'], 'name' => $r['orig_name'], 'size' => (int)$r['size'], 'gone' => !empty($r['file_deleted']), 'got' => isset($mine[$r['file_id']])];
        return $o;
    }, $rows);
}

switch ($action) {
    // همه‌چیز در یک درخواست: فهرست گفتگوها (فقط اگر عوض شده)، پیام‌های تازهٔ گفتگوی باز، رسید خواندن، در حال نوشتن و آنلاین‌ها
    case 'chat_sync': {
        require_login(); $uid = chat_uid();
        $conv = (int)($_GET['conv'] ?? 0); $after = (int)($_GET['after'] ?? 0); $ver = (string)($_GET['ver'] ?? '');
        $pdo->prepare("INSERT INTO chat_presence (user_id, last_seen) VALUES (?, NOW()) ON DUPLICATE KEY UPDATE last_seen=NOW()")->execute([$uid]);
        if (mt_rand(1, 40) === 1) chat_purge($pdo);
        $st = $pdo->prepare("SELECT c.id, c.type, c.title, c.created_by, c.last_msg_id, c.last_at, mm.last_read_id, mm.from_id,
              (SELECT COUNT(*) FROM chat_messages x WHERE x.conv_id=c.id AND x.id>GREATEST(mm.last_read_id, mm.from_id) AND x.user_id<>? AND x.deleted_at IS NULL AND x.kind<>'system') AS unread,
              lm.user_id AS lm_user, lm.kind AS lm_kind, lm.body AS lm_body, lm.deleted_at AS lm_del
            FROM chat_members mm JOIN chat_conversations c ON c.id=mm.conv_id LEFT JOIN chat_messages lm ON lm.id=c.last_msg_id
            WHERE mm.user_id=? AND mm.left_at IS NULL ORDER BY c.last_at DESC, c.id DESC LIMIT 200");
        $st->execute([$uid, $uid]); $convs = $st->fetchAll(); $ids = array_map(fn($c) => (int)$c['id'], $convs);
        $members = []; $reads = [];
        if ($ids) { $q = $pdo->query("SELECT conv_id, user_id, last_read_id FROM chat_members WHERE left_at IS NULL AND conv_id IN (" . implode(',', $ids) . ")");
            foreach ($q->fetchAll() as $r) { $members[(int)$r['conv_id']][] = (int)$r['user_id']; $reads[(int)$r['conv_id']][(int)$r['user_id']] = (int)$r['last_read_id']; } }
        $list = []; $unread = 0;
        foreach ($convs as $c) {
            $prev = $c['lm_del'] ? 'پیام پاک شد' : ($c['lm_kind'] === 'file' ? '📎 فایل' : mb_substr((string)$c['lm_body'], 0, 70));
            $list[] = ['id' => (int)$c['id'], 'type' => $c['type'], 'title' => $c['title'], 'last' => $prev, 'lastUser' => (int)$c['lm_user'], 'lastKind' => $c['lm_kind'], 'at' => $c['last_at'], 'unread' => (int)$c['unread'],
                'by' => (int)$c['created_by'], 'members' => $members[(int)$c['id']] ?? [], 'lastMsg' => (int)$c['last_msg_id']];
            $unread += (int)$c['unread'];
        }
        $listVer = md5(json_encode($list));
        $out = ['unread' => $unread, 'ver' => $listVer];
        if ($listVer !== $ver) $out['convs'] = $list;
        $on = $pdo->query("SELECT user_id FROM chat_presence WHERE last_seen > NOW() - INTERVAL 45 SECOND")->fetchAll(PDO::FETCH_COLUMN);
        $out['online'] = array_map('intval', $on);
        if ($conv && in_array($conv, $ids, true)) {
            $m = chat_member($pdo, $conv);
            $out['msgs'] = chat_msg_rows($pdo, $conv, $m['from_id'], $after, 0, 100);
            $out['reads'] = $reads[$conv] ?? [];
            $t = $pdo->prepare("SELECT user_id FROM chat_members WHERE conv_id=? AND user_id<>? AND left_at IS NULL AND typing_at > NOW() - INTERVAL 5 SECOND"); $t->execute([$conv, $uid]);
            $out['typing'] = array_map('intval', $t->fetchAll(PDO::FETCH_COLUMN));
        }
        reply($out);
    }
    case 'chat_history': {   // پیام‌های قدیمی‌تر یک گفتگو (بالا رفتن در گفتگو)
        require_login(); $conv = (int)($_GET['conv'] ?? 0); $m = chat_member($pdo, $conv);
        $rows = chat_msg_rows($pdo, $conv, $m['from_id'], 0, (int)($_GET['before'] ?? 0), 40);
        reply(['msgs' => $rows, 'more' => count($rows) >= 40]);
    }
    case 'chat_open': {   // گفتگوی دونفره با یک کاربر (اگر هست همان، وگرنه ساخته می‌شود)
        require_login(); $uid = chat_uid(); $other = (int)(input()['userId'] ?? 0);
        if (!$other || $other === $uid || !chat_active_user($pdo, $other)) fail('کاربر درست نیست');
        $key = min($uid, $other) . '_' . max($uid, $other);
        $st = $pdo->prepare("SELECT id FROM chat_conversations WHERE dkey=?"); $st->execute([$key]); $id = (int)$st->fetchColumn();
        if (!$id) {
            $pdo->beginTransaction();
            try { $pdo->prepare("INSERT INTO chat_conversations (type, dkey, created_by, last_at) VALUES ('direct', ?, ?, NOW())")->execute([$key, $uid]); $id = (int)$pdo->lastInsertId();
                $ins = $pdo->prepare("INSERT INTO chat_members (conv_id, user_id) VALUES (?,?)"); $ins->execute([$id, $uid]); $ins->execute([$id, $other]); $pdo->commit(); }
            catch (PDOException $e) { $pdo->rollBack(); $st->execute([$key]); $id = (int)$st->fetchColumn(); if (!$id) fail('ساخته نشد', 500); }
        } else { // اگر قبلاً از آن بیرون رفته بود دوباره عضو می‌شود
            $pdo->prepare("UPDATE chat_members SET left_at=NULL WHERE conv_id=? AND user_id IN (?,?)")->execute([$id, $uid, $other]); }
        reply(['id' => $id]);
    }
    case 'chat_group_create': {
        require_login(); $uid = chat_uid(); $in = input(); $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 120);
        $users = array_values(array_unique(array_filter(array_map('intval', (array)($in['userIds'] ?? [])), fn($u) => $u && $u !== $uid && chat_active_user($pdo, $u))));
        if (count($users) < 1) fail('حداقل یک نفر را انتخاب کنید');
        $pdo->prepare("INSERT INTO chat_conversations (type, title, created_by, last_at) VALUES ('group', ?, ?, NOW())")->execute([$title !== '' ? $title : null, $uid]); $id = (int)$pdo->lastInsertId();
        $ins = $pdo->prepare("INSERT INTO chat_members (conv_id, user_id) VALUES (?,?)"); $ins->execute([$id, $uid]); foreach ($users as $u) $ins->execute([$id, $u]);
        chat_system_msg($pdo, $id, chat_name($pdo, $uid) . ' گروه را ساخت');
        reply(['id' => $id]);
    }
    // افزودن عضو؛ گفتگوی دونفره همین‌جا گروه می‌شود. عضو تازه فقط پیام‌های بعد از ورودش را می‌بیند.
    case 'chat_add_members': {
        require_login(); $uid = chat_uid(); $in = input(); $conv = (int)($in['convId'] ?? 0); chat_member($pdo, $conv);
        $users = array_values(array_unique(array_filter(array_map('intval', (array)($in['userIds'] ?? [])), fn($u) => $u && chat_active_user($pdo, $u))));
        if (!$users) fail('کسی انتخاب نشده');
        $st = $pdo->prepare("SELECT type FROM chat_conversations WHERE id=?"); $st->execute([$conv]); $type = $st->fetchColumn();
        if ($type === 'direct') $pdo->prepare("UPDATE chat_conversations SET type='group', dkey=NULL WHERE id=?")->execute([$conv]);
        $names = [];
        foreach ($users as $u) {
            $q = $pdo->prepare("SELECT left_at IS NULL AS active FROM chat_members WHERE conv_id=? AND user_id=?"); $q->execute([$conv, $u]); $ex = $q->fetch();
            if ($ex && (int)$ex['active']) continue;
            $maxId = (int)$pdo->query("SELECT COALESCE(MAX(id),0) FROM chat_messages WHERE conv_id=" . $conv)->fetchColumn();
            if ($ex) $pdo->prepare("UPDATE chat_members SET left_at=NULL, from_id=?, last_read_id=? WHERE conv_id=? AND user_id=?")->execute([$maxId, $maxId, $conv, $u]);
            else $pdo->prepare("INSERT INTO chat_members (conv_id, user_id, from_id, last_read_id) VALUES (?,?,?,?)")->execute([$conv, $u, $maxId, $maxId]);
            $names[] = chat_name($pdo, $u);
        }
        if ($names) chat_system_msg($pdo, $conv, chat_name($pdo, $uid) . ' اضافه کرد: ' . implode('، ', $names));
        reply(['ok' => true]);
    }
    // حذف عضو از گروه: سازندهٔ گروه یا مدیر
    case 'chat_remove_member': {
        require_login(); $uid = chat_uid(); $in = input(); $conv = (int)($in['convId'] ?? 0); $u = (int)($in['userId'] ?? 0); chat_member($pdo, $conv);
        $st = $pdo->prepare("SELECT type, created_by FROM chat_conversations WHERE id=?"); $st->execute([$conv]); $c = $st->fetch();
        if (!$c || $c['type'] !== 'group') fail('فقط از گروه می‌شود عضو حذف کرد');
        if ((int)$c['created_by'] !== $uid && !is_admin_session()) fail('فقط سازندهٔ گروه یا مدیر می‌تواند عضو حذف کند');
        if ($u === $uid) fail('برای رفتن خودتان «خروج از گروه» را بزنید');
        $q = $pdo->prepare("SELECT COUNT(*) FROM chat_members WHERE conv_id=? AND user_id=? AND left_at IS NULL"); $q->execute([$conv, $u]); if (!(int)$q->fetchColumn()) fail('این کاربر عضو نیست');
        $pdo->prepare("UPDATE chat_members SET left_at=NOW() WHERE conv_id=? AND user_id=?")->execute([$conv, $u]);
        chat_system_msg($pdo, $conv, chat_name($pdo, $uid) . ' حذف کرد: ' . chat_name($pdo, $u)); reply(['ok' => true]);
    }
    case 'chat_rename': {
        require_login(); $in = input(); $conv = (int)($in['convId'] ?? 0); chat_member($pdo, $conv);
        $st = $pdo->prepare("SELECT type FROM chat_conversations WHERE id=?"); $st->execute([$conv]); if ($st->fetchColumn() !== 'group') fail('فقط گروه نام دارد');
        $pdo->prepare("UPDATE chat_conversations SET title=? WHERE id=?")->execute([mb_substr(trim((string)($in['title'] ?? '')), 0, 120) ?: null, $conv]); reply(['ok' => true]);
    }
    case 'chat_leave': {
        require_login(); $conv = (int)(input()['convId'] ?? 0); chat_member($pdo, $conv);
        $st = $pdo->prepare("SELECT type FROM chat_conversations WHERE id=?"); $st->execute([$conv]);
        if ($st->fetchColumn() === 'group') { chat_system_msg($pdo, $conv, chat_name($pdo, chat_uid()) . ' از گروه رفت'); }
        $pdo->prepare("UPDATE chat_members SET left_at=NOW() WHERE conv_id=? AND user_id=?")->execute([$conv, chat_uid()]); reply(['ok' => true]);
    }
    case 'chat_send': {
        require_login(); $uid = chat_uid(); $in = input(); $conv = (int)($in['convId'] ?? 0); chat_member($pdo, $conv); chat_rate($pdo);
        $body = fix_url_digits(trim((string)($in['body'] ?? ''))); if ($body === '') fail('پیام خالی است'); if (mb_strlen($body) > CHAT_MAX_BODY) fail('پیام بیش از ' . CHAT_MAX_BODY . ' حرف است');
        $pdo->prepare("INSERT INTO chat_messages (conv_id, user_id, kind, body) VALUES (?,?, 'text', ?)")->execute([$conv, $uid, $body]); $id = (int)$pdo->lastInsertId();
        $pdo->prepare("UPDATE chat_conversations SET last_msg_id=?, last_at=NOW() WHERE id=?")->execute([$id, $conv]);
        $pdo->prepare("UPDATE chat_members SET last_read_id=?, typing_at=NULL WHERE conv_id=? AND user_id=?")->execute([$id, $conv, $uid]);
        reply(['id' => $id]);
    }
    case 'chat_upload': {   // فایل پیوست: فقط با مجوز اعضا، حداکثر ۱۰۰ مگابایت، پسوند مجاز، نام تصادفی بیرون از وب
        require_login(); $uid = chat_uid(); $conv = (int)($_POST['convId'] ?? 0);
        if (empty($_FILES['file']) && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) fail('حجم فایل از حد مجاز سرور بیشتر است (حداکثر ۱۰۰ مگابایت)', 413);
        chat_member($pdo, $conv); chat_rate($pdo);
        $f = $_FILES['file'] ?? null; if (!$f || $f['error'] !== UPLOAD_ERR_OK) fail($f && in_array($f['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) ? 'حجم فایل از حد مجاز بیشتر است (حداکثر ۱۰۰ مگابایت)' : 'فایل دریافت نشد', 400);
        if ($f['size'] > CHAT_MAX_FILE) fail('حجم فایل نباید بیشتر از ۱۰۰ مگابایت باشد', 413);
        if ($f['size'] <= 0) fail('فایل خالی است', 400);
        $name = preg_replace('/[\x00-\x1f\\\\\/:*?"<>|]+/u', '_', basename((string)$f['name'])); $name = mb_substr($name, -150);
        $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION)); if (!in_array($ext, CHAT_EXT, true)) fail('این نوع فایل مجاز نیست', 400);
        // محتوای فایل با پسوندش جور باشد: اجرایی/اسکریپت با پسوند عکس رد می‌شود
        $mime = function_exists('finfo_open') ? (string)finfo_file(finfo_open(FILEINFO_MIME_TYPE), $f['tmp_name']) : '';
        if ($mime !== '' && preg_match('#x-(php|httpd-php|sh|msdownload|dosexec|executable)|text/x-php|javascript|html#i', $mime)) fail('محتوای این فایل مجاز نیست', 400);
        if (in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp'], true) && $mime !== '' && strpos($mime, 'image/') !== 0) fail('محتوای فایل با پسوندش نمی‌خواند', 400);
        chat_purge($pdo);
        $stored = bin2hex(random_bytes(20)) . '.bin';
        if (!move_uploaded_file($f['tmp_name'], chat_dir() . '/' . $stored)) fail('ذخیره فایل ناموفق بود', 500);
        $cap = mb_substr(fix_url_digits(trim((string)($_POST['caption'] ?? ''))), 0, 500);
        $pdo->prepare("INSERT INTO chat_messages (conv_id, user_id, kind, body) VALUES (?,?, 'file', ?)")->execute([$conv, $uid, $cap]); $mid = (int)$pdo->lastInsertId();
        $pdo->prepare("INSERT INTO chat_files (conv_id, message_id, uploader_id, orig_name, stored_name, size) VALUES (?,?,?,?,?,?)")->execute([$conv, $mid, $uid, $name, $stored, (int)$f['size']]);
        $pdo->prepare("UPDATE chat_conversations SET last_msg_id=?, last_at=NOW() WHERE id=?")->execute([$mid, $conv]);
        $pdo->prepare("UPDATE chat_members SET last_read_id=?, typing_at=NULL WHERE conv_id=? AND user_id=?")->execute([$mid, $conv, $uid]);
        reply(['id' => $mid]);
    }
    case 'chat_download': {   // دانلود فقط برای عضو گفتگو؛ بعد از اینکه همهٔ گیرنده‌ها گرفتند فایل از سرور پاک می‌شود
        require_login(); $uid = chat_uid(); $id = (int)($_GET['id'] ?? 0);
        $st = $pdo->prepare("SELECT * FROM chat_files WHERE id=?"); $st->execute([$id]); $f = $st->fetch(); if (!$f) fail('فایل پیدا نشد', 404);
        chat_member($pdo, $f['conv_id']);
        $path = chat_dir() . '/' . basename($f['stored_name']);
        if ($f['deleted_at'] || !is_file($path)) fail('این فایل قبلاً دریافت شده و از سرور پاک شده است', 410);
        while (ob_get_level()) @ob_end_clean();
        header_remove('Content-Type'); header('Content-Type: application/octet-stream'); header('X-Content-Type-Options: nosniff'); header('Cache-Control: no-store');
        header("Content-Disposition: attachment; filename=\"" . rawurlencode($f['orig_name']) . "\"; filename*=UTF-8''" . rawurlencode($f['orig_name']));
        header('Content-Length: ' . filesize($path)); ignore_user_abort(true);
        readfile($path); if (function_exists('fastcgi_finish_request')) { /* پاسخ کامل رفته؛ ادامهٔ کار پاک‌سازی */ }
        if (!connection_aborted()) {   // فقط دانلود کامل حساب می‌شود
            if ($uid !== (int)$f['uploader_id']) $pdo->prepare("INSERT IGNORE INTO chat_file_downloads (file_id, user_id) VALUES (?,?)")->execute([$id, $uid]);
            $rc = $pdo->prepare("SELECT user_id FROM chat_members WHERE conv_id=? AND left_at IS NULL AND user_id<>?"); $rc->execute([$f['conv_id'], $f['uploader_id']]); $need = $rc->fetchAll(PDO::FETCH_COLUMN);
            $got = $pdo->prepare("SELECT user_id FROM chat_file_downloads WHERE file_id=?"); $got->execute([$id]); $have = $got->fetchAll(PDO::FETCH_COLUMN);
            if ($need && !array_diff($need, $have)) chat_file_remove($pdo, $id);
        }
        exit;
    }
    case 'chat_read': {
        require_login(); $in = input(); $conv = (int)($in['convId'] ?? 0); chat_member($pdo, $conv);
        $pdo->prepare("UPDATE chat_members SET last_read_id=GREATEST(last_read_id, ?) WHERE conv_id=? AND user_id=?")->execute([(int)($in['upTo'] ?? 0), $conv, chat_uid()]); reply(['ok' => true]);
    }
    case 'chat_typing': {
        require_login(); $conv = (int)(input()['convId'] ?? 0); chat_member($pdo, $conv);
        $pdo->prepare("UPDATE chat_members SET typing_at=NOW() WHERE conv_id=? AND user_id=?")->execute([$conv, chat_uid()]); reply(['ok' => true]);
    }
    case 'chat_delete_msg': {   // فقط پیام خودش؛ فایل پیوستش هم از سرور پاک می‌شود
        require_login(); $id = (int)(input()['id'] ?? 0);
        $st = $pdo->prepare("SELECT id, conv_id FROM chat_messages WHERE id=? AND user_id=? AND kind<>'system' AND deleted_at IS NULL"); $st->execute([$id, chat_uid()]); $m = $st->fetch(); if (!$m) fail('پیام پیدا نشد', 404);
        $pdo->prepare("UPDATE chat_messages SET deleted_at=NOW(), body='' WHERE id=?")->execute([$id]);
        $fs = $pdo->prepare("SELECT id FROM chat_files WHERE message_id=?"); $fs->execute([$id]); foreach ($fs->fetchAll(PDO::FETCH_COLUMN) as $fid) chat_file_remove($pdo, $fid);
        reply(['ok' => true]);
    }
}
