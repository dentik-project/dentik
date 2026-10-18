<?php
// One-off stock correction from the stock-count sheets «anbar.xlsx» (electric bikes) and «anbar3.xlsx» (spare parts) (1405/07): each listed product gets one stock adjustment document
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
    $byKey = []; $byExact = [];
    foreach ($pdo->query("SELECT id, name FROM products WHERE category <> 'خدمات'")->fetchAll(PDO::FETCH_ASSOC) as $p) { $byKey[$key($p['name'])][] = (int)$p['id']; $byExact[$p['name']][] = (int)$p['id']; }
    $note = 'اصلاح موجودی طبق فایل‌های اکسل انبار (۱۴۰۵/۰۷)';
    $rows = [
    ['COSWHEEL CT20', -1],
    ['COSWHEEL CT20S', -1],
    ['COSWHEEL T26', 1],
    ['COSWHEEL F1', 3, 'B-COSWHEEL-F1'],
    ['COSWHEEL M20M', -1, 'B-COSWHEEL-M20m'],
    ['NEXXBIKE DF1', -3],
    ['OKAI EB50', -1],
    ['PXID P5', -1],
    ['PXID P6', 1],
    ['COSWHEEL M20', 1],
    ['توپی تنه', -1],
    ['توپی وسط', 1],
    ['تیوپ 10*2.15', -1],
    ['تیوپ 16*1.75', -1],
    ['تیوپ 20*4', 6],
    ['تیوپ 26', -1],
    ['جک کاسویل', -4],
    ['درایور', 10],
    ['درایور 48V25A', -8],
    ['درایور نمایشگر دسته گاز', 1], // sheet says «8-» but its own «correct stock» column is 0 from −1, so +1,
    ['دسته ترمز', 1],
    ['دسته ترمز تکی', 1],
    ['دسته ترمز سنسوری', -1],
    ['دسته ترمز سنسوری زنگ دار', -1],
    ['دسته ترمز کاسویل', -2],
    ['دسته گاز شستی', 1],
    ['دکمه راهنما بوق', 1],
    ['زنجیر 28', -1],
    ['زنجیر چرخ', 1],
    ['سرباتری+سرسوکت باتری', -4],
    ['سنسور', 1],
    ['سنسور پدال 48V', 3],
    ['سوکت شارژر', 1],
    ['شارژر', 2],
    ['صفحه دیسک', -2],
    ['صفحه دیسک 160', -6],
    ['صفحه دیسک 203E', -1],
    ['فاصله انداز', -9],
    ['لنت BP43', 24],
    ['لنت ترمز', -5],
    ['لوله زین', -1],
    ['نمایشگر', 2],
    ['پنجه رکاب', -1],
    ['پک باتری 48V', 7],
    ['چراغ جلو PXID', -1],
    ['چرخدنده', -12],
    ['کالیپر سیمی', 2],
    ['گلگیر', 2],
    ['گلگیر Z20', -1],
    ['لاستیک اسکوتر', 1],
    ['تیوپ 20*1.75', 1],
    ['تایر27.5', 3],
    ['تایر20*1.75', 3],
    ['تیوپ24*2.25', 2],
    ['تیوپ 24*1.90', 1],
    ['موتور 250وات', 3],
    ];
    $dup = $pdo->prepare("SELECT 1 FROM fin_stock_adjust WHERE product_id=? AND kind='adjust' AND note=? LIMIT 1");
    $cost = $pdo->prepare("SELECT unit_cost FROM fin_purchase_items WHERE product_id=? AND unit_cost>0 ORDER BY id DESC LIMIT 1");
    $ins = $pdo->prepare("INSERT INTO fin_stock_adjust (kind, product_id, year, month, day, date_key, qty, unit_cost, note) VALUES ('adjust', ?, ?, ?, ?, ?, ?, ?, ?)");
    $done = 0; $skipped = [];
    foreach ($rows as $r) {
        $ids = $byExact[$r[2] ?? $r[0]] ?? $byKey[$key($r[2] ?? $r[0])] ?? [];
        if (count($ids) !== 1) { $skipped[] = $r[0] . (count($ids) > 1 ? ' (چند کالا با این نام)' : ''); continue; }
        $pid = $ids[0];
        $dup->execute([$pid, $note]); if ($dup->fetchColumn()) continue;
        $cost->execute([$pid]); $uc = (int)($cost->fetchColumn() ?: 0);
        $ins->execute([$pid, (string)$jy, $months[$jm - 1], (string)$jd, $dateKey, $r[1], $uc, $note]);
        $done++;
    }
    echo "اصلاح موجودی: $done کالا" . ($skipped ? ' — پیدا نشد: ' . implode('، ', $skipped) : '') . "\n";
};
