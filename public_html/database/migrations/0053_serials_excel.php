<?php
// One-off: registers the serial numbers listed in «anbar2.xlsx» (1405/07) on their products, the same way Product › Serials › import does it:
// the product becomes «serial-tracked», each serial gets one «in» move with reference si:<batch> (stock quantity is NOT changed), and the
// sheet's colour and location (showroom / store / workshop / office …) are kept in the serial's note. Products are found by name; names with a
// «B-» / «S-» prefix match the product list name with or without the prefix. A serial that already exists for the product is left alone; a row whose
// product is not found is skipped and named in the output. Nothing is deleted or edited.
return function (PDO $pdo) {
    $key = function ($s) {
        $s = str_replace(['ي', 'ك', 'ة', 'أ', 'إ', 'آ', "\u{200C}", "\u{200F}", "\u{200E}"], ['ی', 'ک', 'ه', 'ا', 'ا', 'ا', '', '', ''], (string)$s);
        return mb_strtolower(preg_replace('/[\s\-_.()]+/u', '', $s));
    };
    $exact = []; $byKey = [];
    foreach ($pdo->query("SELECT id, name FROM products WHERE category <> 'خدمات'")->fetchAll(PDO::FETCH_ASSOC) as $p) { $exact[$p['name']][] = (int)$p['id']; $byKey[$key($p['name'])][] = (int)$p['id']; }
    $find = function ($name) use ($exact, $byKey, $key) {
        if (count($exact[$name] ?? []) === 1) return $exact[$name][0];
        $bare = preg_replace('/^[A-Za-z]-/', '', $name);
        foreach ([$name, $bare] as $n) if (count($byKey[$key($n)] ?? []) === 1) return $byKey[$key($n)][0];
        return 0;
    };
    $dt = new DateTime('now', new DateTimeZone('Asia/Tehran'));
    $gy = (int)$dt->format('Y'); $gm = (int)$dt->format('n'); $gd = (int)$dt->format('j');
    $gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]; $gy2 = $gm > 2 ? $gy + 1 : $gy;
    $days = 355666 + 365 * $gy + intdiv($gy2 + 3, 4) - intdiv($gy2 + 99, 100) + intdiv($gy2 + 399, 400) + $gd + $gdm[$gm - 1];
    $jy = -1595 + 33 * intdiv($days, 12053); $days %= 12053; $jy += 4 * intdiv($days, 1461); $days %= 1461;
    if ($days > 365) { $jy += intdiv($days - 1, 365); $days = ($days - 1) % 365; }
    $jm = $days < 186 ? 1 + intdiv($days, 31) : 7 + intdiv($days - 186, 30);
    $jd = 1 + ($days < 186 ? $days % 31 : ($days - 186) % 30);
    $dateKey = $jy * 10000 + $jm * 100 + $jd; $ref = 'si:excel1405';
    $rows = [
    ['OKAI ES30', 'مشکی', 'شوروم', 'OK230509001305'],
    ['OKAI ES30', 'مشکی', 'آشپزخانه', 'OK230509001225'],
    ['OKAI ES40', 'مشکی', 'شوروم', 'OK240318003298'],
    ['OKAI ES40', 'مشکی', 'انبار', 'OK240318003120'],
    ['COSWHEEL T20', 'طوسی', 'انبار', '318022207020442'],
    ['COSWHEEL T20', 'طوسی', 'انبار', '318022207020876'],
    ['COSWHEEL T20R', 'طوسی', 'شوروم', '318022207020721'],
    ['COSWHEEL T20R', 'طوسی', 'باشگاه سینسیر', '318022207020108'],
    ['HIMO C26', 'قرمز', 'فنی', '198222112001703'],
    ['PXID P5', 'قهوه ای', 'شوروم', 'P52023000066'],
    ['PXID P6', 'سبز', 'شوروم', 'P62300015'],
    ['B-OMECI-26', 'سفید', 'شوروم', '208322306100378'],
    ['HIMO ZB20', 'خاکی', 'شوروم', '198222203000701'],
    ['HIMO ZB20', 'طوسی', 'انبار', '198222203000850'],
    ['HIMO ZB20', 'طوسی', 'انبار', '198222203001186'],
    ['HIMO ZB20', 'خاکی', 'انبار', '198222203000661'],
    ['HIMO ZB20', 'خاکی', 'انبار(دست دوم)', '380722303020416'],
    ['HIMO ZB20', 'خاکی', 'فنی', '380722303020248'],
    ['HIMO Z20', 'طوسی', 'شوروم', '198222203003168'],
    ['HIMO Z20', 'سفید', 'اداری', '198222203002501'],
    ['PVY Z20 PLUS', 'طوسی', 'فنی', '209922282801027'],
    ['PVY Z20 PRO', 'طوسی', 'شوروم', 'JS2409001034'],
    ['HIMO Z16', 'سفید', 'اداری', '198222111003762'],
    ['HIMO Z16', 'سفید', 'فنی', '198222111003280'],
    ['LANKELEISI G650', 'زرد', 'شوروم', '254222309030660'],
    ['B-COWBOY-CC1', 'آبی', 'انبار', 'S023MB03463'],
    ['B-COSWHEEL-M20', 'طوسی', 'انبار', '31803003010409'],
    ['B-COSWHEEL-M20m', 'سفید', 'شوروم', '318022303010447'],
    ['B-COSWHEEL-M20m', 'سفید', 'اداری', '318022303010505'],
    ['B-COSWHEEL-T26', 'طوسی', 'شوروم', '318022111020932'],
    ['B-COSWHEEL-T26', 'طوسی', 'انبار', '318022111020638'],
    ['B-COSWHEEL-T26', 'طوسی', 'انبار', '318022111020200'],
    ];
    $chk = $pdo->prepare("SELECT 1 FROM product_serials WHERE product_id=? AND serial=?");
    $insS = $pdo->prepare("INSERT INTO product_serials (product_id, serial, status, warehouse_id, note) VALUES (?, ?, 'in', 1, ?)");
    $insM = $pdo->prepare("INSERT INTO product_serial_moves (serial_id, dir, ref, date_key, party_id) VALUES (?, 'in', ?, ?, NULL)");
    $added = 0; $skipped = []; $prods = [];
    foreach ($rows as [$name, $color, $place, $serial]) {
        $pid = $find($name);
        if (!$pid) { $skipped[] = "$serial ($name)"; continue; }
        $chk->execute([$pid, $serial]); if ($chk->fetchColumn()) continue;
        $note = trim(($place !== '' ? "محل: $place" : '') . ($color !== '' ? ($place !== '' ? ' — ' : '') . "رنگ: $color" : ''));
        $insS->execute([$pid, $serial, $note !== '' ? $note : null]); $insM->execute([(int)$pdo->lastInsertId(), $ref, $dateKey]);
        $added++; $prods[$pid] = 1;
    }
    if ($prods) $pdo->exec("UPDATE products SET is_serial=1 WHERE id IN (" . implode(',', array_keys($prods)) . ")");
    echo "ثبت سریال: $added سریال روی " . count($prods) . " کالا" . ($skipped ? ' — کالا پیدا نشد: ' . implode('، ', $skipped) : '') . "\n";
};
