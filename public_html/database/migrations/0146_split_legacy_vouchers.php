<?php
// دریافت/پرداخت‌های منتقل‌شده از نرم‌افزار قبلی (0146):
// یک سند قدیمی با چند ردیف (چند چک، چند حساب یا چند شخص) باید برای هر ردیف یک سند دریافت/پرداخت جدا می‌شد؛ ردیف‌های خزانه ساخته شده بودند
// ولی همه یک شمارهٔ سند داشتند و سند حسابداری قدیمی (دفتر) هنوز همهٔ ردیف‌ها را با هم داشت، پس در گردش اشخاص هر سند «همهٔ ردیف‌ها» را نشان می‌داد.
// این مایگریشن برای هر گروهِ هم‌شماره: ردیف اول شمارهٔ قبلی را نگه می‌دارد، بقیه شمارهٔ تازهٔ یکتا می‌گیرند، و سند حسابداری قدیمی به همان تعداد
// سندِ دوردیفی (خزانه ↔ شخص) به مبلغ همان ردیف تقسیم می‌شود. اگر سند حسابداری با ردیف‌ها نخواند (مبلغ‌ها نامتوازن، ردیف اضافه، شخص خالی…) هیچ‌چیزِ آن گروه تغییر نمی‌کند و در پیام نتیجه می‌آید.
// دوباره‌اجرا بی‌خطر است (بعد از اجرا هر شماره یک ردیف دارد).
return function (PDO $pdo) {
    $has = function ($sql) use ($pdo) { try { return (bool)$pdo->query($sql)->fetch(); } catch (PDOException $e) { return false; } };
    if (!$has("SHOW COLUMNS FROM fin_transactions LIKE 'legacy_ref'") || !$has("SHOW TABLES LIKE 'fin_journals'")) { echo 'nothing to do'; return; }
    $maxNo = (int)$pdo->query("SELECT GREATEST(COALESCE(MAX(doc_no),0), COALESCE(MAX(CASE WHEN legacy_ref REGEXP '^[0-9]+$' THEN CAST(legacy_ref AS UNSIGNED) END),0)) FROM fin_transactions")->fetchColumn();
    $maxNo = max($maxNo, (int)$pdo->query("SELECT GREATEST(COALESCE(MAX(doc_no),0), COALESCE(MAX(CASE WHEN legacy_ref REGEXP '^[0-9]+$' THEN CAST(legacy_ref AS UNSIGNED) END),0)) FROM fin_journals")->fetchColumn());
    $next = $maxNo;
    $groups = $pdo->query("SELECT kind, legacy_ref, COUNT(*) c FROM fin_transactions WHERE legacy=1 AND kind IN ('receipt','payment') AND legacy_ref IS NOT NULL AND legacy_ref<>'' GROUP BY kind, legacy_ref HAVING c>1")->fetchAll();
    $txSel = $pdo->prepare("SELECT * FROM fin_transactions WHERE legacy=1 AND kind=? AND legacy_ref=? ORDER BY id");
    $jSel = $pdo->prepare("SELECT * FROM fin_journals WHERE legacy=1 AND legacy_ref=? ORDER BY id");
    $lSel = $pdo->prepare("SELECT * FROM fin_journal_lines WHERE journal_id=? ORDER BY id");
    $lDel = $pdo->prepare("DELETE FROM fin_journal_lines WHERE journal_id=?");
    $lIns = $pdo->prepare("INSERT INTO fin_journal_lines (journal_id, code, name, person_id, unit_id, debit, credit, note) VALUES (?,?,?,?,?,?,?,?)");
    $jCols = ['doc_no', 'year', 'month', 'day', 'date_key', 'description', 'created_by', 'legacy', 'legacy_ref', 'legacy_desc', 'locked_at', 'locked_by', 'owner_user_id', 'acct_ok_at', 'kind'];
    $jIns = $pdo->prepare("INSERT INTO fin_journals (" . implode(',', $jCols) . ") VALUES (" . implode(',', array_fill(0, count($jCols), '?')) . ")");
    $done = 0; $docsMade = 0; $skip = [];
    foreach ($groups as $g) {
        $kind = $g['kind']; $ref = (string)$g['legacy_ref'];
        $txSel->execute([$kind, $ref]); $T = $txSel->fetchAll();
        $jSel->execute([$ref]); $J = $jSel->fetchAll();
        $why = null; $plan = [];
        if (!$J) $why = 'سند حسابداری قدیمی پیدا نشد';
        foreach ($T as $t) if (!$why && (!(int)$t['person_id'] || (int)$t['amount'] <= 0)) $why = 'ردیفی بدون شخص یا مبلغ';
        if (!$why) {
            $lSel->execute([(int)$J[0]['id']]); $L = $lSel->fetchAll();
            $tre = []; $per = []; $sumT = 0; $sumP = 0;
            foreach ($L as $l) {
                $net = (int)$l['debit'] - (int)$l['credit'];
                $treasury = $kind === 'receipt' ? $net > 0 : $net < 0;   // دریافت: خزانه بدهکار، شخص بستانکار؛ پرداخت: برعکس
                $a = abs($net); if (!$a) continue;
                if ($treasury) { $tre[] = ['l' => $l, 'a' => $a, 'used' => false]; $sumT += $a; }
                else { if (!(int)$l['person_id']) { $why = 'ردیف غیرشخص در سمت شخص'; break; } $per[] = ['l' => $l, 'a' => $a]; $sumP += $a; }
            }
            $sumTx = 0; foreach ($T as $t) $sumTx += (int)$t['amount'];
            if (!$why && ($sumT !== $sumTx || $sumP !== $sumTx)) $why = "جمع ردیف‌ها (" . $sumTx . ") با سند حسابداری (" . $sumT . "/" . $sumP . ") نمی‌خواند";
            if (!$why) {
                $perSum = []; foreach ($per as $p) { $k = (int)$p['l']['person_id']; $perSum[$k] = ($perSum[$k] ?? 0) + $p['a']; }
                $txSum = []; foreach ($T as $t) { $k = (int)$t['person_id']; $txSum[$k] = ($txSum[$k] ?? 0) + (int)$t['amount']; }
                ksort($perSum); ksort($txSum); if ($perSum !== $txSum) $why = 'مبلغ هر شخص در سند حسابداری با ردیف‌هایش نمی‌خواند';
            }
            if (!$why) {
                $codes = array_unique(array_map(fn($x) => $x['l']['code'] . '|' . $x['l']['name'], $tre));
                foreach ($T as $t) {
                    $pick = null;
                    foreach ($tre as $i => $x) if (!$x['used'] && $x['a'] === (int)$t['amount']) { $pick = $i; break; }
                    if ($pick === null) { if (count($codes) === 1) $pick = 0; else { $why = 'ردیف خزانهٔ هم‌مبلغ پیدا نشد'; break; } }
                    $tre[$pick]['used'] = true; $tl = $tre[$pick]['l'];
                    $pl = null; foreach ($per as $p) if ((int)$p['l']['person_id'] === (int)$t['person_id']) { $pl = $p['l']; break; }
                    if (!$pl) { $why = 'ردیف شخص پیدا نشد'; break; }
                    $plan[] = ['t' => $t, 'tl' => $tl, 'pl' => $pl];
                }
            }
        }
        if ($why) { $skip[] = "$ref ($why)"; continue; }
        try {
            $pdo->beginTransaction();
            foreach ($plan as $i => $x) {
                $t = $x['t'];
                if ($i === 0) $no = (string)$ref;
                else { $next++; $no = (string)$next; }
                if ($i > 0) $pdo->prepare("UPDATE fin_transactions SET doc_no=?, legacy_ref=? WHERE id=?")->execute([$next, $no, (int)$t['id']]);
                if ($i < count($J)) { $jid = (int)$J[$i]['id']; $lDel->execute([$jid]); if ($i > 0) $pdo->prepare("UPDATE fin_journals SET doc_no=?, legacy_ref=?, year=?, month=?, day=?, date_key=? WHERE id=?")->execute([$next, $no, $t['year'], $t['month'], $t['day'], (int)$t['date_key'], $jid]); }
                else {
                    $src = $J[0]; $vals = []; foreach ($jCols as $c) $vals[] = $src[$c] ?? null;
                    $vals[0] = $next; $vals[array_search('legacy_ref', $jCols)] = $no; $vals[array_search('year', $jCols)] = $t['year']; $vals[array_search('month', $jCols)] = $t['month']; $vals[array_search('day', $jCols)] = $t['day']; $vals[array_search('date_key', $jCols)] = (int)$t['date_key'];
                    $jIns->execute($vals); $jid = (int)$pdo->lastInsertId(); $docsMade++;
                }
                $a = (int)$t['amount']; $isR = $t['kind'] === 'receipt';
                $lIns->execute([$jid, $x['tl']['code'], $x['tl']['name'], $x['tl']['person_id'] ?: null, $x['tl']['unit_id'] ?: null, $isR ? $a : 0, $isR ? 0 : $a, $x['tl']['note']]);
                $lIns->execute([$jid, $x['pl']['code'], $x['pl']['name'], (int)$t['person_id'], $x['pl']['unit_id'] ?: null, $isR ? 0 : $a, $isR ? $a : 0, $x['pl']['note']]);
            }
            // سند حسابداریِ اضافه (نسخهٔ تکراری که همهٔ ردیف‌ها را داشت و ردیفی برایش نمانده) دست نمی‌خورد؛ در «مغایرت» دیده می‌شود
            $pdo->commit(); $done++;
        } catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); $skip[] = "$ref (خطا: " . $e->getMessage() . ")"; }
    }
    echo "legacy multi-row vouchers split: $done; new accounting documents: $docsMade; skipped: " . count($skip) . ($skip ? ' — ' . implode(' | ', array_slice($skip, 0, 25)) : '');
};
