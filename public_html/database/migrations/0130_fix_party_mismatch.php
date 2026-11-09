<?php
// طرف حساب فاکتورهایی که بعد از ثبت عوض شده بود (مثلاً «مهدی قوامی» ← «مهدی مرادی») در دفتر قدیمی می‌ماند (0130):
//  - فاکتور فروش/خرید منتقل‌شده از نرم‌افزار قبلی: حسابداری‌اش یک سند دستیِ legacy است که شمارهٔ فاکتور در شرحش آمده؛
//    ردیف دریافتنی (۱۱۳۰) یا پرداختنی (۲۱۱۰) آن سند به شخصِ فعلیِ فاکتور منتقل می‌شود (فقط وقتی سند دقیقاً یک ردیف شخص‌دار آن حساب دارد).
//  - دریافت/پرداختی که به یک فاکتور وصل است ولی شخصش با شخص فاکتور فرق دارد، به شخص فاکتور برمی‌گردد.
// از این به بعد، با تغییر شخص فاکتور همین‌ها خودکار عوض می‌شوند (api/core.php: doc_move_party). فهرست تغییرها در پیام نتیجه می‌آید؛ بکاپ قبل از اجرا گرفته شده است.
return function (PDO $pdo) {
    $fa = fn($s) => strtr((string)$s, ['۰'=>'0','۱'=>'1','۲'=>'2','۳'=>'3','۴'=>'4','۵'=>'5','۶'=>'6','۷'=>'7','۸'=>'8','۹'=>'9','٠'=>'0','١'=>'1','٢'=>'2','٣'=>'3','٤'=>'4','٥'=>'5','٦'=>'6','٧'=>'7','٨'=>'8','٩'=>'9']);
    $has = function ($sql) use ($pdo) { try { return (bool)$pdo->query($sql)->fetch(); } catch (PDOException $e) { return false; } };
    if (!$has("SHOW TABLES LIKE 'fin_journals'")) { echo 'no journals'; return; }
    $log = []; $nJ = 0; $nT = 0;
    $name = function ($id) use ($pdo) { $st = $pdo->prepare("SELECT name FROM customers WHERE id=?"); $st->execute([(int)$id]); return (string)$st->fetchColumn(); };

    foreach ([['sale', 'sales', 'customer_id', '1130', 'فروش'], ['purchase', 'fin_purchases', 'supplier_id', '2110', 'خرید']] as [$kind, $tbl, $pcol, $code, $word]) {
        if (!$has("SHOW COLUMNS FROM $tbl LIKE 'legacy_ref'")) continue;
        $docs = $pdo->query("SELECT id, $pcol AS pid, legacy_ref FROM $tbl WHERE legacy=1 AND legacy_ref IS NOT NULL AND legacy_ref<>'' AND $pcol IS NOT NULL")->fetchAll();
        $byNo = []; foreach ($docs as $d) { $no = preg_replace('/^D/', '', (string)$d['legacy_ref']); if ($no !== '') $byNo[$no][] = $d; }
        if (!$byNo) continue;
        $js = $pdo->query("SELECT j.id, COALESCE(NULLIF(j.legacy_desc,''), j.description) AS d FROM fin_journals j WHERE j.legacy=1 AND (j.description LIKE '%فاکتور%' OR j.legacy_desc LIKE '%فاکتور%')")->fetchAll();
        $lines = $pdo->prepare("SELECT id, person_id FROM fin_journal_lines WHERE journal_id=? AND code=? AND person_id IS NOT NULL");
        $up = $pdo->prepare("UPDATE fin_journal_lines SET person_id=? WHERE id=?");
        foreach ($js as $j) {
            $desc = $fa($j['d']);
            if (!(preg_match('/فاکتور\s*' . $word . '\s*#?\s*(?:شماره)?\s*([A-Za-z]?[\d-]+)/u', $desc, $m) || preg_match('/فاکتور\s*شماره\s*([\d-]+)/u', $desc, $m))) continue;
            $cands = $byNo[$m[1]] ?? []; if (count($cands) !== 1) continue;   // شمارهٔ مبهم (چند فاکتور) دست نمی‌خورد
            $lines->execute([(int)$j['id'], $code]); $L = $lines->fetchAll(); if (count($L) !== 1) continue;
            $want = (int)$cands[0]['pid']; $have = (int)$L[0]['person_id'];
            if ($want && $have !== $want) { $up->execute([$want, (int)$L[0]['id']]); $nJ++; if (count($log) < 25) $log[] = "$word $m[1]: " . $name($have) . ' ← ' . $name($want); }
        }
    }
    if ($has("SHOW COLUMNS FROM fin_transactions LIKE 'sale_id'")) {
        $nT += (int)$pdo->exec("UPDATE fin_transactions t JOIN sales s ON s.id=t.sale_id SET t.person_id=s.customer_id WHERE t.sale_id IS NOT NULL AND s.customer_id IS NOT NULL AND (t.person_id IS NULL OR t.person_id<>s.customer_id)");
        $nT += (int)$pdo->exec("UPDATE fin_transactions t JOIN fin_purchases p ON p.id=t.purchase_id SET t.person_id=p.supplier_id WHERE t.purchase_id IS NOT NULL AND p.supplier_id IS NOT NULL AND (t.person_id IS NULL OR t.person_id<>p.supplier_id)");
    }
    echo "legacy journal party lines fixed: $nJ; linked receipts/payments fixed: $nT" . ($log ? ' — ' . implode(' | ', $log) : '');
};
