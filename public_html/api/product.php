<?php
// Dentik API — محصول: محصولات، دسته‌بندی‌ها، تصمیمات تأمین، خرید و انبار
// Included by api.php; reply() and fail() end the request, so the first matching case is the only one that runs.

switch ($action) {
    // ---------- PRODUCTS (لیست محصولات) ----------
    case 'products_list': {
        require_login();
        reply($pdo->query("SELECT * FROM products ORDER BY category, name")->fetchAll());
    }
    case 'products_save': {
        require_login();
        $in = input();
        require_cap($pdo, !empty($in['id']) ? 'products__edit' : ['products__add', 'sales__add']);
        $priceUsd = ($in['priceUsd'] ?? '') !== '' ? $in['priceUsd'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE products SET category=?, name=?, price=?, price_usd=? WHERE id=?");
            $stmt->execute([$in['category'], $in['name'], (int)$in['price'], $priceUsd, $in['id']]);
            save_product_stock_flag($pdo, (int)$in['id'], $in);
            reply(['ok' => true, 'id' => (int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO products (category, code, name, price, price_usd) VALUES (?,?,?,?,?)");
            $stmt->execute([$in['category'], $in['code'] ?? '', $in['name'], (int)$in['price'], $priceUsd]);
            $pid = (int)$pdo->lastInsertId();
            save_product_stock_flag($pdo, $pid, $in);
            reply(['ok' => true, 'id' => $pid]);
        }
    }
    case 'price_settings_get': {
        require_login();
        $row = $pdo->query("SELECT * FROM price_settings WHERE id=1")->fetch();
        reply($row ?: []);
    }
    case 'bulk_price_update': {
        require_login();
        $in = input(); // {rate, prices: [{id, price}], year, month, day}
        require_cap($pdo, 'products__edit');
        $stmt = $pdo->prepare("UPDATE products SET price=? WHERE id=?");
        foreach ($in['prices'] as $p) {
            $stmt->execute([(int)$p['price'], (int)$p['id']]);
        }
        $pdo->prepare("UPDATE price_settings SET last_rate=?, updated_year=?, updated_month=?, updated_day=? WHERE id=1")
            ->execute([$in['rate'], $in['year'], $in['month'], $in['day']]);
        reply(['ok' => true]);
    }
    case 'products_delete': {
        require_login();
        $in = input();
        require_cap($pdo, 'products__delete');
        $stmt = $pdo->prepare("DELETE FROM products WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- PRODUCT CATEGORIES ----------
    case 'product_categories_list': {
        require_login();
        reply($pdo->query("SELECT * FROM product_categories ORDER BY name")->fetchAll());
    }
    case 'product_categories_save': {
        require_login();
        $in = input();
        require_cap($pdo, ['products__add', 'products__edit']);
        if (!empty($in['id'])) {
            $old = $pdo->prepare("SELECT name FROM product_categories WHERE id=?");
            $old->execute([$in['id']]);
            $oldName = $old->fetchColumn();
            $stmt = $pdo->prepare("UPDATE product_categories SET name=? WHERE id=?");
            $stmt->execute([$in['name'], $in['id']]);
            if ($oldName !== false && $oldName !== $in['name']) {
                $upd = $pdo->prepare("UPDATE products SET category=? WHERE category=?");
                $upd->execute([$in['name'], $oldName]);
            }
            reply(['ok' => true, 'id' => (int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO product_categories (name) VALUES (?)");
            $stmt->execute([$in['name']]);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        }
    }
    case 'product_categories_delete': {
        require_login();
        $in = input();
        require_cap($pdo, 'products__edit');
        $row = $pdo->prepare("SELECT name FROM product_categories WHERE id=?");
        $row->execute([$in['id']]);
        $name = $row->fetchColumn();
        if ($name !== false) {
            $clear = $pdo->prepare("UPDATE products SET category='' WHERE category=?");
            $clear->execute([$name]);
        }
        $stmt = $pdo->prepare("DELETE FROM product_categories WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- PRODUCT SOURCING DECISIONS ----------
    case 'sourcing_list': {
        require_login();
        reply($pdo->query("SELECT * FROM sourcing_decisions ORDER BY id DESC")->fetchAll());
    }
    case 'sourcing_save': {
        require_login();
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
        require_login();
        $in = input();
        $pdo->prepare("DELETE FROM sourcing_decisions WHERE id=?")->execute([$in['id']]);
        reply(['ok'=>true]);
    }
    case 'sourcing_set_status': {
        require_login();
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
        require_cap($pdo, !empty($in['id']) ? 'okr__editkr' : 'okr__addkr');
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
        require_cap($pdo, 'okr__deletekr');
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
        require_cap($pdo, ['myMeetingActions__report', 'meetingActionsAdmin__report', 'meetings__report']);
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
        if (!empty($task['origin_type'])) fail('این تسک از جای دیگری ارجاع داده شده و قابل حذف نیست', 409);
        // A user may always delete a task they created; anyone else's needs «حذف تسک دیگران».
        $isCreator = isset($task['created_by_user_id']) && (int)$task['created_by_user_id'] === (int)$_SESSION['user_id'];
        if (!$isCreator) require_cap($pdo, 'meetingActionsAdmin__delete');
        $stmt = $pdo->prepare("DELETE FROM meeting_actions WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- خرید و انبار (add_purchases_inventory.sql) ----------
    case 'inv_data': {
        require_cap($pdo, ['purchasing', 'finance']);
        $out = ['ready' => true];
        try {
            $out['purchases'] = $pdo->query("SELECT * FROM fin_purchases ORDER BY date_key DESC, id DESC")->fetchAll();
            $out['items'] = $pdo->query("SELECT * FROM fin_purchase_items ORDER BY purchase_id, id")->fetchAll();
            $out['adjust'] = $pdo->query("SELECT * FROM fin_stock_adjust ORDER BY date_key, id")->fetchAll();
            $out['paid'] = $pdo->query("SELECT purchase_id, SUM(IF(status='done', amount, 0)) AS paid, SUM(IF(status='done', 0, amount)) AS open FROM fin_transactions WHERE purchase_id IS NOT NULL GROUP BY purchase_id")->fetchAll();
        } catch (PDOException $e) { $out = ['ready' => false, 'purchases' => [], 'items' => [], 'adjust' => [], 'paid' => []]; }
        $out['allUnits'] = fin_all_units($pdo);
        $out['myUnit'] = fin_my_unit($pdo);
        try {
            $out['categories'] = $pdo->query("SELECT * FROM fin_categories ORDER BY sort_order, id")->fetchAll();
            $v = $pdo->query("SELECT v FROM fin_settings WHERE k='vatRate'")->fetchColumn();
            $out['vatRate'] = $v === false ? null : (float)$v;
        } catch (PDOException $e) { $out['categories'] = []; }
        reply($out);
    }
    // موجودی هر کالا (برای هشدار فروش بیش از موجودی؛ کاربر فروش هم می‌خواند)
    case 'stock_levels': {
        require_login();
        try {
            $rows = $pdo->query("SELECT p.id,
                COALESCE((SELECT SUM(a.qty) FROM fin_stock_adjust a WHERE a.product_id=p.id),0)
              + COALESCE((SELECT SUM(i.qty) FROM fin_purchase_items i WHERE i.kind='stock' AND i.product_id=p.id),0)
              - COALESCE((SELECT SUM(si.qty) FROM sale_items si WHERE si.product_id=p.id),0) AS qty
              FROM products p WHERE p.is_stock=1")->fetchAll(PDO::FETCH_KEY_PAIR);
        } catch (PDOException $e) { $rows = null; }
        reply(['levels' => $rows]);
    }
    case 'inv_purchase_save': {
        require_cap($pdo, 'purchasing__record');
        $in = input();
        $id = (int)($in['id'] ?? 0);
        $supplier = (int)($in['supplierId'] ?? 0);
        if (!$supplier) fail('تأمین‌کننده را انتخاب کنید');
        if (empty($in['year']) || empty($in['month']) || empty($in['day'])) fail('تاریخ را انتخاب کنید');
        $dk = fin_date_key($in['year'], $in['month'], $in['day']);
        $year = fa2en($in['year']);
        $unit = !empty($in['unitId']) ? (int)$in['unitId'] : null;
        if (!fin_all_units($pdo)) $unit = fin_my_unit($pdo) ?: fail('واحد شما در پروفایل کاربر مشخص نیست');
        if (!$unit) fail('واحد را انتخاب کنید');
        $lock = fin_lock_key($pdo);
        if ($lock && $dk <= $lock) fail('اسناد تا تاریخ قفل دوره بسته شده‌اند');
        if ($id) {
            $st = $pdo->prepare("SELECT date_key FROM fin_purchases WHERE id=?"); $st->execute([$id]);
            $oldKey = $st->fetchColumn();
            if ($oldKey === false) fail('فاکتور یافت نشد', 404);
            if ($lock && (int)$oldKey <= $lock) fail('این فاکتور در دورهٔ قفل‌شده است');
        }
        $items = [];
        foreach ((array)($in['items'] ?? []) as $it) {
            $kind = ($it['kind'] ?? '') === 'expense' ? 'expense' : 'stock';
            $qty = round((float)fa2en($it['qty'] ?? 0), 2);
            $cost = (int)($it['unitCost'] ?? 0);
            if ($qty <= 0 || $cost < 0) continue;
            $pid = $kind === 'stock' ? (int)($it['productId'] ?? 0) : null;
            $cid = $kind === 'expense' ? (int)($it['categoryId'] ?? 0) : null;
            if ($kind === 'stock' && !$pid) fail('برای هر ردیف کالا، کالا را انتخاب کنید');
            if ($kind === 'expense' && !$cid) fail('برای هر ردیف هزینه، سرفصل را انتخاب کنید');
            $items[] = [$kind, $pid, $cid, mb_substr((string)($it['description'] ?? ''), 0, 255), $qty, $cost, max(0, (int)($it['discount'] ?? 0)), max(0, (int)($it['tax'] ?? 0))];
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
            if ($id) {
                $vals[] = $id;
                $pdo->prepare("UPDATE fin_purchases SET supplier_id=?, unit_id=?, year=?, month=?, day=?, date_key=?, ref_no=?, note=?, file_path=?, file_name=? WHERE id=?")->execute($vals);
                $pdo->prepare("DELETE FROM fin_purchase_items WHERE purchase_id=?")->execute([$id]);
            } else {
                $st = $pdo->prepare("SELECT COALESCE(MAX(doc_no),0)+1 FROM fin_purchases WHERE year=?"); $st->execute([$year]);
                $vals[] = (int)$st->fetchColumn(); $vals[] = $_SESSION['user_id'] ?? null;
                $pdo->prepare("INSERT INTO fin_purchases (supplier_id, unit_id, year, month, day, date_key, ref_no, note, file_path, file_name, doc_no, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")->execute($vals);
                $id = (int)$pdo->lastInsertId();
            }
            $ins = $pdo->prepare("INSERT INTO fin_purchase_items (purchase_id, kind, product_id, category_id, description, qty, unit_cost, discount, tax) VALUES (?,?,?,?,?,?,?,?,?)");
            foreach ($items as $it) $ins->execute(array_merge([$id], $it));
            $pdo->commit();
        } catch (PDOException $e) { if ($pdo->inTransaction()) $pdo->rollBack(); fail('جدول‌های خرید ساخته نشده‌اند — add_purchases_inventory.sql را اجرا کنید', 500); }
        reply(['ok' => true, 'id' => $id]);
    }
    case 'inv_purchase_delete': {
        require_cap($pdo, 'purchasing__record');
        $in = input();
        $pid = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT date_key FROM fin_purchases WHERE id=?"); $st->execute([$pid]);
        $dk = $st->fetchColumn();
        $lock = fin_lock_key($pdo);
        if ($dk !== false && $lock && (int)$dk <= $lock) fail('این فاکتور در دورهٔ قفل‌شده است و حذف نمی‌شود');
        $pdo->prepare("DELETE FROM fin_purchase_items WHERE purchase_id=?")->execute([$pid]);
        $pdo->prepare("DELETE FROM fin_purchases WHERE id=?")->execute([$pid]);
        // پرداخت‌های این فاکتور حذف نمی‌شوند؛ پیش‌پرداخت به تأمین‌کننده می‌مانند
        try { $pdo->prepare("UPDATE fin_transactions SET purchase_id=NULL WHERE purchase_id=?")->execute([$pid]); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }
    case 'inv_adjust_save': {
        require_cap($pdo, 'purchasing__adjust');
        $in = input();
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
        require_cap($pdo, 'purchasing__adjust');
        $in = input();
        $st = $pdo->prepare("SELECT date_key FROM fin_stock_adjust WHERE id=?"); $st->execute([(int)($in['id'] ?? 0)]);
        $dk = $st->fetchColumn();
        $lock = fin_lock_key($pdo);
        if ($dk !== false && $lock && (int)$dk <= $lock) fail('این سند در دورهٔ قفل‌شده است');
        $pdo->prepare("DELETE FROM fin_stock_adjust WHERE id=?")->execute([(int)($in['id'] ?? 0)]);
        reply(['ok' => true]);
    }
}
