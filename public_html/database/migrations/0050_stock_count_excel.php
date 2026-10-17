<?php
// One-off stock correction from the stock-count sheet «product.xlsx» (1405/07): each listed product gets one stock adjustment document
// of +N or −N (the sheet's last column), dated the day the migration runs. Products are found by name (Arabic/Persian letters, ZWNJ and spaces
// do not matter); a few sheet names differ slightly from the product list, so the product-list name is given as the third value.
// Nothing is deleted or edited: only new rows in fin_stock_adjust. A product that is not found is skipped and named in the output; a product
// that already has an adjustment with this migration's note is skipped, so running it twice changes nothing.
return function (PDO $pdo) {
    $months = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
    $dt = new DateTime('now', new DateTimeZone('Asia/Tehran'));
    $gy = (int)$dt->format('Y'); $gm = (int)$dt->format('n'); $gd = (int)$dt->format('j');
    $gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    $gy2 = $gm > 2 ? $gy + 1 : $gy;
    $days = 355666 + 365 * $gy + intdiv($gy2 + 3, 4) - intdiv($gy2 + 99, 100) + intdiv($gy2 + 399, 400) + $gd + $gdm[$gm - 1];
    $jy = -1595 + 33 * intdiv($days, 12053); $days %= 12053;
    $jy += 4 * intdiv($days, 1461); $days %= 1461;
    if ($days > 365) { $jy += intdiv($days - 1, 365); $days = ($days - 1) % 365; }
    $jm = $days < 186 ? 1 + intdiv($days, 31) : 7 + intdiv($days - 186, 30);
    $jd = 1 + ($days < 186 ? $days % 31 : ($days - 186) % 30);
    $dateKey = $jy * 10000 + $jm * 100 + $jd;
    $key = function ($s) {
        $s = str_replace(['ي', 'ك', 'ة', 'أ', 'إ', 'آ', "\u{200C}", "\u{200F}", "\u{200E}"], ['ی', 'ک', 'ه', 'ا', 'ا', 'ا', '', '', ''], (string)$s);
        return mb_strtolower(preg_replace('/[\s\-_.()]+/u', '', $s));
    };
    $byKey = [];
    foreach ($pdo->query("SELECT id, name FROM products WHERE category <> 'خدمات'")->fetchAll(PDO::FETCH_ASSOC) as $p) $byKey[$key($p['name'])][] = (int)$p['id'];
    $note = 'اصلاح موجودی طبق فایل اکسل محصولات (۱۴۰۵/۰۷)';
    $rows = [
    ['آینه مثلثی', 1],
    ['آینه موتوری', -1],
    ['اسپیکر شارژی K12', -2, 'اسپیکر شارژیK12'],
    ['اکسسوری', 1],
    ['ترکبند مثلثی', -1],
    ['ترکبند کاسویل', -1],
    ['دستگاه بخور DENRO', -2],
    ['زین FLASH', -3],
    ['زین PVY', 2],
    ['زین باریک', -4],
    ['زین ساده', -2],
    ['زین پوست ماری', -1],
    ['ساعت هوشمند REDMI', -4],
    ['شارژر فندکی HONEYWELL', 1],
    ['شیکر برقی 450ml', -5],
    ['عینک هوشمند', -5],
    ['قفل رمزی STANDARD', -1],
    ['قفل موتوری رمزدار', -9],
    ['هندزفری REDMI BUDS 6 LITE', -4],
    ['هولدر موبایل آهنی', -2],
    ['پاور بانک XIAOMI 20K MI', -4, 'پاور بانک XIAOMI-20K-mi'],
    ['چراغ جلو RHL1000', -4],
    ['چراغ جلو RHL400', 1],
    ['چراغ عقب دو چشمی OK', -1],
    ['کلاه NEXXROAD', -1],
    ['کلاه NEXXROAD چراغ دار', 1],
    ['کلاه RAPIDO', -5],
    ['کلاه RAPIDO H09', 5, 'کلاه Rapido-H09'],
    ['قفل موتوری رمز دار متوسط', 1, 'قفل رمزدار متوسط'],
    ['پاور بانک powerology10000', 5],
    ['چراق جلو بوق دار MB', 3, 'چراغ جلو بوق دار MB'],
    ['عینک هوشمند GREENLION PARIS2', 8],
    ['چراغ جلو سنسور دار', 1, 'چراغ جلو سنسوردار'],
    ['کمکی دوچرخه کودک', 1],
    ];
    $dup = $pdo->prepare("SELECT 1 FROM fin_stock_adjust WHERE product_id=? AND kind='adjust' AND note=? LIMIT 1");
    $cost = $pdo->prepare("SELECT unit_cost FROM fin_purchase_items WHERE product_id=? AND unit_cost>0 ORDER BY id DESC LIMIT 1");
    $ins = $pdo->prepare("INSERT INTO fin_stock_adjust (kind, product_id, year, month, day, date_key, qty, unit_cost, note) VALUES ('adjust', ?, ?, ?, ?, ?, ?, ?, ?)");
    $done = 0; $skipped = [];
    foreach ($rows as $r) {
        $ids = $byKey[$key($r[2] ?? $r[0])] ?? $byKey[$key($r[0])] ?? [];
        if (count($ids) !== 1) { $skipped[] = $r[0] . (count($ids) > 1 ? ' (چند کالا با این نام)' : ''); continue; }
        $pid = $ids[0];
        $dup->execute([$pid, $note]); if ($dup->fetchColumn()) continue;
        $cost->execute([$pid]); $uc = (int)($cost->fetchColumn() ?: 0);
        $ins->execute([$pid, (string)$jy, $months[$jm - 1], (string)$jd, $dateKey, $r[1], $uc, $note]);
        $done++;
    }
    echo "اصلاح موجودی: $done کالا" . ($skipped ? ' — پیدا نشد: ' . implode('، ', $skipped) : '') . "\n";
};
