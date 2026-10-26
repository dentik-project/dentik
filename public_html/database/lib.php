<?php
// Dentik — database maintenance: backups and additive-only migrations.
// Used by api.php (Settings > Database, admin only) and by database/migrate.php on the command line.
//
// Rules this file enforces:
//   - A migration may only ADD: new tables, new columns, new indexes, new rows (INSERT ... / INSERT ... SELECT).
//     DROP, DELETE, TRUNCATE, RENAME, REPLACE, ALTER ... MODIFY/CHANGE are refused before anything runs.
//     UPDATE is refused unless the file declares "-- @allow-update" (for filling a new column from existing data).
//   - Every run takes a full backup first; if the backup fails, nothing is applied.
//   - After a run, every table's row count is compared with the count before; a table that lost rows is reported as an error.

const DK_MIGRATIONS_DIR = __DIR__ . '/migrations';
const DK_BACKUPS_KEEP = 10;

// برچسب کسب‌وکار در نام فایل بکاپ: «» برای پیش‌فرض (دنرو) و «b2-» برای کسب‌وکار ۲
function dk_biz_tag($pdo) { return ($pdo instanceof DkPDO && $pdo->bizId > 1) ? 'b' . (int)$pdo->bizId . '-' : ''; }
function dk_backup_dir() {
    // Default: /home/<account>/backups — outside public_html, so never reachable from the web.
    $dir = defined('BACKUP_DIR') ? BACKUP_DIR : dirname(__DIR__, 2) . '/backups';
    if (!is_dir($dir) && !@mkdir($dir, 0700, true)) throw new RuntimeException("پوشهٔ بکاپ ساخته نشد: $dir");
    if (!file_exists("$dir/.htaccess")) @file_put_contents("$dir/.htaccess", "Require all denied\n");
    return $dir;
}

function dk_tables(PDO $pdo) {
    return $pdo->query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'")->fetchAll(PDO::FETCH_COLUMN, 0);
}

function dk_table_counts(PDO $pdo) {
    $counts = [];
    foreach (dk_tables($pdo) as $t) $counts[$t] = (int)$pdo->query("SELECT COUNT(*) FROM `$t`")->fetchColumn();
    return $counts;
}

/* ---------- backup ---------- */

// Full logical backup (structure + data) to a gzip file. Restore into an empty database:
//   gunzip < dentik-....sql.gz | mysql dbname
function dk_backup(PDO $pdo, $reason = 'manual') {
    $dir = dk_backup_dir();
    // کسب‌وکارهای غیر از پیش‌فرض: نام فایل بکاپ شناسهٔ کسب‌وکار را دارد (dentik-b2-…)
    $bizTag = dk_biz_tag($pdo);
    $file = $dir . '/dentik-' . $bizTag . date('Ymd-His') . '-' . preg_replace('/[^a-z0-9]+/i', '', $reason) . '.sql.gz';
    $gz = gzopen($file, 'wb6');
    if (!$gz) throw new RuntimeException("فایل بکاپ باز نشد: $file");

    // A second, unbuffered connection streams big tables without loading them into memory.
    $cc = function_exists('dk_conn_cfg') ? dk_conn_cfg($pdo) : ['host' => DB_HOST, 'name' => DB_NAME, 'user' => DB_USER, 'pass' => DB_PASS];
    $stream = new PDO("mysql:host=" . $cc['host'] . ";dbname=" . $cc['name'] . ";charset=utf8mb4", $cc['user'], $cc['pass'],
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::MYSQL_ATTR_USE_BUFFERED_QUERY => false]);

    $rows = 0;
    try {
        gzwrite($gz, "-- Dentik backup · " . date('Y-m-d H:i:s') . " · reason: $reason\n"
            . "-- Restore into an EMPTY database. This file contains no DROP statements.\n"
            . "SET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS=0;\nSET SQL_MODE='NO_AUTO_VALUE_ON_ZERO';\n\n");
        $counts = [];
        foreach (dk_tables($pdo) as $t) {
            $create = $pdo->query("SHOW CREATE TABLE `$t`")->fetch(PDO::FETCH_NUM)[1];
            gzwrite($gz, "$create;\n\n");
            $q = $stream->query("SELECT * FROM `$t`");
            $batch = []; $n = 0;
            while ($r = $q->fetch(PDO::FETCH_NUM)) {
                $batch[] = '(' . implode(',', array_map(fn($v) => $v === null ? 'NULL' : $pdo->quote($v), $r)) . ')';
                $n++;
                if (count($batch) === 200) { gzwrite($gz, "INSERT INTO `$t` VALUES\n" . implode(",\n", $batch) . ";\n"); $batch = []; }
            }
            if ($batch) gzwrite($gz, "INSERT INTO `$t` VALUES\n" . implode(",\n", $batch) . ";\n");
            $q->closeCursor();
            gzwrite($gz, "\n");
            $counts[$t] = $n; $rows += $n;
        }
        gzwrite($gz, "SET FOREIGN_KEY_CHECKS=1;\n-- end of backup\n");
    } catch (Throwable $e) {
        gzclose($gz); @unlink($file);
        throw $e;
    }
    gzclose($gz);
    dk_backup_manifest_write($file, $counts);
    dk_prune_backups($dir, $bizTag);
    return ['file' => basename($file), 'path' => $file, 'bytes' => filesize($file), 'tables' => count($counts), 'rows' => $rows, 'counts' => $counts];
}

function dk_prune_backups($dir, $tag = '') {
    $files = array_values(array_filter(glob($dir . '/dentik-*.sql.gz') ?: [], fn($f) => preg_match('/^dentik-' . ($tag === '' ? '' : preg_quote($tag, '/')) . '\d{8}-/', basename($f)) === 1));
    sort($files);
    foreach (array_slice($files, 0, max(0, count($files) - DK_BACKUPS_KEEP)) as $old) { @unlink($old); @unlink(preg_replace('/\.sql\.gz$/', '.json', $old)); }
}

// بکاپ خودکار روزانه (بدون cron): اولین درخواست هر روز یک بکاپ «daily» می‌گیرد؛ قفل فایل جلوی اجرای هم‌زمان را می‌گیرد
function dk_daily_backup(PDO $pdo) {
    $dir = dk_backup_dir(); $today = date('Ymd'); $tag = dk_biz_tag($pdo);
    if (glob("$dir/dentik-$tag$today-*-daily.sql.gz")) return null;
    // one attempt per hour at most: a backup that fails or is cut off is not retried on every page load
    $try = "$dir/.daily{$tag}.try"; if (is_file($try) && time() - filemtime($try) < 3600) return null;
    $lock = @fopen("$dir/.daily{$tag}.lock", 'c'); if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) return null;
    try { if (glob("$dir/dentik-$tag$today-*-daily.sql.gz")) return null; @touch($try); $b = dk_backup($pdo, 'daily');
        // نسخهٔ دوم بیرون از هاست (اگر مقصد تنظیم شده باشد)؛ خطای ارسال بکاپ محلی را خراب نمی‌کند و در وضعیت دیده می‌شود
        if (dk_offsite_ready(dk_offsite_cfg($pdo))) { try { dk_offsite_send($pdo, $b['path']); } catch (Throwable $e) { dk_offsite_fail($e->getMessage()); } }
        unset($b['path'], $b['counts']); return $b; }
    finally { flock($lock, LOCK_UN); fclose($lock); }
}
// مسیر امن یک فایل بکاپ از روی نامش (فقط فایل‌های همین پوشه)
function dk_backup_file($name, $tag = null) {
    if (!preg_match('/^dentik-(b\d+-)?\d{8}-\d{6}-[a-z0-9]+\.sql\.gz$/i', (string)$name, $m)) return null;
    if ($tag === null) $tag = dk_biz_current() > 1 ? 'b' . dk_biz_current() . '-' : '';
    if (($m[1] ?? '') !== $tag) return null;   // هر کسب‌وکار فقط بکاپ‌های خودش را می‌بیند
    $f = dk_backup_dir() . '/' . $name; return is_file($f) ? $f : null;
}
function dk_backups_list() {
    $tag = dk_biz_current() > 1 ? 'b' . dk_biz_current() . '-' : '';
    $files = array_values(array_filter(glob(dk_backup_dir() . '/dentik-*.sql.gz') ?: [], fn($f) => preg_match('/^dentik-' . ($tag === '' ? '' : preg_quote($tag, '/')) . '\d{8}-/', basename($f)) === 1));
    rsort($files);
    return array_map(fn($f) => ['file' => basename($f), 'bytes' => filesize($f), 'at' => date('Y-m-d H:i:s', filemtime($f))], $files);
}

/* ---------- migrations ---------- */

function dk_ensure_ledger(PDO $pdo) {
    $pdo->exec("CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(64) NOT NULL PRIMARY KEY, name VARCHAR(255) NOT NULL, checksum CHAR(64) NOT NULL,
        applied_by INT NULL, applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
}

// Migration files: NNNN_short_name.sql (or .php returning function(PDO $pdo){...}), applied in name order.
function dk_migration_files() {
    $out = [];
    foreach (glob(DK_MIGRATIONS_DIR . '/*.{sql,php}', GLOB_BRACE) ?: [] as $path) {
        if (!preg_match('/^(\d{4})_([a-z0-9_]+)\.(sql|php)$/', basename($path), $m)) continue;
        $out[] = ['version' => $m[1], 'name' => $m[2], 'type' => $m[3], 'path' => $path, 'checksum' => hash_file('sha256', $path)];
    }
    usort($out, fn($a, $b) => strcmp($a['version'], $b['version']));
    return $out;
}

function dk_status(PDO $pdo) {
    dk_ensure_ledger($pdo);
    $applied = [];
    foreach ($pdo->query("SELECT version, checksum, applied_at FROM schema_migrations") as $r) $applied[$r['version']] = $r;
    $list = [];
    foreach (dk_migration_files() as $f) {
        $a = $applied[$f['version']] ?? null;
        $list[] = ['version' => $f['version'], 'name' => $f['name'], 'applied' => (bool)$a, 'appliedAt' => $a['applied_at'] ?? null,
            'changed' => $a && $a['checksum'] !== $f['checksum']];
    }
    return ['migrations' => $list, 'pending' => count(array_filter($list, fn($m) => !$m['applied']))];
}

// Blank out comments and quoted text so keyword checks only look at real SQL.
function dk_sql_code_only($sql) {
    return preg_replace(['~/\*.*?\*/~s', '~(--|#)[^\n]*~', "~'(?:[^'\\\\]|\\\\.|'')*'~s", '~"(?:[^"\\\\]|\\\\.)*"~s', '~`[^`]*`~'], ' ', $sql);
}

// Returns null when the file is additive-only, otherwise the reason it is refused.
function dk_check_additive($sql) {
    // Foreign-key actions and ON UPDATE CURRENT_TIMESTAMP in a new table's definition are not data changes.
    $code = preg_replace('/\bON\s+(DELETE|UPDATE)\b/', ' ', strtoupper(dk_sql_code_only($sql)));
    foreach (['DROP', 'DELETE', 'TRUNCATE', 'RENAME'] as $w) if (preg_match('/\b' . $w . '\b/', $code)) return "دستور $w مجاز نیست (migration فقط می‌تواند اضافه کند)";
    if (preg_match('/\bREPLACE\s+INTO\b|(^|;)\s*REPLACE\b/', $code)) return 'دستور REPLACE مجاز نیست (ردیف موجود را پاک می‌کند)';
    if (preg_match('/\bALTER\s+TABLE\b[^;]*\b(MODIFY|CHANGE)\b/s', $code)) return 'تغییر نوع یا نام ستون (MODIFY/CHANGE) مجاز نیست';
    if (preg_match('/\bUPDATE\b/', $code) && !preg_match('/--\s*@allow-update\b/', $sql)) return 'UPDATE فقط با علامت «-- @allow-update» در خود فایل مجاز است';
    return null;
}

// Split a .sql file into statements on ";" outside quotes and comments.
function dk_split_sql($sql) {
    $out = []; $buf = ''; $len = strlen($sql); $q = null;
    for ($i = 0; $i < $len; $i++) {
        $c = $sql[$i]; $n = $sql[$i + 1] ?? '';
        if ($q) {
            $buf .= $c;
            if ($c === '\\' && $q !== '`') { $buf .= $n; $i++; continue; }
            if ($c === $q) $q = null;
            continue;
        }
        if ($c === "'" || $c === '"' || $c === '`') { $q = $c; $buf .= $c; continue; }
        if (($c === '-' && $n === '-') || $c === '#') { $e = strpos($sql, "\n", $i); $i = $e === false ? $len : $e; $buf .= "\n"; continue; }
        if ($c === '/' && $n === '*') { $e = strpos($sql, '*/', $i + 2); $i = $e === false ? $len : $e + 1; continue; }
        if ($c === ';') { if (trim($buf) !== '') $out[] = trim($buf); $buf = ''; continue; }
        $buf .= $c;
    }
    if (trim($buf) !== '') $out[] = trim($buf);
    return $out;
}

function dk_migrate(PDO $pdo, $userId = null, $skipBackup = false) {
    dk_ensure_ledger($pdo);
    if (!(int)$pdo->query("SELECT GET_LOCK('dentik_migrate', 0)")->fetchColumn()) throw new RuntimeException('به‌روزرسانی دیگری همین الان در حال اجراست');
    try {
        $status = dk_status($pdo);
        $byVersion = [];
        foreach (dk_migration_files() as $f) $byVersion[$f['version']] = $f;
        $pending = array_values(array_filter($status['migrations'], fn($m) => !$m['applied']));
        if (!$pending) return ['applied' => [], 'backup' => null, 'message' => 'تغییری در انتظار نیست'];

        // 1) Check every pending file before touching anything.
        foreach ($pending as $m) {
            $f = $byVersion[$m['version']];
            if ($f['type'] === 'sql' && ($why = dk_check_additive(file_get_contents($f['path'])))) {
                throw new RuntimeException("{$f['version']}_{$f['name']}: $why — هیچ تغییری اعمال نشد");
            }
        }
        // 2) Backup. No backup, no migration.
        // (دیتابیس تازه‌ساخته‌شدهٔ یک کسب‌وکار جدید چیزی برای بکاپ ندارد: $skipBackup)
        $backup = $skipBackup ? ['file' => null, 'counts' => []] : dk_backup($pdo, 'premigrate');
        $before = $backup['counts'];

        // 3) Apply in order; each file is recorded as soon as it succeeds.
        $applied = []; $notes = [];
        foreach ($pending as $m) {
            $f = $byVersion[$m['version']];
            try {
                if ($f['type'] === 'sql') {
                    foreach (dk_split_sql(file_get_contents($f['path'])) as $stmt) $pdo->exec($stmt);
                } else {
                    $fn = require $f['path'];
                    if (!is_callable($fn)) throw new RuntimeException('فایل PHP باید یک function(PDO $pdo) برگرداند');
                    // هر چیزی که migration چاپ کند (گزارش «چند کالا اصلاح شد / کدام پیدا نشد») جدا گرفته می‌شود تا پاسخ JSON خراب نشود
                    ob_start();
                    try { $fn($pdo); } finally { $said = trim((string)ob_get_clean()); }
                    if ($said !== '') $notes[] = $f['version'] . ': ' . $said;
                }
            } catch (Throwable $e) {
                throw new RuntimeException("{$f['version']}_{$f['name']} اجرا نشد: " . $e->getMessage()
                    . (count($applied) ? ' — موارد قبلی اعمال و ثبت شده‌اند' : '') . " — بکاپ قبل از اجرا: {$backup['file']}");
            }
            $pdo->prepare("INSERT INTO schema_migrations (version, name, checksum, applied_by) VALUES (?,?,?,?)")
                ->execute([$f['version'], $f['name'], $f['checksum'], $userId]);
            $applied[] = $f['version'] . '_' . $f['name'];
        }

        // 4) Row-count check: no table may have fewer rows than before.
        $after = dk_table_counts($pdo);
        $diff = []; $lost = [];
        foreach ($after as $t => $n) {
            $b = $before[$t] ?? 0;
            if ($n !== $b) $diff[$t] = ['before' => $b, 'after' => $n];
            if ($n < $b) $lost[] = $t;
        }
        foreach (array_diff(array_keys($before), array_keys($after)) as $t) $lost[] = $t;
        return ['applied' => $applied, 'backup' => $backup['file'], 'changes' => $diff, 'lost' => $lost, 'notes' => $notes,
            'message' => ($lost ? 'هشدار: تعداد ردیف این جدول‌ها کم شده است: ' . implode('، ', $lost) : 'انجام شد؛ هیچ داده‌ای کم نشد') . ($notes ? ' — ' . implode(' | ', $notes) : '')];
    } finally {
        $pdo->query("SELECT RELEASE_LOCK('dentik_migrate')");
    }
}

/* ---------- بکاپ بیرون از هاست و بررسی سلامت ---------- */

// شمارش ردیف‌های هر جدول در زمان بکاپ کنار خود فایل (.json) نگه داشته می‌شود تا بعداً سلامت فایل سنجیده شود
function dk_backup_manifest_write($file, array $counts) {
    @file_put_contents(preg_replace('/\.sql\.gz$/', '.json', $file), json_encode(['counts' => $counts, 'sha256' => hash_file('sha256', $file), 'at' => date('Y-m-d H:i:s')]));
}
function dk_backup_manifest($file) {
    $m = @file_get_contents(preg_replace('/\.sql\.gz$/', '.json', $file)); $j = $m ? json_decode($m, true) : null; return is_array($j) ? $j : null;
}

// تنظیمات مقصد بیرونی (FTP/FTPS) از app_settings «backup»؛ رمز به مرورگر برنمی‌گردد
function dk_offsite_cfg(PDO $pdo) {
    try { $st = $pdo->prepare("SELECT v FROM app_settings WHERE k='backup'"); $st->execute(); $v = json_decode((string)$st->fetchColumn(), true); return is_array($v) ? $v : []; }
    catch (PDOException $e) { return []; }
}
function dk_offsite_ready(array $c) { return !empty($c['host']) && !empty($c['user']); }

// ارسال یک فایل بکاپ به سرور FTP/FTPS دیگر؛ در مقصد هم فقط ۳۰ نسخهٔ آخر می‌ماند
function dk_offsite_send(PDO $pdo, $file) {
    $c = dk_offsite_cfg($pdo);
    if (!dk_offsite_ready($c)) throw new RuntimeException('مقصد بکاپ بیرونی تنظیم نشده است');
    if (!function_exists('ftp_connect')) throw new RuntimeException('افزونهٔ FTP روی این هاست فعال نیست');
    $port = (int)($c['port'] ?? 21) ?: 21;
    $conn = !empty($c['ssl']) && function_exists('ftp_ssl_connect') ? @ftp_ssl_connect($c['host'], $port, 30) : @ftp_connect($c['host'], $port, 30);
    if (!$conn) throw new RuntimeException('اتصال به ' . $c['host'] . ' برقرار نشد');
    try {
        if (!@ftp_login($conn, $c['user'], (string)($c['pass'] ?? ''))) throw new RuntimeException('نام کاربری یا رمز FTP پذیرفته نشد');
        @ftp_pasv($conn, true);
        $dir = trim((string)($c['dir'] ?? ''), '/');
        if ($dir !== '') foreach (explode('/', $dir) as $part) { if (!@ftp_chdir($conn, $part)) { @ftp_mkdir($conn, $part); if (!@ftp_chdir($conn, $part)) throw new RuntimeException("پوشهٔ $dir در مقصد ساخته نشد"); } }
        $name = basename($file);
        if (!@ftp_put($conn, $name . '.part', $file, FTP_BINARY)) throw new RuntimeException('فایل به مقصد فرستاده نشد');
        @ftp_delete($conn, $name); if (!@ftp_rename($conn, $name . '.part', $name)) throw new RuntimeException('نام فایل در مقصد عوض نشد');
        $man = preg_replace('/\.sql\.gz$/', '.json', $file); if (is_file($man)) @ftp_put($conn, basename($man), $man, FTP_BINARY);
        $remote = array_values(array_filter(@ftp_nlist($conn, '.') ?: [], fn($f) => preg_match('/^dentik-\d{8}-\d{6}-[a-z0-9]+\.sql\.gz$/i', basename($f))));
        sort($remote);
        foreach (array_slice($remote, 0, max(0, count($remote) - 30)) as $old) { @ftp_delete($conn, $old); @ftp_delete($conn, preg_replace('/\.sql\.gz$/', '.json', $old)); }
        $size = @ftp_size($conn, $name);
        if ($size > 0 && $size !== filesize($file)) throw new RuntimeException('اندازهٔ فایل در مقصد با اصل یکی نیست');
    } finally { @ftp_close($conn); }
    $st = dk_offsite_status_path(); @file_put_contents($st, json_encode(['file' => basename($file), 'at' => date('Y-m-d H:i:s'), 'ok' => true]));
    return ['file' => basename($file), 'bytes' => filesize($file)];
}
function dk_offsite_status_path() { return dk_backup_dir() . '/.offsite.json'; }
function dk_offsite_status() { $j = json_decode((string)@file_get_contents(dk_offsite_status_path()), true); return is_array($j) ? $j : null; }
function dk_offsite_fail($msg) { @file_put_contents(dk_offsite_status_path(), json_encode(['at' => date('Y-m-d H:i:s'), 'ok' => false, 'error' => $msg])); }

// بررسی سلامت یک بکاپ: فایل تا آخر باز می‌شود، پایان «end of backup» را دارد، هش با زمان ساخت یکی است و
// تعداد ردیف‌های هر جدول با همان لحظه مقایسه می‌شود. اگر دیتابیس آزمایشی (BACKUP_TEST_DB در config.php) تعریف شده باشد،
// فایل واقعاً در آن بازگردانی و شمارش جدول‌ها با فایل مقایسه می‌شود (دیتابیس اصلی هیچ‌وقت دست نمی‌خورد).
function dk_backup_verify(PDO $pdo, $file) {
    $out = ['file' => basename($file), 'bytes' => filesize($file), 'complete' => false, 'hashOk' => null, 'tables' => 0, 'rows' => 0, 'restore' => null, 'diff' => []];
    $man = dk_backup_manifest($file);
    if ($man && !empty($man['sha256'])) $out['hashOk'] = hash_file('sha256', $file) === $man['sha256'];
    $gz = gzopen($file, 'rb'); if (!$gz) throw new RuntimeException('فایل بکاپ باز نشد');
    $tail = ''; $tables = 0;
    while (!gzeof($gz)) { $chunk = gzread($gz, 1 << 20); if ($chunk === false) break; $tables += substr_count($chunk, "CREATE TABLE `"); $tail = substr($tail . $chunk, -200); }
    gzclose($gz);
    $out['complete'] = strpos($tail, '-- end of backup') !== false; $out['tables'] = $tables;
    if ($man) { $out['rows'] = array_sum($man['counts']); $now = dk_table_counts($pdo);
        foreach ($man['counts'] as $t => $n) if (($now[$t] ?? null) !== $n) $out['diff'][] = ['table' => $t, 'backup' => $n, 'now' => $now[$t] ?? null]; }
    if (defined('BACKUP_TEST_DB') && BACKUP_TEST_DB && BACKUP_TEST_DB !== DB_NAME && $out['complete']) $out['restore'] = dk_backup_restore_test($file, $man ? $man['counts'] : null);
    return $out;
}
// بازگردانی آزمایشی در دیتابیس جدا: جدول‌های آن خالی و دوباره ساخته می‌شوند، دستورها یکی‌یکی (با رعایت نقل‌قول‌ها) اجرا می‌شوند
function dk_backup_restore_test($file, $expect) {
    $t = new PDO("mysql:host=" . DB_HOST . ";dbname=" . BACKUP_TEST_DB . ";charset=utf8mb4", DB_USER, DB_PASS, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $t->exec('SET FOREIGN_KEY_CHECKS=0');
    foreach ($t->query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'")->fetchAll(PDO::FETCH_COLUMN, 0) as $x) $t->exec("DROP TABLE `$x`");
    $gz = gzopen($file, 'rb'); $buf = ''; $q = null; $esc = false; $n = 0;
    while (!gzeof($gz)) {
        $chunk = gzread($gz, 1 << 20); $len = strlen($chunk);
        for ($i = 0; $i < $len; $i++) {
            $c = $chunk[$i]; $buf .= $c;
            if ($q) { if ($esc) $esc = false; elseif ($c === '\\') $esc = true; elseif ($c === $q) $q = null; continue; }
            if ($c === "'" || $c === '"' || $c === '`') { $q = $c; continue; }
            if ($c === ';') { $sql = trim($buf); $buf = ''; $lines = array_filter(explode("\n", $sql), fn($l) => strpos(ltrim($l), '--') !== 0); $sql = trim(implode("\n", $lines));
                if ($sql !== '') { $t->exec($sql); $n++; } }
        }
    }
    gzclose($gz);
    $bad = [];
    foreach ($t->query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'")->fetchAll(PDO::FETCH_COLUMN, 0) as $x) {
        $c = (int)$t->query("SELECT COUNT(*) FROM `$x`")->fetchColumn(); if ($expect && isset($expect[$x]) && $expect[$x] !== $c) $bad[] = "$x: $c از {$expect[$x]}";
    }
    return ['ok' => !$bad, 'statements' => $n, 'mismatch' => $bad];
}
