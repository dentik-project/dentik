<?php
// Dentik API — اموال (دارایی‌های ثابت مشهود، migration 0041). ثبت دارایی، رویدادهای ارزش و واگذاری؛
// سندهای حسابداری (خرید، استهلاک ماهانه، کاهش ارزش، تجدید ارزیابی، واگذاری) در برنامه از همین داده ساخته می‌شود.
// Included by api.php; reply() and fail() end the request.

function asset_date($in, $p) {
    $k = fn($n) => $p === '' ? strtolower($n) : $p . $n;
    $y = fa2en(trim((string)($in[$k('Year')] ?? ''))); $m = trim((string)($in[$k('Month')] ?? '')); $d = fa2en(trim((string)($in[$k('Day')] ?? '')));
    if ($y === '' || $m === '' || $d === '') return null;
    return [$y, $m, $d, fin_date_key($y, $m, $d)];
}
function asset_lock_check($pdo, $key) {
    $lock = fin_lock_key($pdo);
    if ($lock && $key && $key <= $lock) fail('این تاریخ در دورهٔ قفل‌شدهٔ حسابداری است');
}

switch ($action) {
    case 'assets_list': {
        need($pdo, 'asset.view');
        try {
            reply(['ready' => true, 'assets' => $pdo->query("SELECT * FROM fin_assets ORDER BY acq_key DESC, id DESC")->fetchAll(),
                'events' => $pdo->query("SELECT * FROM fin_asset_events ORDER BY date_key, id")->fetchAll()]);
        } catch (PDOException $e) { reply(['ready' => false, 'assets' => [], 'events' => []]); }
    }
    case 'asset_save': {
        need($pdo, !empty(input()['id']) ? 'asset.edit' : 'asset.create');
        $in = input();
        $name = mb_substr(trim((string)($in['name'] ?? '')), 0, 160);
        if ($name === '') fail('نام دارایی را بنویسید');
        $acq = asset_date($in, 'acq'); if (!$acq) fail('تاریخ تحصیل (خرید یا آمادهٔ استفاده) را انتخاب کنید');
        $cost = max(0, (int)($in['cost'] ?? 0)); if (!$cost) fail('بهای تمام‌شدهٔ دارایی را وارد کنید');
        $residual = max(0, (int)($in['residual'] ?? 0)); if ($residual >= $cost) fail('ارزش باقی‌مانده باید کمتر از بها باشد');
        $method = in_array($in['method'] ?? '', ['manual', 'sl', 'ddb'], true) ? $in['method'] : 'manual';
        $life = (int)($in['lifeMonths'] ?? 0); if ($method === 'manual' && $life < 1) $life = 60; if ($life < 1 || $life > 1200) fail('عمر مفید را به ماه وارد کنید');
        $funding = in_array($in['funding'] ?? '', ['cash', 'ap', 'opening'], true) ? $in['funding'] : 'cash';
        $accountId = $funding === 'cash' ? (int)($in['accountId'] ?? 0) : 0;
        $supplierId = $funding === 'ap' ? (int)($in['supplierId'] ?? 0) : 0;
        if ($funding === 'cash' && !$accountId) fail('حساب بانک یا صندوق پرداخت را انتخاب کنید');
        if ($funding === 'ap' && !$supplierId) fail('فروشنده (تأمین‌کننده) را انتخاب کنید');
        $openDep = $funding === 'opening' ? max(0, (int)($in['openingAccDep'] ?? 0)) : 0;
        if ($openDep >= $cost) fail('استهلاک انباشتهٔ اول دوره باید کمتر از بها باشد');
        $disp = !empty($in['disposed']) ? asset_date($in, 'disp') : null;
        if (!empty($in['disposed'])) need($pdo, 'asset.valuation');
        if (!empty($in['disposed']) && !$disp) fail('تاریخ واگذاری را انتخاب کنید');
        if ($disp && $disp[3] < $acq[3]) fail('تاریخ واگذاری قبل از تاریخ تحصیل است');
        $dispAmount = $disp ? max(0, (int)($in['dispAmount'] ?? 0)) : 0;
        $dispAcc = $disp && $dispAmount ? (int)($in['dispAccountId'] ?? 0) : 0;
        if ($dispAmount && !$dispAcc) fail('حساب دریافت مبلغ واگذاری را انتخاب کنید');
        $id = (int)($in['id'] ?? 0);
        $s = fn($k, $n) => mb_substr(trim((string)($in[$k] ?? '')), 0, $n) ?: null;
        if ($id) {
            $st = $pdo->prepare("SELECT * FROM fin_assets WHERE id=?"); $st->execute([$id]); $old = $st->fetch();
            if (!$old) fail('دارایی یافت نشد', 404);
            // تغییر بها، تاریخ یا روش تأمین در دورهٔ قفل‌شده مجاز نیست؛ مشخصات توصیفی (محل، تحویل‌گیرنده، …) همیشه قابل ویرایش است
            $lock = fin_lock_key($pdo);
            if ($lock && (int)$old['acq_key'] <= $lock && ((int)$old['cost'] !== $cost || (int)$old['acq_key'] !== $acq[3] || $old['funding'] !== $funding || (int)$old['opening_acc_dep'] !== $openDep))
                fail('بها و تاریخ تحصیل این دارایی در دورهٔ قفل‌شده است و تغییر نمی‌کند');
            if ($old['disp_key'] && (int)$old['disp_key'] <= $lock && (!$disp || $disp[3] !== (int)$old['disp_key'] || $dispAmount !== (int)$old['disp_amount'])) fail('واگذاری این دارایی در دورهٔ قفل‌شده است');
        } else asset_lock_check($pdo, $acq[3]);
        if ($disp) asset_lock_check($pdo, $disp[3]);
        $vals = [$s('code', 30), $name, $s('category', 80), $s('serial', 80), $s('location', 120), (int)($in['custodianUserId'] ?? 0) ?: null, (int)($in['unitId'] ?? 0) ?: null,
            $acq[0], $acq[1], $acq[2], $acq[3], $cost, $residual, $life, $method, $funding, $accountId ?: null, $supplierId ?: null, $openDep,
            $disp ? 'disposed' : 'active', $disp[0] ?? null, $disp[1] ?? null, $disp[2] ?? null, $disp[3] ?? null, $dispAmount, $dispAcc ?: null, $s('dispNote', 255), $s('note', 2000)];
        $cols = "code=?, name=?, category=?, serial=?, location=?, custodian_user_id=?, unit_id=?, acq_year=?, acq_month=?, acq_day=?, acq_key=?, cost=?, residual=?, life_months=?, method=?,
            funding=?, account_id=?, supplier_id=?, opening_acc_dep=?, status=?, disp_year=?, disp_month=?, disp_day=?, disp_key=?, disp_amount=?, disp_account_id=?, disp_note=?, note=?";
        if ($id) { if (!$vals[0]) $vals[0] = $old['code']; $vals[] = $id; $pdo->prepare("UPDATE fin_assets SET $cols WHERE id=?")->execute($vals); }
        else {
            $vals[] = (int)$_SESSION['user_id'];
            $pdo->prepare("INSERT INTO fin_assets SET $cols, created_by=?")->execute($vals);
            $id = (int)$pdo->lastInsertId();
            if (!$vals[0]) $pdo->prepare("UPDATE fin_assets SET code=? WHERE id=?")->execute(['FA-' . str_pad((string)$id, 4, '0', STR_PAD_LEFT), $id]);
        }
        reply(['ok' => true, 'id' => $id]);
    }
    case 'asset_delete': {
        need($pdo, 'asset.delete');
        $id = (int)(input()['id'] ?? 0);
        $st = $pdo->prepare("SELECT acq_key FROM fin_assets WHERE id=?"); $st->execute([$id]); $k = $st->fetchColumn();
        if ($k === false) fail('دارایی یافت نشد', 404);
        asset_lock_check($pdo, (int)$k);
        $pdo->prepare("DELETE FROM fin_asset_events WHERE asset_id=?")->execute([$id]);
        $pdo->prepare("DELETE FROM fin_assets WHERE id=?")->execute([$id]);
        reply(['ok' => true]);
    }
    case 'asset_event_save': {
        need($pdo, 'asset.valuation');
        $in = input();
        $aid = (int)($in['assetId'] ?? 0);
        $st = $pdo->prepare("SELECT acq_key, disp_key FROM fin_assets WHERE id=?"); $st->execute([$aid]); $a = $st->fetch();
        if (!$a) fail('دارایی یافت نشد', 404);
        $kind = in_array($in['kind'] ?? '', ['impair', 'reval', 'dep'], true) ? $in['kind'] : fail('نوع رویداد نامعتبر است');
        $dt = asset_date($in, ''); if (!$dt) fail('تاریخ را انتخاب کنید');
        if ($dt[3] < (int)$a['acq_key']) fail('تاریخ قبل از تحصیل دارایی است');
        if ($a['disp_key'] && $dt[3] >= (int)$a['disp_key']) fail('دارایی در این تاریخ واگذار شده است');
        asset_lock_check($pdo, $dt[3]);
        $amount = (int)($in['amount'] ?? 0);
        if ($kind === 'impair' || $kind === 'dep') $amount = abs($amount);
        if (!$amount) fail('مبلغ را وارد کنید');
        $pdo->prepare("INSERT INTO fin_asset_events (asset_id, kind, year, month, day, date_key, amount, note, created_by) VALUES (?,?,?,?,?,?,?,?,?)")
            ->execute([$aid, $kind, $dt[0], $dt[1], $dt[2], $dt[3], $amount, mb_substr(trim((string)($in['note'] ?? '')), 0, 255) ?: null, (int)$_SESSION['user_id']]);
        reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
    }
    case 'asset_event_delete': {
        need($pdo, 'asset.valuation');
        $id = (int)(input()['id'] ?? 0);
        $st = $pdo->prepare("SELECT date_key FROM fin_asset_events WHERE id=?"); $st->execute([$id]); $k = $st->fetchColumn();
        if ($k === false) fail('رویداد یافت نشد', 404);
        asset_lock_check($pdo, (int)$k);
        $pdo->prepare("DELETE FROM fin_asset_events WHERE id=?")->execute([$id]);
        reply(['ok' => true]);
    }
}
