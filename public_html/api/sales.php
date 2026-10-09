<?php
// Dentik API — فروش: اشخاص و فروش‌ها
// Included by api.php; reply() and fail() end the request, so the first matching case is the only one that runs.

switch ($action) {
    // ---------- CUSTOMERS (مشتریان) ----------
    case 'customers_list': {
        require_login();
        reply($pdo->query("SELECT * FROM customers ORDER BY id DESC")->fetchAll());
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
            $pdo->commit();
            reply(['ok' => true, 'id' => $saleId]);
        } catch (Exception $e) {
            $pdo->rollBack();
            fail('خطا در ثبت فروش', 500);
        }
    }
    case 'sales_delete': {
        require_login();
        $in = input();
        require_cap($pdo, 'sales__delete');
        // دریافت‌های این فاکتور حذف نمی‌شوند؛ پیش‌دریافتِ مشتری می‌مانند
        try { $pdo->prepare("UPDATE fin_transactions SET sale_id=NULL WHERE sale_id=?")->execute([$in['id']]); } catch (PDOException $e) {}
        $pdo->prepare("DELETE FROM customer_purchases WHERE sale_id=?")->execute([$in['id']]);
        $stmt = $pdo->prepare("DELETE FROM sales WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }
}
