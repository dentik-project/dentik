<?php
// سندهای دریافت/پرداخت چندطرفهٔ منتقل‌شده از نرم‌افزار قبلی (0133):
// نرم‌افزار قبلی یک سند را با چند شخص یک ردیف خزانه با «جمع کل» و بدون شخص می‌ساخت (مثلاً پرداخت ۳۰۸۷: ۲٫۸۲ میلیارد، با ۵۰۰ میلیون برای مرجان اکبری و بقیه برای دیگران).
// حالا هر شخص ردیف خزانهٔ خودش را دارد (همان شمارهٔ سند، همان حساب و تاریخ، با مبلغ و شخص خودش) تا کلیک روی پرداخت هر شخص، پرداخت خودش را باز کند.
// فقط وقتی جمع مبلغ ردیف‌های شخص‌دارِ سند (در سمت درست) دقیقاً برابر مبلغ ردیف خزانه باشد تقسیم می‌شود؛ وگرنه دست نمی‌خورد. ردیف جمع‌کل قدیمی فقط وقتی حذف می‌شود که تقسیم کامل شده باشد.
// همچنین توضیح داخل پرانتز نام معین‌های ۶۱۵۱ تا ۶۱۵۸ برداشته می‌شود.
return function (PDO $pdo) {
    $has = function ($sql) use ($pdo) { try { return (bool)$pdo->query($sql)->fetch(); } catch (PDOException $e) { return false; } };
    // ---- نام معین‌ها ----
    $renamed = 0;
    if ($has("SHOW TABLES LIKE 'fin_categories'")) {
        foreach ($pdo->query("SELECT id, name FROM fin_categories WHERE code BETWEEN '6151' AND '6158'")->fetchAll() as $c) {
            $n = trim(preg_replace('/\s*[\(（][^)）]*[\)）]\s*$/u', '', (string)$c['name']));
            if ($n !== '' && $n !== $c['name']) { $pdo->prepare("UPDATE fin_categories SET name=? WHERE id=?")->execute([$n, (int)$c['id']]); $renamed++; }
        }
    }
    // ---- سندهای چندطرفه ----
    $split = 0; $skipped = 0;
    if ($has("SHOW COLUMNS FROM fin_transactions LIKE 'legacy_ref'")) {
        $txns = $pdo->query("SELECT * FROM fin_transactions WHERE legacy=1 AND person_id IS NULL AND kind IN ('receipt','payment') AND legacy_ref IS NOT NULL AND legacy_ref<>''")->fetchAll();
        $js = $pdo->prepare("SELECT id FROM fin_journals WHERE legacy=1 AND legacy_ref=?");
        $ls = $pdo->prepare("SELECT person_id, SUM(debit) d, SUM(credit) c FROM fin_journal_lines WHERE journal_id=? AND person_id IS NOT NULL AND code IN ('1130','2110','2130','1170') GROUP BY person_id");
        $cols = array_keys($txns ? $txns[0] : []);
        foreach ($txns as $t) {
            $n = $pdo->prepare("SELECT COUNT(*) FROM fin_transactions WHERE legacy=1 AND legacy_ref=? AND account_id=? AND kind=?"); $n->execute([$t['legacy_ref'], $t['account_id'], $t['kind']]);
            if ((int)$n->fetchColumn() !== 1) { $skipped++; continue; }   // چند ردیف خزانهٔ هم‌حساب در یک سند: مبهم
            $js->execute([$t['legacy_ref']]); $jids = $js->fetchAll(PDO::FETCH_COLUMN); if (count($jids) !== 1) { $skipped++; continue; }
            $ls->execute([(int)$jids[0]]); $rows = $ls->fetchAll();
            $side = $t['kind'] === 'receipt' ? 'c' : 'd';   // دریافت: شخص بستانکار؛ پرداخت: شخص بدهکار
            $parts = []; $sum = 0;
            foreach ($rows as $r) { $v = (int)$r[$side] - (int)$r[$side === 'c' ? 'd' : 'c']; if ($v > 0) { $parts[] = [(int)$r['person_id'], $v]; $sum += $v; } }
            if (count($parts) < 2 || $sum !== (int)$t['amount']) { $skipped++; continue; }
            $ins = $pdo->prepare("INSERT INTO fin_transactions (doc_no, kind, year, month, day, date_key, amount, account_id, to_account_id, person_id, category_id, method, status, note, created_by, legacy, legacy_ref, unit_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)");
            foreach ($parts as [$pid, $amt])
                $ins->execute([$t['doc_no'], $t['kind'], $t['year'], $t['month'], $t['day'], $t['date_key'], $amt, $t['account_id'], $t['to_account_id'], $pid, $t['category_id'], $t['method'], $t['status'], $t['note'], $t['created_by'], $t['legacy_ref'], $t['unit_id']]);
            $pdo->prepare("DELETE FROM fin_transactions WHERE id=?")->execute([(int)$t['id']]);
            $split++;
        }
    }
    echo "category names cleaned: $renamed; multi-party vouchers split: $split; left as is: $skipped";
};
