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
    $file = $dir . '/dentik-' . date('Ymd-His') . '-' . preg_replace('/[^a-z0-9]+/i', '', $reason) . '.sql.gz';
    $gz = gzopen($file, 'wb6');
    if (!$gz) throw new RuntimeException("فایل بکاپ باز نشد: $file");

    // A second, unbuffered connection streams big tables without loading them into memory.
    $stream = new PDO("mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4", DB_USER, DB_PASS,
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
    dk_prune_backups($dir);
    return ['file' => basename($file), 'path' => $file, 'bytes' => filesize($file), 'tables' => count($counts), 'rows' => $rows, 'counts' => $counts];
}

function dk_prune_backups($dir) {
    $files = glob($dir . '/dentik-*.sql.gz') ?: [];
    sort($files);
    foreach (array_slice($files, 0, max(0, count($files) - DK_BACKUPS_KEEP)) as $old) @unlink($old);
}

// بکاپ خودکار روزانه (بدون cron): اولین درخواست هر روز یک بکاپ «daily» می‌گیرد؛ قفل فایل جلوی اجرای هم‌زمان را می‌گیرد
function dk_daily_backup(PDO $pdo) {
    $dir = dk_backup_dir(); $today = date('Ymd');
    if (glob("$dir/dentik-$today-*-daily.sql.gz")) return null;
    // one attempt per hour at most: a backup that fails or is cut off is not retried on every page load
    $try = "$dir/.daily.try"; if (is_file($try) && time() - filemtime($try) < 3600) return null;
    $lock = @fopen("$dir/.daily.lock", 'c'); if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) return null;
    try { if (glob("$dir/dentik-$today-*-daily.sql.gz")) return null; @touch($try); $b = dk_backup($pdo, 'daily'); unset($b['path'], $b['counts']); return $b; }
    finally { flock($lock, LOCK_UN); fclose($lock); }
}
// مسیر امن یک فایل بکاپ از روی نامش (فقط فایل‌های همین پوشه)
function dk_backup_file($name) {
    if (!preg_match('/^dentik-\d{8}-\d{6}-[a-z0-9]+\.sql\.gz$/i', (string)$name)) return null;
    $f = dk_backup_dir() . '/' . $name; return is_file($f) ? $f : null;
}
function dk_backups_list() {
    $files = glob(dk_backup_dir() . '/dentik-*.sql.gz') ?: [];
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

function dk_migrate(PDO $pdo, $userId = null) {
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
        $backup = dk_backup($pdo, 'premigrate');
        $before = $backup['counts'];

        // 3) Apply in order; each file is recorded as soon as it succeeds.
        $applied = [];
        foreach ($pending as $m) {
            $f = $byVersion[$m['version']];
            try {
                if ($f['type'] === 'sql') {
                    foreach (dk_split_sql(file_get_contents($f['path'])) as $stmt) $pdo->exec($stmt);
                } else {
                    $fn = require $f['path'];
                    if (!is_callable($fn)) throw new RuntimeException('فایل PHP باید یک function(PDO $pdo) برگرداند');
                    $fn($pdo);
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
        return ['applied' => $applied, 'backup' => $backup['file'], 'changes' => $diff, 'lost' => $lost,
            'message' => $lost ? 'هشدار: تعداد ردیف این جدول‌ها کم شده است: ' . implode('، ', $lost) : 'انجام شد؛ هیچ داده‌ای کم نشد'];
    } finally {
        $pdo->query("SELECT RELEASE_LOCK('dentik_migrate')");
    }
}
