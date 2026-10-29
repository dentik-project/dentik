<?php
// Notes imported from the previous CRM (Didar) carried technical text: "از دیدار — دریافت 4865", "حساب در دیدار: …",
// "کارشناس در دیدار: …", "از دیدار — فاکتور …", "در دیدار انجام‌نشده", "دریافت وجه / چک · سند ۴۷۳" and raw HTML (<span style=…>, &nbsp;). These lines are removed and HTML is
// turned into plain text, so only the real description stays (e.g. «در وجه توسن محرکه شرق»). Receipts, payments, cheques and invoices.
return function (PDO $pdo) {
    $clean = function ($t) {
        $t = (string)$t;
        $t = preg_replace('~<\s*br\s*/?>|</\s*(p|div|li)\s*>~i', "\n", $t);
        $t = html_entity_decode(strip_tags($t), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $t = str_replace("\u{00A0}", ' ', $t);
        $out = [];
        foreach (preg_split('/\r\n|\r|\n/', $t) as $l) {
            $l = trim(preg_replace('/[ \t]+/u', ' ', $l));
            if ($l === '' || preg_match('/^(از دیدار\s*[—\-–]|(حساب|کارشناس|صندوق|بانک) در دیدار\s*:|در دیدار انجام‌?\s?نشده$|(دریافت|پرداخت|هزینه) وجه \/ چک · سند [\d۰-۹]+$)/u', $l)) continue;
            $out[] = $l;
        }
        return implode("\n", $out);
    };
    $res = [];
    foreach ([['fin_transactions', 'note'], ['sales', 'note']] as [$tbl, $col]) {
        $n = 0;
        try {
            $up = $pdo->prepare("UPDATE `$tbl` SET `$col`=? WHERE id=?");
            $q = $pdo->query("SELECT id, `$col` AS t FROM `$tbl` WHERE `$col` LIKE '%دیدار%' OR `$col` LIKE '%وجه / چک · سند%' OR `$col` LIKE '%<%' OR `$col` LIKE '%&nbsp;%' OR `$col` LIKE '%&amp;%'");
            foreach ($q->fetchAll() as $r) { $new = $clean($r['t']); if ($new !== (string)$r['t']) { $up->execute([$new, $r['id']]); $n++; } }
        } catch (PDOException $e) { continue; }
        $res[] = "$tbl: $n";
    }
    echo 'notes cleaned — ' . implode(', ', $res);
};
