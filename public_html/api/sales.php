<?php
// Dentik API — فروش: اشخاص و فروش‌ها
// Included by api.php; reply() and fail() end the request, so the first matching case is the only one that runs.

switch ($action) {
    // ---------- CUSTOMERS (مشتریان) ----------
    case 'customers_list': {
        require_login();
        // شخصِ ادغام‌شده در شخص دیگر (0021) در فهرست‌ها نمی‌آید؛ همین‌جا کنار گذاشته می‌شود تا حجم کمتر شود
        // فقط ستون‌هایی که برنامه می‌خواند (۲۸ هزار شخص: حجم و زمان کمتر)
        $cols = 'id, name, phone, city, address, birth_year, birth_month, birth_day, channel_id, acq_year, acq_month, acq_day, owner_user_id, occupation, national_id, note, person_type, referrer_id, company';
        try { reply($pdo->query("SELECT $cols FROM customers WHERE merged_into IS NULL ORDER BY id DESC")->fetchAll()); }
        catch (PDOException $e) { reply($pdo->query("SELECT * FROM customers ORDER BY id DESC")->fetchAll()); }
    }

    // ---------- گارانتی (0026): انواع گارانتی، و جزئیات چاپ فاکتور ----------
    case 'warranties_list': {
        require_login();
        try { reply($pdo->query("SELECT * FROM warranties ORDER BY sort_order, id")->fetchAll()); } catch (PDOException $e) { reply([]); }
    }
    case 'warranties_save': {
        require_cap($pdo, 'sales__warranty');
        $in = input(); $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 150);
        if ($title === '') fail('عنوان گارانتی را بنویسید');
        $vals = [$title, max(0, min(240, (int)($in['months'] ?? 12))), (string)($in['terms'] ?? ''), mb_substr(implode(',', array_filter(array_map('trim', (array)($in['categories'] ?? [])))), 0, 500) ?: null, !empty($in['active']) || !array_key_exists('active', $in) ? 1 : 0];
        if (!empty($in['id'])) { $vals[] = (int)$in['id']; $pdo->prepare("UPDATE warranties SET title=?, months=?, terms=?, categories=?, active=? WHERE id=?")->execute($vals); reply(['ok' => true, 'id' => (int)$in['id']]); }
        $pdo->prepare("INSERT INTO warranties (title, months, terms, categories, active) VALUES (?,?,?,?,?)")->execute($vals);
        reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
    }
    case 'warranties_delete': {   // گارانتی‌ای که روی فاکتوری ثبت شده فقط غیرفعال می‌شود
        require_cap($pdo, 'sales__warranty');
        $id = (int)(input()['id'] ?? 0);
        $st = $pdo->prepare("SELECT COUNT(*) FROM sale_items WHERE warranty_id=?"); $st->execute([$id]);
        if ((int)$st->fetchColumn()) { $pdo->prepare("UPDATE warranties SET active=0 WHERE id=?")->execute([$id]); reply(['ok' => true, 'deactivated' => true]); }
        $pdo->prepare("DELETE FROM warranties WHERE id=?")->execute([$id]);
        reply(['ok' => true]);
    }
    case 'sale_print_meta_save': {
        require_cap($pdo, ['sales', 'sales__add', 'sales__edit']);
        $in = input();
        try { $pdo->prepare("UPDATE sales SET print_meta=? WHERE id=?")->execute([mb_substr(json_encode($in['meta'] ?? [], JSON_UNESCAPED_UNICODE), 0, 20000), (int)($in['id'] ?? 0)]); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }

    case 'customers_save': {
        require_login();
        $in = input();
        require_cap($pdo, !empty($in['id']) ? 'persons__edit' : ['persons__add', 'sales__add']);
        $ownerId = !empty($in['ownerId']) ? (int)$in['ownerId'] : null;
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
        require_cap($pdo, 'persons__delete');
        $stmt = $pdo->prepare("DELETE FROM customers WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    case 'purchases_list': {
        require_login();
        reply($pdo->query("SELECT * FROM customer_purchases ORDER BY id DESC")->fetchAll());
    }

    case 'purchases_save': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("INSERT INTO customer_purchases (customer_id, amount, product, year, month, day) VALUES (?,?,?,?,?,?)");
        $stmt->execute([(int)$in['customerId'], (int)$in['amount'], $in['product'] ?? '', $in['year'], $in['month'], $in['day']]);
        reply(['ok' => true]);
    }

    case 'purchases_delete': {
        require_login();
        $in = input();
        $stmt = $pdo->prepare("DELETE FROM customer_purchases WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- SALES (فروش — فاکتوری) ----------
    // فاکتور نرم‌افزار قبلی: اقلام و مبلغ همان سند حسابداری قبلی است؛ فقط فروشنده، توضیحات و دلایل قابل تغییر است
    case 'sale_meta_save': {
        require_cap($pdo, 'sales__edit');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $id = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT locked_at FROM sales WHERE id=?"); $st->execute([$id]); $row = $st->fetch();
        if (!$row) fail('فاکتور یافت نشد', 404);
        if (!empty($row['locked_at'])) fail('این سند تأیید و قفل شده است', 403);
        $pdo->prepare("UPDATE sales SET owner_user_id=?, note=?, product_reason=?, why_us_reason=? WHERE id=?")->execute([!empty($in['ownerId']) ? (int)$in['ownerId'] : null, mb_substr((string)($in['note'] ?? ''), 0, 2000), (string)($in['productReason'] ?? ''), (string)($in['whyUsReason'] ?? ''), $id]);
        reply(['ok' => true]);
    }
    case 'sales_list': {
        require_login();
        reply($pdo->query("
            SELECT s.*, c.name AS customer_name, u.full_name AS owner_name
            FROM sales s LEFT JOIN customers c ON c.id = s.customer_id LEFT JOIN users u ON u.id = s.owner_user_id
            ORDER BY s.id DESC
        ")->fetchAll());
    }
    case 'sale_items_list': {
        require_login();
        reply($pdo->query("SELECT * FROM sale_items")->fetchAll());
    }
    case 'sales_save': {
        require_login();
        $in = input();
        require_cap($pdo, !empty($in['id']) ? 'sales__edit' : ['sales__add', 'persons__purchase']);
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
                $stmt = $pdo->prepare("UPDATE sales SET customer_id=?, owner_user_id=?, year=?, month=?, day=?, product_reason=?, why_us_reason=? WHERE id=?");
                $stmt->execute([(int)$in['customerId'], !empty($in['ownerId']) ? (int)$in['ownerId'] : null, $in['year'], $in['month'], $in['day'], $in['productReason'] ?? '', $in['whyUsReason'] ?? '', $saleId]);
                $pdo->prepare("DELETE FROM sale_items WHERE sale_id=?")->execute([$saleId]);
            } else {
                $stmt = $pdo->prepare("INSERT INTO sales (customer_id, owner_user_id, year, month, day, product_reason, why_us_reason) VALUES (?,?,?,?,?,?,?)");
                $stmt->execute([(int)$in['customerId'], !empty($in['ownerId']) ? (int)$in['ownerId'] : null, $in['year'], $in['month'], $in['day'], $in['productReason'] ?? '', $in['whyUsReason'] ?? '']);
                $saleId = (int)$pdo->lastInsertId();
            }
            try { $pdo->prepare("UPDATE sales SET doc_type=?, ref_id=? WHERE id=?")->execute([$docType, $refId, $saleId]); } catch (PDOException $e) {}
            // صدور حواله (0034): خاموش = بدون اثر بر موجودی
            if (array_key_exists('stockMove', $in)) { try { $pdo->prepare("UPDATE sales SET stock_move=? WHERE id=?")->execute([empty($in['stockMove']) ? 0 : 1, $saleId]); } catch (PDOException $e) {} }
            // فاکتور خدمات (0039): با ردیف لوازم جانبی هم «خدمات» می‌ماند؛ ثبت‌کننده فقط بار اول
            if (array_key_exists('isService', $in)) { try { $pdo->prepare("UPDATE sales SET is_service=? WHERE id=?")->execute([empty($in['isService']) ? 0 : 1, $saleId]); } catch (PDOException $e) {} }
            if (empty($in['id'])) { try { $pdo->prepare("UPDATE sales SET created_by=? WHERE id=?")->execute([(int)$_SESSION['user_id'], $saleId]); } catch (PDOException $e) {} }
            // شمارهٔ فاکتور پشت‌سرهم؛ پیش‌فاکتور شماره ندارد و با تبدیل به فاکتور شماره می‌گیرد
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
            $names = [];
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
                if (!empty($item['warrantyId']) && $warStmt) { $iid = (int)$pdo->lastInsertId(); try { $warStmt->execute([(int)$item['warrantyId'], $iid]); } catch (PDOException $e) {} }
                $total += $sign * ($base - $disc + $tax);
                $names[] = $item['productName'];
            }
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
        require_cap($pdo, 'sales__delete');
        // دریافت‌های این فاکتور حذف نمی‌شوند؛ پیش‌دریافتِ مشتری می‌مانند
        try { $pdo->prepare("UPDATE fin_transactions SET sale_id=NULL WHERE sale_id=?")->execute([$in['id']]); } catch (PDOException $e) {}
        $pdo->prepare("DELETE FROM customer_purchases WHERE sale_id=?")->execute([$in['id']]);
        foreach (['s:', 'sr:'] as $pre) serial_sync($pdo, $pre . (int)$in['id'], 'out', 0, null, null, []);
        $stmt = $pdo->prepare("DELETE FROM sales WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }
}
