<?php
// Dentik API — مالی: دریافت و پرداخت، حساب‌ها، سرفصل‌ها، بودجه
// Included by api.php; reply() and fail() end the request, so the first matching case is the only one that runs.

// سرفصل‌های واحد (0042): unit_ids = فهرست واحدهایی که این سرفصل را در فرم دریافت/پرداخت می‌بینند
function fin_cat_units_save($pdo, $id, $in) {
    if (!array_key_exists('unitIds', $in)) return;
    $ids = implode(',', array_values(array_unique(array_filter(array_map('intval', (array)$in['unitIds'])))));
    try { $pdo->prepare("UPDATE fin_categories SET unit_ids=? WHERE id=?")->execute([$ids !== '' ? $ids : null, $id]); } catch (PDOException $e) {}
}
// معینِ تفصیل‌پذیر (0129): ستون detail؛ NULL = پیش‌فرض (دریافتنی، پرداختنی، حقوق پرداختنی، مساعده، حساب شرکا)
function fin_cat_is_detail($pdo, $catId) {
    try { $st = $pdo->prepare("SELECT code, name, detail FROM fin_categories WHERE id=?"); $st->execute([(int)$catId]); $c = $st->fetch(); }
    catch (PDOException $e) { try { $st = $pdo->prepare("SELECT code, name, NULL AS detail FROM fin_categories WHERE id=?"); $st->execute([(int)$catId]); $c = $st->fetch(); } catch (PDOException $e2) { return true; } }
    if (!$c) return true;
    if ($c['detail'] !== null) return (int)$c['detail'] === 1;
    return in_array((string)$c['code'], ['1130', '2110', '2130', '1170'], true) || mb_strpos((string)$c['name'], 'شرکا') !== false;
}
// دریافت/پرداخت منتقل‌شده از نرم‌افزار قبلی دو رکورد جدا دارد: خودِ تراکنش و «سند حسابداری» (fin_journals.legacy=1) که دفتر از آن ساخته می‌شود.
// ویرایش تراکنش تا حالا روی دفتر اثر نداشت (تاریخ، مبلغ و شخص همان قبلی می‌ماند). حالا:
//  - سند ساده (یک تراکنش + سند دو ردیفی با همان مبلغ): سند قدیمی کنار می‌رود و تراکنش «بومی» می‌شود؛ دفتر از خودِ تراکنش ساخته می‌شود و همهٔ ویرایش‌ها اثر دارد.
//  - سند چندطرفه (مثلاً یک سند پرداخت به چند نفر): ساختارش دست نمی‌خورد؛ فقط تاریخ سند قدیمی و تراکنش‌های همان سند همراه می‌شوند.
function fin_legacy_txn_sync($pdo, $old, $id, $dk, $year, $month, $day, $person) {
    try {
        $ref = (string)$old['legacy_ref']; if ($ref === '') return;
        $js = $pdo->prepare("SELECT id FROM fin_journals WHERE legacy=1 AND legacy_ref=?"); $js->execute([$ref]); $jids = array_map('intval', $js->fetchAll(PDO::FETCH_COLUMN));
        $tc = $pdo->prepare("SELECT COUNT(*) FROM fin_transactions WHERE legacy=1 AND legacy_ref=?"); $tc->execute([$ref]); $nTx = (int)$tc->fetchColumn();
        if (count($jids) === 1 && $nTx === 1) {
            $ls = $pdo->prepare("SELECT debit, credit FROM fin_journal_lines WHERE journal_id=?"); $ls->execute([$jids[0]]); $L = $ls->fetchAll();
            $amt = (int)$old['amount'];
            if (count($L) === 2 && max((int)$L[0]['debit'], (int)$L[0]['credit'], (int)$L[1]['debit'], (int)$L[1]['credit']) === $amt && ((int)$L[0]['debit'] + (int)$L[1]['debit']) === $amt) {
                $pdo->prepare("DELETE FROM fin_journal_lines WHERE journal_id=?")->execute([$jids[0]]);
                $pdo->prepare("DELETE FROM fin_journals WHERE id=?")->execute([$jids[0]]);
                $pdo->prepare("UPDATE fin_transactions SET legacy=0 WHERE id=?")->execute([(int)$id]);
                return;
            }
        }
        foreach ($jids as $jid) $pdo->prepare("UPDATE fin_journals SET year=?, month=?, day=?, date_key=? WHERE id=?")->execute([$year, $month, $day, $dk, $jid]);
        $pdo->prepare("UPDATE fin_transactions SET year=?, month=?, day=?, date_key=? WHERE legacy=1 AND legacy_ref=? AND id<>?")->execute([$year, $month, $day, $dk, $ref, (int)$id]);
    } catch (PDOException $e) { /* بی‌صدا: ویرایش خودِ تراکنش ثبت شده است */ }
}
function fin_cat_allowed($pdo, $catId) {
    return true;   // واحد از پرداخت حذف شد: همهٔ سرفصل‌ها برای همه
    if (fin_all_units($pdo)) return true;
    $u = fin_my_unit($pdo);
    try { $rows = $pdo->query("SELECT id, parent_id, unit_ids FROM fin_categories WHERE unit_ids IS NOT NULL AND unit_ids<>''")->fetchAll(); } catch (PDOException $e) { return true; }
    $mine = array_filter($rows, fn($r) => in_array($u, array_map('intval', explode(',', $r['unit_ids'])), true));
    if (!$mine) return true;
    foreach ($mine as $r) if ((int)$r['id'] === $catId || (int)$r['parent_id'] === $catId) return true;
    return false;
}
// مرکز هزینه (0068): جدول و ستون اگر مهاجرت هنوز اجرا نشده باشد همین‌جا ساخته می‌شود
function cc_ensure($pdo) {
    static $done = false; if ($done) return; $done = true;
    try { if ($pdo->query("SHOW COLUMNS FROM fin_transactions LIKE 'cost_center_id'")->fetch() && $pdo->query("SHOW TABLES LIKE 'cost_centers'")->fetch()) { $pdo->exec("ALTER TABLE cost_centers ADD COLUMN IF NOT EXISTS petty_account_id INT NULL"); return; }
        $pdo->exec("CREATE TABLE IF NOT EXISTS cost_centers (id INT AUTO_INCREMENT PRIMARY KEY, parent_id INT NULL, code VARCHAR(20) NULL, name VARCHAR(150) NOT NULL, sort_order INT NOT NULL DEFAULT 0, active TINYINT(1) NOT NULL DEFAULT 1, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY uq_cost_center_code (code)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
        $pdo->exec("ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS cost_center_id INT NULL");
        $pdo->exec("ALTER TABLE cost_centers ADD COLUMN IF NOT EXISTS petty_account_id INT NULL");
    } catch (PDOException $e) {}
}
// مراکز هزینهٔ وصل‌شده به یک تنخواه (مستقیم یا از گروهِ والا؛ اتصال خودِ مرکز بر گروه مقدم است). خالی = این تنخواه محدودیتی ندارد
function petty_cc_ids($pdo, $fundId) {
    cc_ensure($pdo); $ids = [];
    try { foreach ($pdo->query("SELECT c.id, COALESCE(c.petty_account_id, p.petty_account_id) AS f FROM cost_centers c LEFT JOIN cost_centers p ON p.id=c.parent_id")->fetchAll() as $r) if ((int)$r['f'] === (int)$fundId) $ids[] = (int)$r['id']; } catch (PDOException $e) {}
    return $ids;
}
// اتصال مراکز هزینه به یک تنخواه از فرم حساب: فقط مراکزی که الان مال همین تنخواه‌اند آزاد و مراکز انتخاب‌شده وصل می‌شوند
function petty_link_cc($pdo, $fundId, $ids) {
    cc_ensure($pdo);
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    $pdo->prepare("UPDATE cost_centers SET petty_account_id=NULL WHERE petty_account_id=?")->execute([$fundId]);
    foreach ($ids as $cid) $pdo->prepare("UPDATE cost_centers SET petty_account_id=? WHERE id=?")->execute([$fundId, $cid]);
}
function petty_cc_check($pdo, $fund, $in, $kind) {
    if ($kind !== 'payment' || empty($in['costCenterId'])) return;
    $ids = petty_cc_ids($pdo, $fund['id']); $cc = (int)$in['costCenterId'];
    if ($ids && !in_array($cc, $ids, true)) fail('این مرکز هزینه به این تنخواه وصل نیست', 403);
    // مرکزی که به تنخواهِ دیگری وصل است برای این تنخواه مجاز نیست
    $st = $pdo->prepare("SELECT COALESCE(c.petty_account_id, p.petty_account_id) FROM cost_centers c LEFT JOIN cost_centers p ON p.id=c.parent_id WHERE c.id=?"); $st->execute([$cc]);
    $f = (int)$st->fetchColumn(); if ($f && $f !== (int)$fund['id']) fail('این مرکز هزینه به تنخواه دیگری وصل است', 403);
}
// چک دریافتیِ «انتقالی» که وضعیتش عوض یا حذف شود: پرداختِ خرج همان چک هم حذف می‌شود؛ حذفِ آن پرداخت، چک را به «پاس نشده» برمی‌گرداند
function fin_cheque_unspend($pdo, $id, $oldStatus, $newStatus) {
    try {
        if ($oldStatus === 'spent' && $newStatus !== 'spent') $pdo->prepare("DELETE FROM fin_transactions WHERE src_cheque_id=?")->execute([(int)$id]);
        if ($newStatus === null) { $st = $pdo->prepare("SELECT src_cheque_id FROM fin_transactions WHERE id=?"); $st->execute([(int)$id]); $src = (int)$st->fetchColumn();
            if ($src) $pdo->prepare("UPDATE fin_transactions SET status='pending' WHERE id=? AND status='spent'")->execute([$src]); }
    } catch (PDOException $e) {}
}
// صاحب حساب (نام دارندهٔ حساب بانکی) و مسئول حساب (کاربر) — 0100
function fin_account_meta($pdo, $id, $in) {
    if (!array_key_exists('holderName', $in) && !array_key_exists('ownerUserId', $in)) return;
    try { $pdo->prepare("UPDATE fin_accounts SET holder_name=?, owner_user_id=? WHERE id=?")->execute([mb_substr(trim((string)($in['holderName'] ?? '')), 0, 150) ?: null, (int)($in['ownerUserId'] ?? 0) ?: null, (int)$id]); } catch (PDOException $e) {}
}
// شمارهٔ صیاد چک (0097): ۱۶ رقم؛ برای غیرچک خالی
function fin_txn_sayad($pdo, $id, $in, $method) {
    if (!array_key_exists('sayadNo', $in)) return;
    $v = $method === 'cheque' ? substr(preg_replace('/\D/', '', fa2en((string)$in['sayadNo'])), 0, 20) : '';
    try { $pdo->prepare("UPDATE fin_transactions SET sayad_no=? WHERE id=?")->execute([$v !== '' ? $v : null, (int)$id]); } catch (PDOException $e) {}
}
// مرکز هزینهٔ یک سند پرداخت (اختیاری)
function fin_txn_cc($pdo, $id, $in, $kind) {
    cc_ensure($pdo);
    $cc = ($kind === 'payment' && !empty($in['costCenterId'])) ? (int)$in['costCenterId'] : null;
    if ($cc) { $st = $pdo->prepare("SELECT COUNT(*) FROM cost_centers WHERE id=?"); $st->execute([$cc]); if (!(int)$st->fetchColumn()) $cc = null; }
    try { $pdo->prepare("UPDATE fin_transactions SET cost_center_id=? WHERE id=?")->execute([$cc, (int)$id]); } catch (PDOException $e) {}
}
// تنخواه (0062): اگر مهاجرت هنوز اجرا نشده باشد، ستون‌ها و جدول همین‌جا ساخته می‌شوند (همان دستورهای مهاجرت؛ بی‌خطر و تکرارپذیر)
function petty_ensure($pdo) {
    static $done = false; if ($done) return; $done = true;
    try { if ($pdo->query("SHOW COLUMNS FROM fin_accounts LIKE 'cat_codes'")->fetch() && $pdo->query("SHOW TABLES LIKE 'fin_petty_settlements'")->fetch()) return; } catch (PDOException $e) { return; }
    foreach (["ALTER TABLE fin_accounts ADD COLUMN IF NOT EXISTS person_id INT NULL", "ALTER TABLE fin_accounts ADD COLUMN IF NOT EXISTS coa_code VARCHAR(20) NULL",
        "ALTER TABLE fin_accounts ADD COLUMN IF NOT EXISTS petty_limit BIGINT NOT NULL DEFAULT 0", "ALTER TABLE fin_accounts ADD COLUMN IF NOT EXISTS cat_codes VARCHAR(500) NULL", "ALTER TABLE fin_transactions ADD COLUMN IF NOT EXISTS settlement_id INT NULL",
        "CREATE TABLE IF NOT EXISTS fin_petty_settlements (id INT AUTO_INCREMENT PRIMARY KEY, account_id INT NOT NULL, source_account_id INT NULL, transfer_id INT NULL, year VARCHAR(8) NULL, month VARCHAR(16) NULL, day VARCHAR(8) NULL, date_key INT NOT NULL DEFAULT 0, amount BIGINT NOT NULL DEFAULT 0, expense_count INT NOT NULL DEFAULT 0, note VARCHAR(255) NULL, created_by INT NULL, created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP, KEY (account_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci"] as $q) {
        try { $pdo->exec($q); } catch (PDOException $e) {}
    }
}
// تنخواه (0062): شخص‌های متصل به کاربر جاری (کارمند ← شخص)
function petty_my_persons($pdo) {
    try { $st = $pdo->prepare("SELECT person_id FROM hr_employees WHERE user_id=? AND person_id IS NOT NULL"); $st->execute([$_SESSION['user_id'] ?? 0]); return array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN)); }
    catch (PDOException $e) { return []; }
}
// تأیید اسناد تنخواه با دسترسی «تنخواه › تأیید»: سند تازه تأییدنشده است مگر ثبت‌کننده خودش اجازهٔ تأیید داشته باشد
function petty_approval($pdo, $id, $isNew) {
    try {
        $may = can($pdo, 'petty.approve');
        if ($isNew) $pdo->prepare("UPDATE fin_transactions SET approval=?, approved_by=?, approved_at=? WHERE id=?")->execute([$may ? 'approved' : 'pending', $may ? ($_SESSION['user_id'] ?? null) : null, $may ? date('Y-m-d H:i:s') : null, $id]);
        elseif (!$may) $pdo->prepare("UPDATE fin_transactions SET approval='pending', approved_by=NULL, approved_at=NULL WHERE id=? AND approval='approved'")->execute([$id]);
    } catch (PDOException $e) {}
}
function petty_fund($pdo, $id) {
    $st = $pdo->prepare("SELECT * FROM fin_accounts WHERE id=? AND kind='petty'"); $st->execute([(int)$id]); $f = $st->fetch();
    if (!$f) fail('تنخواه پیدا نشد', 404);
    return $f;
}
function petty_can_use($pdo, $fund) {
    if (has_cap($pdo, 'petty.all')) return;
    if (!$fund['person_id'] || !in_array((int)$fund['person_id'], petty_my_persons($pdo), true)) fail('این تنخواه به شما سپرده نشده است', 403);
}
switch ($action) {
    // ---------- مالی: دریافت و پرداخت، حساب‌ها، سرفصل‌ها، بودجه (add_finance.sql) ----------
    // کاربری که «همهٔ واحدها» ندارد فقط حساب‌ها، تراکنش‌ها و بودجهٔ واحد خودش را می‌بیند و ثبت می‌کند.
    case 'fin_data': {
        need($pdo, ['receipt.view', 'receipt.create', 'payment.view', 'payment.create', 'transfer.view', 'cheque.view', 'finAccount.view', 'finCategory.view', 'budget.view', 'journal.view', 'coa.view',
            'approval.view', 'petty.view', 'payroll.view', 'finSettings.view', 'asset.view', 'report.treasury', 'report.statements', 'report.sales', 'report.purchase', 'report.stock', 'report.product', 'report.hr']);
        $all = fin_all_units($pdo);
        $my = fin_my_unit($pdo);
        petty_ensure($pdo);
        cc_ensure($pdo);
        $out = ['ready' => true, 'myUnit' => $my, 'allUnits' => $all, 'myPersons' => petty_my_persons($pdo), 'pettySettlements' => [], 'costCenters' => []];
        try { $out['costCenters'] = $pdo->query("SELECT * FROM cost_centers ORDER BY sort_order, id")->fetchAll(); } catch (PDOException $e) {}
        try { $out['pettySettlements'] = $pdo->query("SELECT * FROM fin_petty_settlements ORDER BY id DESC LIMIT 1000")->fetchAll(); } catch (PDOException $e) {}
        try {
            $out['categories'] = $pdo->query("SELECT * FROM fin_categories ORDER BY sort_order, id")->fetchAll();
            $out['settings'] = $pdo->query("SELECT k, v FROM fin_settings")->fetchAll(PDO::FETCH_KEY_PAIR);
            try { $out['coa'] = $pdo->query("SELECT * FROM fin_coa ORDER BY code")->fetchAll(); } catch (PDOException $e) { $out['coa'] = []; }   // 0011
            try { $out['coaOv'] = $pdo->query("SELECT code, name, detail FROM fin_coa_overrides")->fetchAll(); } catch (PDOException $e) { $out['coaOv'] = []; }   // 0132
            if ($all) {   // سندهای دستی (0012) — فقط برای کسی که همهٔ واحدها را می‌بیند
                try {
                    $out['journals'] = $pdo->query("SELECT * FROM fin_journals ORDER BY date_key, id")->fetchAll();
                    $out['journalLines'] = $pdo->query("SELECT * FROM fin_journal_lines ORDER BY journal_id, id")->fetchAll();
                } catch (PDOException $e) { $out['journals'] = []; $out['journalLines'] = []; }
                try {   // حقوق تأییدشده (0014) — سند حقوق هر ماه در دفتر کل
                    $out['payroll'] = $pdo->query("SELECT p.year, p.month, p.date_key, p.employee_id, p.salary, p.commission, p.bonus, p.advance, p.net, e.person_id, e.full_name, pos.unit_id
                        FROM hr_payroll p JOIN hr_employees e ON e.id=p.employee_id LEFT JOIN hr_positions pos ON pos.id=e.position_id WHERE p.approved=1 ORDER BY p.date_key, p.employee_id")->fetchAll();
                } catch (PDOException $e) { $out['payroll'] = []; }
                try {   // اموال (0041) — سندهای خرید، استهلاک، کاهش ارزش و واگذاری در دفتر کل
                    $out['assets'] = $pdo->query("SELECT * FROM fin_assets ORDER BY acq_key, id")->fetchAll();
                    $out['assetEvents'] = $pdo->query("SELECT * FROM fin_asset_events ORDER BY date_key, id")->fetchAll();
                } catch (PDOException $e) { $out['assets'] = []; $out['assetEvents'] = []; }
            }
            if ($all) {
                $out['accounts'] = $pdo->query("SELECT * FROM fin_accounts ORDER BY sort_order, id")->fetchAll();
                $out['transactions'] = $pdo->query("SELECT * FROM fin_transactions ORDER BY date_key DESC, id DESC")->fetchAll();
                $out['budgets'] = $pdo->query("SELECT * FROM fin_budgets")->fetchAll();
            } else {
                $st = $pdo->prepare("SELECT * FROM fin_accounts WHERE unit_id=? OR unit_id IS NULL ORDER BY sort_order, id"); $st->execute([$my]);   // حساب‌های مرکزی هم (برای ثبت دریافت و پرداخت)
                $out['accounts'] = $st->fetchAll();
                $st = $pdo->prepare("SELECT t.* FROM fin_transactions t WHERE t.unit_id=? OR t.account_id IN (SELECT id FROM fin_accounts WHERE unit_id=?) OR t.to_account_id IN (SELECT id FROM fin_accounts WHERE unit_id=?) OR t.created_by=? ORDER BY t.date_key DESC, t.id DESC");
                $st->execute([$my, $my, $my, (int)($_SESSION['user_id'] ?? 0)]);   // سندهایی که خودش ثبت کرده (روی حساب مرکزی) هم
                $out['transactions'] = $st->fetchAll();
                $st = $pdo->prepare("SELECT * FROM fin_budgets WHERE unit_id=?"); $st->execute([$my]);
                $out['budgets'] = $st->fetchAll();
            }
        } catch (PDOException $e) {
            $out = ['ready' => false, 'readyError' => mb_substr($e->getMessage(), 0, 300), 'myUnit' => $my, 'allUnits' => $all, 'categories' => [], 'settings' => [], 'accounts' => [], 'transactions' => [], 'budgets' => []];
            if (function_exists('dk_log_error')) { try { dk_log_error($pdo, 'fin_data', $e->getMessage()); } catch (Throwable $x) {} }
        }
        // «_v» = در دامنهٔ مشاهدهٔ همان نوع سند (دریافت، پرداخت، انتقال؛ چک‌ها با «چک»)؛ بقیه فقط برای مانده‌ها و گزارش‌ها
        $out['transactions'] = scope_flag($out['transactions'] ?? [], fn($r) => $r['kind'], fn($r) => [$r['created_by'] ?? null]);
        $chq = can($pdo, 'cheque.view') ? scope_ids($pdo, 'cheque') : [];
        foreach ($out['transactions'] as &$t) $t['_vc'] = ($t['method'] ?? '') === 'cheque' && $chq !== [] && in_scope($chq, $t['created_by'] ?? null) ? 1 : 0;
        unset($t);
        if (!empty($out['journals'])) $out['journals'] = scope_flag($out['journals'], fn($r) => 'journal', fn($r) => [$r['created_by'] ?? null]);
        foreach (['transactions', 'journals', 'journalLines'] as $k) if (!empty($out[$k])) $out[$k] = strip_nulls($out[$k]);
        reply($out);
    }
    // نرخ مالیات بر ارزش افزوده برای فرم فروش (کاربر فروش ممکن است دسترسی مالی نداشته باشد)
    case 'fin_vat_get': {
        require_login();
        try { $v = $pdo->query("SELECT v FROM fin_settings WHERE k='vatRate'")->fetchColumn(); } catch (PDOException $e) { $v = false; }
        reply(['vatRate' => $v === false ? null : (float)$v]);
    }
    case 'fin_txn_save': {
        require_login();
        $in = input();
        $id = (int)($in['id'] ?? 0);
        $old = null;
        $kind = in_array($in['kind'] ?? '', ['receipt', 'payment', 'transfer'], true) ? $in['kind'] : fail('نوع سند نامعتبر است');
        if ($id) {
            $st = $pdo->prepare("SELECT * FROM fin_transactions WHERE id=?"); $st->execute([$id]);
            $old = $st->fetch();
            if (!$old) fail('سند یافت نشد', 404);
            // فقط تغییر وضعیت چک (پاس، برگشت، خرج) با «تغییر وضعیت چک» هم ممکن است
            $chequeOnly = $old['method'] === 'cheque' && can($pdo, 'cheque.status') && $kind === $old['kind'] && (int)($in['amount'] ?? 0) === (int)$old['amount']
                && (int)($in['accountId'] ?? 0) === (int)$old['account_id'] && (int)($in['personId'] ?? 0) === (int)$old['person_id'] && (int)($in['categoryId'] ?? 0) === (int)$old['category_id'];
            if (!$chequeOnly) {
                need($pdo, $old['kind'] . '.edit');
                if ($kind !== $old['kind']) need($pdo, "$kind.create");
                need_scope($pdo, $old['kind'], $old['created_by']);
            }
            if ($old['unit_id'] !== null && !fin_all_units($pdo) && (int)$old['unit_id'] !== fin_my_unit($pdo)) fail('این سند مربوط به واحد دیگری است', 403);
        } else need($pdo, "$kind.create");
        $amount = (int)($in['amount'] ?? 0);
        if ($amount <= 0) fail('مبلغ را وارد کنید');
        // دریافت و پرداخت همیشه طرف حساب دارد (فقط تغییر وضعیت چک مستثناست)
        if ($kind !== 'transfer' && empty($chequeOnly) && (int)($in['personId'] ?? 0) <= 0) {
            // طرف حساب فقط برای معینِ غیر تفصیل‌پذیر لازم نیست؛ بدون معین (تسویه/پیش‌پرداخت) یا با معینِ تفصیل‌پذیر اجباری است
            $cid = (int)($in['categoryId'] ?? 0);
            if (!$cid || fin_cat_is_detail($pdo, $cid)) fail($cid ? 'این سرفصل تفصیل‌پذیر است؛ طرف حساب (تفصیلی) را انتخاب کنید' : 'طرف حساب (شخص) را انتخاب کنید؛ دریافت و پرداخت بدون طرف حساب ثبت نمی‌شود');
        }
        if (empty($in['year']) || empty($in['month']) || empty($in['day'])) fail('تاریخ را انتخاب کنید');
        $dk = fin_date_key($in['year'], $in['month'], $in['day']);
        $lock = fin_lock_key($pdo);
        if ($lock && ($dk <= $lock || ($old && (int)$old['date_key'] <= $lock))) fail('اسناد تا تاریخ قفل دوره بسته شده‌اند و قابل ثبت یا تغییر نیستند');
        $acc = (int)($in['accountId'] ?? 0);
        if (!$acc || !fin_account_ok($pdo, $acc)) fail('حساب را انتخاب کنید');
        $to = null;
        if ($kind === 'transfer') {
            $to = (int)($in['toAccountId'] ?? 0);
            if (!$to || $to === $acc || !fin_account_ok($pdo, $to)) fail('حساب مقصد انتقال را انتخاب کنید');
        }
        // «واحد» دیگر در فرم نیست: واحدِ سند از حسابِ انتخاب‌شده می‌آید (و برای کاربر محدود به واحد، واحد خودش)
        $st = $pdo->prepare("SELECT unit_id FROM fin_accounts WHERE id=?"); $st->execute([$acc]);
        $unit = (int)$st->fetchColumn() ?: null;
        if (!$unit && !fin_all_units($pdo)) $unit = fin_my_unit($pdo) ?: null;
        if ($kind === 'transfer') $unit = null;
        $cat = ($kind !== 'transfer' && !empty($in['categoryId'])) ? (int)$in['categoryId'] : null;
        $person = ($kind !== 'transfer' && !empty($in['personId'])) ? (int)$in['personId'] : null;
        $sale = ($kind === 'receipt' && !empty($in['saleId'])) ? (int)$in['saleId'] : null;
        // سند تازهٔ دریافت/پرداخت بدون طرف حساب (شخص، یا سرفصل هزینه/درآمد) ثبت نمی‌شود؛ سندهای قدیمی (مثلاً تغییر وضعیت) مثل قبل
        if ($cat && !(!empty($old) && (int)$old['category_id'] === $cat) && !fin_cat_allowed($pdo, $cat)) fail('این سرفصل برای واحد شما تعریف نشده است', 403);
        if ($kind !== 'transfer' && !$person && !$cat && empty($in['id'])) fail('طرف حساب (شخص یا سرفصل) را انتخاب کنید؛ دریافت و پرداخت بدون طرف حساب ثبت نمی‌شود');
        // وضعیت‌های چک: در جریان (پاس‌نشده)، انجام/پاس شده، خرج شده (انتقالی)، عودت، برگشتی
        $status = in_array($in['status'] ?? '', ['pending', 'in_progress', 'done', 'spent', 'returned', 'bounced'], true) ? $in['status'] : 'done';
        $method = in_array($in['method'] ?? '', ['cash', 'card', 'transfer', 'banktr', 'c2c', 'cheque'], true) ? $in['method'] : 'transfer';
        $year = fa2en($in['year']);
        if ($kind === 'payment') fin_budget_guard($pdo, $cat, $unit, $year, $dk, $amount, $id);
        $vals = [$kind, $year, $in['month'], fa2en($in['day']), $dk, $amount, $acc, $to, $person, $cat, $unit, $sale, $method,
            mb_substr((string)($in['refNo'] ?? ''), 0, 60) ?: null, $method === 'cheque' ? (mb_substr((string)($in['chequeNo'] ?? ''), 0, 40) ?: null) : null,
            $method === 'cheque' && !empty($in['dueYear']) ? $in['dueYear'] : null, $method === 'cheque' && !empty($in['dueMonth']) ? $in['dueMonth'] : null, $method === 'cheque' && !empty($in['dueDay']) ? $in['dueDay'] : null,
            $status, (string)($in['note'] ?? ''), mb_substr((string)($in['filePath'] ?? ''), 0, 255) ?: null, mb_substr((string)($in['fileName'] ?? ''), 0, 255) ?: null, !empty($in['reconciled']) ? 1 : 0];
        try {
            if ($id) {
                $vals[] = $_SESSION['user_id'] ?? null; $vals[] = $id;
                $pdo->prepare("UPDATE fin_transactions SET kind=?, year=?, month=?, day=?, date_key=?, amount=?, account_id=?, to_account_id=?, person_id=?, category_id=?, unit_id=?, sale_id=?, method=?, ref_no=?, cheque_no=?, due_year=?, due_month=?, due_day=?, status=?, note=?, file_path=?, file_name=?, reconciled=?, updated_by=? WHERE id=?")->execute($vals);
                if ((string)$old['year'] !== (string)$year) {
                    $st = $pdo->prepare("SELECT COALESCE(MAX(doc_no),0)+1 FROM fin_transactions WHERE year=? AND id<>?"); $st->execute([$year, $id]);
                    $pdo->prepare("UPDATE fin_transactions SET doc_no=? WHERE id=?")->execute([(int)$st->fetchColumn(), $id]);
                }
                if (!empty($old['legacy'])) fin_legacy_txn_sync($pdo, $old, $id, $dk, $year, $in['month'], fa2en($in['day']), $person);
                if ($kind !== 'transfer') doc_approval_touch($pdo, 'fin_transactions', $id, $kind === 'receipt' ? 'receipt' : 'payment', false);
                fin_txn_link_purchase($pdo, $id, $kind, $in);
                fin_txn_cc($pdo, $id, $in, $kind);
                fin_txn_sayad($pdo, $id, $in, $method);
                fin_cheque_unspend($pdo, $id, $old['status'], $status);
                reply(['ok' => true, 'id' => $id]);
            }
            $st = $pdo->prepare("SELECT COALESCE(MAX(doc_no),0)+1 FROM fin_transactions WHERE year=?"); $st->execute([$year]);
            $vals[] = (int)$st->fetchColumn(); $vals[] = $_SESSION['user_id'] ?? null;
            $pdo->prepare("INSERT INTO fin_transactions (kind, year, month, day, date_key, amount, account_id, to_account_id, person_id, category_id, unit_id, sale_id, method, ref_no, cheque_no, due_year, due_month, due_day, status, note, file_path, file_name, reconciled, doc_no, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")->execute($vals);
            $newId = (int)$pdo->lastInsertId();
            if ($kind !== 'transfer') doc_approval_touch($pdo, 'fin_transactions', $newId, $kind === 'receipt' ? 'receipt' : 'payment', true);
            fin_txn_link_purchase($pdo, $newId, $kind, $in);
            fin_txn_cc($pdo, $newId, $in, $kind);
            fin_txn_sayad($pdo, $newId, $in, $method);
            reply(['ok' => true, 'id' => $newId]);
        } catch (PDOException $e) { fail('خطای دیتابیس در ثبت سند مالی: ' . mb_substr($e->getMessage(), 0, 200) . ' — اگر مایگریشن اجرانشده‌ای هست از تنظیمات › سیستم › دیتابیس اجرا کنید', 500); }
    }
    // خرج (انتقال) چک دریافتی به شخص دیگر: چک دریافتی «انتقالی» می‌شود و یک پرداخت چکی به گیرنده با همان مبلغ، شماره و سررسید
    // از همان حساب ثبت می‌شود (اثر خالص روی حساب صفر؛ بدهی گیرنده کم و طلب از صادرکننده تسویه). لغو = حذف همان پرداخت و برگشت به «پاس نشده».
    case 'fin_cheque_spend': {
        require_login();
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        need($pdo, 'payment.create');
        $in = input(); $id = (int)($in['id'] ?? 0); $to = (int)($in['personId'] ?? 0);
        $st = $pdo->prepare("SELECT * FROM fin_transactions WHERE id=?"); $st->execute([$id]); $c = $st->fetch();
        if (!$c || $c['kind'] !== 'receipt' || $c['method'] !== 'cheque') fail('چک دریافتی پیدا نشد', 404);
        if (!empty($c['locked_at']) || (int)$c['reconciled'] === 1) fail('این چک تأیید یا قفل شده است', 403);
        $lock = fin_lock_key($pdo);
        try { $old = $pdo->prepare("SELECT id FROM fin_transactions WHERE src_cheque_id=?"); $old->execute([$id]); $oldPay = (int)$old->fetchColumn(); }
        catch (PDOException $e) { fail('برای انتقال چک، مایگریشن 0097 را از تنظیمات › سیستم › دیتابیس اجرا کنید', 500); }
        if (!empty($in['undo'])) {
            if ($oldPay) { $pdo->prepare("DELETE FROM fin_transactions WHERE id=?")->execute([$oldPay]); }
            $pdo->prepare("UPDATE fin_transactions SET status='pending' WHERE id=?")->execute([$id]);
            reply(['ok' => true]);
        }
        if ($to <= 0) fail('گیرندهٔ چک (شخص) را انتخاب کنید');
        if ($to === (int)$c['person_id']) fail('گیرندهٔ چک نمی‌تواند همان صادرکننده باشد');
        if (empty($in['year']) || empty($in['month']) || empty($in['day'])) fail('تاریخ انتقال را انتخاب کنید');
        $year = fa2en($in['year']); $dk = fin_date_key($in['year'], $in['month'], $in['day']);
        if ($lock && $dk <= $lock) fail('اسناد تا تاریخ قفل دوره بسته شده‌اند');
        $pdo->beginTransaction();
        try {
            if ($oldPay) $pdo->prepare("DELETE FROM fin_transactions WHERE id=?")->execute([$oldPay]);
            $st = $pdo->prepare("SELECT COALESCE(MAX(doc_no),0)+1 FROM fin_transactions WHERE year=?"); $st->execute([$year]);
            $pn = $pdo->prepare("SELECT name FROM customers WHERE id=?"); $pn->execute([(int)$c['person_id']]); $from = (string)$pn->fetchColumn();
            $pdo->prepare("INSERT INTO fin_transactions (kind, year, month, day, date_key, amount, account_id, person_id, unit_id, method, cheque_no, due_year, due_month, due_day, status, note, doc_no, created_by, src_cheque_id, sayad_no)
                VALUES ('payment',?,?,?,?,?,?,?,?,'cheque',?,?,?,?,'done',?,?,?,?,?)")->execute([$year, $in['month'], fa2en($in['day']), $dk, (int)$c['amount'], $c['account_id'], $to, $c['unit_id'],
                $c['cheque_no'], $c['due_year'], $c['due_month'], $c['due_day'], 'خرج چک دریافتی' . ($c['cheque_no'] ? ' شمارهٔ ' . $c['cheque_no'] : '') . ($from !== '' ? ' از ' . $from : ''), (int)$st->fetchColumn(), $_SESSION['user_id'] ?? null, $id, $c['sayad_no'] ?? null]);
            $pid = (int)$pdo->lastInsertId();
            $pdo->prepare("UPDATE fin_transactions SET status='spent' WHERE id=?")->execute([$id]);
            $pdo->commit();
        } catch (PDOException $e) { $pdo->rollBack(); fail('ثبت انتقال چک ممکن نشد — مایگریشن 0097 را اجرا کنید', 500); }
        doc_approval_touch($pdo, 'fin_transactions', $pid, 'payment', true);
        reply(['ok' => true, 'id' => $pid]);
    }
    // وصل کردن یک دریافتِ بدون فاکتور به یک فاکتور (فرم خدمات › تسویه مالی › «انتخاب از دریافت‌های موجود»)
    case 'fin_txn_link_sale': {
        need($pdo, 'receipt.edit');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        $in = input(); $id = (int)($in['id'] ?? 0); $sale = (int)($in['saleId'] ?? 0);
        $st = $pdo->prepare("SELECT kind, person_id, sale_id FROM fin_transactions WHERE id=?"); $st->execute([$id]); $t = $st->fetch();
        if (!$t || $t['kind'] !== 'receipt') fail('دریافت پیدا نشد', 404);
        if (!empty($t['sale_id'])) fail('این دریافت قبلاً به فاکتور وصل شده');
        $st = $pdo->prepare("SELECT customer_id FROM sales WHERE id=?"); $st->execute([$sale]); $s = $st->fetch();
        if (!$s || (int)$s['customer_id'] !== (int)$t['person_id']) fail('فاکتور و دریافت باید برای یک شخص باشند');
        $pdo->prepare("UPDATE fin_transactions SET sale_id=? WHERE id=?")->execute([$sale, $id]);
        reply(['ok' => true]);
    }
    case 'fin_txn_delete': {
        require_login();
        $in = input();
        $st = $pdo->prepare("SELECT * FROM fin_transactions WHERE id=?"); $st->execute([(int)($in['id'] ?? 0)]);
        $old = $st->fetch();
        if (!$old) reply(['ok' => true]);
        need($pdo, $old['kind'] . '.delete');
        need_scope($pdo, $old['kind'], $old['created_by']);
        if ($old['unit_id'] !== null && !fin_all_units($pdo) && (int)$old['unit_id'] !== fin_my_unit($pdo)) fail('این سند مربوط به واحد دیگری است', 403);
        $lock = fin_lock_key($pdo);
        if ($lock && (int)$old['date_key'] <= $lock) fail('اسناد تا تاریخ قفل دوره بسته شده‌اند و قابل حذف نیستند');
        fin_cheque_unspend($pdo, (int)$old['id'], $old['status'], null);   // چک انتقالی ← پرداخت خرجش هم حذف؛ پرداختِ خرج چک ← چک دوباره «پاس نشده»
        $pdo->prepare("DELETE FROM fin_transactions WHERE id=?")->execute([(int)$old['id']]);
        reply(['ok' => true]);
    }
    // ---------- تنخواه (0062) ----------
    // دریافت یا پرداخت از حساب تنخواه توسط تنخواه‌دار: سند همان لحظه صادر می‌شود، ولی «تأییدنشده» است (مگر ثبت‌کننده اجازهٔ تأیید داشته باشد) تا مدیر یکی‌یکی تأیید کند؛
    // نام تأییدکننده و زمان در خود سند (approved_by / approved_at) ثبت می‌شود.
    case 'petty_txn_save': {
        petty_ensure($pdo);
        $in = input();
        need($pdo, !empty($in['id']) ? 'petty.edit' : 'petty.create');
        $fund = petty_fund($pdo, $in['accountId'] ?? 0); petty_can_use($pdo, $fund);
        $kind = ($in['kind'] ?? '') === 'receipt' ? 'receipt' : 'payment';
        $amount = (int)($in['amount'] ?? 0);
        if ($amount <= 0) fail('مبلغ را وارد کنید');
        if (empty($in['year']) || empty($in['month']) || empty($in['day'])) fail('تاریخ را انتخاب کنید');
        $cat = (int)($in['categoryId'] ?? 0);
        $st = $pdo->prepare("SELECT c.type, c.code, p.code AS pcode FROM fin_categories c LEFT JOIN fin_categories p ON p.id=c.parent_id WHERE c.id=?"); $st->execute([$cat]); $cr = $st->fetch();
        if (!$cr || !in_array($cr['type'], $kind === 'payment' ? ['expense', 'balance'] : ['income', 'balance'], true)) fail('سرفصل را انتخاب کنید');
        // هر تنخواه فقط به گروه‌ها/معین‌های تعیین‌شدهٔ خودش دسترسی دارد (خالی = همه)
        $allowed = array_filter(explode(',', (string)($fund['cat_codes'] ?? '')));
        if ($allowed) { $ok = false; foreach ($allowed as $pre) foreach ([(string)$cr['code'], (string)$cr['pcode']] as $cc) if ($cc !== '' && strpos($cc, $pre) === 0) $ok = true; if (!$ok) fail('این سرفصل برای این تنخواه مجاز نیست', 403); }
        petty_cc_check($pdo, $fund, $in, $kind);
        $dk = fin_date_key($in['year'], $in['month'], $in['day']);
        $lock = fin_lock_key($pdo);
        if ($lock && $dk <= $lock) fail('اسناد تا تاریخ قفل دوره بسته شده‌اند و قابل ثبت یا تغییر نیستند');
        $unit = $fund['unit_id'] ? (int)$fund['unit_id'] : null;
        $ref = mb_substr((string)($in['refNo'] ?? ''), 0, 60) ?: null; $note = mb_substr((string)($in['note'] ?? ''), 0, 500);
        $year = fa2en($in['year']); $day = fa2en($in['day']);
        if (!empty($in['id'])) {
            $st = $pdo->prepare("SELECT * FROM fin_transactions WHERE id=? AND account_id=? AND kind IN ('receipt','payment')"); $st->execute([(int)$in['id'], (int)$fund['id']]); $old = $st->fetch();
            if (!$old) fail('سند پیدا نشد', 404);
            // سند تأییدشده هم با دسترسی «ویرایش تنخواه» قابل ویرایش است؛ بعد از ویرایش دوباره «تأییدنشده» می‌شود تا مدیر تأیید کند
            if ($lock && (int)$old['date_key'] <= $lock) fail('سند در دورهٔ قفل‌شده است');
            if ($kind === 'payment') fin_budget_guard($pdo, $cat, $unit ?: 0, $year, $dk, $amount, (int)$old['id']);
            $pdo->prepare("UPDATE fin_transactions SET kind=?, year=?, month=?, day=?, date_key=?, amount=?, category_id=?, unit_id=?, ref_no=?, note=?, updated_by=? WHERE id=?")
                ->execute([$kind, $year, $in['month'], $day, $dk, $amount, $cat, $unit, $ref, $note, $_SESSION['user_id'] ?? null, (int)$old['id']]);
            petty_approval($pdo, (int)$old['id'], false);
            fin_txn_cc($pdo, (int)$old['id'], $in, $kind);
            reply(['ok' => true, 'id' => (int)$old['id']]);
        }
        if ($kind === 'payment') fin_budget_guard($pdo, $cat, $unit ?: 0, $year, $dk, $amount, 0);
        $st = $pdo->prepare("SELECT COALESCE(MAX(doc_no),0)+1 FROM fin_transactions WHERE year=?"); $st->execute([$year]);
        $pdo->prepare("INSERT INTO fin_transactions (kind, year, month, day, date_key, amount, account_id, category_id, unit_id, method, ref_no, status, note, doc_no, created_by) VALUES (?,?,?,?,?,?,?,?,?,'cash',?, 'done',?,?,?)")
            ->execute([$kind, $year, $in['month'], $day, $dk, $amount, (int)$fund['id'], $cat, $unit, $ref, $note, (int)$st->fetchColumn(), $_SESSION['user_id'] ?? null]);
        $nid = (int)$pdo->lastInsertId();
        petty_approval($pdo, $nid, true);
        fin_txn_cc($pdo, $nid, $in, $kind);
        reply(['ok' => true, 'id' => $nid]);
    }
    case 'petty_txn_delete': {
        need($pdo, 'petty.delete');
        $in = input();
        $st = $pdo->prepare("SELECT t.*, a.kind AS akind FROM fin_transactions t JOIN fin_accounts a ON a.id=t.account_id WHERE t.id=?"); $st->execute([(int)($in['id'] ?? 0)]); $t = $st->fetch();
        if (!$t || $t['akind'] !== 'petty' || !in_array($t['kind'], ['receipt', 'payment'], true)) fail('سند تنخواه پیدا نشد', 404);
        petty_can_use($pdo, petty_fund($pdo, $t['account_id']));
        if (($t['approval'] ?? 'approved') === 'approved') fail('سند تأییدشده قابل حذف نیست؛ ابتدا تأیید برداشته شود');
        $lock = fin_lock_key($pdo);
        if ($lock && (int)$t['date_key'] <= $lock) fail('سند در دورهٔ قفل‌شده است');
        $pdo->prepare("DELETE FROM fin_transactions WHERE id=?")->execute([(int)$t['id']]);
        reply(['ok' => true]);
    }
    // مرکز هزینه (0068): درخت دو سطحی «گروه › مرکز»
    case 'cost_center_save': {
        $in = input();
        need($pdo, !empty($in['id']) ? 'finCategory.edit' : 'finCategory.create');
        cc_ensure($pdo);
        $name = mb_substr(trim((string)($in['name'] ?? '')), 0, 150); if ($name === '') fail('نام را وارد کنید');
        $code = mb_substr(trim((string)($in['code'] ?? '')), 0, 20) ?: null;
        $parent = !empty($in['parentId']) ? (int)$in['parentId'] : null;
        if ($parent) { $st = $pdo->prepare("SELECT parent_id FROM cost_centers WHERE id=?"); $st->execute([$parent]); $pr = $st->fetch(); if (!$pr) fail('گروه پیدا نشد'); if ($pr['parent_id']) fail('زیر یک مرکز نمی‌شود مرکز ساخت؛ فقط زیر گروه'); }
        $fund = !empty($in['pettyAccountId']) ? (int)$in['pettyAccountId'] : null;
        if ($fund) { $st = $pdo->prepare("SELECT COUNT(*) FROM fin_accounts WHERE id=? AND kind='petty'"); $st->execute([$fund]); if (!(int)$st->fetchColumn()) fail('تنخواه پیدا نشد'); }
        try {
            if (!empty($in['id'])) {
                $id = (int)$in['id']; if ($parent === $id) $parent = null;
                $pdo->prepare("UPDATE cost_centers SET parent_id=?, code=?, name=?, active=?, petty_account_id=? WHERE id=?")->execute([$parent, $code, $name, isset($in['active']) && !$in['active'] ? 0 : 1, $fund, $id]);
                reply(['ok' => true, 'id' => $id]);
            }
            $so = (int)$pdo->query("SELECT COALESCE(MAX(sort_order),0)+1 FROM cost_centers")->fetchColumn();
            $pdo->prepare("INSERT INTO cost_centers (parent_id, code, name, sort_order, petty_account_id) VALUES (?,?,?,?,?)")->execute([$parent, $code, $name, $so, $fund]);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        } catch (PDOException $e) { fail('کد تکراری است یا ذخیره نشد', 422); }
    }
    case 'cost_center_delete': {
        need($pdo, 'finCategory.delete');
        cc_ensure($pdo);
        $in = input(); $id = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT (SELECT COUNT(*) FROM fin_transactions WHERE cost_center_id=?) + (SELECT COUNT(*) FROM cost_centers WHERE parent_id=?)"); $st->execute([$id, $id]);
        if ((int)$st->fetchColumn()) fail('این مرکز هزینه سند یا زیرمجموعه دارد؛ به‌جای حذف، غیرفعالش کنید');
        $pdo->prepare("DELETE FROM cost_centers WHERE id=?")->execute([$id]);
        reply(['ok' => true]);
    }
    case 'fin_account_save': {
        need($pdo, !empty(input()['id']) ? 'finAccount.edit' : 'finAccount.create');
        $in = input();
        $name = mb_substr(trim((string)($in['name'] ?? '')), 0, 120);
        if ($name === '') fail('نام حساب را وارد کنید');
        $vals = [$name, in_array($in['kind'] ?? '', ['cash', 'bank', 'petty', 'pos'], true) ? $in['kind'] : 'bank', null,
            mb_substr(fa2en((string)($in['accountNo'] ?? '')), 0, 60) ?: null, (int)($in['opening'] ?? 0), isset($in['active']) && !$in['active'] ? 0 : 1];
        // تنخواه (0062): تنخواه‌دار، حساب معین و سقف
        $petty = $vals[1] === 'petty';
        petty_ensure($pdo);
        $pp = [null, null, 0, null];
        if ($petty) {
            $pp = [(int)($in['personId'] ?? 0) ?: null, mb_substr(fa2en(trim((string)($in['coaCode'] ?? ''))), 0, 20) ?: null, max(0, (int)($in['limit'] ?? 0)),
                mb_substr(implode(',', array_values(array_unique(array_filter(array_map(fn($c) => preg_replace('/\D/', '', fa2en((string)$c)), (array)($in['catCodes'] ?? [])))))), 0, 500) ?: null];
            if (!$pp[0]) fail('تنخواه‌دار (شخص) را انتخاب کنید');
            if ($pp[1] !== null) { $st = $pdo->prepare("SELECT COUNT(*) FROM fin_coa WHERE code=?"); $st->execute([$pp[1]]); if (!(int)$st->fetchColumn()) fail('حساب معین انتخاب‌شده در درخت حساب نیست'); }
        }
        try {
            if (!empty($in['id'])) {
                // «واحد» در فرم حساب نیست؛ اگر از قبل واحدی دارد (برای کاربر محدود به واحد) همان می‌ماند
                $st = $pdo->prepare("SELECT unit_id FROM fin_accounts WHERE id=?"); $st->execute([(int)$in['id']]); $vals[2] = array_key_exists('unitId', $in) ? ($in['unitId'] ? (int)$in['unitId'] : null) : ($st->fetchColumn() ?: null);
                $vals[] = (int)$in['id'];
                $pdo->prepare("UPDATE fin_accounts SET name=?, kind=?, unit_id=?, account_no=?, opening_balance=?, active=? WHERE id=?")->execute($vals);
                $pdo->prepare("UPDATE fin_accounts SET person_id=?, coa_code=?, petty_limit=?, cat_codes=? WHERE id=?")->execute([$pp[0], $pp[1], $pp[2], $pp[3], (int)$in['id']]);
                if ($petty && array_key_exists('ccIds', $in)) petty_link_cc($pdo, (int)$in['id'], (array)$in['ccIds']);
                fin_account_meta($pdo, (int)$in['id'], $in);
                reply(['ok' => true, 'id' => (int)$in['id']]);
            }
            $vals[] = (int)$pdo->query("SELECT COALESCE(MAX(sort_order),0)+1 FROM fin_accounts")->fetchColumn();
            $pdo->prepare("INSERT INTO fin_accounts (name, kind, unit_id, account_no, opening_balance, active, sort_order) VALUES (?,?,?,?,?,?,?)")->execute($vals);
            $nid = (int)$pdo->lastInsertId();
            $pdo->prepare("UPDATE fin_accounts SET person_id=?, coa_code=?, petty_limit=?, cat_codes=? WHERE id=?")->execute([$pp[0], $pp[1], $pp[2], $pp[3], $nid]);
            if ($petty && array_key_exists('ccIds', $in)) petty_link_cc($pdo, $nid, (array)$in['ccIds']);
            fin_account_meta($pdo, $nid, $in);
            reply(['ok' => true, 'id' => $nid]);
        } catch (PDOException $e) { fail('خطای دیتابیس در ثبت سند مالی: ' . mb_substr($e->getMessage(), 0, 200) . ' — اگر مایگریشن اجرانشده‌ای هست از تنظیمات › سیستم › دیتابیس اجرا کنید', 500); }
    }
    case 'fin_account_delete': {
        need($pdo, 'finAccount.delete');
        $in = input();
        $aid = (int)$in['id'];
        block_if_related($pdo, 'این حساب', [['دریافت/پرداخت/انتقال', "SELECT COUNT(*) FROM fin_transactions WHERE account_id=? OR to_account_id=?", [$aid, $aid], "SELECT CONCAT(CASE kind WHEN 'receipt' THEN 'دریافت ' WHEN 'payment' THEN 'پرداخت ' ELSE 'انتقال ' END, doc_no) FROM fin_transactions WHERE account_id=? OR to_account_id=? ORDER BY id DESC LIMIT 8"]]);
        $pdo->prepare("DELETE FROM fin_accounts WHERE id=?")->execute([(int)$in['id']]);
        reply(['ok' => true]);
    }
    case 'fin_category_save': {
        need($pdo, !empty(input()['id']) ? 'finCategory.edit' : 'finCategory.create');
        $in = input();
        $name = mb_substr(trim((string)($in['name'] ?? '')), 0, 120);
        if ($name === '') fail('نام سرفصل را وارد کنید');
        $vals = [$name, in_array($in['type'] ?? '', ['expense', 'income', 'balance'], true) ? $in['type'] : 'expense', !empty($in['parentId']) ? (int)$in['parentId'] : null,
            mb_substr(fa2en((string)($in['code'] ?? '')), 0, 20) ?: null, !empty($in['ctrl']) ? 1 : 0, isset($in['active']) && !$in['active'] ? 0 : 1];
        try {
            if (!empty($in['id'])) {
                $vals[] = (int)$in['id'];
                $pdo->prepare("UPDATE fin_categories SET name=?, type=IF(sys IS NULL, ?, type), parent_id=?, code=?, ctrl=?, active=? WHERE id=?")->execute($vals);
                fin_cat_units_save($pdo, (int)$in['id'], $in);
                if (array_key_exists('detail', $in)) { try { $pdo->prepare("UPDATE fin_categories SET detail=? WHERE id=?")->execute([$in['detail'] === null || $in['detail'] === '' ? null : (empty($in['detail']) ? 0 : 1), (int)$in['id']]); } catch (PDOException $e) {} }
                reply(['ok' => true, 'id' => (int)$in['id']]);
            }
            $vals[] = (int)$pdo->query("SELECT COALESCE(MAX(sort_order),0)+1 FROM fin_categories")->fetchColumn();
            $pdo->prepare("INSERT INTO fin_categories (name, type, parent_id, code, ctrl, active, sort_order) VALUES (?,?,?,?,?,?,?)")->execute($vals);
            $newCid = (int)$pdo->lastInsertId();
            fin_cat_units_save($pdo, $newCid, $in);
            if (array_key_exists('detail', $in)) { try { $pdo->prepare("UPDATE fin_categories SET detail=? WHERE id=?")->execute([empty($in['detail']) ? 0 : 1, $newCid]); } catch (PDOException $e) {} }
            reply(['ok' => true, 'id' => $newCid]);
        } catch (PDOException $e) { fail('خطای دیتابیس در ثبت سند مالی: ' . mb_substr($e->getMessage(), 0, 200) . ' — اگر مایگریشن اجرانشده‌ای هست از تنظیمات › سیستم › دیتابیس اجرا کنید', 500); }
    }
    // ---------- سند حسابداری دستی (0012): سربرگ + ردیف‌های متوازن ----------
    case 'fin_journal_save': {
        $in = input();
        need($pdo, !empty($in['id']) ? 'journal.edit' : 'journal.create');
        if (!fin_all_units($pdo)) fail('سند دستی فقط با دسترسی همهٔ واحدها');
        if (!empty($in['id'])) { $st = $pdo->prepare("SELECT created_by FROM fin_journals WHERE id=?"); $st->execute([(int)$in['id']]); need_scope($pdo, 'journal', $st->fetchColumn()); }
        if (empty($in['year']) || empty($in['month']) || empty($in['day'])) fail('تاریخ سند را انتخاب کنید');
        $dk = fin_date_key($in['year'], $in['month'], $in['day']);
        $lock = fin_lock_key($pdo);
        if ($lock && $dk <= $lock) fail('اسناد تا تاریخ قفل دوره بسته شده‌اند');
        $lines = []; $dr = 0; $cr = 0;
        foreach ((array)($in['lines'] ?? []) as $l) {
            $code = preg_replace('/\D/', '', fa2en((string)($l['code'] ?? '')));
            $d = max(0, (int)($l['debit'] ?? 0)); $c = max(0, (int)($l['credit'] ?? 0));
            if ($code === '' || (!$d && !$c)) continue;
            if ($d && $c) fail('هر ردیف فقط بدهکار یا بستانکار است');
            $lines[] = [$code, mb_substr(trim((string)($l['name'] ?? '')), 0, 160) ?: $code, !empty($l['personId']) ? (int)$l['personId'] : null, !empty($l['unitId']) ? (int)$l['unitId'] : null, $d, $c, mb_substr((string)($l['note'] ?? ''), 0, 255) ?: null];
            $dr += $d; $cr += $c;
        }
        if (count($lines) < 2) fail('سند حداقل دو ردیف دارد');
        if ($dr !== $cr) fail('جمع بدهکار و بستانکار برابر نیست');
        $id = (int)($in['id'] ?? 0);
        try {
            $pdo->beginTransaction();
            $vals = [fa2en($in['year']), $in['month'], fa2en($in['day']), $dk, mb_substr((string)($in['description'] ?? ''), 0, 255) ?: null];
            if ($id) {
                $st = $pdo->prepare("SELECT date_key FROM fin_journals WHERE id=?"); $st->execute([$id]);
                $old = $st->fetchColumn(); if ($old === false) fail('سند یافت نشد', 404);
                if ($lock && (int)$old <= $lock) fail('این سند در دورهٔ قفل‌شده است');
                $vals[] = $id;
                $pdo->prepare("UPDATE fin_journals SET year=?, month=?, day=?, date_key=?, description=? WHERE id=?")->execute($vals);
                $pdo->prepare("DELETE FROM fin_journal_lines WHERE journal_id=?")->execute([$id]);
            } else {
                $st = $pdo->prepare("SELECT COALESCE(MAX(doc_no),0)+1 FROM fin_journals WHERE year=?"); $st->execute([fa2en($in['year'])]);
                $vals[] = (int)$st->fetchColumn(); $vals[] = $_SESSION['user_id'] ?? null;
                $pdo->prepare("INSERT INTO fin_journals (year, month, day, date_key, description, doc_no, created_by) VALUES (?,?,?,?,?,?,?)")->execute($vals);
                $id = (int)$pdo->lastInsertId();
                if (($in['kind'] ?? '') === 'opening') { try { $pdo->prepare("UPDATE fin_journals SET kind='opening' WHERE id=?")->execute([$id]); } catch (PDOException $e) {} }
            }
            $ins = $pdo->prepare("INSERT INTO fin_journal_lines (journal_id, code, name, person_id, unit_id, debit, credit, note) VALUES (?,?,?,?,?,?,?,?)");
            foreach ($lines as $l) $ins->execute(array_merge([$id], $l));
            $pdo->commit();
        } catch (PDOException $e) { if ($pdo->inTransaction()) $pdo->rollBack(); fail('جدول سند دستی ساخته نشده — به‌روزرسانی دیتابیس 0012 را اجرا کنید', 500); }
        reply(['ok' => true, 'id' => $id]);
    }
    case 'fin_journal_delete': {
        need($pdo, 'journal.delete');
        if (!fin_all_units($pdo)) fail('سند دستی فقط با دسترسی همهٔ واحدها');
        $in = input(); $id = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT date_key, created_by FROM fin_journals WHERE id=?"); $st->execute([$id]);
        $jr = $st->fetch(); if (!$jr) fail('سند یافت نشد', 404);
        need_scope($pdo, 'journal', $jr['created_by']);
        $old = $jr['date_key'];
        $lock = fin_lock_key($pdo);
        if ($lock && (int)$old <= $lock) fail('این سند در دورهٔ قفل‌شده است');
        $pdo->prepare("DELETE FROM fin_journal_lines WHERE journal_id=?")->execute([$id]);
        $pdo->prepare("DELETE FROM fin_journals WHERE id=?")->execute([$id]);
        reply(['ok' => true]);
    }
    // ---------- تأیید اسناد (تطبیق با صورت‌حساب بانک): فقط مدیر مالی ----------
    case 'fin_txn_approve': {
        need($pdo, 'approval.reconcile');
        $in = input();
        $ids = array_values(array_filter(array_map('intval', (array)($in['ids'] ?? []))));
        if (!$ids) fail('سندی انتخاب نشده');
        $st = $pdo->prepare("UPDATE fin_transactions SET reconciled=? WHERE id=?");
        foreach ($ids as $id) $st->execute([!empty($in['approved']) ? 1 : 0, $id]);
        reply(['ok' => true]);
    }
    // ---------- درخت حساب‌ها (0011): گروه (۱ رقم) و کل (۲ رقم)؛ معین‌ها همان سرفصل‌ها هستند ----------
    // نام و تفصیل‌پذیریِ حساب‌های معینِ ثابت (0132)
    case 'fin_coa_ov_save': {
        need($pdo, 'coa.edit');
        $in = input(); $code = preg_replace('/\D/', '', fa2en((string)($in['code'] ?? ''))); if (strlen($code) < 3) fail('کد حساب نامعتبر است');
        $name = mb_substr(trim((string)($in['name'] ?? '')), 0, 160);
        $detail = array_key_exists('detail', $in) && $in['detail'] !== null && $in['detail'] !== '' ? (empty($in['detail']) ? 0 : 1) : null;
        try { $pdo->prepare("INSERT INTO fin_coa_overrides (code, name, detail) VALUES (?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name), detail=VALUES(detail)")->execute([$code, $name !== '' ? $name : null, $detail]); }
        catch (PDOException $e) { fail('اول مایگریشن 0132 را از «تنظیمات › دیتابیس» اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    case 'fin_coa_save': {
        need($pdo, 'coa.edit');
        $in = input();
        $name = mb_substr(trim((string)($in['name'] ?? '')), 0, 120);
        $code = preg_replace('/\D/', '', fa2en((string)($in['code'] ?? '')));
        if ($name === '') fail('نام حساب را وارد کنید');
        if ($code === '' || strlen($code) > 2) fail('کد گروه یک رقم و کد حساب کل دو رقم است');
        if (strlen($code) === 2) {
            $st = $pdo->prepare("SELECT COUNT(*) FROM fin_coa WHERE code=?"); $st->execute([$code[0]]);
            if (!(int)$st->fetchColumn()) fail('گروه این حساب کل (رقم اول کد) تعریف نشده است');
        }
        try {
            if (!empty($in['id'])) {
                $st = $pdo->prepare("SELECT code FROM fin_coa WHERE id=?"); $st->execute([(int)$in['id']]);
                $old = $st->fetchColumn(); if ($old === false) fail('حساب یافت نشد', 404);
                if ($old !== $code) fail('کد حساب پس از ساخت تغییر نمی‌کند؛ فقط نامش');
                $pdo->prepare("UPDATE fin_coa SET name=? WHERE id=?")->execute([$name, (int)$in['id']]);
                reply(['ok' => true, 'id' => (int)$in['id']]);
            }
            $pdo->prepare("INSERT INTO fin_coa (code, name, level, sort_order) VALUES (?,?,?,?)")->execute([$code, $name, strlen($code), (int)$code]);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        } catch (PDOException $e) { fail('این کد قبلاً استفاده شده است (یا به‌روزرسانی دیتابیس 0011 اجرا نشده)'); }
    }
    case 'fin_coa_delete': {
        need($pdo, 'coa.edit');
        $in = input();
        $st = $pdo->prepare("SELECT code FROM fin_coa WHERE id=?"); $st->execute([(int)($in['id'] ?? 0)]);
        $code = $st->fetchColumn(); if ($code === false) fail('حساب یافت نشد', 404);
        $st = $pdo->prepare("SELECT (SELECT COUNT(*) FROM fin_coa WHERE code LIKE ? AND code<>?) + (SELECT COUNT(*) FROM fin_categories WHERE code LIKE ?)");
        $st->execute([$code.'%', $code, $code.'%']);
        if ((int)$st->fetchColumn()) fail('این حساب زیرمجموعه دارد و حذف نمی‌شود');
        $pdo->prepare("DELETE FROM fin_coa WHERE id=?")->execute([(int)$in['id']]);
        reply(['ok' => true]);
    }
    case 'fin_category_delete': {
        need($pdo, 'finCategory.delete');
        $in = input();
        $cid = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT (SELECT COUNT(*) FROM fin_transactions WHERE category_id=?) + (SELECT COUNT(*) FROM fin_categories WHERE parent_id=?) + (SELECT COUNT(*) FROM fin_categories WHERE id=? AND sys IS NOT NULL)");
        $st->execute([$cid, $cid, $cid]);
        if ((int)$st->fetchColumn()) fail('این سرفصل استفاده شده (یا زیرمجموعه دارد) و حذف نمی‌شود — به‌جای حذف، غیرفعالش کنید');
        $pdo->prepare("DELETE FROM fin_budgets WHERE category_id=?")->execute([$cid]);
        $pdo->prepare("DELETE FROM fin_categories WHERE id=?")->execute([$cid]);
        reply(['ok' => true]);
    }
    case 'fin_category_reorder': {
        need($pdo, 'finCategory.edit');
        $in = input();
        $st = $pdo->prepare("UPDATE fin_categories SET sort_order=? WHERE id=?");
        foreach ((array)($in['order'] ?? []) as $i => $cid) $st->execute([$i + 1, (int)$cid]);
        reply(['ok' => true]);
    }
    case 'fin_account_reorder': {
        need($pdo, 'finAccount.edit');
        $in = input();
        $st = $pdo->prepare("UPDATE fin_accounts SET sort_order=? WHERE id=?");
        foreach ((array)($in['order'] ?? []) as $i => $aid) $st->execute([$i + 1, (int)$aid]);
        reply(['ok' => true]);
    }
    // بودجه: چند خانه (سرفصل × ماه) از یک سال و یک واحد؛ unitId = 0 → کل شرکت (بودجهٔ درآمد)
    case 'fin_budget_save': {
        need($pdo, 'budget.edit');
        $in = input();
        $year = fa2en($in['year'] ?? '');
        $unit = (int)($in['unitId'] ?? 0);
        if (!preg_match('/^\d{4}$/', $year)) fail('سال نامعتبر است');
        if (!fin_all_units($pdo) && ($unit === 0 || $unit !== fin_my_unit($pdo))) fail('فقط بودجهٔ واحد خودتان را می‌توانید تنظیم کنید', 403);
        try {
            $up = $pdo->prepare("INSERT INTO fin_budgets (year, month, category_id, unit_id, amount) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE amount=VALUES(amount)");
            $del = $pdo->prepare("DELETE FROM fin_budgets WHERE year=? AND month=? AND category_id=? AND unit_id=?");
            foreach ((array)($in['cells'] ?? []) as $c) {
                $m = (int)($c['month'] ?? 0); $cat = (int)($c['catId'] ?? 0); $amt = max(0, (int)($c['amount'] ?? 0));
                if ($m < 1 || $m > 12 || !$cat) continue;
                if ($amt) $up->execute([$year, $m, $cat, $unit, $amt]); else $del->execute([$year, $m, $cat, $unit]);
            }
        } catch (PDOException $e) { fail('خطای دیتابیس در ثبت سند مالی: ' . mb_substr($e->getMessage(), 0, 200) . ' — اگر مایگریشن اجرانشده‌ای هست از تنظیمات › سیستم › دیتابیس اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    case 'fin_settings_save': {
        need($pdo, 'finSettings.edit');
        $in = input();
        $allowed = ['vatRate', 'lockYear', 'lockMonth', 'lockDay', 'incomeTaxRate', 'costMethod', 'allowNegStock'];
        try {
            $st = $pdo->prepare("INSERT INTO fin_settings (k, v) VALUES (?,?) ON DUPLICATE KEY UPDATE v=VALUES(v)");
            foreach ((array)($in['values'] ?? []) as $k => $v) if (in_array($k, $allowed, true)) $st->execute([$k, fa2en((string)$v)]);
        } catch (PDOException $e) { fail('خطای دیتابیس در ثبت سند مالی: ' . mb_substr($e->getMessage(), 0, 200) . ' — اگر مایگریشن اجرانشده‌ای هست از تنظیمات › سیستم › دیتابیس اجرا کنید', 500); }
        reply(['ok' => true]);
    }
}
