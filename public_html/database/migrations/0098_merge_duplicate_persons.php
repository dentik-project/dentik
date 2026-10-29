<?php
// Persons the owner reported as having two accounts: Ardavan Sepahpour, Ali Ahmad Goudarzi, Ali Amini, Meysam Vahid, Farzad Feizi.
// For each name, the profiles with that exact name (leads aside, and not a different real phone number) become one:
// the main profile is the one with the most documents (then the employee profile, then the oldest). All documents and
// references move onto it, the others are marked merged (merged_into) — nothing is deleted — and an empty phone or
// national id is filled from the merged copy. Running it twice changes nothing.
return function (PDO $pdo) {
    $names = ['اردوان سپه پور', 'علی احمد گودرزی', 'علی امینی', 'میثم وحید', 'فرزاد فیضی'];
    $norm = fn($s) => preg_replace('/\s+/u', ' ', trim(strtr((string)$s, ['ي' => 'ی', 'ك' => 'ک', "\u{200c}" => ' '])));
    $digits = fn($p) => preg_replace('/\D/', '', strtr((string)$p, ['۰'=>'0','۱'=>'1','۲'=>'2','۳'=>'3','۴'=>'4','۵'=>'5','۶'=>'6','۷'=>'7','۸'=>'8','۹'=>'9']));
    $refs = [['fin_purchases', 'supplier_id'], ['fin_transactions', 'person_id'], ['fin_journal_lines', 'person_id'], ['products', 'supplier_id'], ['sales', 'customer_id'],
        ['product_serial_moves', 'party_id'], ['mk_leads', 'customer_id'], ['mk_attribution', 'customer_id'], ['customer_purchases', 'customer_id'], ['site_chats', 'customer_id'],
        ['site_forms', 'customer_id'], ['sms_log', 'customer_id'], ['hr_employees', 'person_id'], ['customers', 'referrer_id'], ['fin_accounts', 'person_id']];
    $count = function ($id) use ($pdo) { $n = 0;
        foreach ([['sales', 'customer_id'], ['fin_transactions', 'person_id'], ['fin_purchases', 'supplier_id'], ['fin_journal_lines', 'person_id']] as [$t, $c]) {
            try { $st = $pdo->prepare("SELECT COUNT(*) FROM `$t` WHERE `$c`=?"); $st->execute([$id]); $n += (int)$st->fetchColumn(); } catch (PDOException $e) {} }
        return $n; };
    $out = [];
    foreach ($names as $name) {
        $rows = array_values(array_filter($pdo->query("SELECT id, name, phone, national_id, person_type FROM customers WHERE merged_into IS NULL AND person_type <> 'lead'")->fetchAll(), fn($r) => $norm($r['name']) === $norm($name)));
        if (count($rows) < 2) { $out[] = "$name: " . count($rows); continue; }
        foreach ($rows as &$r) { $r['n'] = $count((int)$r['id']); } unset($r);
        usort($rows, fn($a, $b) => ($b['n'] <=> $a['n']) ?: ((int)($b['person_type'] === 'employee') <=> (int)($a['person_type'] === 'employee')) ?: ((int)$a['id'] <=> (int)$b['id']));
        $main = $rows[0]; $mp = $digits($main['phone']); $merged = [];
        foreach (array_slice($rows, 1) as $r) {
            $rp = $digits($r['phone']);
            if (strlen($mp) >= 10 && strlen($rp) >= 10 && substr($mp, -10) !== substr($rp, -10)) continue;   // شمارهٔ واقعیِ متفاوت = شخص دیگر
            foreach ($refs as [$t, $c]) { try { $pdo->prepare("UPDATE `$t` SET `$c`=? WHERE `$c`=?")->execute([(int)$main['id'], (int)$r['id']]); } catch (PDOException $e) {} }
            try { $pdo->prepare("UPDATE notes SET entity_id=? WHERE entity_id=? AND entity_type='person'")->execute([(int)$main['id'], (int)$r['id']]); } catch (PDOException $e) {}
            foreach (['customer_segment_members', 'supplier_profiles'] as $t) { try { $pdo->prepare("UPDATE IGNORE `$t` SET customer_id=? WHERE customer_id=?")->execute([(int)$main['id'], (int)$r['id']]); } catch (PDOException $e) {} }
            if (strlen($mp) < 10 && strlen($rp) >= 10) { $pdo->prepare("UPDATE customers SET phone=? WHERE id=?")->execute([$r['phone'], (int)$main['id']]); $mp = $rp; }
            if (trim((string)$main['national_id']) === '' && trim((string)$r['national_id']) !== '') { $pdo->prepare("UPDATE customers SET national_id=? WHERE id=?")->execute([$r['national_id'], (int)$main['id']]); $main['national_id'] = $r['national_id']; }
            $pdo->prepare("UPDATE customers SET merged_into=? WHERE id=?")->execute([(int)$main['id'], (int)$r['id']]);
            $merged[] = (int)$r['id'];
        }
        $out[] = "$name → #{$main['id']}" . ($merged ? ' (ادغام: #' . implode(', #', $merged) . ')' : '');
    }
    echo implode(' · ', $out);
};
