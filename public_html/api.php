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

// documents from the old software (0020) are its books: they can be viewed, not edited or deleted
$LEGACY_GUARD = ['fin_txn_save' => 'fin_transactions', 'fin_txn_delete' => 'fin_transactions', 'fin_journal_save' => 'fin_journals', 'fin_journal_delete' => 'fin_journals',
    'inv_purchase_save' => 'fin_purchases', 'inv_purchase_delete' => 'fin_purchases', 'inv_adjust_save' => 'fin_stock_adjust', 'inv_adjust_delete' => 'fin_stock_adjust',
    'sales_save' => 'sales', 'sales_delete' => 'sales'];
if (isset($LEGACY_GUARD[$action]) && $_SERVER['REQUEST_METHOD'] === 'POST' && ($lid = (int)(input()['id'] ?? 0))) {
    try { $st = $pdo->prepare("SELECT legacy FROM {$LEGACY_GUARD[$action]} WHERE id=?"); $st->execute([$lid]); $isLegacy = (int)$st->fetchColumn() === 1; }
    catch (PDOException $e) { $isLegacy = false; }
    if ($isLegacy) fail('این سند از نرم‌افزار قبلی منتقل شده و جزو دفاتر همان دوره است؛ فقط قابل مشاهده است', 403);
}

foreach (['users', 'performance', 'product', 'marketing', 'sales', 'finance', 'settings', 'hr', 'legacy', 'didar', 'sms', 'site'] as $domain) {
    require __DIR__ . "/api/$domain.php";
}
fail('عملیات نامعتبر', 404);
