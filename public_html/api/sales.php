<?php

function cfb_mirror_sale(PDO $pdo, int $saleId, $custId, $y, $m, $d, $pr, $wu) {
    try {
        $pr = trim((string)$pr); $wu = trim((string)$wu);
        $st = $pdo->prepare("SELECT id FROM customer_feedback WHERE source='sale' AND source_id=?"); $st->execute([$saleId]); $fid = (int)$st->fetchColumn();
        if ($pr === '' && $wu === '') { if ($fid) $pdo->prepare("DELETE FROM customer_feedback WHERE id=?")->execute([$fid]); return; }
        if ($fid) $pdo->prepare("UPDATE customer_feedback SET customer_id=?, year=?, month=?, day=?, product_reason=?, why_us_reason=? WHERE id=?")->execute([$custId, $y, $m, $d, $pr, $wu, $fid]);
        else $pdo->prepare("INSERT INTO customer_feedback (source, source_id, customer_id, year, month, day, product_reason, why_us_reason, created_by) VALUES ('sale',?,?,?,?,?,?,?,?)")->execute([$saleId, $custId, $y, $m, $d, $pr, $wu, $_SESSION['user_id'] ?? null]);
    } catch (PDOException $e) {}
}
// Dentik API — فروش: اشخاص و فروش‌ها
// Included by api.php; reply() and fail() end the request, so the first matching case is the only one that runs.

// ستون person_roles (0120): تا مایگریشن اجرا نشده فهرست اشخاص مثل قبل کار می‌کند
function cust_has_roles($pdo) { static $has = null; if ($has === null) { try { $has = (bool)$pdo->query("SHOW COLUMNS FROM customers LIKE 'person_roles'")->fetch(); } catch (PDOException $e) { $has = false; } } return $has; }

/* هزینهٔ گارانتی ردیف‌های «مشمول گارانتی» یک فاکتور خدمات = یک سند «پرداخت» با سرفصل «هزینه گارانتی» (در فهرست پرداخت‌ها دیده می‌شود).
   $sum = جمع مبلغ ردیف‌های مشمول (پس از تخفیف)؛ صفر = سند قبلی (اگر باز است) حذف می‌شود. حساب پرداخت را کاربر انتخاب می‌کند. */
function sale_warranty_payment(PDO $pdo, int $saleId, int $sum, int $accId, string $y, string $m, string $d, string $names): void {
    $st = $pdo->prepare("SELECT id, locked_at, reconciled, amount, account_id FROM fin_transactions WHERE warranty_sale_id=? ORDER BY id LIMIT 1"); $st->execute([$saleId]); $ex = $st->fetch();
    if ($sum <= 0) {
        if ($ex) { if (!empty($ex['locked_at']) || !empty($ex['reconciled'])) throw new DentikUserError('سند پرداخت هزینهٔ گارانتی این فاکتور قفل یا تطبیق‌شده است؛ اول قفلش را باز کنید'); $pdo->prepare("DELETE FROM fin_transactions WHERE id=?")->execute([$ex['id']]); }
        return;
    }
    if ($accId <= 0) throw new DentikUserError('حساب پرداخت هزینهٔ گارانتی را انتخاب کنید');
    $q = $pdo->prepare("SELECT id, unit_id FROM fin_accounts WHERE id=? AND active=1"); $q->execute([$accId]); $acc = $q->fetch();
    if (!$acc) throw new DentikUserError('حساب پرداخت هزینهٔ گارانتی معتبر نیست');
    $cat = (int)$pdo->query("SELECT id FROM fin_categories WHERE type='expense' AND name LIKE '%گارانتی%' ORDER BY (parent_id IS NULL) DESC, id LIMIT 1")->fetchColumn();
    if (!$cat) { $pdo->exec("INSERT INTO fin_categories (name, type, code, sort_order, active) VALUES ('هزینه گارانتی', 'expense', '6120', 6120, 1)"); $cat = (int)$pdo->lastInsertId(); }
    $y = fa2en($y); $dd = fa2en($d); $dk = fin_date_key($y, $m, $dd);
    $no = $pdo->prepare("SELECT invoice_no FROM sales WHERE id=?"); $no->execute([$saleId]); $inv = (int)$no->fetchColumn();
    $note = mb_substr('هزینهٔ گارانتی — فاکتور ' . ($inv ?: $saleId) . ': ' . $names, 0, 480);
    if ($ex) {
        $same = (int)$ex['amount'] === $sum && (int)$ex['account_id'] === (int)$acc['id'];
        if (!empty($ex['locked_at']) || !empty($ex['reconciled'])) { if (!$same) throw new DentikUserError('سند پرداخت هزینهٔ گارانتی این فاکتور قفل یا تطبیق‌شده است؛ برای تغییر مبلغ اول قفلش را باز کنید'); return; }
        $pdo->prepare("UPDATE fin_transactions SET amount=?, account_id=?, category_id=?, unit_id=?, year=?, month=?, day=?, date_key=?, note=? WHERE id=?")
            ->execute([$sum, (int)$acc['id'], $cat, $acc['unit_id'] ?: null, $y, $m, $dd, $dk, $note, $ex['id']]);
        return;
    }
    $n = $pdo->prepare("SELECT COALESCE(MAX(doc_no),0)+1 FROM fin_transactions WHERE year=?"); $n->execute([$y]);
    $pdo->prepare("INSERT INTO fin_transactions (kind, year, month, day, date_key, amount, account_id, category_id, unit_id, method, status, note, doc_no, created_by, warranty_sale_id) VALUES ('payment',?,?,?,?,?,?,?,?,'transfer','done',?,?,?,?)")
        ->execute([$y, $m, $dd, $dk, $sum, (int)$acc['id'], $cat, $acc['unit_id'] ?: null, $note, (int)$n->fetchColumn(), $_SESSION['user_id'] ?? null, $saleId]);
}
switch ($action) {
    // ---------- CUSTOMERS (مشتریان) ----------
    case 'customers_list': {
        require_login();
        // شخصِ ادغام‌شده در شخص دیگر (0021) در فهرست‌ها نمی‌آید؛ همین‌جا کنار گذاشته می‌شود تا حجم کمتر شود
        // فقط ستون‌هایی که برنامه می‌خواند (۲۸ هزار شخص: حجم و زمان کمتر)
        $cols = 'id, name, phone, city, address, birth_year, birth_month, birth_day, channel_id, acq_year, acq_month, acq_day, owner_user_id, occupation, national_id, note, person_type, referrer_id, company' . (cust_has_roles($pdo) ? ', person_roles' : '');
        // همهٔ اشخاص برای انتخاب در فرم‌ها و نام در اسناد می‌آیند؛ «_v» یعنی در دامنهٔ مشاهدهٔ لید/مشتری/تأمین‌کننده (فهرست شخص فقط همین‌ها)
        $flag = fn($rows) => scope_flag($rows, fn($r) => person_entity($r['person_type'] ?? null), fn($r) => [$r['owner_user_id'] ?? null]);
        // همگام‌سازی تدریجی (0049): برنامه نسخه‌ای محلی نگه می‌دارد و فقط ردیف‌های تغییرکرده از «since» را می‌گیرد.
        // «sig» دامنهٔ مشاهدهٔ کاربر است (اگر دسترسی‌اش عوض شود همه دوباره می‌آید)؛ تعداد و جمع شناسه‌ها حذف‌شده‌ها را لو می‌دهد.
        if (isset($_GET['sync'])) {
            try {
                $sc = [];
                foreach (['lead', 'customer', 'supplier'] as $e) $sc[$e] = can($pdo, "$e.view") ? scope_ids($pdo, $e) : [];
                $sig = substr(md5(json_encode([(int)($_SESSION['user_id'] ?? 0), $sc])), 0, 12);
                $meta = $pdo->query("SELECT COUNT(*) n, COALESCE(SUM(id),0) s FROM customers WHERE merged_into IS NULL")->fetch();
                // نشانهٔ «تا کجا» کمی عقب‌تر از اکنون است تا ردیفی که در همین ثانیه عوض شود دفعهٔ بعد جا نماند
                $cursor = (string)$pdo->query("SELECT COALESCE(LEAST(MAX(updated_at), NOW() - INTERVAL 2 SECOND), '') FROM customers")->fetchColumn();
                $since = (string)($_GET['since'] ?? '');
                $full = $since === '' || ($_GET['sig'] ?? '') !== $sig || !preg_match('/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/', $since);
                if ($full) $rows = $pdo->query("SELECT $cols FROM customers WHERE merged_into IS NULL ORDER BY id DESC")->fetchAll();
                else { $st = $pdo->prepare("SELECT $cols, merged_into FROM customers WHERE updated_at > ? ORDER BY id DESC"); $st->execute([$since]); $rows = $st->fetchAll(); }
                reply(['sync' => 1, 'full' => $full ? 1 : 0, 'sig' => $sig, 'cursor' => $cursor, 'count' => (int)$meta['n'], 'idsum' => (string)$meta['s'], 'rows' => $flag($rows)]);
            } catch (PDOException $e) { /* ستون updated_at هنوز نیست (0049 اجرا نشده): فهرست کامل مثل قبل */ }
        }
        try { $rows = $pdo->query("SELECT $cols FROM customers WHERE merged_into IS NULL ORDER BY id DESC")->fetchAll(); }
        catch (PDOException $e) { $rows = $pdo->query("SELECT * FROM customers ORDER BY id DESC")->fetchAll(); }
        reply($flag($rows));
    }

    // یک شخص (بعد از ثبت/ویرایش، به‌جای خواندن دوبارهٔ همهٔ اشخاص)
    case 'customers_get': {
        require_login();
        $cols = 'id, name, phone, city, address, birth_year, birth_month, birth_day, channel_id, acq_year, acq_month, acq_day, owner_user_id, occupation, national_id, note, person_type, referrer_id, company, merged_into' . (cust_has_roles($pdo) ? ', person_roles' : '');
        $st = $pdo->prepare("SELECT $cols FROM customers WHERE id=?"); $st->execute([(int)($_GET['id'] ?? 0)]);
        $rows = $st->fetchAll();
        reply(scope_flag($rows, fn($r) => person_entity($r['person_type'] ?? null), fn($r) => [$r['owner_user_id'] ?? null]));
    }

    // ---------- گارانتی (0026): انواع گارانتی، و جزئیات چاپ فاکتور ----------
    case 'warranties_list': {
        require_login();
        try { reply($pdo->query("SELECT * FROM warranties ORDER BY sort_order, id")->fetchAll()); } catch (PDOException $e) { reply([]); }
    }
    case 'warranties_save': {
        $in = input();
        need($pdo, !empty($in['id']) ? 'warranty.edit' : 'warranty.create'); $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 150);
        if ($title === '') fail('عنوان گارانتی را بنویسید');
        $vals = [$title, max(0, min(240, (int)($in['months'] ?? 12))), (string)($in['terms'] ?? ''), mb_substr(implode(',', array_filter(array_map('trim', (array)($in['categories'] ?? [])))), 0, 500) ?: null, !empty($in['active']) || !array_key_exists('active', $in) ? 1 : 0];
        if (!empty($in['id'])) { $vals[] = (int)$in['id']; $pdo->prepare("UPDATE warranties SET title=?, months=?, terms=?, categories=?, active=? WHERE id=?")->execute($vals); reply(['ok' => true, 'id' => (int)$in['id']]); }
        $pdo->prepare("INSERT INTO warranties (title, months, terms, categories, active) VALUES (?,?,?,?,?)")->execute($vals);
        reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
    }
    case 'warranties_delete': {   // گارانتی‌ای که روی فاکتوری ثبت شده فقط غیرفعال می‌شود
        need($pdo, 'warranty.delete');
        $id = (int)(input()['id'] ?? 0);
        $st = $pdo->prepare("SELECT COUNT(*) FROM sale_items WHERE warranty_id=?"); $st->execute([$id]);
        if ((int)$st->fetchColumn()) { $pdo->prepare("UPDATE warranties SET active=0 WHERE id=?")->execute([$id]); reply(['ok' => true, 'deactivated' => true]); }
        $pdo->prepare("DELETE FROM warranties WHERE id=?")->execute([$id]);
        reply(['ok' => true]);
    }
    case 'sale_print_meta_save': {
        require_login();
        $in = input();
        $st = $pdo->prepare("SELECT doc_type, is_service FROM sales WHERE id=?"); $st->execute([(int)($in['id'] ?? 0)]); $sr = $st->fetch();
        if (!$sr) fail('فاکتور یافت نشد', 404);
        need($pdo, sale_entity($sr['doc_type'], $sr['is_service']) . '.print');
        try { $pdo->prepare("UPDATE sales SET print_meta=? WHERE id=?")->execute([mb_substr(json_encode($in['meta'] ?? [], JSON_UNESCAPED_UNICODE), 0, 20000), (int)($in['id'] ?? 0)]); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }

    case 'customers_save': {
        require_login();
        $in = input();
        if (!empty($in['id'])) {
            $st = $pdo->prepare("SELECT person_type, owner_user_id FROM customers WHERE id=?"); $st->execute([(int)$in['id']]); $old = $st->fetch();
            if (!$old) fail('شخص یافت نشد', 404);
            $pe = person_entity($old['person_type']);
            need($pdo, "$pe.edit"); need_scope($pdo, $pe, $old['owner_user_id']);
            // تغییر نوع شخص (مثلاً لید ← مشتری) دسترسی ثبتِ نوع تازه را هم می‌خواهد
            if (array_key_exists('personType', $in) && person_entity($in['personType']) !== $pe) need($pdo, person_entity($in['personType']) . '.create');
        } else need($pdo, person_entity($in['personType'] ?? 'customer') . '.create');
        // شخص تازه بدون مسئول، به ثبت‌کننده سپرده می‌شود (تا در «موارد خودش» دیده شود)
        $ownerId = !empty($in['ownerId']) ? (int)$in['ownerId'] : (empty($in['id']) ? (int)$_SESSION['user_id'] : null);
        $channelId = !empty($in['channelId']) ? (int)$in['channelId'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("
                UPDATE customers SET name=?, phone=?, city=?, address=?, channel_id=?, birth_year=?, birth_month=?, birth_day=?,
                    acq_year=?, acq_month=?, acq_day=?, owner_user_id=?, occupation=?, national_id=?, note=?
                WHERE id=?
            ");
            $stmt->execute([
                $in['name'], $in['phone'] ?? '', $in['city'] ?? '', $in['address'] ?? '', $channelId, $in['birthYear'] ?: null, $in['birthMonth'] ?: null, $in['birthDay'] ?: null,
                $in['acqYear'], $in['acqMonth'], $in['acqDay'],
                $ownerId, $in['occupation'] ?? '', $in['nationalId'] ?? '', $in['note'] ?? '', $in['id'],
            ]);
            save_person_extras($pdo, (int)$in['id'], $in);
            reply(['ok' => true, 'id' => (int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("
                INSERT INTO customers (name, phone, city, address, channel_id, birth_year, birth_month, birth_day, acq_year, acq_month, acq_day, owner_user_id, occupation, national_id, note)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            ");
            $stmt->execute([
                $in['name'], $in['phone'] ?? '', $in['city'] ?? '', $in['address'] ?? '', $channelId, $in['birthYear'] ?: null, $in['birthMonth'] ?: null, $in['birthDay'] ?: null,
                $in['acqYear'], $in['acqMonth'], $in['acqDay'],
                $ownerId, $in['occupation'] ?? '', $in['nationalId'] ?? '', $in['note'] ?? '',
            ]);
            $newId = (int)$pdo->lastInsertId();
            save_person_extras($pdo, $newId, $in);
            reply(['ok' => true, 'id' => $newId]);
        }
    }

    case 'customers_delete': {
        require_login();
        $in = input();
        $st = $pdo->prepare("SELECT person_type, owner_user_id FROM customers WHERE id=?"); $st->execute([(int)($in['id'] ?? 0)]); $old = $st->fetch();
        if (!$old) fail('شخص یافت نشد', 404);
        $pe = person_entity($old['person_type']);
        need($pdo, "$pe.delete"); need_scope($pdo, $pe, $old['owner_user_id']);
        $cid0 = (int)($in['id'] ?? 0);
        block_if_related($pdo, 'این شخص', [
            ['فاکتور فروش', "SELECT COUNT(*) FROM sales WHERE customer_id=?", [$cid0], "SELECT CONCAT('فروش ', COALESCE(invoice_no, id)) FROM sales WHERE customer_id=? ORDER BY id DESC LIMIT 8"],
            ['فاکتور خرید', "SELECT COUNT(*) FROM fin_purchases WHERE supplier_id=?", [$cid0], "SELECT CONCAT('خرید ', doc_no) FROM fin_purchases WHERE supplier_id=? ORDER BY id DESC LIMIT 8"],
            ['دریافت/پرداخت', "SELECT COUNT(*) FROM fin_transactions WHERE person_id=?", [$cid0], "SELECT CONCAT(CASE kind WHEN 'receipt' THEN 'دریافت ' ELSE 'پرداخت ' END, doc_no) FROM fin_transactions WHERE person_id=? ORDER BY id DESC LIMIT 8"],
            ['سند حسابداری دستی', "SELECT COUNT(*) FROM fin_journal_lines WHERE person_id=?", [$cid0], "SELECT CONCAT('سند ', journal_id) FROM fin_journal_lines WHERE person_id=? ORDER BY id DESC LIMIT 8"],
            ['کارمند (منابع انسانی)', "SELECT COUNT(*) FROM hr_employees WHERE person_id=?", [$cid0], "SELECT name FROM hr_employees WHERE person_id=? LIMIT 8"]]);
        $stmt = $pdo->prepare("DELETE FROM customers WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    case 'customers_bulk_delete': {   // حذف گروهی لیدها
        require_login();
        need($pdo, 'lead.delete'); need($pdo, 'lead.bulkDelete');
        $in = input();
        $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', (array)($in['ids'] ?? []))))), 0, 500);
        $n = 0; $skipped = 0;
        foreach ($ids as $id) {
            $st = $pdo->prepare("SELECT person_type, owner_user_id FROM customers WHERE id=?"); $st->execute([$id]); $old = $st->fetch();
            if (!$old) continue;
            if ($old['person_type'] !== 'lead' || !in_scope(scope_ids($pdo, 'lead'), $old['owner_user_id'])) { $skipped++; continue; }
            try { $pdo->prepare("DELETE FROM customers WHERE id=?")->execute([$id]); $n++; } catch (PDOException $e) { $skipped++; }
        }
        reply(['ok' => true, 'deleted' => $n, 'skipped' => $skipped]);
    }

    case 'purchases_list': {   // سوابق خرید قدیمی اشخاص (پیش از فاکتور)
        need($pdo, ['customer.view', 'lead.view', 'saleInvoice.view']);
        reply($pdo->query("SELECT * FROM customer_purchases ORDER BY id DESC")->fetchAll());
    }

    case 'purchases_save': {
        need($pdo, 'saleInvoice.create');
        $in = input();
        $stmt = $pdo->prepare("INSERT INTO customer_purchases (customer_id, amount, product, year, month, day) VALUES (?,?,?,?,?,?)");
        $stmt->execute([(int)$in['customerId'], (int)$in['amount'], $in['product'] ?? '', $in['year'], $in['month'], $in['day']]);
        reply(['ok' => true]);
    }

    case 'purchases_delete': {
        need($pdo, 'saleInvoice.delete');
        $in = input();
        $stmt = $pdo->prepare("DELETE FROM customer_purchases WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- SALES (فروش — فاکتوری) ----------
    // فاکتور نرم‌افزار قبلی: اقلام و مبلغ همان سند حسابداری قبلی است؛ فقط فروشنده، توضیحات و دلایل قابل تغییر است
    case 'sale_meta_save': {
        require_login();
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $id = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT locked_at, doc_type, is_service, owner_user_id, created_by FROM sales WHERE id=?"); $st->execute([$id]); $row = $st->fetch();
        if (!$row) fail('فاکتور یافت نشد', 404);
        $se = sale_entity($row['doc_type'], $row['is_service']);
        need($pdo, "$se.edit"); need_scope($pdo, $se, $row['owner_user_id'], $row['created_by']);
        if (!empty($row['locked_at'])) fail('این سند تأیید و قفل شده است', 403);
        $pdo->prepare("UPDATE sales SET owner_user_id=?, note=?, product_reason=?, why_us_reason=? WHERE id=?")->execute([!empty($in['ownerId']) ? (int)$in['ownerId'] : null, mb_substr((string)($in['note'] ?? ''), 0, 2000), (string)($in['productReason'] ?? ''), (string)($in['whyUsReason'] ?? ''), $id]);
        $cr = $pdo->prepare("SELECT customer_id, year, month, day FROM sales WHERE id=?"); $cr->execute([$id]); $cr = $cr->fetch();
        if ($cr) cfb_mirror_sale($pdo, $id, (int)$cr['customer_id'], $cr['year'], $cr['month'], $cr['day'], $in['productReason'] ?? '', $in['whyUsReason'] ?? '');
        reply(['ok' => true]);
    }
    // تأیید / عدم تأیید سند از خود جدول (0054): type = sale | purchase | txn
    case 'doc_approve': {
        require_login();
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $id = (int)($in['id'] ?? 0); $type = (string)($in['type'] ?? '');
        $map = ['sale' => ['sales', 'doc_type, is_service'], 'purchase' => ['fin_purchases', 'doc_type'], 'txn' => ['fin_transactions', 'kind']];
        if (!isset($map[$type]) || !$id) fail('سند نامعتبر');
        [$tbl, $cols] = $map[$type];
        $st = $pdo->prepare("SELECT $cols FROM $tbl WHERE id=?"); $st->execute([$id]); $r = $st->fetch();
        if (!$r) fail('سند پیدا نشد', 404);
        $entity = $type === 'sale' ? sale_entity($r['doc_type'] ?? 'invoice', $r['is_service'] ?? 0) : ($type === 'purchase' ? purchase_entity($r['doc_type'] ?? 'invoice') : (($r['kind'] ?? '') === 'receipt' ? 'receipt' : 'payment'));
        if ($type === 'txn') { $st = $pdo->prepare("SELECT a.kind FROM fin_transactions t JOIN fin_accounts a ON a.id=t.account_id WHERE t.id=?"); $st->execute([$id]); if ($st->fetchColumn() === 'petty') $entity = 'petty'; }   // سند حساب تنخواه با «تنخواه › تأیید»
        need($pdo, "$entity.approve");
        $ok = !empty($in['approve']);
        try { $pdo->prepare("UPDATE $tbl SET approval=?, approved_by=?, approved_at=? WHERE id=?")->execute([$ok ? 'approved' : 'pending', $ok ? (int)$_SESSION['user_id'] : null, $ok ? date('Y-m-d H:i:s') : null, $id]); }
        catch (PDOException $e) { fail('اول به‌روزرسانی دیتابیس (0054) را اجرا کنید', 500); }
        reply(['ok' => true, 'approval' => $ok ? 'approved' : 'pending']);
    }
    case 'sales_list': {
        require_login();
        // همهٔ اسناد برای موجودی، بهای تمام‌شده و گزارش‌ها می‌آیند؛ «_v» = در دامنهٔ مشاهدهٔ همان نوع سند (فهرست‌ها و پروفایل‌ها)
        reply(strip_nulls(scope_flag($pdo->query("
            SELECT s.*, c.name AS customer_name, u.full_name AS owner_name
            FROM sales s LEFT JOIN customers c ON c.id = s.customer_id LEFT JOIN users u ON u.id = s.owner_user_id
            ORDER BY s.id DESC
        ")->fetchAll(), fn($r) => sale_entity($r['doc_type'] ?? 'invoice', $r['is_service'] ?? 0), fn($r) => [$r['owner_user_id'] ?? null, $r['created_by'] ?? null])));
    }
    case 'sale_items_list': {
        require_login();
        reply($pdo->query("SELECT * FROM sale_items")->fetchAll());
    }
    case 'sales_save': {
        require_login();
        $in = input();
        $newEntity = sale_entity(in_array($in['docType'] ?? '', ['invoice', 'proforma', 'return'], true) ? $in['docType'] : 'invoice', $in['isService'] ?? 0);
        // شمارهٔ فاکتور دستی (فقط با دسترسی «ویرایش شمارهٔ فاکتور»): عدد مثبت و تکراری‌نبودن، قبل از هر تغییر بررسی می‌شود
        $wantNo = null;
        if (isset($in['invoiceNo']) && trim((string)$in['invoiceNo']) !== '' && ($in['docType'] ?? 'invoice') !== 'proforma' && can($pdo, 'saleInvoice.number')) {
            $wantNo = (int)preg_replace('/\D/', '', fa2en((string)$in['invoiceNo']));
            if ($wantNo <= 0) fail('شمارهٔ فاکتور باید عدد مثبت باشد');
            $st = $pdo->prepare("SELECT COUNT(*) FROM sales WHERE invoice_no=? AND id<>?"); $st->execute([$wantNo, (int)($in['id'] ?? 0)]);
            if ((int)$st->fetchColumn()) fail('این شمارهٔ فاکتور قبلاً برای فاکتور دیگری ثبت شده است');
        }
        if (!empty($in['id'])) {
            $st = $pdo->prepare("SELECT doc_type, is_service, owner_user_id, created_by FROM sales WHERE id=?"); $st->execute([(int)$in['id']]); $os = $st->fetch();
            if (!$os) fail('فاکتور یافت نشد', 404);
            $oe = sale_entity($os['doc_type'], $os['is_service']);
            need($pdo, "$oe.edit"); need_scope($pdo, $oe, $os['owner_user_id'], $os['created_by']);
            // تبدیل پیش‌فاکتور به فاکتور: «تبدیل» در پیش‌فاکتور و «ثبت» در فاکتور
            if ($newEntity !== $oe) { if ($oe === 'proforma') need($pdo, 'proforma.convert'); need($pdo, "$newEntity.create"); }
        } else need($pdo, "$newEntity.create");
        if (empty($in['items']) || !is_array($in['items'])) fail('حداقل یک ردیف کالا لازم است', 400);
        // قفل دوره (حسابداری › تنظیمات) فاکتور فروش را هم می‌گیرد
        if (function_exists('fin_lock_key') && ($lk = fin_lock_key($pdo))) {
            $dk = fin_date_key($in['year'] ?? '', $in['month'] ?? '', $in['day'] ?? '');
            $od = 0; if (!empty($in['id'])) { $st = $pdo->prepare("SELECT year, month, day FROM sales WHERE id=?"); $st->execute([(int)$in['id']]); if ($o = $st->fetch()) $od = fin_date_key($o['year'], $o['month'], $o['day']); }
            if (($dk && $dk <= $lk) || ($od && $od <= $lk)) fail('اسناد تا تاریخ قفل دوره بسته شده‌اند و قابل ثبت یا تغییر نیستند');
        }
        // نوع سند (0011): فاکتور، پیش‌فاکتور (بی‌اثر بر انبار و حساب‌ها، بدون شمارهٔ فاکتور) یا برگشت از فروش (تعدادهای منفی)
        $docType = in_array($in['docType'] ?? '', ['invoice', 'proforma', 'return'], true) ? $in['docType'] : 'invoice';
        $refId = !empty($in['refId']) ? (int)$in['refId'] : null;
        $sign = $docType === 'return' ? -1 : 1;
        $pdo->beginTransaction();
        try {
            if (!empty($in['id'])) {
                $saleId = (int)$in['id'];
                $oc = $pdo->prepare("SELECT customer_id FROM sales WHERE id=?"); $oc->execute([$saleId]); $oldCust = (int)$oc->fetchColumn();
                $stmt = $pdo->prepare("UPDATE sales SET customer_id=?, owner_user_id=?, year=?, month=?, day=?, product_reason=?, why_us_reason=? WHERE id=?");
                $stmt->execute([(int)$in['customerId'], !empty($in['ownerId']) ? (int)$in['ownerId'] : null, $in['year'], $in['month'], $in['day'], $in['productReason'] ?? '', $in['whyUsReason'] ?? '', $saleId]);
                $pdo->prepare("DELETE FROM sale_items WHERE sale_id=?")->execute([$saleId]);
                doc_move_party($pdo, 'sale', $saleId, $oldCust, (int)$in['customerId']);   // دفتر شخص قبلی هم عوض شود
            } else {
                $stmt = $pdo->prepare("INSERT INTO sales (customer_id, owner_user_id, year, month, day, product_reason, why_us_reason) VALUES (?,?,?,?,?,?,?)");
                $stmt->execute([(int)$in['customerId'], !empty($in['ownerId']) ? (int)$in['ownerId'] : null, $in['year'], $in['month'], $in['day'], $in['productReason'] ?? '', $in['whyUsReason'] ?? '']);
                $saleId = (int)$pdo->lastInsertId();
            }
            cfb_mirror_sale($pdo, $saleId, (int)$in['customerId'], $in['year'], $in['month'], $in['day'], $in['productReason'] ?? '', $in['whyUsReason'] ?? '');
            try { $pdo->prepare("UPDATE sales SET doc_type=?, ref_id=? WHERE id=?")->execute([$docType, $refId, $saleId]); } catch (PDOException $e) {}
            // صدور حواله (0034): خاموش = بدون اثر بر موجودی
            if (array_key_exists('stockMove', $in)) { try { $pdo->prepare("UPDATE sales SET stock_move=? WHERE id=?")->execute([empty($in['stockMove']) ? 0 : 1, $saleId]); } catch (PDOException $e) {} }
            // فاکتور خدمات (0039): با ردیف لوازم جانبی هم «خدمات» می‌ماند؛ ثبت‌کننده فقط بار اول
            if (array_key_exists('isService', $in)) { try { $pdo->prepare("UPDATE sales SET is_service=? WHERE id=?")->execute([empty($in['isService']) ? 0 : 1, $saleId]); } catch (PDOException $e) {} }
            if (array_key_exists('warranty', $in)) { try { $pdo->prepare("UPDATE sales SET warranty=? WHERE id=?")->execute([empty($in['warranty']) ? 0 : 1, $saleId]); } catch (PDOException $e) {} }
            doc_approval_touch($pdo, 'sales', $saleId, sale_entity($docType, !empty($in['isService'])), empty($in['id']));
            if (empty($in['id'])) { try { $pdo->prepare("UPDATE sales SET created_by=? WHERE id=?")->execute([(int)$_SESSION['user_id'], $saleId]); } catch (PDOException $e) {} }
            // شمارهٔ فاکتور پشت‌سرهم؛ پیش‌فاکتور شماره ندارد و با تبدیل به فاکتور شماره می‌گیرد
            if ($docType !== 'proforma' && $wantNo) $pdo->prepare("UPDATE sales SET invoice_no=? WHERE id=?")->execute([$wantNo, $saleId]);
            if ($docType !== 'proforma') $pdo->prepare("UPDATE sales SET invoice_no = (SELECT n FROM (SELECT COALESCE(MAX(invoice_no), 0) + 1 AS n FROM sales) x) WHERE id=? AND invoice_no IS NULL")->execute([$saleId]);
            // تخفیف/مالیات
            $modeOf = function ($v) { return in_array($v, ['amount', 'percent'], true) ? $v : null; };
            $discMode = $modeOf($in['discountMode'] ?? null);
            $taxMode = $modeOf($in['taxMode'] ?? null);
            $pdo->prepare("UPDATE sales SET discount_mode=?, tax_mode=? WHERE id=?")->execute([$discMode, $taxMode, $saleId]);
            // توضیحات فاکتور
            $pdo->prepare("UPDATE sales SET note=? WHERE id=?")->execute([mb_substr((string)($in['note'] ?? ''), 0, 2000), $saleId]);
            // انبار (0007): کالاهای انباری این فاکتور از این انبار خارج می‌شوند
            if (array_key_exists('warehouseId', $in)) {
                try { $pdo->prepare("UPDATE sales SET warehouse_id=? WHERE id=?")->execute([!empty($in['warehouseId']) ? (int)$in['warehouseId'] : null, $saleId]); } catch (PDOException $e) {}
            }
            $itemStmt = $pdo->prepare("INSERT INTO sale_items (sale_id, product_id, product_name, serial, price, qty, discount, tax) VALUES (?,?,?,?,?,?,?,?)");
            $warStmt = null; try { $warStmt = $pdo->prepare("UPDATE sale_items SET warranty_id=? WHERE id=?"); } catch (PDOException $e) {}
            $total = 0;
            $names = []; $covSum = 0; $covNames = [];
            $svcInv = $docType === 'invoice' && !empty($in['isService']);   // ردیف «مشمول گارانتی» فقط در فاکتور خدمات
            foreach ($in['items'] as $item) {
                $productId = !empty($item['productId']) ? (int)$item['productId'] : null;
                $price = (int)$item['price'];
                $qty = max(1, abs((int)$item['qty']));
                $serial = mb_substr((string)($item['serial'] ?? ''), 0, 255);
                // همان محاسبهٔ saleLineCalc در index.php: تخفیف از مبلغ ردیف، مالیات روی مبلغ پس از تخفیف
                $base = $price * $qty;
                $dv = max(0, (float)($item['discount'] ?? 0));
                $tv = max(0, (float)($item['tax'] ?? 0));
                $disc = $discMode === null ? 0 : (int)min($base, round($discMode === 'percent' ? $base * min($dv, 100) / 100 : $dv));
                $tax = $taxMode === null ? 0 : (int)round($taxMode === 'percent' ? ($base - $disc) * $tv / 100 : $tv);
                $itemStmt->execute([$saleId, $productId, $item['productName'], $serial, $price, $sign * $qty, $discMode ? $dv : 0, $taxMode ? $tv : 0]);
                // گارانتی ردیف (0026)
                $iid = (int)$pdo->lastInsertId();
                if (!empty($item['warrantyId']) && $warStmt) { try { $warStmt->execute([(int)$item['warrantyId'], $iid]); } catch (PDOException $e) {} }
                // انبار ردیف (0099)؛ خالی = انبار فاکتور
                if (!empty($item['warehouseId'])) { try { $pdo->prepare("UPDATE sale_items SET warehouse_id=? WHERE id=?")->execute([(int)$item['warehouseId'], $iid]); } catch (PDOException $e) {} }
                if ($svcInv && !empty($item['warrantyCover'])) {   // مشمول گارانتی: مبلغ ردیف صفر؛ هزینه‌اش پرداخت می‌شود و مشتری بدهکار نمی‌شود
                    try { $pdo->prepare("UPDATE sale_items SET warranty_cover=1 WHERE id=?")->execute([$iid]); } catch (PDOException $e) {}
                    $covSum += $base - $disc; $covNames[] = $item['productName'];
                } else $total += $sign * ($base - $disc + $tax);
                $names[] = $item['productName'];
            }
            $wacc = !empty($in['warrantyAcc']) ? (int)$in['warrantyAcc'] : 0;
            try { $pdo->prepare("UPDATE sales SET warranty_acc=? WHERE id=?")->execute([$covSum > 0 ? $wacc : null, $saleId]); } catch (PDOException $e) {}
            if ($docType !== 'proforma') sale_warranty_payment($pdo, $saleId, (int)$covSum, $wacc, (string)$in['year'], (string)$in['month'], (string)$in['day'], implode('، ', $covNames));
            if ($docType === 'proforma') {
                $pdo->prepare("DELETE FROM customer_purchases WHERE sale_id=?")->execute([$saleId]);
            } elseif (empty($in['id'])) {
                $legacyStmt = $pdo->prepare("INSERT INTO customer_purchases (customer_id, sale_id, amount, product, year, month, day) VALUES (?,?,?,?,?,?,?)");
                $legacyStmt->execute([(int)$in['customerId'], $saleId, $total, implode('، ', $names), $in['year'], $in['month'], $in['day']]);
            } else {
                $existing = $pdo->prepare("SELECT id FROM customer_purchases WHERE sale_id=?");
                $existing->execute([$saleId]);
                if ($existing->fetch()) {
                    $legacyStmt = $pdo->prepare("UPDATE customer_purchases SET customer_id=?, amount=?, product=?, year=?, month=?, day=? WHERE sale_id=?");
                    $legacyStmt->execute([(int)$in['customerId'], $total, implode('، ', $names), $in['year'], $in['month'], $in['day'], $saleId]);
                } else {
                    $legacyStmt = $pdo->prepare("INSERT INTO customer_purchases (customer_id, sale_id, amount, product, year, month, day) VALUES (?,?,?,?,?,?,?)");
                    $legacyStmt->execute([(int)$in['customerId'], $saleId, $total, implode('، ', $names), $in['year'], $in['month'], $in['day']]);
                }
            }
            // سریال‌ها (0026): فاکتور = خروج، برگشت از فروش = ورود دوباره؛ پیش‌فاکتور بی‌اثر
            $cust = (int)$in['customerId']; $dkS = fin_date_key($in['year'], $in['month'], $in['day']);
            $whS = !empty($in['warehouseId']) ? (int)$in['warehouseId'] : null;
            if ($docType === 'proforma') serial_sync($pdo, "s:$saleId", 'out', $dkS, $cust, $whS, []);
            else serial_sync($pdo, ($docType === 'return' ? 'sr:' : 's:') . $saleId, $docType === 'return' ? 'in' : 'out', $dkS, $cust, $whS,
                serial_rows($pdo, $in['items'], 'productId', 'qty', 'serial', 'فروش'), true);
            // موجودی منفی: فاکتور فروش کالا بیش از موجودی صادر نمی‌شود (فقط پیش‌فاکتور)، مگر «فروش با موجودی منفی» در تنظیمات روشن باشد
            if ($docType === 'invoice' && (!array_key_exists('stockMove', $in) || !empty($in['stockMove'])) && !neg_stock_allowed($pdo)) {
                $whCheck = $whS ?: inv_main_wh($pdo); $seenP = [];
                foreach ($in['items'] as $item) {
                    $pid = !empty($item['productId']) ? (int)$item['productId'] : 0;
                    if (!$pid || isset($seenP[$pid])) continue;
                    $seenP[$pid] = 1;
                    $ps = $pdo->prepare("SELECT name, is_stock FROM products WHERE id=?"); $ps->execute([$pid]); $pr = $ps->fetch();
                    if (!$pr || (isset($pr['is_stock']) && $pr['is_stock'] !== null && (int)$pr['is_stock'] === 0)) continue;
                    if (inv_wh_qty($pdo, $pid, $whCheck, $dkS) < 0) throw new DentikUserError('موجودی «' . $pr['name'] . '» کافی نیست؛ برای کالای بدون موجودی فقط پیش‌فاکتور صادر می‌شود (یا در حسابداری › تنظیمات، فروش با موجودی منفی را فعال کنید)');
                }
            }
            $pdo->commit();
            reply(['ok' => true, 'id' => $saleId]);
        } catch (Exception $e) {
            $pdo->rollBack();
            fail($e instanceof DentikUserError ? $e->getMessage() : 'خطا در ثبت فروش', $e instanceof DentikUserError ? 400 : 500);
        }
    }
    case 'sales_delete': {
        require_login();
        $in = input();
        $st = $pdo->prepare("SELECT doc_type, is_service, owner_user_id, created_by FROM sales WHERE id=?"); $st->execute([(int)($in['id'] ?? 0)]); $os = $st->fetch();
        if (!$os) fail('فاکتور یافت نشد', 404);
        $oe = sale_entity($os['doc_type'], $os['is_service']);
        need($pdo, "$oe.delete"); need_scope($pdo, $oe, $os['owner_user_id'], $os['created_by']);
        block_if_related($pdo, 'این فاکتور', [['دریافت', "SELECT COUNT(*) FROM fin_transactions WHERE sale_id=?", [(int)$in['id']], "SELECT CONCAT('دریافت ', doc_no) FROM fin_transactions WHERE sale_id=? ORDER BY id DESC LIMIT 8"]]);
        // دریافت‌های این فاکتور حذف نمی‌شوند؛ پیش‌دریافتِ مشتری می‌مانند
        try { $pdo->prepare("UPDATE fin_transactions SET sale_id=NULL WHERE sale_id=?")->execute([$in['id']]); } catch (PDOException $e) {}
        // سند پرداخت هزینهٔ گارانتی همین فاکتور هم با آن حذف می‌شود (اگر قفل یا تطبیق‌شده باشد، حذف فاکتور مجاز نیست)
        try { $wt = $pdo->prepare("SELECT id, locked_at, reconciled FROM fin_transactions WHERE warranty_sale_id=?"); $wt->execute([(int)$in['id']]);
            foreach ($wt->fetchAll() as $w) { if (!empty($w['locked_at']) || !empty($w['reconciled'])) fail('سند پرداخت هزینهٔ گارانتی این فاکتور قفل یا تطبیق‌شده است؛ اول آن را باز کنید'); $pdo->prepare("DELETE FROM fin_transactions WHERE id=?")->execute([$w['id']]); } } catch (PDOException $e) {}
        $pdo->prepare("DELETE FROM customer_purchases WHERE sale_id=?")->execute([$in['id']]);
        foreach (['s:', 'sr:'] as $pre) serial_sync($pdo, $pre . (int)$in['id'], 'out', 0, null, null, []);
        $stmt = $pdo->prepare("DELETE FROM sales WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }
}
