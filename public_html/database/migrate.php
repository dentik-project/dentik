<?php
// Dentik — command-line database maintenance (same engine as Settings > Database in the app).
//   php database/migrate.php status    list migrations and what is pending
//   php database/migrate.php backup    take a full backup now
//   php database/migrate.php run       backup, then apply pending migrations
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }

require __DIR__ . '/../config.php';
require __DIR__ . '/lib.php';

$pdo = get_db();
$cmd = $argv[1] ?? 'status';
try {
    if ($cmd === 'status') {
        $s = dk_status($pdo);
        foreach ($s['migrations'] as $m) {
            echo ($m['applied'] ? '[x] ' : '[ ] ') . $m['version'] . '_' . $m['name']
                . ($m['applied'] ? '  (' . $m['appliedAt'] . ')' : '') . ($m['changed'] ? '  !! file changed after it was applied' : '') . "\n";
        }
        echo $s['pending'] . " pending\n";
    } elseif ($cmd === 'backup') {
        $b = dk_backup($pdo, 'manual');
        echo "backup: {$b['path']} ({$b['tables']} tables, {$b['rows']} rows, {$b['bytes']} bytes)\n";
    } elseif ($cmd === 'run') {
        $r = dk_migrate($pdo, null);
        if ($r['backup']) echo "backup: {$r['backup']}\n";
        foreach ($r['applied'] as $a) echo "applied: $a\n";
        foreach ($r['changes'] ?? [] as $t => $c) echo "rows $t: {$c['before']} -> {$c['after']}\n";
        echo $r['message'] . "\n";
        exit(empty($r['lost']) ? 0 : 2);
    } else {
        fwrite(STDERR, "usage: php database/migrate.php status|backup|run\n");
        exit(64);
    }
} catch (Throwable $e) {
    fwrite(STDERR, $e->getMessage() . "\n");
    exit(1);
}
