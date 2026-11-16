<?php
// سند حسابداریِ تکراریِ دریافت/پرداخت‌های منتقل‌شده (0147):
// بعضی دریافت‌های نرم‌افزار قبلی (مثلاً ۲۵۹۶ و ۲۶۱۶ علیرضا ابراهیمی) دو بار سند حسابداری دارند، در حالی که فقط یک دریافت واقعی هست؛ گردش اشخاص هر دو را نشان می‌دهد.
// برای هر دریافت/پرداخت قدیمی (شخص + روز + نوع + مبلغ) اگر تعداد سندهای حسابداریِ دوردیفیِ قدیمی (خزانه ↔ همان شخص، همان مبلغ و روز) بیشتر از تعداد خودِ دریافت‌ها باشد،
// سندهای اضافه حذف می‌شوند؛ سندی که شمارهٔ قدیمی‌اش با یکی از همان دریافت‌ها یکی است می‌ماند. جایی که دریافتی برای آن مبلغ نیست، یا سند دوردیفی نیست، دست نمی‌خورد.
// دوباره‌اجرا بی‌خطر است. اول 0146 اجرا شده باشد.
return function (PDO $pdo) {
    $has = function ($sql) use ($pdo) { try { return (bool)$pdo->query($sql)->fetch(); } catch (PDOException $e) { return false; } };
    if (!$has("SHOW COLUMNS FROM fin_transactions LIKE 'legacy_ref'") || !$has("SHOW TABLES LIKE 'fin_journals'")) { echo 'nothing to do'; return; }
    $txns = $pdo->query("SELECT kind, person_id, date_key, amount, legacy_ref FROM fin_transactions WHERE legacy=1 AND kind IN ('receipt','payment') AND person_id IS NOT NULL AND amount>0")->fetchAll();
    $T = [];   // key => ['n' => تعداد, 'refs' => [...]]
    foreach ($txns as $t) { $k = $t['kind'] . '|' . (int)$t['person_id'] . '|' . (int)$t['date_key'] . '|' . (int)$t['amount']; $T[$k]['n'] = ($T[$k]['n'] ?? 0) + 1; $T[$k]['refs'][(string)$t['legacy_ref']] = 1; }
    if (!$T) { echo 'no legacy receipts'; return; }
    $js = $pdo->query("SELECT id, date_key, legacy_ref FROM fin_journals WHERE legacy=1 ORDER BY id")->fetchAll();
    $lines = $pdo->prepare("SELECT person_id, debit, credit FROM fin_journal_lines WHERE journal_id=? ORDER BY id");
    $J = [];
    foreach ($js as $j) {
        $lines->execute([(int)$j['id']]); $L = $lines->fetchAll(); if (count($L) !== 2) continue;
        $pl = null; $ol = null; foreach ($L as $l) { if ((int)$l['person_id']) { if ($pl) { $pl = null; break; } $pl = $l; } else $ol = $l; }
        if (!$pl || !$ol) continue;
        $d = (int)$pl['debit']; $c = (int)$pl['credit']; if (($d && $c) || !($d || $c)) continue;
        $kind = $c ? 'receipt' : 'payment'; $amt = $c ?: $d;
        if ((int)$ol['debit'] !== ($c ?: 0) && (int)$ol['credit'] !== ($d ?: 0)) continue;   // سمت دیگر باید همان مبلغ باشد
        $k = $kind . '|' . (int)$pl['person_id'] . '|' . (int)$j['date_key'] . '|' . $amt;
        if (isset($T[$k])) $J[$k][] = ['id' => (int)$j['id'], 'ref' => (string)$j['legacy_ref']];
    }
    $del = 0; $keys = 0; $dl = $pdo->prepare("DELETE FROM fin_journal_lines WHERE journal_id=?"); $dj = $pdo->prepare("DELETE FROM fin_journals WHERE id=?");
    foreach ($J as $k => $list) {
        $n = $T[$k]['n']; if (count($list) <= $n) continue;
        // اول سندهایی که شمارهٔ قدیمی‌شان با یکی از دریافت‌های همین کلید یکی است می‌مانند
        usort($list, fn($a, $b) => (isset($T[$k]['refs'][$b['ref']]) <=> isset($T[$k]['refs'][$a['ref']])) ?: ($a['id'] <=> $b['id']));
        $extra = array_slice($list, $n);
        foreach ($extra as $x) { $dl->execute([$x['id']]); $dj->execute([$x['id']]); $del++; }
        $keys++;
    }
    echo "duplicate legacy voucher journals removed: $del (in $keys receipts/payments)";
};
