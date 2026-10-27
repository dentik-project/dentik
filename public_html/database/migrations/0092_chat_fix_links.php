<?php
// Internal chat: links typed or pasted before the fix had Persian digits inside their percent-encoding (…%DB%B۲%DB%B۰ instead of …%DB%B2%DB%B0),
// which broke them. Only digits inside %XX escapes are restored to ASCII; everything else in the message stays exactly as it was sent.
return function (PDO $pdo) {
    $map = ['۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9', '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9'];
    $fix = function ($body) use ($map) {
        return preg_replace_callback('~(?:https?://|www\.)\S+~iu', function ($m) use ($map) {
            return preg_replace_callback('~%[0-9A-Fa-f۰-۹٠-٩]{2}~u', fn($e) => strtr($e[0], $map), $m[0]);
        }, $body);
    };
    $n = 0; $up = $pdo->prepare("UPDATE chat_messages SET body=? WHERE id=?");
    foreach ($pdo->query("SELECT id, body FROM chat_messages WHERE body LIKE '%\\%%' AND deleted_at IS NULL")->fetchAll() as $r) {
        $new = $fix((string)$r['body']);
        if ($new !== $r['body']) { $up->execute([$new, $r['id']]); $n++; }
    }
    echo "$n chat message(s) with broken links repaired";
};
