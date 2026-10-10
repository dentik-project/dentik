<?php
// Dentik — birthday greetings from the server's cron (optional; without it the first user who opens DENTIK after the send hour triggers them).
//   cPanel › Cron Jobs, every hour:  php /home/<user>/public_html/database/cron_birthday.php
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }
require __DIR__ . '/../config.php';
require __DIR__ . '/../api/core.php';
$pdo = get_db();
$action = '';
require __DIR__ . '/../api/sms.php';
$r = birthday_run($pdo, 0);
echo json_encode($r, JSON_UNESCAPED_UNICODE) . "\n";
