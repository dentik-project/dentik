<?php
// Staff of the company (as given by the system manager, 1405/07): positions in the chart, one employee record per person, linked to the
// software users; duplicate persons (two rows for the same person, or a placeholder name in the old books) become one: their sales,
// purchases, receipts / payments, voucher lines, opportunities, … move to the kept row and the other row stays, marked merged_into.
// Nothing is deleted. Safe to run on a database that already has some of this (everything is looked up by name first).
return function (PDO $pdo) {
    $q = function ($sql, $a = []) use ($pdo) { $st = $pdo->prepare($sql); $st->execute($a); return $st; };
    $key = function ($s) {   // name for matching: Arabic letters, ZWNJ and spaces do not matter
        $s = str_replace(['ي', 'ك', 'ة', 'أ', 'إ', 'آ', "\u{200C}", "\u{200F}", "\u{200E}"], ['ی', 'ک', 'ه', 'ا', 'ا', 'ا', '', '', ''], (string)$s);
        return preg_replace('/[\s\-_.()]+/u', '', $s);
    };

    // ---- units and roles (by name) ----
    $unit = function ($name) use ($q, $pdo) {
        $id = $q("SELECT id FROM business_units WHERE name=? ORDER BY id LIMIT 1", [$name])->fetchColumn();
        if (!$id) { $q("INSERT INTO business_units (name) VALUES (?)", [$name]); $id = $pdo->lastInsertId(); }
        return (int)$id;
    };
    $role = fn($name) => $q("SELECT id FROM roles WHERE name=? ORDER BY id LIMIT 1", [$name])->fetchColumn() ?: null;

    // ---- chart: [title, parent, unit, role name] ----
    $chart = [
        ['مدیر سیستم', null, 'مدیریت', 'مدیر سیستم'],
        ['مدیر اجرایی', 'مدیر سیستم', 'مدیریت', 'مدیر اجرایی'],
        ['مدیر مالی', 'مدیر سیستم', 'مالی', 'تیم مالی'],
        ['مدیر داخلی', 'مدیر سیستم', 'مدیریت', 'مدیر داخلی'],
        ['سرپرست بازاریابی', 'مدیر اجرایی', 'بازاریابی', 'سرپرست مارکتینگ'],
        ['کارشناس فروش', 'مدیر اجرایی', 'فروش', 'کارشناس فروش'],
        ['کارشناس فنی', 'مدیر اجرایی', 'خدمات پس از فروش', null],
        ['تولیدکنندهٔ محتوا', 'سرپرست بازاریابی', 'بازاریابی', null],
        ['طراح گرافیک', 'سرپرست بازاریابی', 'بازاریابی', null],
        ['کارشناس مالی', 'مدیر مالی', 'مالی', null],
        ['حسابدار', 'مدیر مالی', 'مالی', null],
    ];
    $pos = [];
    foreach ($chart as $i => [$t, $parent, $u, $r]) {
        $id = $q("SELECT id FROM hr_positions WHERE title=? ORDER BY id LIMIT 1", [$t])->fetchColumn();
        if (!$id) {
            $q("INSERT INTO hr_positions (title, parent_id, unit_id, role_id, sort_order) VALUES (?,?,?,?,?)", [$t, $parent ? $pos[$parent] : null, $unit($u), $r ? $role($r) : null, $i + 1]);
            $id = $pdo->lastInsertId();
        }
        $pos[$t] = (int)$id;
    }

    // ---- merging persons ----
    $refs = [['sales', 'customer_id'], ['fin_purchases', 'supplier_id'], ['fin_transactions', 'person_id'], ['fin_journal_lines', 'person_id'], ['mk_leads', 'customer_id'],
        ['customer_purchases', 'customer_id'], ['customer_segment_members', 'customer_id'], ['mk_attribution', 'customer_id'], ['products', 'supplier_id'],
        ['customers', 'referrer_id'], ['hr_employees', 'person_id']];
    $refCount = function ($id) use ($q, $refs) { $n = 0; foreach ($refs as [$t, $c]) { try { $n += (int)$q("SELECT COUNT(*) FROM $t WHERE $c=?", [$id])->fetchColumn(); } catch (PDOException $e) {} } return $n; };
    $persons = $q("SELECT id, name, phone, national_id, city, address, legacy_code FROM customers WHERE merged_into IS NULL")->fetchAll();
    // one person for a list of names (the first is the right name): the row with the most documents is kept
    $person = function ($names, $type) use ($q, $key, $persons, $refs, $refCount, $pdo) {
        // the right name matches any person; the other names (placeholders of the old books, e.g. «مدیر عامل») only persons from the old software
        $main = $key($names[0]); $alias = array_map($key, array_slice($names, 1));
        $rows = array_values(array_filter($persons, fn($p) => $key($p['name']) === $main || ($p['legacy_code'] !== null && in_array($key($p['name']), $alias, true))));
        $rows = array_values(array_filter($rows, fn($p) => !(int)($q("SELECT COUNT(*) FROM customers WHERE id=? AND merged_into IS NOT NULL", [$p['id']])->fetchColumn())));
        if (!$rows) {
            $q("INSERT INTO customers (name, person_type) VALUES (?,?)", [$names[0], $type]);
            return (int)$q("SELECT MAX(id) FROM customers")->fetchColumn();
        }
        usort($rows, fn($a, $b) => ($refCount($b['id']) <=> $refCount($a['id'])) ?: ($a['id'] <=> $b['id']));
        $keep = $rows[0];
        $q("UPDATE customers SET name=?, person_type=? WHERE id=?", [$names[0], $type, $keep['id']]);
        $q("UPDATE fin_journal_lines SET name=CONCAT(SUBSTRING_INDEX(name, ' — ', 1), ' — ', ?) WHERE person_id=? AND name LIKE '% — %'", [$names[0], $keep['id']]);
        foreach (array_slice($rows, 1) as $dup) {
            foreach ($refs as [$t, $c]) { try { $q("UPDATE $t SET $c=? WHERE $c=?", [$keep['id'], $dup['id']]); } catch (PDOException $e) {} }
            $q("UPDATE fin_journal_lines SET name=CONCAT(SUBSTRING_INDEX(name, ' — ', 1), ' — ', ?) WHERE person_id=? AND name LIKE '% — %'", [$names[0], $keep['id']]);
            // empty fields of the kept row from the duplicate
            $q("UPDATE customers k JOIN customers d ON d.id=? SET k.phone=IF(COALESCE(k.phone,'')='', d.phone, k.phone), k.national_id=IF(COALESCE(k.national_id,'')='', d.national_id, k.national_id),
                k.city=IF(COALESCE(k.city,'')='', d.city, k.city), k.address=IF(COALESCE(k.address,'')='', d.address, k.address), k.legacy_code=COALESCE(k.legacy_code, d.legacy_code) WHERE k.id=?", [$dup['id'], $keep['id']]);
            $q("UPDATE customers SET merged_into=? WHERE id=?", [$keep['id'], $dup['id']]);
        }
        return (int)$keep['id'];
    };

    // ---- staff: [name (and other names of the same person), position, work mode, status, username, contract] ----
    $staff = [
        [['میلاد ابراهیمی', 'مدیر عامل'], 'مدیر سیستم', 'onsite', 'active', 'admin', 'full'],
        [['علی مسیبی'], 'مدیر اجرایی', 'onsite', 'active', 'Alim', 'full'],
        [['نگین جعفریان'], 'مدیر داخلی', 'onsite', 'active', 'jafarian', 'full'],
        [['محمدرضا قاسمی'], 'سرپرست بازاریابی', 'onsite', 'active', 'ghasemi', 'full'],
        [['فاطمه سعادت', 'سعادت'], 'کارشناس فروش', 'onsite', 'active', 'saadat', 'full'],
        [['علی سرابی نژاد', 'مالی'], 'مدیر مالی', 'remote', 'active', 'mali', 'full'],
        [['شمس الدین ابراهیمی'], 'کارشناس مالی', 'onsite', 'active', null, 'full'],
        [['فرزاد فیضی', 'فرزاد فیض'], 'کارشناس فنی', 'onsite', 'active', null, 'full'],
        [['بیتا وردانی', 'بلاگر بیتا وردانی - دورکار'], 'تولیدکنندهٔ محتوا', 'remote', 'active', null, 'project'],
        [['بابک بهرامی نژاد', 'حسابداری'], 'حسابدار', 'onsite', 'active', null, 'full'],
        [['مریم جعفرپیشه'], 'کارشناس فروش', 'onsite', 'terminated', null, 'full'],
        [['سارا نظام الاسلامی'], 'طراح گرافیک', 'onsite', 'terminated', null, 'full'],
        [['ایمان تکمیلی'], 'طراح گرافیک', 'remote', 'terminated', null, 'full'],
        [['پرهام صادقی'], 'کارشناس فنی', 'onsite', 'terminated', null, 'full'],
        [['بهین اندیشان آرکا رابین'], 'مدیر مالی', 'remote', 'terminated', null, 'project'],
        // former staff from the old software's personnel list (payroll history)
        [['یگانه احمدی'], null, 'onsite', 'terminated', null, 'full'],
        [['سهیل افشاری معز'], null, 'onsite', 'terminated', null, 'full'],
        [['مهدی شریفی'], null, 'onsite', 'terminated', null, 'full'],
        [['فاطمه نجفیان'], null, 'onsite', 'terminated', null, 'full'],
        [['شکوفه امیری'], null, 'onsite', 'terminated', null, 'full'],
        [['قدوس غفوری'], null, 'onsite', 'terminated', null, 'full'],
        [['حمید دماوندی (رادمان)'], null, 'onsite', 'terminated', null, 'full'],
        [['آقای پارسا'], null, 'onsite', 'terminated', null, 'full'],
        [['مهدی مجیدزاده'], null, 'onsite', 'terminated', null, 'full'],
        [['معصومه احمدزاده'], null, 'onsite', 'terminated', null, 'full'],
    ];
    $code = 1000 + (int)$q("SELECT COUNT(*) FROM hr_employees")->fetchColumn();
    foreach ($staff as [$names, $title, $mode, $status, $username, $contract]) {
        $pid = $person($names, 'employee');
        $uid = $username ? ($q("SELECT id FROM users WHERE username=? LIMIT 1", [$username])->fetchColumn() ?: null) : null;
        $emp = $q("SELECT id FROM hr_employees WHERE person_id=? ORDER BY id LIMIT 1", [$pid])->fetchColumn();
        if (!$emp) $emp = $q("SELECT id FROM hr_employees WHERE full_name=? ORDER BY id LIMIT 1", [$names[0]])->fetchColumn();
        $phone = (string)$q("SELECT COALESCE(phone,'') FROM customers WHERE id=?", [$pid])->fetchColumn();
        if ($emp) {
            $q("UPDATE hr_employees SET person_id=?, full_name=?, user_id=COALESCE(user_id, ?), position_id=COALESCE(position_id, ?), work_mode=?, status=?, active=?, contract_type=?, phone=COALESCE(NULLIF(phone,''), NULLIF(?,'')) WHERE id=?",
                [$pid, $names[0], $uid, $title ? $pos[$title] : null, $mode, $status, $status === 'terminated' ? 0 : 1, $contract, $phone, $emp]);
        } else {
            $code++;
            $q("INSERT INTO hr_employees (emp_code, person_id, user_id, full_name, position_id, phone, contract_type, work_mode, status, active) VALUES (?,?,?,?,?,?,?,?,?,?)",
                [(string)$code, $pid, $uid, $names[0], $title ? $pos[$title] : null, $phone !== '' ? $phone : null, $contract, $mode, $status, $status === 'terminated' ? 0 : 1]);
            $emp = $pdo->lastInsertId();
        }
        if (!$q("SELECT COALESCE(emp_code,'') FROM hr_employees WHERE id=?", [$emp])->fetchColumn()) $q("UPDATE hr_employees SET emp_code=? WHERE id=?", [(string)(++$code), $emp]);
        if ($uid) {
            // the user is this person: name, unit and role from the position
            $q("UPDATE users SET full_name=? WHERE id=?", [$names[0], $uid]);
            if ($title) {
                $p = $q("SELECT p.role_id, u.name FROM hr_positions p LEFT JOIN business_units u ON u.id=p.unit_id WHERE p.id=?", [$pos[$title]])->fetch();
                if ($p && $p['role_id']) $q("UPDATE users SET role_id=? WHERE id=?", [$p['role_id'], $uid]);
                if ($p && $p['name']) $q("UPDATE users SET department=? WHERE id=?", [$p['name'], $uid]);
            }
        }
    }
};
