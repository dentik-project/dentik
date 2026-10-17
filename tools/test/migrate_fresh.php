<?php
// Dentik — build a throwaway test database from scratch: schema baseline + every migration + one admin user.
//   DK_DB=dentik_ci DK_USER=root DK_PASS= php tools/test/migrate_fresh.php
// Never point this at the live database: it refuses any database whose name doesn't contain "test" or "ci".
if (PHP_SAPI !== 'cli') exit(1);
$root = dirname(__DIR__, 2);
define('DB_HOST', getenv('DK_HOST') ?: '127.0.0.1');
define('DB_NAME', getenv('DK_DB') ?: 'dentik_ci');
define('DB_USER', getenv('DK_USER') ?: 'root');
define('DB_PASS', getenv('DK_PASS') ?: '');
define('BACKUP_DIR', sys_get_temp_dir() . '/dentik-ci-backups');
if (!preg_match('/(test|ci)/i', DB_NAME)) { fwrite(STDERR, "refusing: database name must contain 'test' or 'ci'\n"); exit(1); }
require $root . '/public_html/database/lib.php';
function get_db() {
    static $pdo = null;
    if (!$pdo) $pdo = new PDO("mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4", DB_USER, DB_PASS, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    return $pdo;
}
$pdo = get_db();
if ((int)$pdo->query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()")->fetchColumn() === 0) {
    $pdo->exec('SET FOREIGN_KEY_CHECKS=0');
    foreach (dk_split_sql(file_get_contents($root . '/public_html/database/schema-baseline.sql')) as $st) $pdo->exec($st);
    $pdo->exec('SET FOREIGN_KEY_CHECKS=1');
    echo "baseline loaded\n";
}
$r = dk_migrate($pdo, null);
foreach ($r['applied'] as $a) echo "applied: $a\n";
echo $r['message'] . "\n";
// مدیر سیستم آزمایشی (فقط در همین دیتابیس آزمایشی)
$pdo->exec("INSERT IGNORE INTO roles (id, name) VALUES ('admin', 'مدیر سیستم')");
$st = $pdo->prepare("INSERT IGNORE INTO users (full_name, username, password_hash, role_id, level) VALUES ('مدیر آزمایشی', 'admin', ?, 'admin', 'manager')");
$st->execute([password_hash(getenv('DK_ADMIN_PASS') ?: 'test-admin', PASSWORD_DEFAULT)]);
echo "admin user ready\n";
