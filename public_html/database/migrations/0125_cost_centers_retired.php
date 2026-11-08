<?php
// Cost centers are retired for now (0125): every cost center is deactivated and removed from documents; the UI no longer shows them.
// Rows are kept (migrations never delete). The table / column are created lazily by api/finance.php, so each step is skipped when missing.
return function (PDO $pdo) {
    $has = fn($sql) => (bool)$pdo->query($sql)->fetch();
    $a = $b = 0;
    if ($has("SHOW TABLES LIKE 'cost_centers'")) $a = $pdo->exec("UPDATE cost_centers SET active=0 WHERE active<>0");
    if ($has("SHOW COLUMNS FROM fin_transactions LIKE 'cost_center_id'")) $b = $pdo->exec("UPDATE fin_transactions SET cost_center_id=NULL WHERE cost_center_id IS NOT NULL");
    echo "cost centers deactivated: $a, documents cleared: $b";
};
