<?php
// Links sent in the internal chat and the website-chat agent replies had every digit turned into a Persian digit (…pvy-z۲۰…, srsltid=AYCX۹…), which breaks them.
// Inside http(s):// and www. addresses digits are restored to ASCII; the rest of each message stays exactly as it was.
return function (PDO $pdo) {
    $map = ['۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9', '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9'];
    $fix = fn($t) => preg_replace_callback('~(?:https?://|www\.)[^\s<>"]+~iu', fn($m) => strtr($m[0], $map), $t);
    $out = [];
    foreach ([['chat_messages', 'body'], ['site_chat_messages', 'text']] as [$tbl, $col]) {
        $n = 0;
        try {
            $up = $pdo->prepare("UPDATE `$tbl` SET `$col`=? WHERE id=?");
            foreach ($pdo->query("SELECT id, `$col` AS t FROM `$tbl` WHERE `$col` LIKE '%http%' OR `$col` LIKE '%www.%'")->fetchAll() as $r) {
                $new = $fix((string)$r['t']); if ($new !== $r['t']) { $up->execute([$new, $r['id']]); $n++; }
            }
        } catch (PDOException $e) { continue; }
        $out[] = "$tbl: $n";
    }
    echo 'links repaired — ' . implode(', ', $out);
};
