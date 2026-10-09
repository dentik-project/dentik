<?php
// Dentik — API (single entry point)
// All requests go to api.php?action=... ; the actions live in api/<domain>.php, one switch per domain.

session_start();
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/config.php';
require __DIR__ . '/api/core.php';

$pdo = get_db();
$action = $_GET['action'] ?? '';
$AUDIT_USER_ID = $_SESSION['user_id'] ?? null;

foreach (['users', 'performance', 'product', 'marketing', 'sales', 'finance', 'settings', 'hr'] as $domain) {
    require __DIR__ . "/api/$domain.php";
}
fail('عملیات نامعتبر', 404);
