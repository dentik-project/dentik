<?php
// Dentik API — تطبیق اسناد ۱۴۰۵ با فایل‌های مدیر مالی (اسناد ورودی، بارگذاری فروش، بارگذاری خرید، کالا و خدمات اول دوره). فقط مدیر سیستم.
// The browser reads the four Excel files and posts them as JSON; nothing is stored on the server. «sarabi_check» only reads:
// every voucher of the file is compared line by line (amount in rial) with the voucher of the old software that has the same
// number in DENTIK, every sale / purchase invoice with the invoice of the same number. It returns the differences and the
// corrections it can make safely. «sarabi_apply» takes a backup and applies, in ONE transaction, only the corrections the
// manager ticked: a voucher date that the file moved (and its receipt/payment), an amount typed 1000 times too large in both
// (found because it leaves the person's balance far off and the 1/1000 amount closes it exactly), and the 1405 opening stock
// (closing rows at 1404/12/29 and opening rows at 1405/01/01 that the browser computed with the app's own stock engine).
// Included by api.php; reply() and fail() end the request.

const SARABI_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
function sarabi_ymd($k) { $k = (int)$k; return [(string)intdiv($k, 10000), SARABI_MONTHS[intdiv($k, 100) % 100 - 1], (string)($k % 100)]; }
function sarabi_fmt($k) { $k = (int)$k; return sprintf('%d/%02d/%02d', intdiv($k, 10000), intdiv($k, 100) % 100, $k % 100); }
function sarabi_norm($s) { $s = preg_replace('/^\s*[BS]\s*-\s*/iu', '', (string)$s); return preg_replace('/[\s\x{200c}\-_]+/u', '', mb_strtolower(str_replace(['ي', 'ك'], ['ی', 'ک'], $s))); }

function sarabi_check(PDO $pdo, array $in) {
    $V = $in['vouchers'] ?? []; $S = $in['sales'] ?? []; $P = $in['purchases'] ?? [];
    $R = ['vouchers' => ['file' => count($V), 'same' => 0, 'zero_lines_only' => 0, 'date' => [], 'amount' => [], 'missing' => [], 'not_in_file' => []],
          'sales' => ['file' => count($S), 'same' => 0, 'diff' => [], 'missing' => [], 'not_in_file' => []],
          'purchases' => ['file' => count($P), 'same' => 0, 'diff' => [], 'missing' => [], 'not_in_file' => []], 'fixes' => []];
    if (!$V && !$S && !$P) fail('فایلی خوانده نشد');

    // ---- اسناد: شمارهٔ سند فایل = شمارهٔ سند نرم‌افزار قبلی (fin_journals.legacy_ref)
    $J = []; $minK = 99999999; $maxK = 0;
    foreach ($V as $v) { $minK = min($minK, (int)$v['date']); $maxK = max($maxK, (int)$v['date']); }
    $rows = $pdo->query("SELECT j.id, j.legacy_ref, j.date_key, j.description, l.id lid, l.code, l.name, l.person_id, l.debit_rial, l.credit_rial
        FROM fin_journals j JOIN fin_journal_lines l ON l.journal_id=j.id WHERE j.legacy=1 AND j.date_key>=14050101 ORDER BY j.id, l.id")->fetchAll();
    foreach ($rows as $r) {
        $k = (string)$r['legacy_ref'];
        if (!isset($J[$k])) $J[$k] = ['id' => (int)$r['id'], 'date' => (int)$r['date_key'], 'desc' => (string)$r['description'], 'lines' => []];
        $J[$k]['lines'][] = $r;
    }
    $seen = [];
    foreach ($V as $v) {
        $no = (string)(int)$v['no']; $seen[$no] = 1; $j = $J[$no] ?? null;
        $fileAmt = array_sum(array_map(fn($l) => (int)$l['debit'], $v['lines']));
        if (!$j) { $R['vouchers']['missing'][] = "سند $no — " . sarabi_fmt($v['date']) . ' — ' . number_format($fileAmt / 10) . ' تومان'; continue; }
        $a = array_map(fn($l) => (int)$l['debit'] . '/' . (int)$l['credit'], array_filter($v['lines'], fn($l) => (int)$l['debit'] || (int)$l['credit'])); sort($a);
        $nz = array_values(array_filter($j['lines'], fn($l) => (int)$l['debit_rial'] || (int)$l['credit_rial']));
        $b = array_map(fn($l) => (int)$l['debit_rial'] . '/' . (int)$l['credit_rial'], $nz); sort($b);
        if ($a === $b) { if (count($nz) !== count($j['lines'])) $R['vouchers']['zero_lines_only']++; }
        else $R['vouchers']['amount'][] = "سند $no (" . sarabi_fmt($v['date']) . ', ' . mb_substr($j['desc'], 0, 40) . '): فایل ' . implode('، ', array_map(fn($x) => number_format(max(array_map('intval', explode('/', $x))) / 10), $a)) . ' — DENTIK ' . implode('، ', array_map(fn($x) => number_format(max(array_map('intval', explode('/', $x))) / 10), $b)) . ' تومان';
        if ((int)$v['date'] !== $j['date']) {
            $R['vouchers']['date'][] = "سند $no: DENTIK " . sarabi_fmt($j['date']) . ' ← فایل ' . sarabi_fmt($v['date']);
            $R['fixes'][] = ['id' => "date:$no", 'kind' => 'date', 'journal' => $j['id'], 'ref' => $no, 'from' => $j['date'], 'to' => (int)$v['date'],
                'label' => "تاریخ سند $no از " . sarabi_fmt($j['date']) . ' به ' . sarabi_fmt($v['date']) . ' (با دریافت/پرداخت همان سند)'];
        }
        if ($a === $b && (int)$v['date'] === $j['date']) $R['vouchers']['same']++;
    }
    foreach ($J as $no => $j) if (!isset($seen[$no]) && $j['date'] <= $maxK) {
        $amt = array_sum(array_map(fn($l) => (int)$l['debit_rial'], $j['lines']));
        if ($amt) $R['vouchers']['not_in_file'][] = "سند $no — " . sarabi_fmt($j['date']) . ' — ' . mb_substr($j['desc'], 0, 40) . ' — ' . number_format($amt / 10) . ' تومان';
    }
    $R['vouchers']['range'] = [$minK, $maxK];

    // ---- مبلغ هزار برابر: ردیف شخصی که مانده‌اش را خیلی دور می‌کند و یک‌هزارمش دقیقاً صفرش می‌کند
    $bal = [];
    foreach ($pdo->query("SELECT l.person_id, SUM(l.debit_rial-l.credit_rial) b FROM fin_journal_lines l JOIN fin_journals j ON j.id=l.journal_id WHERE l.person_id IS NOT NULL GROUP BY l.person_id") as $r) $bal[(int)$r['person_id']] = (int)$r['b'];
    foreach ($J as $no => $j) foreach ($j['lines'] as $l) {
        $amt = max((int)$l['debit_rial'], (int)$l['credit_rial']); $pid = (int)$l['person_id'];
        if ($amt < 1000000000000 || $amt % 1000 || !$pid || !isset($bal[$pid])) continue;
        $sign = (int)$l['debit_rial'] ? 1 : -1; $after = $bal[$pid] - $sign * $amt + $sign * intdiv($amt, 1000);
        if (abs($after) <= intdiv($amt, 1000) / 100 && abs($after) < abs($bal[$pid])) {
            $pn = $pdo->prepare("SELECT name FROM customers WHERE id=?"); $pn->execute([$pid]);
            $R['fixes'][] = ['id' => "x1000:$no", 'kind' => 'x1000', 'journal' => $j['id'], 'ref' => $no, 'amount' => $amt,
                'label' => "سند $no (" . sarabi_fmt($j['date']) . ', ' . ($pn->fetchColumn() ?: 'شخص') . '): مبلغ ' . number_format($amt / 10) . ' تومان هزار برابر ثبت شده؛ ' . number_format($amt / 10000) . ' تومان می‌شود (ماندهٔ شخص صفر می‌شود)'];
        }
    }

    // ---- فاکتورهای فروش و خرید (شمارهٔ فاکتور نرم‌افزار قبلی)
    $cmp = function (array $F, array $D, $what) use (&$R) {
        $out = &$R[$what]; $seen = [];
        $maxK = 0; foreach ($F as $f) $maxK = max($maxK, (int)$f['date']);
        foreach ($F as $f) {
            $no = (int)$f['no']; $seen[$no] = 1; $d = $D[$no] ?? null;
            $tot = array_sum(array_map(fn($l) => (float)$l['qty'] * (int)$l['fee'] - (int)$l['discount'] + (int)$l['tax'], $f['lines']));
            if (!$d) { $out['missing'][] = "شمارهٔ $no — " . sarabi_fmt($f['date']) . ' — ' . $f['party'] . ' — ' . number_format($tot / 10) . ' تومان'; continue; }
            $diff = [];
            if ((int)$f['date'] !== $d['date']) $diff[] = 'تاریخ: فایل ' . sarabi_fmt($f['date']) . '، DENTIK ' . sarabi_fmt($d['date']);
            if (abs($tot - $d['total']) > 10) $diff[] = 'مبلغ: فایل ' . number_format($tot / 10) . '، DENTIK ' . number_format($d['total'] / 10) . ' تومان';
            $q = []; foreach ($f['lines'] as $l) { $k = sarabi_norm($l['name']); $q[$k] = ($q[$k] ?? 0) + (float)$l['qty']; }
            $qd = []; foreach ($d['lines'] as $l) { $k = sarabi_norm($l['name']); $qd[$k] = ($qd[$k] ?? 0) + (float)$l['qty']; }
            ksort($q); ksort($qd);
            if ($q != $qd) {
                $fs = []; foreach ($f['lines'] as $l) $fs[] = $l['name'] . ' ×' . (0 + $l['qty']);
                $ds = []; foreach ($d['lines'] as $l) $ds[] = $l['name'] . ' ×' . (0 + $l['qty']);
                $diff[] = 'اقلام: فایل «' . implode('، ', $fs) . '»، DENTIK «' . implode('، ', $ds) . '»';
            }
            if ($diff) $out['diff'][] = "شمارهٔ $no (" . $f['party'] . '): ' . implode(' — ', $diff); else $out['same']++;
        }
        foreach ($D as $no => $d) if (!isset($seen[$no]) && $d['date'] <= $maxK && $d['date'] >= 14050101) $out['not_in_file'][] = "شمارهٔ $no — " . sarabi_fmt($d['date']) . ' — ' . number_format($d['total'] / 10) . ' تومان';
    };
    $D = [];
    foreach ($pdo->query("SELECT s.id, s.legacy_ref, s.year, s.month, s.day, i.product_name, i.qty, i.price, i.discount, i.tax FROM sales s JOIN sale_items i ON i.sale_id=s.id
        WHERE s.legacy=1 AND s.legacy_ref NOT LIKE 'D%' AND (s.doc_type IS NULL OR s.doc_type='invoice') AND s.year IN ('1404','1405')") as $r) {
        $mi = array_search($r['month'], SARABI_MONTHS, true); $dk = (int)$r['year'] * 10000 + ($mi + 1) * 100 + (int)fa2en($r['day']);
        $no = (int)$r['legacy_ref']; if ($dk < 14050101) continue;
        if (!isset($D[$no])) $D[$no] = ['id' => (int)$r['id'], 'date' => $dk, 'total' => 0, 'lines' => [], 'combo' => strpos((string)$r['legacy_ref'], '+') !== false];
        $D[$no]['total'] += ((int)$r['price'] * (float)$r['qty'] - (float)$r['discount'] + (float)$r['tax']) * 10;
        $D[$no]['lines'][] = ['name' => $r['product_name'], 'qty' => (float)$r['qty']];
    }
    $cmp($S, $D, 'sales');
    // تاریخ فاکتور فروش: فقط وقتی سند حسابداری همان فاکتور (فاکتور فروش # 0740) هم تاریخ فایل را دارد، اصلاح پیشنهاد می‌شود
    $jd = [];
    foreach ($pdo->query("SELECT description, date_key FROM fin_journals WHERE legacy=1 AND date_key>=14050101 AND description LIKE 'فاکتور فروش # %'") as $r)
        if (preg_match('/#\s*0*(\d+)/u', $r['description'], $m)) $jd[(int)$m[1]] = (int)$r['date_key'];
    foreach ($S as $f) {
        $no = (int)$f['no']; $d = $D[$no] ?? null;
        if (!$d || (int)$f['date'] === $d['date'] || !empty($d['combo'])) continue;
        $same = ($jd[$no] ?? 0) === (int)$f['date'];
        $R['fixes'][] = ['id' => "sdate:$no", 'kind' => 'saledate', 'sale' => $d['id'], 'from' => $d['date'], 'to' => (int)$f['date'],
            'label' => "تاریخ فاکتور فروش $no از " . sarabi_fmt($d['date']) . ' به ' . sarabi_fmt($f['date']) . ($same ? ' (همان تاریخ سند حسابداری‌اش)' : ' (تاریخ فایل فروش)')];
    }
    // فاکتوری که در DENTIK تلفیقی ثبت شده (شمارهٔ «0672+0673»): اگر همهٔ شماره‌ها در فایل هست و جمعشان با DENTIK یکی است، جدا می‌شود
    $FS = []; foreach ($S as $f) $FS[(int)$f['no']] = $f;
    foreach ($pdo->query("SELECT id, legacy_ref FROM sales WHERE legacy=1 AND legacy_ref LIKE '%+%' AND legacy_ref NOT LIKE 'D%'") as $c) {
        $nos = array_map('intval', explode('+', $c['legacy_ref'])); if (count($nos) < 2) continue;
        if (array_filter($nos, fn($n) => !isset($FS[$n]))) continue;
        $tf = 0; foreach ($nos as $n) foreach ($FS[$n]['lines'] as $l) $tf += (float)$l['qty'] * (int)$l['fee'] - (int)$l['discount'] + (int)$l['tax'];
        $st = $pdo->prepare("SELECT SUM((price*qty - discount + tax)*10) FROM sale_items WHERE sale_id=?"); $st->execute([(int)$c['id']]); $td = (float)$st->fetchColumn();
        if (abs($tf - $td) > 10) continue;
        $R['fixes'][] = ['id' => 'split:' . $c['id'], 'kind' => 'split', 'sale' => (int)$c['id'], 'nos' => $nos,
            'label' => 'فاکتور تلفیقی ' . implode(' و ', $nos) . ' (' . number_format($td / 10) . ' تومان) مثل فایل به ' . count($nos) . ' فاکتور جدا تقسیم شود'];
    }
    $D = [];
    foreach ($pdo->query("SELECT p.doc_no, p.date_key, i.description, i.product_id, i.qty, i.unit_cost, i.discount, i.tax, pr.name pname FROM fin_purchases p JOIN fin_purchase_items i ON i.purchase_id=p.id
        LEFT JOIN products pr ON pr.id=i.product_id WHERE p.legacy=1 AND (p.doc_type IS NULL OR p.doc_type='invoice') AND p.date_key>=14040101") as $r) {
        $no = (int)$r['doc_no'];
        if (!isset($D[$no])) $D[$no] = ['date' => (int)$r['date_key'], 'total' => 0, 'lines' => []];
        $D[$no]['total'] += ((int)$r['unit_cost'] * (float)$r['qty'] - (int)$r['discount'] + (int)$r['tax']) * 10;
        $D[$no]['lines'][] = ['name' => $r['pname'] ?: $r['description'], 'qty' => (float)$r['qty']];
    }
    $cmp($P, $D, 'purchases');
    return $R;
}

// جدا کردن فاکتور تلفیقی: فاکتور اول همان ردیف sales می‌ماند (با اقلام همان شماره در فایل)، بقیه فاکتور تازه با همان مشتری، کارشناس و انبار؛
// کالای هر ردیف فایل از میان اقلام همان فاکتور DENTIK پیدا می‌شود (نام یکسان، نام شامل دیگری، یا همان قیمت واحد)
function sarabi_split(PDO $pdo, array $f, array $S) {
    $FS = []; foreach ($S as $x) $FS[(int)$x['no']] = $x;
    $st = $pdo->prepare("SELECT * FROM sales WHERE id=? AND legacy=1"); $st->execute([(int)$f['sale']]); $sale = $st->fetch(); if (!$sale) return 0;
    $st = $pdo->prepare("SELECT * FROM sale_items WHERE sale_id=? ORDER BY id"); $st->execute([(int)$sale['id']]); $old = $st->fetchAll();
    $pick = function ($l) use (&$old) {
        $n = sarabi_norm($l['name']); $fee = intdiv((int)$l['fee'], 10); $best = null;
        foreach ($old as $i => $o) { $on = sarabi_norm($o['product_name']); if ($on === $n) { $best = $i; break; } }
        if ($best === null) foreach ($old as $i => $o) { $on = sarabi_norm($o['product_name']); if ($on && $n && (strpos($n, $on) !== false || strpos($on, $n) !== false)) { $best = $i; break; } }
        if ($best === null) foreach ($old as $i => $o) if ((int)$o['price'] === $fee) { $best = $i; break; }
        if ($best === null) return null;
        $o = $old[$best]; if ((float)$o['qty'] > (float)$l['qty']) $old[$best]['qty'] = (float)$o['qty'] - (float)$l['qty']; else array_splice($old, $best, 1);
        return $o;
    };
    $insItem = $pdo->prepare("INSERT INTO sale_items (sale_id, product_id, product_name, serial, price, qty, discount, tax, warranty_id) VALUES (?,?,?,?,?,?,?,?,?)");
    $paidLeft = $sale['legacy_paid'] === null ? null : (int)$sale['legacy_paid'];
    $n = 0; $lines = [];
    foreach ($f['nos'] as $k => $no) {
        $fl = $FS[$no] ?? null; if (!$fl) continue;
        [$y, $m, $d] = sarabi_ymd($fl['date']);
        $tot = 0; foreach ($fl['lines'] as $l) $tot += intdiv((int)round((float)$l['qty'] * (int)$l['fee'] - (int)$l['discount'] + (int)$l['tax']), 10);
        $paid = $paidLeft === null ? null : ($k === count($f['nos']) - 1 ? $paidLeft : min($paidLeft, $tot));
        if ($paidLeft !== null) $paidLeft -= $paid;
        $ref = sprintf('%04d', $no);
        if ($k === 0) { $sid = (int)$sale['id']; $pdo->prepare("UPDATE sales SET legacy_ref=?, year=?, month=?, day=?, legacy_paid=? WHERE id=?")->execute([$ref, $y, $m, $d, $paid, $sid]); }
        else {
            $pdo->prepare("INSERT INTO sales (customer_id, owner_user_id, year, month, day, product_reason, why_us_reason, discount_mode, tax_mode, note, warehouse_id, doc_type, legacy, legacy_ref, legacy_paid, stock_move)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,'invoice',1,?,?,?)")->execute([$sale['customer_id'], $sale['owner_user_id'], $y, $m, $d, $sale['product_reason'], $sale['why_us_reason'], $sale['discount_mode'], $sale['tax_mode'], $sale['note'], $sale['warehouse_id'], $ref, $paid, $sale['stock_move'] ?? 1]);
            $sid = (int)$pdo->lastInsertId();
        }
        $lines[$sid] = [];
        foreach ($fl['lines'] as $l) { $o = $pick($l); $lines[$sid][] = [$sid, $o ? $o['product_id'] : null, $o ? $o['product_name'] : $l['name'], $o ? $o['serial'] : null, intdiv((int)$l['fee'], 10), (float)$l['qty'], (int)$l['discount'] / 10, (int)$l['tax'] / 10, $o ? $o['warranty_id'] : null]; }
        $n++;
    }
    $pdo->prepare("DELETE FROM sale_items WHERE sale_id=?")->execute([(int)$sale['id']]);
    foreach ($lines as $L) foreach ($L as $row) $insItem->execute($row);
    return $n;
}
function sarabi_apply(PDO $pdo, array $in, $uid) {
    $want = array_flip(array_map('strval', $in['fixes'] ?? []));
    $C = sarabi_check($pdo, $in);
    $done = ['date' => 0, 'x1000' => 0, 'stock_rows' => 0, 'split' => 0, 'new_products' => 0, 'labels' => []];
    foreach ($C['fixes'] as $f) {
        if (!isset($want[$f['id']])) continue;
        if ($f['kind'] === 'date') {
            [$y, $m, $d] = sarabi_ymd($f['to']);
            $pdo->prepare("UPDATE fin_journals SET year=?, month=?, day=?, date_key=? WHERE id=? AND legacy=1 AND date_key=?")->execute([$y, $m, $d, $f['to'], $f['journal'], $f['from']]);
            $pdo->prepare("UPDATE fin_transactions SET year=?, month=?, day=?, date_key=? WHERE legacy=1 AND legacy_ref=? AND date_key=?")->execute([$y, $m, $d, $f['to'], $f['ref'], $f['from']]);
            $done['date']++;
        } elseif ($f['kind'] === 'saledate') {
            [$y, $m, $d] = sarabi_ymd($f['to']);
            $pdo->prepare("UPDATE sales SET year=?, month=?, day=? WHERE id=?")->execute([$y, $m, $d, $f['sale']]);
            $done['date']++;
        } elseif ($f['kind'] === 'split') {
            $done['split'] = ($done['split'] ?? 0) + sarabi_split($pdo, $f, $in['sales'] ?? []);
        } elseif ($f['kind'] === 'x1000') {
            $a = (int)$f['amount']; $r = intdiv($a, 1000);
            $pdo->prepare("UPDATE fin_journal_lines SET debit_rial=?, debit=? WHERE journal_id=? AND debit_rial=?")->execute([$r, intdiv($r, 10), $f['journal'], $a]);
            $pdo->prepare("UPDATE fin_journal_lines SET credit_rial=?, credit=? WHERE journal_id=? AND credit_rial=?")->execute([$r, intdiv($r, 10), $f['journal'], $a]);
            $pdo->prepare("UPDATE fin_transactions SET amount=? WHERE legacy=1 AND legacy_ref=? AND amount=?")->execute([intdiv($r, 10), $f['ref'], intdiv($a, 10)]);
            $done['x1000']++;
        }
        $done['labels'][] = $f['label'];
    }
    // موجودی اول دورهٔ ۱۴۰۵: ردیف‌ها را مرورگر با موتور موجودی خود نرم‌افزار و از وضعیت فعلی (با ردیف‌های قبلی همین ابزار) حساب کرده است؛
    // پس اجرای دوباره فقط اختلاف باقی‌مانده را ثبت می‌کند (مثلاً اول فقط بها، بعد تعداد)
    $stock = $in['stock'] ?? [];
    // کالای فایل اول دوره که در DENTIK نیست: کالای انباری تازه ساخته می‌شود و موجودی اول دوره‌اش ثبت می‌شود
    foreach (($in['newProducts'] ?? []) as $np) {
        $name = trim((string)($np['name'] ?? '')); if ($name === '' || empty($in['applyStock'])) continue;
        $ex = $pdo->prepare("SELECT id FROM products WHERE name=?"); $ex->execute([$name]); $pid = (int)$ex->fetchColumn();
        if (!$pid) { $pdo->prepare("INSERT INTO products (name, category, price, is_stock) VALUES (?,?,0,1)")->execute([$name, (string)($np['category'] ?? '')]); $pid = (int)$pdo->lastInsertId(); $done['new_products'] = ($done['new_products'] ?? 0) + 1; }
        if ((float)($np['qty'] ?? 0)) $stock[] = ['productId' => $pid, 'close' => [], 'openQty' => (float)$np['qty'], 'openCost' => (int)($np['cost'] ?? 0), 'wh' => $np['wh'] ?? null];
    }
    if ($stock && !empty($in['applyStock'])) {
        $ins = $pdo->prepare("INSERT INTO fin_stock_adjust (kind, product_id, year, month, day, date_key, qty, unit_cost, note, created_by, warehouse_id, legacy, legacy_ref) VALUES ('opening',?,?,?,?,?,?,?,?,?,?,0,'S1405')");
        $okP = $pdo->prepare("SELECT COUNT(*) FROM products WHERE id=?");
        foreach ($stock as $s) {
            $pid = (int)$s['productId']; $okP->execute([$pid]); if (!$okP->fetchColumn()) continue;
            foreach (($s['close'] ?? []) as $c) {
                if (!(float)$c['qty']) continue;
                [$y, $m, $d] = sarabi_ymd(14041229);
                $ins->execute([$pid, $y, $m, $d, 14041229, -(float)$c['qty'], max(0, (int)$s['closeCost']), 'بستن موجودی پایان ۱۴۰۴ — جای آن موجودی اول دورهٔ تطبیق‌شدهٔ مدیر مالی ثبت شد', $uid, $c['wh'] ? (int)$c['wh'] : null]);
                $done['stock_rows']++;
            }
            if ((float)$s['openQty']) {
                [$y, $m, $d] = sarabi_ymd(14050101);
                $ins->execute([$pid, $y, $m, $d, 14050101, (float)$s['openQty'], max(0, (int)$s['openCost']), 'موجودی اول دورهٔ ۱۴۰۵ — تطبیق‌شده توسط مدیر مالی', $uid, $s['wh'] ? (int)$s['wh'] : null]);
                $done['stock_rows']++;
            }
        }
    }
    return $done;
}

switch ($action) {
    case 'sarabi_check': {
        require_role('admin');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        @set_time_limit(300); @ini_set('memory_limit', '512M');
        $R = sarabi_check($pdo, input());
        $R['stock_done'] = (int)$pdo->query("SELECT COUNT(*) FROM fin_stock_adjust WHERE legacy_ref='S1405'")->fetchColumn();
        reply($R);
    }
    case 'sarabi_apply': {
        require_role('admin');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $uid = (int)$_SESSION['user_id'];
        @set_time_limit(600); ignore_user_abort(true); @ini_set('memory_limit', '512M');
        require_once dirname(__DIR__) . '/database/lib.php';
        try { $b = dk_backup($pdo, 'presarabi1405'); $backup = $b['file'] ?? basename($b['path'] ?? ''); } catch (Throwable $e) { fail('بکاپ گرفته نشد؛ چیزی تغییر نکرد: ' . $e->getMessage(), 500); }
        $pdo->beginTransaction();
        try { $R = sarabi_apply($pdo, input(), $uid); }
        catch (Throwable $e) { $pdo->rollBack(); fail('اصلاح انجام نشد و چیزی ذخیره نشد: ' . $e->getMessage(), 500); }
        $pdo->commit();
        $R['backup'] = $backup;
        reply($R);
    }
}
