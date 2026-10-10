<?php
// Dentik API — ورود اطلاعات نرم‌افزار قبلی (migration 0020). فقط مدیر سیستم.
// The data file (database/import/*.json, made by tools/legacy_convert.py from the old software's Excel export) is read and written
// in ONE transaction: «check» runs everything and rolls back (nothing is saved) and returns the report; «apply» first takes a backup.
// Persons / products / treasury accounts that already exist in DENTIK are matched (mobile, name, code) and only get their empty fields
// filled; a DENTIK sale that is the same invoice as an old one (same person, same amount, date within 15 days) is marked legacy
// instead of being imported twice. Nothing existing is deleted or overwritten. Included by api.php; reply() and fail() end the request.

function legacy_file() {
    $f = glob(dirname(__DIR__) . '/database/import/*.json') ?: [];
    sort($f);
    return $f ? end($f) : null;
}
function legacy_norm_name($s) {
    $s = str_replace(['ي', 'ك', 'ة', "\u{200C}", "\u{200F}", "\u{200E}", '‌'], ['ی', 'ک', 'ه', ' ', '', '', ' '], (string)$s);
    return trim(preg_replace('/\s+/u', ' ', $s));
}
function legacy_norm_product($s) { return mb_strtoupper(preg_replace('/[\s\-_.]+/u', '', legacy_norm_name($s))); }
function legacy_norm_phone($s) {
    $d = preg_replace('/\D/', '', fa2en((string)$s));
    return strlen($d) >= 10 ? substr($d, -10) : '';
}
function legacy_ymd($dt) { return [$dt['y'], $dt['m'], $dt['d'], (int)$dt['key']]; }

function legacy_run($pdo, $D, $uid) {
    $R = ['matched' => [], 'created' => [], 'warnings' => $D['warnings'] ?? [], 'possible_duplicates' => []];
    $cnt = function ($k, $sec) use (&$R) { $R[$sec][$k] = ($R[$sec][$k] ?? 0) + 1; };
    $q = function ($sql, $a = []) use ($pdo) { $st = $pdo->prepare($sql); $st->execute($a); return $st; };
    $cut = 0;
    foreach (['journals', 'sales', 'purchases'] as $k) foreach ($D[$k] as $x) $cut = max($cut, (int)$x['date']['key']);

    // ---- warehouse: the existing one of the same name, else the first active one, else a new one ----
    $whName = 'انبار محصول';
    $wh = $q("SELECT id FROM warehouses WHERE name=? ORDER BY id LIMIT 1", [$whName])->fetchColumn()
        ?: $q("SELECT id FROM warehouses WHERE active=1 ORDER BY sort_order, id LIMIT 1")->fetchColumn();
    if (!$wh) { $q("INSERT INTO warehouses (name) VALUES (?)", [$whName]); $wh = $pdo->lastInsertId(); $cnt('warehouses', 'created'); }
    $wh = (int)$wh;

    // ---- chart of accounts: each old account as a معین with its own name; a code already used by another name moves to the next free one ----
    $code = [];   // converter code -> code used here
    $catByCode = [];
    foreach ($q("SELECT id, code, name FROM fin_categories")->fetchAll() as $c) if ($c['code'] !== null && $c['code'] !== '') $catByCode[$c['code']] = $c;
    $used = array_fill_keys(array_keys($catByCode), true);
    foreach (['1110', '1130', '1150', '1160', '1170', '2110', '2130', '2310', '3100', '4110', '4900', '5110', '5120', '5130', '5140', '6110', '6111', '6112'] as $s) $used[$s] = true;
    foreach ($D['accounts'] as $a) {
        $c = $a['code'];
        if (isset($catByCode[$c]) && legacy_norm_name($catByCode[$c]['name']) === legacy_norm_name($a['name'])) { $code[$a['code']] = $c; $cnt('accounts', 'matched'); continue; }
        while (isset($used[$c])) $c = (string)((int)$c + 1);
        $q("INSERT INTO fin_categories (name, type, code, sort_order, active) VALUES (?,?,?,?,1)", [$a['name'], $a['type'], $c, (int)$c]);
        $catByCode[$c] = ['id' => $pdo->lastInsertId(), 'code' => $c, 'name' => $a['name']]; $used[$c] = true;
        $code[$a['code']] = $c; $cnt('accounts', 'created');
    }
    $acc = fn($c) => $code[$c] ?? $c;
    $catId = fn($c) => isset($catByCode[$acc($c)]) ? (int)$catByCode[$acc($c)]['id'] : null;

    // ---- treasury accounts ----
    $fa = []; $faName = [];
    foreach ($D['fin_accounts'] as $a) {
        $id = $q("SELECT id FROM fin_accounts WHERE legacy_code=? LIMIT 1", [$a['code']])->fetchColumn();
        if (!$id) $id = $q("SELECT id FROM fin_accounts WHERE TRIM(name)=? AND legacy_code IS NULL ORDER BY id LIMIT 1", [trim($a['name'])])->fetchColumn();
        if ($id) { $q("UPDATE fin_accounts SET legacy_code=? WHERE id=?", [$a['code'], $id]); $cnt('fin_accounts', 'matched'); }
        else {
            $no = trim(implode(' · ', array_filter([$a['account_no'], $a['sheba'], $a['card']])));
            $q("INSERT INTO fin_accounts (name, kind, account_no, opening_balance, active, legacy_code) VALUES (?,?,?,0,1,?)", [$a['name'], $a['kind'], mb_substr($no, 0, 60), $a['code']]);
            $id = $pdo->lastInsertId(); $cnt('fin_accounts', 'created');
        }
        $fa[$a['code']] = (int)$id;
        $faName[$a['code']] = $q("SELECT name FROM fin_accounts WHERE id=?", [$id])->fetchColumn();
    }

    // ---- persons: mobile (last 10 digits), else the same full name when it is unique on both sides ----
    $byPhone = []; $byName = [];
    foreach ($q("SELECT id, name, phone FROM customers WHERE legacy_code IS NULL ORDER BY id")->fetchAll() as $c) {
        $p = legacy_norm_phone($c['phone']); if ($p !== '' && !isset($byPhone[$p])) $byPhone[$p] = (int)$c['id'];
        $byName[legacy_norm_name($c['name'])][] = (int)$c['id'];
    }
    $oldNames = array_count_values(array_map(fn($p) => legacy_norm_name($p['name']), $D['persons']));
    $person = []; $pname = []; $taken = [];
    foreach ($D['persons'] as $p) {
        $id = $q("SELECT id FROM customers WHERE legacy_code=? LIMIT 1", [$p['code']])->fetchColumn();
        $how = 'code';
        if (!$id) { $ph = legacy_norm_phone($p['phone']); if ($ph !== '' && isset($byPhone[$ph]) && !isset($taken[$byPhone[$ph]])) { $id = $byPhone[$ph]; $how = 'mobile'; } }
        if (!$id) { $n = legacy_norm_name($p['name']); $c = $byName[$n] ?? [];
            if (count($c) === 1 && ($oldNames[$n] ?? 0) === 1 && mb_strpos($n, ' ') !== false && !isset($taken[$c[0]])) { $id = $c[0]; $how = 'name'; } }
        if ($id) {
            $taken[$id] = true;
            $q("UPDATE customers SET legacy_code=?, city=IF(COALESCE(city,'')='', ?, city), address=IF(COALESCE(address,'')='', ?, address),
                national_id=IF(COALESCE(national_id,'')='', ?, national_id), phone=IF(COALESCE(phone,'')='', ?, phone),
                person_type=IF(person_type IS NULL AND ? IS NOT NULL, ?, person_type) WHERE id=?",
                [$p['code'], $p['city'], $p['address'], mb_substr($p['national_id'], 0, 20), mb_substr($p['phone'], 0, 30), $p['type'], $p['type'], $id]);
            $cnt('persons_by_' . $how, 'matched');
        } else {
            $q("INSERT INTO customers (name, phone, city, address, national_id, note, person_type, legacy_code) VALUES (?,?,?,?,?,?,?,?)",
                [mb_substr($p['name'], 0, 150), mb_substr($p['phone'], 0, 30), mb_substr($p['city'], 0, 100), $p['address'], mb_substr($p['national_id'], 0, 20), $p['note'] !== '' ? $p['note'] : null, $p['type'], $p['code']]);
            $id = $pdo->lastInsertId(); $cnt('persons', 'created');
        }
        $person[$p['code']] = (int)$id;
    }
    $names = $q("SELECT id, name FROM customers WHERE legacy_code IS NOT NULL")->fetchAll(PDO::FETCH_KEY_PAIR);
    foreach ($person as $c => $id) $pname[$c] = $names[$id] ?? '';

    // ---- products ----
    $cats = $q("SELECT name, code FROM product_categories")->fetchAll(PDO::FETCH_KEY_PAIR);
    $prodByName = [];
    foreach ($q("SELECT id, name FROM products WHERE legacy_code IS NULL ORDER BY id")->fetchAll() as $r) { $n = legacy_norm_product($r['name']); if (!isset($prodByName[$n])) $prodByName[$n] = (int)$r['id']; }
    $prod = []; $prodName = []; $prodTaken = []; $oldProd = [];
    foreach ($D['products'] as $p) $oldProd[legacy_norm_product($p['name'])] = true;
    foreach ($D['products'] as $p) {
        $id = $q("SELECT id FROM products WHERE legacy_code=? LIMIT 1", [$p['code']])->fetchColumn();
        if (!$id) { $n = legacy_norm_product($p['name']); if (isset($prodByName[$n]) && !isset($prodTaken[$prodByName[$n]])) $id = $prodByName[$n]; }
        // «B-COSWHEEL-T26» in the old software = «COSWHEEL T26» in DENTIK (when the old list has no unprefixed one)
        if (!$id && preg_match('/^[BS]-(.+)$/u', $p['name'], $mm)) { $n = legacy_norm_product($mm[1]);
            if (!isset($oldProd[$n]) && isset($prodByName[$n]) && !isset($prodTaken[$prodByName[$n]])) $id = $prodByName[$n]; }
        if ($id) {
            $prodTaken[$id] = true;
            $q("UPDATE products SET legacy_code=?, min_stock=COALESCE(min_stock, ?), lead_days=COALESCE(lead_days, ?), min_order=COALESCE(min_order, ?) WHERE id=?",
                [$p['code'], $p['min_stock'], $p['lead_days'], $p['min_order'], $id]);
            $cnt('products', 'matched');
        } else {
            $cat = $p['category'];
            if ($p['is_stock'] && !isset($cats[$cat])) {
                $next = (int)$q("SELECT COALESCE(MAX(CAST(code AS UNSIGNED)),0)+1 FROM product_categories WHERE code REGEXP '^[0-9]+$'")->fetchColumn();
                $q("INSERT INTO product_categories (name, code) VALUES (?,?)", [$cat, (string)$next]); $cats[$cat] = (string)$next; $cnt('product_categories', 'created');
            }
            $pc = product_next_code($pdo, $cat, $p['is_stock']);
            $q("INSERT INTO products (category, code, name, price, is_stock, warehouse_ids, min_stock, lead_days, min_order, legacy_code) VALUES (?,?,?,?,?,?,?,?,?,?)",
                [$cat, $pc !== '' ? $pc : null, mb_substr($p['name'], 0, 200), (int)$p['price'], $p['is_stock'] ? 1 : 0, $p['is_stock'] ? (string)$wh : null, $p['min_stock'], $p['lead_days'], $p['min_order'], $p['code']]);
            $id = $pdo->lastInsertId(); $cnt('products', 'created');
        }
        $prod[$p['code']] = (int)$id;
    }
    $prodName = $q("SELECT id, name FROM products WHERE legacy_code IS NOT NULL")->fetchAll(PDO::FETCH_KEY_PAIR);

    // ---- sellers: a DENTIK user whose name starts with the old seller's first name (only when exactly one) ----
    $users = $q("SELECT id, full_name FROM users")->fetchAll();
    $seller = function ($n) use ($users) {
        $n = legacy_norm_name($n); if ($n === '') return null;
        $m = array_values(array_filter($users, fn($u) => mb_strpos(legacy_norm_name($u['full_name']) . ' ', $n . ' ') === 0));
        return count($m) === 1 ? (int)$m[0]['id'] : null;
    };

    // ---- sales ----
    $dk = [];   // DENTIK sales (not legacy) up to the last old date, with their totals, for matching
    $rows = $q("SELECT s.id, s.customer_id, s.year, s.month, s.day, s.discount_mode, s.tax_mode FROM sales s WHERE s.legacy=0 AND s.doc_type<>'proforma'")->fetchAll();
    foreach ($rows as $s) {
        $k = fin_date_key($s['year'], $s['month'], $s['day']); if ($k > $cut) continue;
        $tot = 0;
        foreach ($q("SELECT price, qty, discount, tax FROM sale_items WHERE sale_id=?", [$s['id']])->fetchAll() as $it) {
            $base = round($it['price'] * abs($it['qty'])); $dv = abs($it['discount']); $tv = abs($it['tax']);
            $disc = !in_array($s['discount_mode'], ['amount', 'percent'], true) ? 0 : min($base, round($s['discount_mode'] === 'percent' ? $base * min($dv, 100) / 100 : $dv));
            $tax = !in_array($s['tax_mode'], ['amount', 'percent'], true) ? 0 : round($s['tax_mode'] === 'percent' ? ($base - $disc) * $tv / 100 : $tv);
            $tot += ($it['qty'] < 0 ? -1 : 1) * ($base - $disc + $tax);
        }
        $dk[] = ['id' => (int)$s['id'], 'cid' => (int)$s['customer_id'], 'key' => $k, 'total' => $tot, 'used' => false];
    }
    $days = fn($a, $b) => abs((intdiv($a, 10000) * 365 + (intdiv($a, 100) % 100) * 30.5 + $a % 100) - (intdiv($b, 10000) * 365 + (intdiv($b, 100) % 100) * 30.5 + $b % 100));
    // one DENTIK sale entered for two old invoices (same person, same day, amounts add up)
    $pair = [];
    $bySameDay = [];
    foreach ($D['sales'] as $s) $bySameDay[$s['person'] . '|' . $s['date']['key']][] = $s;
    foreach ($bySameDay as $L) {
        if (count($L) < 2) continue;
        for ($a = 0; $a < count($L); $a++) for ($b = $a + 1; $b < count($L); $b++) {
            $tot = intdiv($L[$a]['total_rial'] + $L[$b]['total_rial'] + 5, 10); $cid = $person[$L[$a]['person']]; $k = (int)$L[$a]['date']['key'];
            foreach ($dk as $i => $x) if (!$x['used'] && $x['cid'] === $cid && abs($x['total'] - $tot) <= 1 && $days($x['key'], $k) <= 15 && !in_array($i, array_merge(...array_values($pair ?: [[]])), true)) {
                $pair[$L[$a]['code']] = [$i]; $pair[$L[$b]['code']] = [$i]; break;
            }
        }
    }
    $insSale = $pdo->prepare("INSERT INTO sales (customer_id, owner_user_id, year, month, day, discount_mode, tax_mode, note, invoice_no, warehouse_id, doc_type, legacy, legacy_ref, legacy_paid) VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?,?)");
    $insItem = $pdo->prepare("INSERT INTO sale_items (sale_id, product_id, product_name, serial, price, qty, discount, tax) VALUES (?,?,?,?,?,?,?,?)");
    foreach ($D['sales'] as $s) {
        $cid = $person[$s['person']]; $tot = intdiv($s['total_rial'] + 5, 10); $k = (int)$s['date']['key'];
        $hit = null;
        foreach ($dk as $i => $x) if (!$x['used'] && $x['cid'] === $cid && abs($x['total'] - $tot) <= 1 && $days($x['key'], $k) <= 15) { $hit = $i; break; }
        if ($hit === null) foreach ($pair[$s['code']] ?? [] as $i) { $hit = $i; break; }
        if ($hit !== null) {
            $prev = $dk[$hit]['used'] ? $q("SELECT legacy_ref, legacy_paid FROM sales WHERE id=?", [$dk[$hit]['id']])->fetch() : null;
            $dk[$hit]['used'] = true;
            $q("UPDATE sales SET legacy=1, legacy_ref=?, legacy_paid=? WHERE id=?", [$prev ? $prev['legacy_ref'] . '+' . $s['code'] : $s['code'], intdiv($s['paid_rial'] + 5, 10) + ($prev ? (int)$prev['legacy_paid'] : 0), $dk[$hit]['id']]);
            $cnt('sales_already_in_dentik', 'matched'); continue;
        }
        [$y, $m, $d] = legacy_ymd($s['date']);
        $own = $seller($s['seller']);
        $note = trim(implode(' · ', array_filter([$s['seller'] !== '' && !$own ? 'فروشنده: ' . $s['seller'] : '', $s['status'] !== '' ? 'وضعیت: ' . $s['status'] : '',
            $s['due'] && $s['due']['key'] !== $k ? 'سررسید: ' . $s['due']['y'] . '/' . (array_search($s['due']['m'], FIN_MONTHS) + 1) . '/' . $s['due']['d'] : ''])));
        $hasDisc = (bool)array_filter($s['lines'], fn($l) => $l['discount'] != 0); $hasTax = (bool)array_filter($s['lines'], fn($l) => $l['tax'] != 0);
        $ret = $s['doc_type'] === 'return';
        $insSale->execute([$cid, $own, $y, $m, $d, $hasDisc ? 'amount' : null, $hasTax ? 'amount' : null, $note !== '' ? $note : null, $s['no'], $wh, $ret ? 'return' : 'invoice', $s['code'], intdiv($s['paid_rial'] + 5, 10)]);
        $sid = $pdo->lastInsertId();
        foreach ($s['lines'] as $l) {
            $pid = $prod[$l['product']];
            $insItem->execute([$sid, $pid, mb_substr($prodName[$pid] ?? $l['name'], 0, 200), $l['desc'] !== '' ? mb_substr($l['desc'], 0, 255) : null, (int)$l['price'], $ret ? -abs($l['qty']) : $l['qty'], abs($l['discount']), abs($l['tax'])]);
        }
        $cnt('sales', 'created');
    }
    foreach ($dk as $x) if (!$x['used']) $R['possible_duplicates'][] = "فاکتور فروش DENTIK شمارهٔ ردیف {$x['id']} (" . $x['key'] . ") با هیچ فاکتوری از نرم‌افزار قبلی جور نشد؛ اگر همان فروش در نرم‌افزار قبلی هم ثبت شده، دو بار حساب می‌شود";

    // ---- purchases ----
    $shipCat = $catId($D['purchase_extra_account']);
    $insP = $pdo->prepare("INSERT INTO fin_purchases (doc_no, supplier_id, year, month, day, date_key, ref_no, note, created_by, warehouse_id, doc_type, legacy, legacy_ref, legacy_paid) VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?,?)");
    $insPI = $pdo->prepare("INSERT INTO fin_purchase_items (purchase_id, kind, product_id, category_id, description, qty, unit_cost, discount, tax) VALUES (?,?,?,?,?,?,?,?,?)");
    foreach ($D['purchases'] as $p) {
        [$y, $m, $d, $k] = legacy_ymd($p['date']); $ret = $p['doc_type'] === 'return'; $sg = $ret ? -1 : 1;
        $note = trim(implode(' · ', array_filter([$p['status'] !== '' ? 'وضعیت: ' . $p['status'] : '', $p['currency'] !== 'ریال' && $p['currency'] !== '' ? 'ارز: ' . $p['currency'] . ' ' . number_format((float)$p['currency_total']) : ''])));
        $insP->execute([(int)$p['no'], $person[$p['person']], $y, $m, $d, $k, $p['code'], $note !== '' ? $note : null, $uid, $wh, $ret ? 'return' : 'invoice', $p['code'], intdiv($p['paid_rial'] + 5, 10)]);
        $pid = $pdo->lastInsertId();
        foreach ($p['lines'] as $l) $insPI->execute([$pid, 'stock', $prod[$l['product']], null, $l['desc'] !== '' ? mb_substr($l['desc'], 0, 255) : null, $sg * abs($l['qty']), (int)$l['price'], $sg * (int)round(abs($l['discount'])), $sg * (int)round(abs($l['tax']))]);
        if ($p['extra_rial']) $insPI->execute([$pid, 'expense', null, $shipCat, 'هزینهٔ سرجمع فاکتور (حمل)', $sg, intdiv(abs($p['extra_rial']) + 5, 10), 0, 0]);
        $cnt('purchases', 'created');
    }

    // ---- vouchers (the accounting itself, line by line) ----
    $insJ = $pdo->prepare("INSERT INTO fin_journals (doc_no, year, month, day, date_key, description, created_by, legacy, legacy_ref, legacy_desc) VALUES (?,?,?,?,?,?,?,1,?,?)");
    $insL = $pdo->prepare("INSERT INTO fin_journal_lines (journal_id, code, name, person_id, debit, credit, note, debit_rial, credit_rial) VALUES (?,?,?,?,?,?,?,?,?)");
    foreach ($D['journals'] as $j) {
        [$y, $m, $d, $k] = legacy_ymd($j['date']);
        $desc = $j['desc'] !== '' ? $j['desc'] : 'سند حسابداری';
        $insJ->execute([$j['code'], $y, $m, $d, $k, mb_substr($desc, 0, 255), $uid, (string)$j['code'], mb_strlen($desc) > 255 ? $desc : null]);
        $jid = $pdo->lastInsertId();
        foreach ($j['lines'] as $l) {
            $sub = $l['fa'] ? $faName[$l['fa']] : ($l['person'] ? $pname[$l['person']] : '');
            $name = $l['acc_name'] . ($sub !== '' ? ' — ' . $sub : '');
            $note = trim(implode(' · ', array_filter([$l['product'] ? 'کالا: ' . $l['product'] : '', $l['detail'], $l['cur'] ? $l['cur'] . ' ' . $l['cur_amount'] : ''])));
            if ($l['product']) { $pn = $prodName[$prod[$l['product']] ?? 0] ?? ''; if ($pn !== '') $note = 'کالا: ' . $pn . ($l['cur'] ? ' · ' . $l['cur'] . ' ' . $l['cur_amount'] : ''); }
            $insL->execute([$jid, $acc($l['acc']), mb_substr($name, 0, 160), $l['person'] ? $person[$l['person']] : null, (int)$l['debit'], (int)$l['credit'], $note !== '' ? mb_substr($note, 0, 255) : null, $l['debit_rial'], $l['credit_rial']]);
        }
        $cnt('journals', 'created');
    }

    // ---- treasury movements (each cash line of a voucher; balances = the ledger's) ----
    $insT = $pdo->prepare("INSERT INTO fin_transactions (doc_no, kind, year, month, day, date_key, amount, account_id, to_account_id, person_id, category_id, method, status, note, created_by, legacy, legacy_ref) VALUES (?,?,?,?,?,?,?,?,?,?,?,'transfer','done',?,?,1,?)");
    foreach ($D['txns'] as $t) {
        [$y, $m, $d, $k] = legacy_ymd($t['date']);
        $insT->execute([$t['journal'], $t['kind'], $y, $m, $d, $k, (int)$t['amount'], $fa[$t['fa']], isset($t['to_fa']) ? $fa[$t['to_fa']] : null,
            !empty($t['person']) ? $person[$t['person']] : null, !empty($t['cat']) ? $catId($t['cat']) : null, mb_substr(trim($t['note'] . ' · سند ' . $t['journal'], ' ·'), 0, 1000), $uid, (string)$t['journal']]);
        $cnt('treasury_movements', 'created');
    }

    // ---- opening stock: each product's quantity on the export date = the old software's warehouse stock. Worked out here, from what
    //      is now in DENTIK up to that date (DENTIK may hold some of the same sales with other lines) ----
    [$ey, $em, $ed] = array_map('intval', explode('/', fa2en($D['export_date'])));
    $exportKey = $ey * 10000 + $em * 100 + $ed;
    $have = [];
    foreach ($q("SELECT fi.product_id, SUM(fi.qty) q FROM fin_purchase_items fi JOIN fin_purchases p ON p.id=fi.purchase_id WHERE fi.kind='stock' AND fi.product_id IS NOT NULL AND p.date_key<=? GROUP BY fi.product_id", [$exportKey])->fetchAll() as $r) $have[(int)$r['product_id']] = (float)$r['q'];
    foreach ($q("SELECT product_id, SUM(qty) q FROM fin_stock_adjust WHERE kind<>'transfer' AND date_key<=? GROUP BY product_id", [$exportKey])->fetchAll() as $r) $have[(int)$r['product_id']] = ($have[(int)$r['product_id']] ?? 0) + (float)$r['q'];
    foreach ($q("SELECT si.product_id, si.qty, s.year, s.month, s.day FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE s.doc_type<>'proforma' AND si.product_id IS NOT NULL")->fetchAll() as $r)
        if (fin_date_key($r['year'], $r['month'], $r['day']) <= $exportKey) $have[(int)$r['product_id']] = ($have[(int)$r['product_id']] ?? 0) - (float)$r['qty'];
    [$y, $m, $d, $k] = legacy_ymd($D['stock_date']);
    $insA = $pdo->prepare("INSERT INTO fin_stock_adjust (kind, product_id, year, month, day, date_key, qty, unit_cost, note, created_by, warehouse_id, legacy, legacy_ref) VALUES ('opening',?,?,?,?,?,?,?,?,?,?,1,'stock')");
    foreach ($D['products'] as $p) {
        if (!$p['is_stock']) continue;
        $pid = $prod[$p['code']]; $diff = round((float)$p['stock_wh'] - ($have[$pid] ?? 0), 2);
        if (abs($diff) < 0.001) continue;
        $insA->execute([$pid, $y, $m, $d, $k, $diff, (int)$p['open_cost'], 'موجودی اول دوره — تا موجودی انبار نرم‌افزار قبلی در ' . $D['export_date'], $uid, $wh]);
        $cnt('stock_opening', 'created');
    }

    // ---- DENTIK documents of the same period that may be in the old software too (not touched; listed for checking) ----
    foreach ([['fin_transactions', 'دریافت/پرداخت'], ['fin_purchases', 'خرید'], ['fin_journals', 'سند دستی'], ['fin_stock_adjust', 'سند انبار']] as [$t, $l]) {
        $n = (int)$q("SELECT COUNT(*) FROM $t WHERE legacy=0 AND date_key<=?", [$cut])->fetchColumn();
        if ($n) $R['possible_duplicates'][] = "$n $l ثبت‌شده در DENTIK تا تاریخ آخرین سند نرم‌افزار قبلی ($cut) هست؛ اگر همان‌ها در نرم‌افزار قبلی هم ثبت شده‌اند، دو بار حساب می‌شوند";
    }
    $R['source'] = $D['report']; $R['last_date'] = $cut;
    return $R;
}

switch ($action) {
    case 'legacy_import_status': {
        require_role('admin');
        $f = legacy_file(); $done = 0;
        try { $done = (int)$pdo->query("SELECT COUNT(*) FROM fin_journals WHERE legacy=1")->fetchColumn(); } catch (PDOException $e) { reply(['ready' => false, 'file' => $f ? basename($f) : null]); }
        reply(['ready' => true, 'file' => $f ? basename($f) : null, 'imported' => $done]);
    }
    case 'legacy_import': {
        require_role('admin');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $apply = ($in['mode'] ?? '') === 'apply';
        $f = legacy_file(); if (!$f) fail('فایل اطلاعات نرم‌افزار قبلی در database/import نیست');
        try { if ((int)$pdo->query("SELECT COUNT(*) FROM fin_journals WHERE legacy=1")->fetchColumn()) fail('اطلاعات نرم‌افزار قبلی قبلاً وارد شده است'); }
        catch (PDOException $e) { fail('اول به‌روزرسانی 0020 را اجرا کنید'); }
        $D = json_decode(file_get_contents($f), true); if (!$D || empty($D['journals'])) fail('فایل اطلاعات خوانا نیست');
        $uid = (int)$_SESSION['user_id'];
        session_write_close(); @set_time_limit(900); ignore_user_abort(true);
        require_once dirname(__DIR__) . '/database/lib.php';
        $backup = null;
        if ($apply) { try { $b = dk_backup($pdo, 'prelegacy'); $backup = $b['file'] ?? basename($b['path'] ?? ''); } catch (Throwable $e) { fail('بکاپ گرفته نشد؛ چیزی وارد نشد: ' . $e->getMessage(), 500); } }
        $pdo->beginTransaction();
        try { $R = legacy_run($pdo, $D, $uid); }
        catch (Throwable $e) { $pdo->rollBack(); fail('ورود انجام نشد و چیزی ذخیره نشد: ' . $e->getMessage(), 500); }
        if ($apply) { $pdo->commit(); @unlink($f); } else $pdo->rollBack();
        $R['applied'] = $apply; $R['backup'] = $backup;
        reply($R);
    }
}
