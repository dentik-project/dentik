<?php
// Dentik — static checks run before every release (no database needed):
//   php tools/test/check_static.php
// 1) every migration is named NNNN_name.sql/.php, versions are unique, and .sql files pass the additive-only rule
// 2) no secrets or data dumps are tracked by git
// Exit code 0 = clean, 1 = something to fix (listed).
if (PHP_SAPI !== 'cli') exit(1);
$root = dirname(__DIR__, 2);
define('DB_HOST', ''); define('DB_NAME', ''); define('DB_USER', ''); define('DB_PASS', '');
require $root . '/public_html/database/lib.php';
$bad = [];

$seen = [];
foreach (glob(DK_MIGRATIONS_DIR . '/*') as $p) {
    $b = basename($p);
    if (is_dir($p)) continue;
    if (!preg_match('/^(\d{4})_([a-z0-9_]+)\.(sql|php)$/', $b, $m)) { $bad[] = "migration name: $b"; continue; }
    if (isset($seen[$m[1]])) $bad[] = "duplicate migration version {$m[1]}: {$seen[$m[1]]} and $b";
    $seen[$m[1]] = $b;
    if ($m[3] === 'sql' && ($why = dk_check_additive(file_get_contents($p)))) $bad[] = "$b: $why";
    if ($m[3] === 'sql' && !dk_split_sql(file_get_contents($p))) $bad[] = "$b: no statements";
}

$tracked = [];
exec('git -C ' . escapeshellarg($root) . ' ls-files', $tracked);
foreach ($tracked as $f) {
    if ($f === 'public_html/config.php') $bad[] = 'config.php is tracked by git (it holds the database password)';
    if (preg_match('/\.(sql\.gz|dump)$/', $f) || preg_match('~^public_html/database/import/~', $f)) $bad[] = "data file tracked by git: $f";
}

echo count($seen) . " migrations checked\n";
foreach ($bad as $x) echo "FAIL: $x\n";
exit($bad ? 1 : 0);
