<?php
// Site page addresses were stored percent-encoded (https://site/%D8%AF%D9%86…), so Persian page names showed as junk in
// «ارتباط › فرم‌ها», chats and the lead notes. Decode them to readable Persian text (only when the result is valid UTF-8).
return function (PDO $pdo) {
    $dec = function ($s) { $s = (string)$s; if (strpos($s, '%') === false) return $s; $d = rawurldecode($s); return mb_check_encoding($d, 'UTF-8') ? $d : $s; };
    $res = [];
    foreach ([['site_forms', 'page'], ['site_chats', 'page'], ['site_chats', 'referrer'], ['notes', 'text']] as [$tbl, $col]) {
        $n = 0;
        try {
            $up = $pdo->prepare("UPDATE `$tbl` SET `$col`=? WHERE id=?");
            $where = $tbl === 'notes' ? "`$col` LIKE '%صفحه: http%\\%%'" : "`$col` LIKE '%\\%%'";
            foreach ($pdo->query("SELECT id, `$col` AS t FROM `$tbl` WHERE $where")->fetchAll() as $r) {
                $new = $tbl === 'notes' ? preg_replace_callback('~(صفحه: )(\S+)~u', fn($m) => $m[1] . $dec($m[2]), $r['t']) : $dec($r['t']);
                if ($new !== (string)$r['t']) { $up->execute([$new, $r['id']]); $n++; }
            }
        } catch (PDOException $e) { continue; }
        $res[] = "$tbl.$col: $n";
    }
    echo 'site page addresses decoded — ' . implode(', ', $res);
};
