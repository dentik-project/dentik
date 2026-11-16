<?php
// Dentik API — محصول: محصولات، دسته‌بندی‌ها، تصمیمات تأمین، خرید و انبار
// Included by api.php; reply() and fail() end the request, so the first matching case is the only one that runs.

switch ($action) {
    // ---------- PRODUCTS (لیست محصولات) ----------
    case 'product_next_code': {
        need($pdo, 'product.view');
        reply(['code' => product_next_code($pdo, (string)($_GET['category'] ?? ''), ($_GET['stock'] ?? '1') !== '0')]);
    }
    // واحد کالا (0123): فهرست واحدها و افزودن واحد تازه
    case 'product_units_list': {
        require_login();
        try { reply(array_map(fn($r) => $r['name'], $pdo->query("SELECT name FROM product_units ORDER BY sort_order, id")->fetchAll())); } catch (PDOException $e) { reply(['عدد']); }
    }
    case 'product_units_add': {
        need($pdo, 'product.edit'); $n = mb_substr(trim((string)(input()['name'] ?? '')), 0, 30); if ($n === '') fail('نام واحد را بنویسید');
        $pdo->prepare("INSERT IGNORE INTO product_units (name, sort_order) SELECT ?, COALESCE(MAX(sort_order),0)+1 FROM product_units")->execute([$n]); reply(['ok' => true, 'name' => $n]);
    }
    case 'products_list': {
        require_login();
        reply($pdo->query("SELECT * FROM products ORDER BY category, name")->fetchAll());
    }
    // یکدست کردن نام کالاها: فقط نام کالا؛ ردیف فاکتورها نام زمان ثبت خودشان را نگه می‌دارند
    case 'products_rename': {
        need($pdo, 'product.edit');
        $st = $pdo->prepare("UPDATE products SET name=? WHERE id=?"); $n = 0;
        foreach ((array)(input()['items'] ?? []) as $it) { $name = mb_substr(trim((string)($it['name'] ?? '')), 0, 150); if ($name === '') continue; $st->execute([$name, (int)($it['id'] ?? 0)]); $n += $st->rowCount(); }
        reply(['ok' => true, 'n' => $n]);
    }
    case 'products_save': {
        require_login();
        $in = input();
        need($pdo, !empty($in['id']) ? 'product.edit' : 'product.create');
        $priceUsd = ($in['priceUsd'] ?? '') !== '' ? $in['priceUsd'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE products SET category=?, name=?, price=?, price_usd=? WHERE id=?");
            $stmt->execute([$in['category'], $in['name'], (int)$in['price'], $priceUsd, $in['id']]);
            if (array_key_exists('unit', $in)) { try { $pdo->prepare("UPDATE products SET unit=? WHERE id=?")->execute([mb_substr(trim((string)$in['unit']), 0, 30) ?: null, (int)$in['id']]); } catch (PDOException $e) {} }
            save_product_stock_flag($pdo, (int)$in['id'], $in);
            save_product_planning($pdo, (int)$in['id'], $in);
            save_product_serial_flag($pdo, (int)$in['id'], $in);
            if (array_key_exists('active', $in)) { try { $pdo->prepare("UPDATE products SET active=? WHERE id=?")->execute([!empty($in['active']) ? 1 : 0, (int)$in['id']]); } catch (PDOException $e) {} }   // 0079
            reply(['ok' => true, 'id' => (int)$in['id']]);
        } else {
            // کد محصول خالی = کد دسته + شمارهٔ چهاررقمی بعدی (0012)
            $code = trim((string)($in['code'] ?? ''));
            if ($code === '') $code = product_next_code($pdo, (string)$in['category'], !array_key_exists('isStock', $in) || !empty($in['isStock']));
            $stmt = $pdo->prepare("INSERT INTO products (category, code, name, price, price_usd) VALUES (?,?,?,?,?)");
            $stmt->execute([$in['category'], $code, $in['name'], (int)$in['price'], $priceUsd]);
            $pid = (int)$pdo->lastInsertId();
            if (!empty($in['unit'])) { try { $pdo->prepare("UPDATE products SET unit=? WHERE id=?")->execute([mb_substr(trim((string)$in['unit']), 0, 30), $pid]); } catch (PDOException $e) {} }
            save_product_stock_flag($pdo, $pid, $in, false);   // کد همین الان با نوع درست ساخته شد
            save_product_planning($pdo, $pid, $in);
            save_product_serial_flag($pdo, $pid, $in);
            if (array_key_exists('active', $in)) { try { $pdo->prepare("UPDATE products SET active=? WHERE id=?")->execute([!empty($in['active']) ? 1 : 0, $pid]); } catch (PDOException $e) {} }
            reply(['ok' => true, 'id' => $pid]);
        }
    }
    // برنامهٔ خرید: مقدار اصلاح‌شدهٔ خرید هر کالا برای یک ماه (در table_settings با کلید plan:سال-ماه)
    case 'purchase_plan_save': {
        need($pdo, 'purchasePlan.edit');
        $in = input(); $key = 'plan:' . preg_replace('/[^0-9-]/', '', fa2en((string)($in['period'] ?? '')));
        if ($key === 'plan:') fail('ماه نامعتبر است');
        $q = []; foreach ((array)($in['qty'] ?? []) as $pid => $v) if ($v !== '' && $v !== null) $q[(string)(int)$pid] = max(0, (float)fa2en((string)$v));
        $pdo->prepare("INSERT INTO table_settings (table_key, config) VALUES (?,?) ON DUPLICATE KEY UPDATE config=VALUES(config)")->execute([$key, json_encode((object)$q)]);
        reply(['ok' => true]);
    }
    case 'price_settings_get': {
        require_login();
        $row = $pdo->query("SELECT * FROM price_settings WHERE id=1")->fetch();
        reply($row ?: []);
    }
    case 'bulk_price_update': {
        require_login();
        $in = input(); // {rate, prices: [{id, price}], year, month, day}
        need($pdo, 'product.price');
        $stmt = $pdo->prepare("UPDATE products SET price=? WHERE id=?");
        foreach ($in['prices'] as $p) {
            $stmt->execute([(int)$p['price'], (int)$p['id']]);
        }
        $pdo->prepare("UPDATE price_settings SET last_rate=?, updated_year=?, updated_month=?, updated_day=? WHERE id=1")
            ->execute([$in['rate'], $in['year'], $in['month'], $in['day']]);
        reply(['ok' => true]);
    }
    // لیست قیمت دسته‌جمعی (محصول › لیست قیمت): kind = buy (خرید کالا) | sell (فروش کالا) | service (خدمات)؛ rows = [{id, price, priceUsd}]؛ rate = نرخ دلار (اختیاری)
    case 'price_list_save': {
        require_login();
        $in = input();
        $kind = in_array($in['kind'] ?? '', ['buy', 'sell', 'service'], true) ? $in['kind'] : 'sell';
        need($pdo, ['buy' => 'priceBuy', 'sell' => 'priceSell', 'service' => 'priceService'][$kind] . '.edit');
        $sql = $kind === 'buy' ? "UPDATE products SET buy_price=?, buy_price_usd=? WHERE id=?" : "UPDATE products SET price=?, price_usd=? WHERE id=?";
        // نسخهٔ قبلی همین ردیف‌ها (و نرخ دلار) برای «بازگردانی قیمت‌ها» نگه داشته می‌شود
        try {
            $batch = (int)$pdo->query("SELECT COALESCE(MAX(batch),0)+1 FROM price_list_history")->fetchColumn();
            $cur = $kind === 'buy' ? "SELECT buy_price, buy_price_usd FROM products WHERE id=?" : "SELECT price, price_usd FROM products WHERE id=?";
            $sel = $pdo->prepare($cur); $ins = $pdo->prepare("INSERT INTO price_list_history (batch, kind, product_id, old_price, old_usd, created_by) VALUES (?,?,?,?,?,?)");
            $uid = (int)($_SESSION['user_id'] ?? 0);
            foreach ((array)($in['rows'] ?? []) as $r) { $sel->execute([(int)$r['id']]); $o = $sel->fetch(PDO::FETCH_NUM); if ($o) $ins->execute([$batch, $kind, (int)$r['id'], (int)$o[0], $o[1], $uid]); }
            if (!empty($in['rate'])) { $ps = $pdo->query("SELECT last_rate, updated_year, updated_month, updated_day FROM price_settings WHERE id=1")->fetch(PDO::FETCH_NUM);
                $pdo->prepare("INSERT INTO price_list_history (batch, kind, product_id, old_price, old_usd, old_ymd, created_by) VALUES (?,?,0,?,NULL,?,?)")->execute([$batch, $kind, (int)($ps[0] ?? 0), json_encode([$ps[1] ?? '', $ps[2] ?? '', $ps[3] ?? '']), $uid]); }
        } catch (PDOException $e) { /* جدول تاریخچه هنوز ساخته نشده (مایگریشن ۰۰۸۷) */ }
        $stmt = $pdo->prepare($sql); $n = 0;
        foreach ((array)($in['rows'] ?? []) as $r) {
            $usd = isset($r['priceUsd']) && $r['priceUsd'] !== '' && $r['priceUsd'] !== null ? (float)$r['priceUsd'] : null;
            $stmt->execute([max(0, (int)round((float)($r['price'] ?? 0))), $usd, (int)$r['id']]); $n += $stmt->rowCount();
        }
        if (!empty($in['rate'])) {
            try { $pdo->prepare("UPDATE price_settings SET last_rate=?, updated_year=?, updated_month=?, updated_day=? WHERE id=1")->execute([(float)$in['rate'], $in['year'] ?? '', $in['month'] ?? '', $in['day'] ?? '']); } catch (PDOException $e) {}
        }
        reply(['ok' => true, 'n' => $n]);
    }
    // بازگردانی: آخرین ذخیرهٔ لیست قیمت همین نوع را برمی‌گرداند (هر بار یک مرحله به عقب)
    case 'price_list_restore': {
        require_login();
        $in = input();
        $kind = in_array($in['kind'] ?? '', ['buy', 'sell', 'service'], true) ? $in['kind'] : 'sell';
        need($pdo, ['buy' => 'priceBuy', 'sell' => 'priceSell', 'service' => 'priceService'][$kind] . '.edit');
        $st = $pdo->prepare("SELECT MAX(batch) FROM price_list_history WHERE kind=?"); $st->execute([$kind]); $b = (int)$st->fetchColumn();
        if (!$b) fail('نسخهٔ قبلی برای بازگردانی نیست');
        $rows = $pdo->prepare("SELECT * FROM price_list_history WHERE batch=? AND kind=?"); $rows->execute([$b, $kind]);
        $sql = $kind === 'buy' ? "UPDATE products SET buy_price=?, buy_price_usd=? WHERE id=?" : "UPDATE products SET price=?, price_usd=? WHERE id=?";
        $up = $pdo->prepare($sql); $n = 0;
        foreach ($rows->fetchAll() as $r) {
            if ((int)$r['product_id'] === 0) { $d = json_decode((string)$r['old_ymd'], true) ?: ['', '', '']; try { $pdo->prepare("UPDATE price_settings SET last_rate=?, updated_year=?, updated_month=?, updated_day=? WHERE id=1")->execute([(float)$r['old_price'] ?: null, $d[0], $d[1], $d[2]]); } catch (PDOException $e) {} continue; }
            $up->execute([(int)$r['old_price'], $r['old_usd'] === null ? null : (float)$r['old_usd'], (int)$r['product_id']]); $n += $up->rowCount();
        }
        $pdo->prepare("DELETE FROM price_list_history WHERE batch=? AND kind=?")->execute([$b, $kind]);
        reply(['ok' => true, 'n' => $n]);
    }
    case 'products_delete': {
        require_login();
        $in = input();
        need($pdo, 'product.delete');
        $pid0 = (int)($in['id'] ?? 0);
        block_if_related($pdo, 'این کالا', [
            ['فاکتور فروش', "SELECT COUNT(*) FROM sale_items WHERE product_id=?", [$pid0], "SELECT CONCAT('فروش ', COALESCE(s.invoice_no, s.id)) FROM sale_items i JOIN sales s ON s.id=i.sale_id WHERE i.product_id=? ORDER BY s.id DESC LIMIT 8"],
            ['فاکتور خرید', "SELECT COUNT(*) FROM fin_purchase_items WHERE product_id=?", [$pid0], "SELECT CONCAT('خرید ', p.doc_no) FROM fin_purchase_items i JOIN fin_purchases p ON p.id=i.purchase_id WHERE i.product_id=? ORDER BY p.id DESC LIMIT 8"],
            ['سند انبار', "SELECT COUNT(*) FROM fin_stock_adjust WHERE product_id=?", [$pid0], "SELECT CONCAT('سند ', COALESCE(doc_no, id)) FROM fin_stock_adjust WHERE product_id=? ORDER BY id DESC LIMIT 8"]]);
        $stmt = $pdo->prepare("DELETE FROM products WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- PRODUCT CATEGORIES ----------
    case 'product_categories_list': {
        require_login();
        try { reply($pdo->query("SELECT * FROM product_categories ORDER BY code IS NULL, LENGTH(code), code, name")->fetchAll()); }
        catch (PDOException $e) { reply($pdo->query("SELECT * FROM product_categories ORDER BY name")->fetchAll()); }
    }
    case 'product_categories_save': {
        require_login();
        $in = input();
        need($pdo, !empty($in['id']) ? 'productCategory.edit' : 'productCategory.create');
        if (!empty($in['id'])) {
            $old = $pdo->prepare("SELECT name FROM product_categories WHERE id=?");
            $old->execute([$in['id']]);
            $oldName = $old->fetchColumn();
            $kind = in_array($in['kind'] ?? '', ['stock', 'service', 'both'], true) ? $in['kind'] : null;
            $stmt = $pdo->prepare("UPDATE product_categories SET name=? WHERE id=?");
            $stmt->execute([$in['name'], $in['id']]);
            if ($kind !== null) { try { $pdo->prepare("UPDATE product_categories SET kind=? WHERE id=?")->execute([$kind, $in['id']]); } catch (PDOException $e) {} }
            if ($oldName !== false && $oldName !== $in['name']) {
                $k = $kind ?? 'both';
                if ($kind === null) { try { $kq = $pdo->prepare("SELECT kind FROM product_categories WHERE id=?"); $kq->execute([$in['id']]); $k = (string)$kq->fetchColumn() ?: 'both'; } catch (PDOException $e) {} }
                $upd = $pdo->prepare("UPDATE products SET category=? WHERE category=?" . ($k === 'stock' ? ' AND is_stock=1' : ($k === 'service' ? ' AND is_stock=0' : '')));
                $upd->execute([$in['name'], $oldName]);
            }
            reply(['ok' => true, 'id' => (int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO product_categories (name) VALUES (?)");
            $stmt->execute([$in['name']]);
            $cid = (int)$pdo->lastInsertId();
            $kind = in_array($in['kind'] ?? '', ['stock', 'service', 'both'], true) ? $in['kind'] : 'stock';
            try { $pdo->prepare("UPDATE product_categories SET kind=? WHERE id=?")->execute([$kind, $cid]); } catch (PDOException $e) {}
            // کد دستهٔ تازه = بزرگ‌ترین کد عددی + ۱ (0012)
            try { $pdo->prepare("UPDATE product_categories SET code = (SELECT n FROM (SELECT COALESCE(MAX(CAST(code AS UNSIGNED)), 0) + 1 AS n FROM product_categories) x) WHERE id=? AND code IS NULL")->execute([$cid]); } catch (PDOException $e) {}
            reply(['ok' => true, 'id' => $cid]);
        }
    }
    case 'product_categories_delete': {
        require_login();
        $in = input();
        need($pdo, 'productCategory.delete');
        $row = $pdo->prepare("SELECT name FROM product_categories WHERE id=?");
        $row->execute([$in['id']]);
        $name = $row->fetchColumn();
        $k = 'both'; try { $kq = $pdo->prepare("SELECT kind FROM product_categories WHERE id=?"); $kq->execute([$in['id']]); $k = (string)$kq->fetchColumn() ?: 'both'; } catch (PDOException $e) {}
        if ($name !== false) {
            $clear = $pdo->prepare("UPDATE products SET category='' WHERE category=?" . ($k === 'stock' ? ' AND is_stock=1' : ($k === 'service' ? ' AND is_stock=0' : '')));
            $clear->execute([$name]);
        }
        $stmt = $pdo->prepare("DELETE FROM product_categories WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- PRODUCT SOURCING DECISIONS ----------
    case 'sourcing_list': {   // تصمیم‌های تأمین (برنامهٔ خرید)
        need($pdo, 'purchasePlan.view');
        reply($pdo->query("SELECT * FROM sourcing_decisions ORDER BY id DESC")->fetchAll());
    }
    case 'sourcing_save': {
        need($pdo, 'purchasePlan.edit');
        $in = input();
        $productId = !empty($in['productId']) ? (int)$in['productId'] : null;
        $segmentId = !empty($in['segmentId']) ? (int)$in['segmentId'] : null;
        $actionId = !empty($in['actionId']) ? (int)$in['actionId'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE sourcing_decisions SET product_id=?, segment_id=?, decision=?, decision_amount=?, reason=?, year=?, month=?, day=?, status=?, action_id=? WHERE id=?");
            $stmt->execute([$productId, $segmentId, $in['decision'], $in['decisionAmount'] ?? '', $in['reason'] ?? '', $in['year'], $in['month'], $in['day'], $in['status'] ?? 'pending', $actionId, $in['id']]);
            reply(['ok'=>true, 'id'=>(int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO sourcing_decisions (product_id, segment_id, decision, decision_amount, reason, year, month, day, status, action_id) VALUES (?,?,?,?,?,?,?,?,?,?)");
            $stmt->execute([$productId, $segmentId, $in['decision'], $in['decisionAmount'] ?? '', $in['reason'] ?? '', $in['year'], $in['month'], $in['day'], $in['status'] ?? 'pending', $actionId]);
            reply(['ok'=>true, 'id'=>(int)$pdo->lastInsertId()]);
        }
    }
    case 'sourcing_delete': {
        need($pdo, 'purchasePlan.edit');
        $in = input();
        $pdo->prepare("DELETE FROM sourcing_decisions WHERE id=?")->execute([$in['id']]);
        reply(['ok'=>true]);
    }
    case 'sourcing_set_status': {
        need($pdo, 'purchasePlan.edit');
        $in = input();
        $pdo->prepare("UPDATE sourcing_decisions SET status=? WHERE id=?")->execute([$in['status'], $in['id']]);
        reply(['ok'=>true]);
    }
    case 'okr_krs_list': {
        require_login();
        reply($pdo->query("SELECT * FROM okr_key_results ORDER BY id")->fetchAll());
    }
    case 'okr_krs_save': {
        require_login();
        $in = input();
        need($pdo, !empty($in['id']) ? 'objective.edit' : 'objective.create');
        $ownerId = !empty($in['ownerId']) ? (int)$in['ownerId'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE okr_key_results SET title=?, unit=?, baseline=?, target=?, current_value=?, owner_user_id=?, from_year=?, from_month=?, from_day=?, to_year=?, to_month=?, to_day=? WHERE id=?");
            $stmt->execute([$in['title'], $in['unit'] ?? '', $in['baseline'], $in['target'], $in['current'], $ownerId, ($in['fromYear'] ?? '') ?: null, ($in['fromMonth'] ?? '') ?: null, ($in['fromDay'] ?? '') ?: null, ($in['toYear'] ?? '') ?: null, ($in['toMonth'] ?? '') ?: null, ($in['toDay'] ?? '') ?: null, $in['id']]);
            reply(['ok'=>true, 'id'=>(int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO okr_key_results (objective_id, title, unit, baseline, target, current_value, owner_user_id, from_year, from_month, from_day, to_year, to_month, to_day) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)");
            $stmt->execute([(int)$in['objectiveId'], $in['title'], $in['unit'] ?? '', $in['baseline'], $in['target'], $in['current'], $ownerId, ($in['fromYear'] ?? '') ?: null, ($in['fromMonth'] ?? '') ?: null, ($in['fromDay'] ?? '') ?: null, ($in['toYear'] ?? '') ?: null, ($in['toMonth'] ?? '') ?: null, ($in['toDay'] ?? '') ?: null]);
            reply(['ok'=>true, 'id'=>(int)$pdo->lastInsertId()]);
        }
    }
    case 'okr_krs_delete': {
        require_login();
        $in = input();
        need($pdo, 'objective.delete');
        $stmt = $pdo->prepare("DELETE FROM okr_key_results WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok'=>true]);
    }

    case 'meeting_action_logs_list': {
        require_login();
        reply($pdo->query("SELECT * FROM meeting_action_logs ORDER BY id")->fetchAll());
    }

    case 'meeting_action_logs_save': {
        require_login();
        $in = input();
        need($pdo, 'task.report');
        $stmt = $pdo->prepare("INSERT INTO meeting_action_logs (action_id, year, month, day, note) VALUES (?,?,?,?,?)");
        $stmt->execute([(int)$in['actionId'], $in['year'], $in['month'], $in['day'], $in['note']]);
        reply(['ok' => true]);
    }

    case 'meeting_actions_delete': {
        require_login();
        $in = input();
        $row = $pdo->prepare("SELECT * FROM meeting_actions WHERE id=?");
        $row->execute([$in['id']]);
        $task = $row->fetch();
        if (!$task) fail('تسک پیدا نشد', 404);
        // تسکی که از فرایند، جلسه یا هدف ساخته شده فقط با دسترسی «حذف» تسک پاک می‌شود؛ تسک شخصی را سازنده‌اش همیشه می‌تواند پاک کند
        $fromElsewhere = !empty($task['origin_type']);
        if ($fromElsewhere) need($pdo, 'task.delete');
        // A user may always delete a task they created; anyone else's needs «حذف تسک دیگران».
        $isCreator = !$fromElsewhere && isset($task['created_by_user_id']) && (int)$task['created_by_user_id'] === (int)$_SESSION['user_id'];
        if (!$isCreator) { need($pdo, 'task.delete'); need_scope($pdo, 'task', $task['owner_user_id'] ?? null, $task['created_by_user_id'] ?? null, $task['observer_user_id'] ?? null); }
        $stmt = $pdo->prepare("DELETE FROM meeting_actions WHERE id=?");
        $stmt->execute([$in['id']]);
        try { $pdo->prepare("DELETE FROM task_referrals WHERE action_id=?")->execute([(int)$in['id']]); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }

    // ---------- خرید و انبار (add_purchases_inventory.sql) ----------
    // بانک تأمین‌کنندگان (0026)
    case 'supplier_profiles_list': {
        need($pdo, ['supplier.view', 'purchaseInvoice.view']);
        try { $out = []; foreach ($pdo->query("SELECT customer_id, data, updated_at FROM supplier_profiles")->fetchAll() as $r) $out[] = ['customerId' => (int)$r['customer_id'], 'data' => json_decode((string)$r['data'], true) ?: [], 'updatedAt' => $r['updated_at']]; reply($out); }
        catch (PDOException $e) { reply([]); }
    }
    case 'supplier_profile_save': {
        need($pdo, 'supplier.edit');
        $in = input(); $cid = (int)($in['customerId'] ?? 0); if (!$cid) fail('تأمین‌کننده مشخص نیست');
        $json = json_encode(is_array($in['data'] ?? null) ? $in['data'] : [], JSON_UNESCAPED_UNICODE); if (strlen($json) > 100000) fail('اطلاعات خیلی بزرگ است');
        try { $pdo->prepare("INSERT INTO supplier_profiles (customer_id, data, updated_by) VALUES (?,?,?) ON DUPLICATE KEY UPDATE data=VALUES(data), updated_by=VALUES(updated_by)")->execute([$cid, $json, $_SESSION['user_id'] ?? null]); }
        catch (PDOException $e) { fail('اول به‌روزرسانی دیتابیس 0026 را اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    // سریال‌ها (0026): همه با گردششان
    // ورود سریال کالاهای موجود از اکسل: هر ردیف = یک واحد موجود (کالا، انبار، سریال)؛ سریال تکراریِ موجود در انبار رد می‌شود.
    // کالایی که سریال گرفت «سریال‌دار» می‌شود. حرکت ورود با مرجع «si:دسته» ثبت می‌شود (موجودی کالا عوض نمی‌شود)
    case 'serials_import': {
        need($pdo, 'serial.import');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $rows = (array)(input()['rows'] ?? []); if (!$rows) fail('ردیفی با سریال در فایل نیست');
        [$y, $m, $d] = getCurrentPersianYMD_server(); $dk = fin_date_key($y, $m, $d); $ref = 'si:' . date('ymdHis');
        $okP = $pdo->prepare("SELECT id FROM products WHERE id=?");
        $find = $pdo->prepare("SELECT id, status FROM product_serials WHERE product_id=? AND serial=?");
        $insS = $pdo->prepare("INSERT INTO product_serials (product_id, serial, status, warehouse_id) VALUES (?,?,'in',?)");
        $insM = $pdo->prepare("INSERT INTO product_serial_moves (serial_id, dir, ref, date_key, party_id) VALUES (?,'in',?,?,NULL)");
        $added = 0; $skipped = []; $prods = [];
        $pdo->beginTransaction();
        try {
            foreach ($rows as $r) {
                $pid = (int)($r['productId'] ?? 0); $ser = trim(fa2en((string)($r['serial'] ?? ''))); $wh = (int)($r['whId'] ?? 0) ?: null;
                if (!$pid || $ser === '') continue;
                $okP->execute([$pid]); if (!$okP->fetchColumn()) { $skipped[] = "$ser (کالا پیدا نشد)"; continue; }
                $find->execute([$pid, $ser]); $ex = $find->fetch();
                if ($ex) { $skipped[] = $ser . ($ex['status'] === 'in' ? ' (همین الان در انبار است)' : ' (قبلاً ثبت شده)'); continue; }
                $insS->execute([$pid, $ser, $wh]); $insM->execute([(int)$pdo->lastInsertId(), $ref, $dk]); $added++; $prods[$pid] = 1;
            }
            if ($prods) { try { $pdo->exec("UPDATE products SET is_serial=1 WHERE id IN (" . implode(',', array_map('intval', array_keys($prods))) . ")"); } catch (PDOException $e) {} }
            $pdo->commit();
        } catch (Throwable $e) { $pdo->rollBack(); fail('ثبت نشد: ' . $e->getMessage(), 500); }
        reply(['ok' => true, 'added' => $added, 'skipped' => $skipped, 'products' => count($prods)]);
    }
    // محل استقرار و توضیحات یک سریال (0145)
    case 'serial_save': {
        need($pdo, 'serial.edit');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $id = (int)($in['id'] ?? 0); if (!$id) fail('سریال مشخص نیست');
        $loc = mb_substr(trim((string)($in['location'] ?? '')), 0, 190); $note = mb_substr(trim((string)($in['note'] ?? '')), 0, 255);
        try { $pdo->prepare("UPDATE product_serials SET location=?, note=? WHERE id=?")->execute([$loc === '' ? null : $loc, $note === '' ? null : $note, $id]); }
        catch (PDOException $e) { fail('اول به‌روزرسانی دیتابیس 0145 را اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    case 'serials_list': {
        require_login();
        try {
            try { $rows = $pdo->query("SELECT id, product_id, serial, status, warehouse_id, note, location FROM product_serials ORDER BY id")->fetchAll(); }
            catch (PDOException $e) { try { $rows = $pdo->query("SELECT id, product_id, serial, status, warehouse_id, note FROM product_serials ORDER BY id")->fetchAll(); } catch (PDOException $e2) { $rows = $pdo->query("SELECT id, product_id, serial, status, warehouse_id FROM product_serials ORDER BY id")->fetchAll(); } }
            $moves = $pdo->query("SELECT serial_id, dir, ref, date_key, party_id FROM product_serial_moves ORDER BY date_key, id")->fetchAll();
        } catch (PDOException $e) { reply(['ready' => false, 'serials' => [], 'moves' => []]); }
        reply(['ready' => true, 'serials' => $rows, 'moves' => $moves]);
    }
    case 'inv_data': {
        // خرید و اسناد انبار برای موجودی، بهای تمام‌شده و حسابداری لازم‌اند؛ «_v» = در دامنهٔ مشاهدهٔ همان نوع سند
        need($pdo, ['purchaseInvoice.view', 'purchaseReturn.view', 'stock.view', 'stockIn.view', 'stockOut.view', 'stockOpening.view', 'stockCount.view', 'stockTransfer.view', 'asset.view', 'receipt.view', 'payment.view', 'report.stock', 'report.product', 'report.purchase', 'report.statements']);
        $out = ['ready' => true];
        try {
            $out['purchases'] = scope_flag($pdo->query("SELECT * FROM fin_purchases ORDER BY date_key DESC, id DESC")->fetchAll(), fn($r) => purchase_entity($r['doc_type'] ?? 'invoice'), fn($r) => [$r['created_by'] ?? null]);
            $out['items'] = $pdo->query("SELECT * FROM fin_purchase_items ORDER BY purchase_id, id")->fetchAll();
            $out['adjust'] = scope_flag($pdo->query("SELECT * FROM fin_stock_adjust ORDER BY date_key, id")->fetchAll(), fn($r) => stock_entity($r['kind']), fn($r) => [$r['created_by'] ?? null]);
            try { $out['warehouses'] = $pdo->query("SELECT * FROM warehouses ORDER BY sort_order, id")->fetchAll(); } catch (PDOException $e) { $out['warehouses'] = []; }
            $out['paid'] = $pdo->query("SELECT purchase_id, SUM(IF(status='done', amount, 0)) AS paid, SUM(IF(status='done', 0, amount)) AS open FROM fin_transactions WHERE purchase_id IS NOT NULL GROUP BY purchase_id")->fetchAll();
            // a purchase from the old software (0020): what was paid there
            try { $out['paid'] = array_merge($out['paid'], $pdo->query("SELECT id AS purchase_id, COALESCE(legacy_paid,0) AS paid, 0 AS open FROM fin_purchases WHERE legacy=1")->fetchAll()); } catch (PDOException $e) {}
        } catch (PDOException $e) { $out = ['ready' => false, 'purchases' => [], 'items' => [], 'adjust' => [], 'paid' => []]; }
        $out['allUnits'] = fin_all_units($pdo);
        $out['myUnit'] = fin_my_unit($pdo);
        try {
            $out['categories'] = $pdo->query("SELECT * FROM fin_categories ORDER BY sort_order, id")->fetchAll();
            $v = $pdo->query("SELECT v FROM fin_settings WHERE k='vatRate'")->fetchColumn();
            $out['vatRate'] = $v === false ? null : (float)$v;
            $cm = $pdo->query("SELECT v FROM fin_settings WHERE k='costMethod'")->fetchColumn();
            $out['costMethod'] = $cm === 'avg' ? 'avg' : 'last';
            $out['allowNegStock'] = neg_stock_allowed($pdo);
        } catch (PDOException $e) { $out['categories'] = []; }
        reply($out);
    }
    // موجودی هر کالا (برای هشدار فروش بیش از موجودی؛ کاربر فروش هم می‌خواند)
    // بهای واحد موجودی اول دوره‌ای که بدون قیمت از نرم‌افزار قبلی آمده (فقط ردیف‌های opening با بهای صفر)
    case 'inv_opening_cost_save': {
        need($pdo, 'stockOpening.edit');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $st = $pdo->prepare("UPDATE fin_stock_adjust SET unit_cost=? WHERE id=? AND kind='opening' AND (unit_cost IS NULL OR unit_cost=0)"); $n = 0;
        foreach ((array)(input()['rows'] ?? []) as $r) { $c = (float)fa2en((string)($r['unitCost'] ?? 0)); if ($c > 0) { $st->execute([$c, (int)($r['id'] ?? 0)]); $n += $st->rowCount(); } }
        reply(['ok' => true, 'updated' => $n]);
    }
    case 'stock_levels': {
        require_login();
        try {
            $main = inv_main_wh($pdo);
            $rows = [];
            $add = function ($pid, $wh, $q) use (&$rows) { $rows[$pid][$wh] = ($rows[$pid][$wh] ?? 0) + (float)$q; };
            $st = $pdo->prepare("SELECT product_id, COALESCE(warehouse_id, ?) AS wh, to_warehouse_id AS toWh, kind, SUM(qty) AS q FROM fin_stock_adjust GROUP BY product_id, wh, toWh, kind");
            $st->execute([$main]);
            foreach ($st->fetchAll() as $r) {
                if ($r['kind'] === 'transfer') { $add($r['product_id'], (int)$r['wh'], -$r['q']); $add($r['product_id'], (int)$r['toWh'], $r['q']); }
                else $add($r['product_id'], (int)$r['wh'], $r['q']);
            }
            $st = $pdo->prepare("SELECT i.product_id, COALESCE(p.warehouse_id, ?) AS wh, SUM(i.qty) AS q FROM fin_purchase_items i JOIN fin_purchases p ON p.id=i.purchase_id WHERE i.kind='stock' AND COALESCE(p.stock_move,1)=1 GROUP BY i.product_id, wh");
            $st->execute([$main]);
            foreach ($st->fetchAll() as $r) $add($r['product_id'], (int)$r['wh'], $r['q']);
            try {   // پیش‌فاکتورها (0011) و فروش‌های بدون حواله (0034) اثری بر موجودی ندارند
                try {
                    $st = $pdo->prepare("SELECT si.product_id, COALESCE(s.warehouse_id, ?) AS wh, SUM(si.qty) AS q FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE si.product_id IS NOT NULL AND s.doc_type<>'proforma' AND s.stock_move=1 GROUP BY si.product_id, wh");
                    $st->execute([$main]);
                } catch (PDOException $e0) {
                    $st = $pdo->prepare("SELECT si.product_id, COALESCE(s.warehouse_id, ?) AS wh, SUM(si.qty) AS q FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE si.product_id IS NOT NULL AND s.doc_type<>'proforma' GROUP BY si.product_id, wh");
                    $st->execute([$main]);
                }
            } catch (PDOException $e) {
                $st = $pdo->prepare("SELECT si.product_id, COALESCE(s.warehouse_id, ?) AS wh, SUM(si.qty) AS q FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE si.product_id IS NOT NULL GROUP BY si.product_id, wh");
                $st->execute([$main]);
            }
            foreach ($st->fetchAll() as $r) $add($r['product_id'], (int)$r['wh'], -$r['q']);
            $stock = $pdo->query("SELECT id FROM products WHERE is_stock=1")->fetchAll(PDO::FETCH_COLUMN);
            $levels = []; $byWh = [];
            foreach ($stock as $pid) { $w = $rows[$pid] ?? []; $levels[$pid] = array_sum($w); $byWh[$pid] = $w ?: new stdClass(); }
        } catch (PDOException $e) { $levels = null; $byWh = null; }
        reply(['levels' => $levels, 'byWh' => $byWh]);
    }
    // ---------- انبارها ----------
    case 'warehouses_list': {
        require_login();
        try { reply($pdo->query("SELECT * FROM warehouses ORDER BY sort_order, id")->fetchAll()); }
        catch (PDOException $e) { reply([]); }
    }
    case 'warehouse_save': {
        need($pdo, !empty(input()['id']) ? 'warehouse.edit' : 'warehouse.create');
        $in = input();
        $name = trim(mb_substr((string)($in['name'] ?? ''), 0, 100));
        if ($name === '') fail('نام انبار را وارد کنید');
        $active = !array_key_exists('active', $in) || !empty($in['active']) ? 1 : 0;
        if (!empty($in['id'])) {
            if (!$active) {
                $n = (int)$pdo->query("SELECT COUNT(*) FROM warehouses WHERE active=1")->fetchColumn();
                $st = $pdo->prepare("SELECT active FROM warehouses WHERE id=?"); $st->execute([(int)$in['id']]);
                if ($n <= 1 && (int)$st->fetchColumn() === 1) fail('دست‌کم یک انبار باید فعال بماند');
            }
            $pdo->prepare("UPDATE warehouses SET name=?, active=? WHERE id=?")->execute([$name, $active, (int)$in['id']]);
            reply(['ok' => true, 'id' => (int)$in['id']]);
        }
        $sort = (int)$pdo->query("SELECT COALESCE(MAX(sort_order),0)+1 FROM warehouses")->fetchColumn();
        $pdo->prepare("INSERT INTO warehouses (name, active, sort_order) VALUES (?,?,?)")->execute([$name, $active, $sort]);
        reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
    }
    case 'warehouse_delete': {
        need($pdo, 'warehouse.delete');
        $id = (int)(input()['id'] ?? 0);
        $main = inv_main_wh($pdo);
        if ($id === $main) fail('انبار اصلی حذف نمی‌شود؛ می‌توانید نامش را عوض کنید');
        foreach (["SELECT 1 FROM fin_stock_adjust WHERE warehouse_id=? OR to_warehouse_id=? LIMIT 1", "SELECT 1 FROM fin_purchases WHERE warehouse_id=? OR warehouse_id=? LIMIT 1", "SELECT 1 FROM sales WHERE warehouse_id=? OR warehouse_id=? LIMIT 1"] as $q) {
            $st = $pdo->prepare($q); $st->execute([$id, $id]);
            if ($st->fetchColumn()) fail('این انبار در اسناد استفاده شده و حذف نمی‌شود؛ آن را غیرفعال کنید');
        }
        $pdo->prepare("DELETE FROM warehouses WHERE id=?")->execute([$id]);
        reply(['ok' => true]);
    }
    case 'inv_purchase_save': {
        require_login();
        $in = input();
        $id = (int)($in['id'] ?? 0);
        $pe = purchase_entity(($in['docType'] ?? '') === 'return' ? 'return' : 'invoice');
        $wantNo = null;   // شمارهٔ فاکتور خرید دستی (دسترسی «ویرایش شمارهٔ فاکتور»)؛ در همان سال تکراری نباشد
        if (isset($in['docNo']) && trim((string)$in['docNo']) !== '' && can($pdo, 'purchaseInvoice.number')) {
            $wantNo = (int)preg_replace('/\D/', '', fa2en((string)$in['docNo']));
            if ($wantNo <= 0) fail('شمارهٔ فاکتور باید عدد مثبت باشد');
            $st = $pdo->prepare("SELECT COUNT(*) FROM fin_purchases WHERE doc_no=? AND year=? AND id<>?"); $st->execute([$wantNo, fa2en((string)($in['year'] ?? '')), $id]);
            if ((int)$st->fetchColumn()) fail('این شمارهٔ فاکتور در همین سال برای خرید دیگری ثبت شده است');
        }
        if ($id) {
            $st = $pdo->prepare("SELECT doc_type, created_by FROM fin_purchases WHERE id=?"); $st->execute([$id]); $op = $st->fetch();
            if (!$op) fail('فاکتور یافت نشد', 404);
            $oe = purchase_entity($op['doc_type']);
            need($pdo, "$oe.edit"); need_scope($pdo, $oe, $op['created_by']);
            if ($oe !== $pe) need($pdo, "$pe.create");
        } else need($pdo, "$pe.create");
        $supplier = (int)($in['supplierId'] ?? 0);
        if (!$supplier) fail('تأمین‌کننده را انتخاب کنید');
        if (empty($in['year']) || empty($in['month']) || empty($in['day'])) fail('تاریخ را انتخاب کنید');
        $dk = fin_date_key($in['year'], $in['month'], $in['day']);
        $year = fa2en($in['year']);
        $unit = !empty($in['unitId']) ? (int)$in['unitId'] : null;
        if (!fin_all_units($pdo)) $unit = fin_my_unit($pdo) ?: fail('واحد شما در پروفایل کاربر مشخص نیست');
        if (!$unit) fail('واحد را انتخاب کنید');
        $wh = !empty($in['warehouseId']) ? (int)$in['warehouseId'] : inv_main_wh($pdo);
        if ($wh && !inv_wh_ok($pdo, $wh)) fail('انبار یافت نشد');
        $lock = fin_lock_key($pdo);
        if ($lock && $dk <= $lock) fail('اسناد تا تاریخ قفل دوره بسته شده‌اند');
        if ($id) {
            $st = $pdo->prepare("SELECT date_key FROM fin_purchases WHERE id=?"); $st->execute([$id]);
            $oldKey = $st->fetchColumn();
            if ($oldKey === false) fail('فاکتور یافت نشد', 404);
            if ($lock && (int)$oldKey <= $lock) fail('این فاکتور در دورهٔ قفل‌شده است');
        }
        // برگشت از خرید (0011): همان فاکتور با تعداد، تخفیف و مالیات منفی؛ ref_id = فاکتور اصلی
        $docType = ($in['docType'] ?? '') === 'return' ? 'return' : 'invoice';
        $refId = !empty($in['refId']) ? (int)$in['refId'] : null;
        $sign = $docType === 'return' ? -1 : 1;
        $items = []; $itemWh = []; $itemSub = [];
        foreach ((array)($in['items'] ?? []) as $it) {
            $kind = ($it['kind'] ?? '') === 'expense' ? 'expense' : 'stock';
            $qty = abs(round((float)fa2en($it['qty'] ?? 0), 2));
            $cost = (int)($it['unitCost'] ?? 0);
            if ($qty <= 0 || $cost < 0) continue;
            $pid = $kind === 'stock' || ($kind === 'expense' && ($it['subKind'] ?? '') === 'service') ? (int)($it['productId'] ?? 0) ?: null : null;   // ردیف خدمتِ محصولی هم شناسهٔ محصول را نگه می‌دارد (موجودی را تکان نمی‌دهد: همهٔ پرس‌وجوهای انبار kind='stock' می‌خواهند)
            $cid = $kind === 'expense' ? (int)($it['categoryId'] ?? 0) : null;
            if ($kind === 'stock' && !$pid) fail('برای هر ردیف کالا، کالا را انتخاب کنید');
            if ($kind === 'expense' && !$cid) fail('برای هر ردیف هزینه، سرفصل را انتخاب کنید');
            $items[] = [$kind, $pid, $cid, mb_substr((string)($it['description'] ?? ''), 0, 255), $sign * $qty, $cost, $sign * abs((int)($it['discount'] ?? 0)), $sign * abs((int)($it['tax'] ?? 0))];
            $itemSub[] = $kind === 'expense' && ($it['subKind'] ?? '') === 'service' ? 'service' : null;   // خدمات یا هزینه (هر دو در حسابداری «هزینه»)
            $itemWh[] = $kind === 'stock' && !empty($it['warehouseId']) ? (int)$it['warehouseId'] : null;   // انبار ردیف (0099)؛ خالی = انبار فاکتور
        }
        if (!$items) fail('حداقل یک ردیف با تعداد و مبلغ وارد کنید');
        // کنترل بودجه: کالا ← «خرید کالا»، هزینه ← سرفصل خودش (بدون مالیات)
        $byCat = [];
        try { $stockCat = (int)$pdo->query("SELECT id FROM fin_categories WHERE sys='stock'")->fetchColumn(); } catch (PDOException $e) { $stockCat = 0; }
        foreach ($items as $it) { $c = $it[0] === 'stock' ? $stockCat : $it[2]; if ($c) $byCat[$c] = ($byCat[$c] ?? 0) + (int)round($it[4] * $it[5] - $it[6]); }
        foreach ($byCat as $c => $amt) fin_budget_guard($pdo, $c, $unit, $year, $dk, $amt, 0, $id);
        try {
            $pdo->beginTransaction();
            $vals = [$supplier, $unit, $year, $in['month'], fa2en($in['day']), $dk, mb_substr(fa2en((string)($in['refNo'] ?? '')), 0, 60) ?: null, (string)($in['note'] ?? ''),
                mb_substr((string)($in['filePath'] ?? ''), 0, 255) ?: null, mb_substr((string)($in['fileName'] ?? ''), 0, 255) ?: null];
            $isEditPurchase = (bool)$id;
            if ($id) {
                $vals[] = $id;
                $os = $pdo->prepare("SELECT supplier_id FROM fin_purchases WHERE id=?"); $os->execute([$id]); $oldSup = (int)$os->fetchColumn();
                doc_legacy_retire($pdo, 'purchase', $id, $oldSup, true);
                doc_move_party($pdo, 'purchase', $id, $oldSup, $supplier);
                $pdo->prepare("UPDATE fin_purchases SET supplier_id=?, unit_id=?, year=?, month=?, day=?, date_key=?, ref_no=?, note=?, file_path=?, file_name=? WHERE id=?")->execute($vals);
                $pdo->prepare("DELETE FROM fin_purchase_items WHERE purchase_id=?")->execute([$id]);
            } else {
                $st = $pdo->prepare("SELECT COALESCE(MAX(doc_no),0)+1 FROM fin_purchases WHERE year=?"); $st->execute([$year]);
                $vals[] = (int)$st->fetchColumn(); $vals[] = $_SESSION['user_id'] ?? null;
                $pdo->prepare("INSERT INTO fin_purchases (supplier_id, unit_id, year, month, day, date_key, ref_no, note, file_path, file_name, doc_no, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")->execute($vals);
                $id = (int)$pdo->lastInsertId();
            }
            if ($wantNo) $pdo->prepare("UPDATE fin_purchases SET doc_no=? WHERE id=?")->execute([$wantNo, $id]);
            doc_approval_touch($pdo, 'fin_purchases', $id, purchase_entity($docType), !$isEditPurchase);
            if ($wh) { try { $pdo->prepare("UPDATE fin_purchases SET warehouse_id=? WHERE id=?")->execute([$wh, $id]); } catch (PDOException $e) {} }
            try { $pdo->prepare("UPDATE fin_purchases SET doc_type=?, ref_id=? WHERE id=?")->execute([$docType, $refId, $id]); } catch (PDOException $e) {}
            $ins = $pdo->prepare("INSERT INTO fin_purchase_items (purchase_id, kind, product_id, category_id, description, qty, unit_cost, discount, tax) VALUES (?,?,?,?,?,?,?,?,?)");
            $whRow = null; try { $whRow = $pdo->prepare("UPDATE fin_purchase_items SET warehouse_id=? WHERE id=?"); } catch (PDOException $e) {}
            $subRow = null; try { $subRow = $pdo->prepare("UPDATE fin_purchase_items SET sub_kind=? WHERE id=?"); } catch (PDOException $e) {}
            foreach ($items as $n => $it) { $ins->execute(array_merge([$id], $it)); $iid = (int)$pdo->lastInsertId();
                if (!empty($itemWh[$n]) && $whRow) { try { $whRow->execute([$itemWh[$n], $iid]); } catch (PDOException $e) {} }
                if (!empty($itemSub[$n]) && $subRow) { try { $subRow->execute([$itemSub[$n], $iid]); } catch (PDOException $e) {} } }
            $stockMove = !array_key_exists('stockMove', $in) || !empty($in['stockMove']);   // سند انبار خودکار؛ خاموش = موجودی انبار تغییر نمی‌کند
            try { $pdo->prepare("UPDATE fin_purchases SET stock_move=? WHERE id=?")->execute([$stockMove ? 1 : 0, $id]); } catch (PDOException $e) {}
            // سریال‌ها (0026): خرید = ورود، برگشت از خرید = خروج
            $stockIn = array_values(array_filter((array)($in['items'] ?? []), fn($it) => ($it['kind'] ?? '') !== 'expense'));
            serial_sync($pdo, ($docType === 'return' ? 'pr:' : 'p:') . $id, $docType === 'return' ? 'out' : 'in', $dk, $supplier, $wh, $stockMove ? serial_rows($pdo, $stockIn, 'productId', 'qty', 'serials', 'خرید') : []);
            $pdo->commit();
        } catch (DentikUserError $e) { if ($pdo->inTransaction()) $pdo->rollBack(); fail($e->getMessage()); }
        catch (PDOException $e) { if ($pdo->inTransaction()) $pdo->rollBack(); fail('جدول‌های خرید ساخته نشده‌اند — add_purchases_inventory.sql را اجرا کنید', 500); }
        reply(['ok' => true, 'id' => $id]);
    }
    case 'inv_purchase_delete': {
        require_login();
        $in = input();
        $pid = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT doc_type, created_by FROM fin_purchases WHERE id=?"); $st->execute([$pid]); $op = $st->fetch();
        if (!$op) fail('فاکتور یافت نشد', 404);
        block_if_related($pdo, 'این فاکتور خرید', [['پرداخت', "SELECT COUNT(*) FROM fin_transactions WHERE purchase_id=?", [$pid], "SELECT CONCAT('پرداخت ', doc_no) FROM fin_transactions WHERE purchase_id=? ORDER BY id DESC LIMIT 8"]]);
        need($pdo, purchase_entity($op['doc_type']) . '.delete'); need_scope($pdo, purchase_entity($op['doc_type']), $op['created_by']);
        $st = $pdo->prepare("SELECT date_key FROM fin_purchases WHERE id=?"); $st->execute([$pid]);
        $dk = $st->fetchColumn();
        $lock = fin_lock_key($pdo);
        if ($dk !== false && $lock && (int)$dk <= $lock) fail('این فاکتور در دورهٔ قفل‌شده است و حذف نمی‌شود');
        { $sp = $pdo->prepare("SELECT supplier_id FROM fin_purchases WHERE id=?"); $sp->execute([$pid]); doc_legacy_retire($pdo, 'purchase', $pid, (int)$sp->fetchColumn(), false); }
        $pdo->prepare("DELETE FROM fin_purchase_items WHERE purchase_id=?")->execute([$pid]);
        $pdo->prepare("DELETE FROM fin_purchases WHERE id=?")->execute([$pid]);
        foreach (['p:', 'pr:'] as $pre) serial_sync($pdo, $pre . $pid, 'in', 0, null, null, []);
        // پرداخت‌های این فاکتور حذف نمی‌شوند؛ پیش‌پرداخت به تأمین‌کننده می‌مانند
        try { $pdo->prepare("UPDATE fin_transactions SET purchase_id=NULL WHERE purchase_id=?")->execute([$pid]); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }
    case 'inv_adjust_save': {
        $in = input();
        $ae = stock_entity(($in['kind'] ?? '') === 'opening' ? 'opening' : 'adjust');
        need($pdo, !empty($in['id']) ? "$ae.edit" : "$ae.create");
        $qty = round((float)fa2en($in['qty'] ?? 0), 2);
        if (!(int)($in['productId'] ?? 0) || !$qty) fail('کالا و تعداد را وارد کنید');
        if (empty($in['year']) || empty($in['month']) || empty($in['day'])) fail('تاریخ را انتخاب کنید');
        $dk = fin_date_key($in['year'], $in['month'], $in['day']);
        $lock = fin_lock_key($pdo);
        if ($lock && $dk <= $lock) fail('اسناد تا تاریخ قفل دوره بسته شده‌اند');
        $kind = ($in['kind'] ?? '') === 'opening' ? 'opening' : 'adjust';
        $vals = [$kind, (int)$in['productId'], fa2en($in['year']), $in['month'], fa2en($in['day']), $dk, $qty, max(0, (int)($in['unitCost'] ?? 0)), mb_substr((string)($in['note'] ?? ''), 0, 255)];
        try {
            if (!empty($in['id'])) {
                $vals[] = (int)$in['id'];
                $pdo->prepare("UPDATE fin_stock_adjust SET kind=?, product_id=?, year=?, month=?, day=?, date_key=?, qty=?, unit_cost=?, note=? WHERE id=?")->execute($vals);
                reply(['ok' => true, 'id' => (int)$in['id']]);
            }
            $vals[] = $_SESSION['user_id'] ?? null;
            $pdo->prepare("INSERT INTO fin_stock_adjust (kind, product_id, year, month, day, date_key, qty, unit_cost, note, created_by) VALUES (?,?,?,?,?,?,?,?,?,?)")->execute($vals);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        } catch (PDOException $e) { fail('جدول‌های انبار ساخته نشده‌اند — add_purchases_inventory.sql را اجرا کنید', 500); }
    }
    case 'inv_adjust_delete': {
        require_login();
        $in = input();
        $st = $pdo->prepare("SELECT date_key, kind, created_by FROM fin_stock_adjust WHERE id=?"); $st->execute([(int)($in['id'] ?? 0)]);
        $ar = $st->fetch(); if (!$ar) fail('سند یافت نشد', 404);
        need($pdo, stock_entity($ar['kind']) . '.delete'); need_scope($pdo, stock_entity($ar['kind']), $ar['created_by']);
        $dk = $ar['date_key'];
        $lock = fin_lock_key($pdo);
        if ($dk !== false && $lock && (int)$dk <= $lock) fail('این سند در دورهٔ قفل‌شده است');
        $pdo->prepare("DELETE FROM fin_stock_adjust WHERE id=?")->execute([(int)($in['id'] ?? 0)]);
        reply(['ok' => true]);
    }
    // ---------- اسناد انبار: موجودی اول دوره، ورود، خروج، انتقال، انبارگردانی (چندردیفی؛ ردیف‌های یک سند doc_no مشترک دارند) ----------
    case 'inv_move_save': {
        require_login();
        $in = input();
        $kinds = ['opening', 'in', 'out', 'transfer', 'count'];
        $kind = in_array($in['kind'] ?? '', $kinds, true) ? $in['kind'] : fail('نوع سند نامعتبر است');
        need($pdo, stock_entity($kind) . (!empty($in['doc']) ? '.edit' : '.create'));
        if (empty($in['year']) || empty($in['month']) || empty($in['day'])) fail('تاریخ را انتخاب کنید');
        $year = fa2en($in['year']);
        $dk = fin_date_key($in['year'], $in['month'], $in['day']);
        $lock = fin_lock_key($pdo);
        if ($lock && $dk <= $lock) fail('اسناد تا تاریخ قفل دوره بسته شده‌اند');
        $wh = (int)($in['warehouseId'] ?? 0);
        if (!$wh || !inv_wh_ok($pdo, $wh)) fail('انبار را انتخاب کنید');
        $toWh = null;
        if ($kind === 'transfer') {
            $toWh = (int)($in['toWarehouseId'] ?? 0);
            if (!$toWh || !inv_wh_ok($pdo, $toWh)) fail('انبار مقصد را انتخاب کنید');
            if ($toWh === $wh) fail('انبار مبدأ و مقصد یکی است');
        }
        $reason = null;
        if ($kind === 'out') { $reason = in_array($in['reason'] ?? '', ['internal', 'sample', 'waste'], true) ? $in['reason'] : fail('علت خروج را انتخاب کنید'); }
        $note = mb_substr((string)($in['note'] ?? ''), 0, 255);
        // سند قبلی (ویرایش): [year, doc_no] یا یک ردیف قدیمیِ بدون شماره
        $old = $in['doc'] ?? null; $oldRows = [];
        if ($old) {
            if (!empty($old['docNo'])) { $st = $pdo->prepare("SELECT * FROM fin_stock_adjust WHERE year=? AND doc_no=?"); $st->execute([fa2en($old['year'] ?? ''), (int)$old['docNo']]); }
            elseif (!empty($old['ids']) && is_array($old['ids'])) { $ids = array_values(array_filter(array_map('intval', $old['ids']))); $st = $pdo->query("SELECT * FROM fin_stock_adjust WHERE doc_no IS NULL AND id IN (" . implode(',', $ids ?: [0]) . ")"); }   // سند قدیمیِ چندردیفی (انتقالی از نرم‌افزار قبلی)
            else { $st = $pdo->prepare("SELECT * FROM fin_stock_adjust WHERE id=? AND doc_no IS NULL"); $st->execute([(int)($old['id'] ?? 0)]); }
            $oldRows = $st->fetchAll();
            if (!$oldRows) fail('سند یافت نشد', 404);
            foreach ($oldRows as $r) {
                if ($lock && (int)$r['date_key'] <= $lock) fail('این سند در دورهٔ قفل‌شده است');
                need($pdo, stock_entity($r['kind']) . '.edit'); need_scope($pdo, stock_entity($r['kind']), $r['created_by']);
            }
        }
        $skip = $oldRows && $oldRows[0]['doc_no'] !== null ? [$oldRows[0]['year'], $oldRows[0]['doc_no']] : null;
        $rows = []; $seen = [];
        foreach ((array)($in['items'] ?? []) as $it) {
            $pid = (int)($it['productId'] ?? 0);
            if (!$pid) continue;
            if ($kind === 'count') {
                if (isset($seen[$pid])) fail('هر کالا در سند انبارگردانی فقط یک بار می‌آید');
                $seen[$pid] = 1;
                $counted = round((float)fa2en($it['counted'] ?? ''), 2);
                if ($counted < 0) fail('تعداد شمارش‌شده منفی نمی‌شود');
                $sys = inv_wh_qty($pdo, $pid, $wh, $dk, $skip);
                if ($oldRows && !$skip) foreach ($oldRows as $r) if ((int)$r['product_id'] === $pid) $sys -= (float)$r['qty'];
                $rows[] = [$pid, round($counted - $sys, 2), 0, $counted, $sys];
                continue;
            }
            $qty = round((float)fa2en($it['qty'] ?? 0), 2);
            if ($qty <= 0) fail('تعداد هر ردیف را وارد کنید');
            $cost = in_array($kind, ['opening', 'in'], true) ? max(0, (int)($it['unitCost'] ?? 0)) : 0;
            if ($kind === 'opening' && !$cost) fail('بهای واحد موجودی اول دوره را وارد کنید');
            $rows[] = [$pid, $kind === 'out' ? -$qty : $qty, $cost, null, null];
        }
        if (!$rows) fail('حداقل یک ردیف کالا وارد کنید');
        try {
            $pdo->beginTransaction();
            if ($skip && (string)$skip[0] === (string)$year) $docNo = (int)$skip[1];
            else { $st = $pdo->prepare("SELECT COALESCE(MAX(doc_no),0)+1 FROM fin_stock_adjust WHERE year=?"); $st->execute([$year]); $docNo = (int)$st->fetchColumn(); }
            $createdBy = $oldRows ? $oldRows[0]['created_by'] : ($_SESSION['user_id'] ?? null);
            if ($oldRows) { $del = $pdo->prepare("DELETE FROM fin_stock_adjust WHERE id=?"); foreach ($oldRows as $r) $del->execute([(int)$r['id']]); }
            $ins = $pdo->prepare("INSERT INTO fin_stock_adjust (kind, product_id, year, month, day, date_key, qty, unit_cost, note, created_by, doc_no, warehouse_id, to_warehouse_id, reason, counted, system_qty) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
            foreach ($rows as [$pid, $qty, $cost, $counted, $sys]) $ins->execute([$kind, $pid, $year, $in['month'], fa2en($in['day']), $dk, $qty, $cost, $note, $createdBy, $docNo, $wh, $toWh, $reason, $counted, $sys]);
            // فاکتور مرتبط حوالهٔ ورود/خروج (0013): فقط مرجع
            $ref = preg_match('/^[sp]:\d+$/', (string)($in['refDoc'] ?? '')) && in_array($kind, ['in', 'out'], true) ? $in['refDoc'] : null;
            try { $pdo->prepare("UPDATE fin_stock_adjust SET ref_doc=? WHERE year=? AND doc_no=?")->execute([$ref, $year, $docNo]); } catch (PDOException $e) {}
            // سریال‌ها (0026): موجودی اول دوره و حوالهٔ ورود = ورود، حوالهٔ خروج = خروج
            if ($skip) serial_sync($pdo, "m:{$skip[0]}-{$skip[1]}", 'in', 0, null, null, []);
            if (in_array($kind, ['opening', 'in', 'out'], true))
                serial_sync($pdo, "m:$year-$docNo", $kind === 'out' ? 'out' : 'in', $dk, null, $wh, serial_rows($pdo, array_values((array)($in['items'] ?? [])), 'productId', 'qty', 'serials', 'حواله'));
            $pdo->commit();
        } catch (DentikUserError $e) { if ($pdo->inTransaction()) $pdo->rollBack(); fail($e->getMessage()); }
        catch (PDOException $e) { if ($pdo->inTransaction()) $pdo->rollBack(); fail('جدول انبارها ساخته نشده — به‌روزرسانی دیتابیس (0007) را اجرا کنید', 500); }
        reply(['ok' => true, 'year' => $year, 'docNo' => $docNo]);
    }
    case 'inv_move_delete': {
        require_login();
        $in = input();
        if (!empty($in['docNo'])) { $st = $pdo->prepare("SELECT id, kind, date_key, created_by FROM fin_stock_adjust WHERE year=? AND doc_no=?"); $st->execute([fa2en($in['year'] ?? ''), (int)$in['docNo']]); }
        elseif (!empty($in['ids']) && is_array($in['ids'])) { $ids = array_values(array_filter(array_map('intval', $in['ids']))); $st = $pdo->query("SELECT id, kind, date_key, created_by FROM fin_stock_adjust WHERE doc_no IS NULL AND id IN (" . implode(',', $ids ?: [0]) . ")"); }
        else { $st = $pdo->prepare("SELECT id, kind, date_key, created_by FROM fin_stock_adjust WHERE id=? AND doc_no IS NULL"); $st->execute([(int)($in['id'] ?? 0)]); }
        $rows = $st->fetchAll();
        if (!$rows) fail('سند یافت نشد', 404);
        need($pdo, stock_entity($rows[0]['kind']) . '.delete'); need_scope($pdo, stock_entity($rows[0]['kind']), $rows[0]['created_by']);
        $lock = fin_lock_key($pdo);
        foreach ($rows as $r) if ($lock && (int)$r['date_key'] <= $lock) fail('این سند در دورهٔ قفل‌شده است');
        $del = $pdo->prepare("DELETE FROM fin_stock_adjust WHERE id=?");
        foreach ($rows as $r) $del->execute([(int)$r['id']]);
        if (!empty($in['docNo'])) serial_sync($pdo, 'm:' . fa2en($in['year'] ?? '') . '-' . (int)$in['docNo'], 'in', 0, null, null, []);
        reply(['ok' => true]);
    }
}
