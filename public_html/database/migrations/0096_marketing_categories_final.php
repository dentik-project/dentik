<?php
// Marketing & sales expenses (group 62) = exactly the four headings the owner chose: advertising, content production, subscriptions, equipment.
// The other retired 62xx sub-accounts are deleted when no document or budget uses them (otherwise they stay hidden).
return function (PDO $pdo) {
    $keep = ['6210' => ['تبلیغات', 1], '6240' => ['تولید محتوا', 2], '6281' => ['خرید اشتراک', 3], '6282' => ['خرید تجهیزات', 4]];
    $up = $pdo->prepare("UPDATE fin_categories SET name=?, parent_id=NULL, active=1, sort_order=? WHERE code=?");
    foreach ($keep as $code => [$name, $so]) $up->execute([$name, 6200 + $so, $code]);
    $del = 0; $hid = 0;
    $rows = $pdo->query("SELECT id FROM fin_categories WHERE code LIKE '62%' AND code NOT IN ('6210','6240','6281','6282')")->fetchAll(PDO::FETCH_COLUMN);
    foreach ($rows as $id) {
        $u = $pdo->prepare("SELECT (SELECT COUNT(*) FROM fin_transactions WHERE category_id=?) + (SELECT COUNT(*) FROM fin_budgets WHERE category_id=?)"); $u->execute([$id, $id]);
        if ((int)$u->fetchColumn() === 0) { $pdo->prepare("DELETE FROM fin_categories WHERE id=?")->execute([$id]); $del++; }
        else { $pdo->prepare("UPDATE fin_categories SET active=0 WHERE id=?")->execute([$id]); $hid++; }
    }
    echo "marketing sub-accounts: 4 kept, $del deleted, $hid hidden (in use)";
};
