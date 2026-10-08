<?php
// Dentik — database connection config
// Copy this file to config.php on the server and fill in DB_PASS there. config.php is never committed to git.

define('DB_HOST', 'localhost');
define('DB_NAME', 'dentikir_dentik');
define('DB_USER', 'dentikir_dentikuser');
define('DB_PASS', 'CHANGE_ME');   // <-- edit this line only

function get_db() {
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4",
            DB_USER,
            DB_PASS,
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
        );
    }
    return $pdo;
}
