<?php
// One-off stock correction (1405/07), requested by the owner: «coswheel F1» must be 0 (it shows −3), «coswheel M20m» must be 2 (it shows 3) and
// «قفل موتوری رمزدار متوسط» must be 9 (it shows 1). Each product gets one stock adjustment document of the difference (+3, −1, +8), dated the day
// the migration runs, in the main warehouse. Products are found by name (Arabic/Persian letters, ZWNJ, spaces and dashes do not matter; the
// «B-» prefix is tried too). Nothing is deleted or edited: only new rows in fin_stock_adjust. A product that is not found (or matches several products)
// is skipped and named in the output; a product that already has an adjustment with this migration's note is skipped, so running it twice changes nothing.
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
    $note = 'اصلاح موجودی طبق درخواست (۱۴۰۵/۰۷) — سه کالا';
    $rows = [   // [names to try, difference]
        [['COSWHEEL F1', 'B-COSWHEEL-F1', 'COSWHEEL-F1'], 3],
        [['COSWHEEL M20m', 'B-COSWHEEL-M20m', 'COSWHEEL-M20m'], -1],
        [['قفل موتوری رمزدار متوسط', 'قفل موتوری رمزدار متوسط OK'], 8],
    ];
    $dup = $pdo->prepare("SELECT 1 FROM fin_stock_adjust WHERE product_id=? AND kind='adjust' AND note=? LIMIT 1");
    $cost = $pdo->prepare("SELECT unit_cost FROM fin_purchase_items WHERE product_id=? AND unit_cost>0 ORDER BY id DESC LIMIT 1");
    $ins = $pdo->prepare("INSERT INTO fin_stock_adjust (kind, product_id, year, month, day, date_key, qty, unit_cost, note) VALUES ('adjust', ?, ?, ?, ?, ?, ?, ?, ?)");
    $done = 0; $skipped = [];
    foreach ($rows as $r) {
        $pid = 0;
        foreach ($r[0] as $n) { $ids = $byExact[$n] ?? $byKey[$key($n)] ?? []; if (count($ids) === 1) { $pid = $ids[0]; break; } }
        if (!$pid) { $skipped[] = $r[0][0]; continue; }
        $dup->execute([$pid, $note]); if ($dup->fetchColumn()) continue;
        $cost->execute([$pid]); $uc = (int)($cost->fetchColumn() ?: 0);
        $ins->execute([$pid, (string)$jy, $months[$jm - 1], (string)$jd, $dateKey, $r[1], $uc, $note]);
        $done++;
    }
    echo "اصلاح موجودی: $done کالا" . ($skipped ? ' — پیدا نشد: ' . implode('، ', $skipped) : '') . "\n";
};
