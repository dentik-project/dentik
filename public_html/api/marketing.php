<?php
// Dentik API — بازاریابی: کانال‌ها، تبلیغات، کمپین‌ها، بخش‌بندی، برندینگ، بازاریابی آزمایشی
// Included by api.php; reply() and fail() end the request, so the first matching case is the only one that runs.

function cx_ensure($pdo) {
    static $done = false; if ($done) return; $done = true;
    try {
        if (!$pdo->query("SHOW TABLES LIKE 'cx_canvas'")->fetch()) $pdo->exec("CREATE TABLE IF NOT EXISTS cx_canvas (phase VARCHAR(10) NOT NULL PRIMARY KEY, touchpoint TEXT NULL, pain TEXT NULL, proposal TEXT NULL, updated_by INT NULL, updated_at DATETIME NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
        $pdo->exec("INSERT IGNORE INTO cx_canvas (phase) VALUES ('before'), ('during'), ('after')");
    } catch (PDOException $e) {}
}

/* تبلیغِ دارای مبلغ → یک سند «پرداخت» با سرفصل تبلیغات (در فهرست پرداخت‌ها دیده می‌شود). ref = 'a:ID' (ads) یا 'm:ID' (mkt_ads).
   حساب پرداخت: اولین حساب بانکی فعال (وگرنه اولین حساب فعال)؛ سند ساخته‌شده مثل هر پرداخت دیگر قابل ویرایش است. حذف تبلیغ سند را حذف نمی‌کند. */
function ad_sync_payment($pdo, $ref, $year, $month, $day, $cost, $title, $accId = 0) {
    $cost = (int)$cost; if ($cost <= 0) return false;
    try {
        if (!$pdo->query("SHOW COLUMNS FROM fin_transactions LIKE 'ad_ref'")->fetch()) return false;
        $st = $pdo->prepare("SELECT id, locked_at, reconciled FROM fin_transactions WHERE ad_ref=? LIMIT 1"); $st->execute([$ref]); $ex = $st->fetch();
        $year = fa2en((string)$year); $day = fa2en((string)$day);
        $dk = fin_date_key($year, $month, $day);
        $note = mb_substr('تبلیغات: ' . trim((string)$title), 0, 480);
        if ($ex) {
            if (empty($ex['locked_at']) && empty($ex['reconciled'])) $pdo->prepare("UPDATE fin_transactions SET amount=?, year=?, month=?, day=?, date_key=?, note=? WHERE id=?")->execute([$cost, $year, $month, $day, $dk, $note, $ex['id']]);
            return true;
        }
        $cat = $pdo->query("SELECT id FROM fin_categories WHERE type IN ('expense','balance') AND name LIKE '%تبلیغ%' ORDER BY (parent_id IS NULL), id LIMIT 1")->fetchColumn();
        /* حساب پرداخت را کاربر انتخاب می‌کند؛ بدون انتخاب سندی ساخته نمی‌شود */
        if (!(int)$accId) return false;
        $q = $pdo->prepare("SELECT id, unit_id FROM fin_accounts WHERE id=? AND active=1"); $q->execute([(int)$accId]); $acc = $q->fetch();
        if (!$cat || !$acc) return false;
        $st = $pdo->prepare("SELECT COALESCE(MAX(doc_no),0)+1 FROM fin_transactions WHERE year=?"); $st->execute([$year]);
        $pdo->prepare("INSERT INTO fin_transactions (kind, year, month, day, date_key, amount, account_id, category_id, unit_id, method, status, note, doc_no, created_by, ad_ref) VALUES ('payment',?,?,?,?,?,?,?,?,'transfer','done',?,?,?,?)")
            ->execute([$year, $month, $day, $dk, $cost, (int)$acc['id'], (int)$cat, $acc['unit_id'] ?: null, $note, (int)$st->fetchColumn(), $_SESSION['user_id'] ?? null, $ref]);
        return true;
    } catch (PDOException $e) { return false; }
}
switch ($action) {
    // ---------- CHANNEL DATA (funnel entry + reports) ----------
    case 'channel_data_get': {
        require_login();
        $year = (int)($_GET['year'] ?? 0);
        if ($year) {
            $stmt = $pdo->prepare("SELECT * FROM channel_data WHERE year=?");
            $stmt->execute([$year]);
        } else {
            $stmt = $pdo->query("SELECT * FROM channel_data");
        }
        reply($stmt->fetchAll());
    }

    case 'channel_data_save': {
        need($pdo, 'channel.stats');
        $rows = input(); // array of {channel, year, month, ad_spend, visitors, leads, sales_count, sales_amount}
        $stmt = $pdo->prepare("
            INSERT INTO channel_data (channel, year, month, ad_spend, visitors, leads, sales_count, sales_amount)
            VALUES (:channel, :year, :month, :ad_spend, :visitors, :leads, :sales_count, :sales_amount)
            ON DUPLICATE KEY UPDATE
              ad_spend=VALUES(ad_spend), visitors=VALUES(visitors), leads=VALUES(leads),
              sales_count=VALUES(sales_count), sales_amount=VALUES(sales_amount)
        ");
        $pdo->beginTransaction();
        foreach ($rows as $r) {
            $stmt->execute([
                'channel' => $r['channel'], 'year' => (int)$r['year'], 'month' => (int)$r['month'],
                'ad_spend' => (int)($r['ad_spend'] ?? 0),
                'visitors' => (int)($r['visitors'] ?? 0), 'leads' => (int)($r['leads'] ?? 0),
                'sales_count' => (int)($r['sales_count'] ?? 0), 'sales_amount' => (int)($r['sales_amount'] ?? 0),
            ]);
        }
        $pdo->commit();
        reply(['ok' => true, 'saved' => count($rows)]);
    }

    // ---------- ADS (تبلیغات) ----------
    case 'ads_list': {
        require_login();
        reply($pdo->query("SELECT * FROM ads ORDER BY year DESC, id DESC")->fetchAll());
    }

    case 'ads_save': {
        need($pdo, !empty(input()['id']) ? 'ad.edit' : 'ad.create');
        $in = input();
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE ads SET year=?, month=?, day=?, channel=?, cost=?, type=?, output=?, note=? WHERE id=?");
            $stmt->execute([$in['year'], $in['month'], $in['day'], $in['channel'], (int)$in['cost'], $in['type'] ?? '', (int)($in['output'] ?? 0), $in['note'] ?? '', $in['id']]);
            ad_sync_payment($pdo, 'a:' . (int)$in['id'], $in['year'], $in['month'], $in['day'], $in['cost'], $in['channel'] . ' ' . ($in['type'] ?? ''), (int)($in['payAccountId'] ?? 0));
        } else {
            $stmt = $pdo->prepare("INSERT INTO ads (year, month, day, channel, cost, type, output, note) VALUES (?,?,?,?,?,?,?,?)");
            $stmt->execute([$in['year'], $in['month'], $in['day'], $in['channel'], (int)$in['cost'], $in['type'] ?? '', (int)($in['output'] ?? 0), $in['note'] ?? '']);
            ad_sync_payment($pdo, 'a:' . (int)$pdo->lastInsertId(), $in['year'], $in['month'], $in['day'], $in['cost'], $in['channel'] . ' ' . ($in['type'] ?? ''), (int)($in['payAccountId'] ?? 0));
        }
        reply(['ok' => true]);
    }

    case 'ads_delete': {
        need($pdo, 'ad.delete');
        $in = input();
        $stmt = $pdo->prepare("DELETE FROM ads WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- MARKETING CHANNELS (dynamic list) ----------
    case 'mkt_channels_list': {
        require_login();
        reply($pdo->query("SELECT * FROM mkt_channels ORDER BY sort_order, name")->fetchAll());
    }

    case 'mkt_channels_reorder': {
        need($pdo, 'channel.edit');
        $in = input();
        $stmt = $pdo->prepare("UPDATE mkt_channels SET sort_order=? WHERE id=?");
        foreach ($in['order'] as $item) {
            $stmt->execute([(int)$item['sortOrder'], (int)$item['id']]);
        }
        reply(['ok' => true]);
    }

    case 'mkt_channels_save': {
        need($pdo, !empty(input()['id']) ? 'channel.edit' : 'channel.create');
        $in = input();
        $isAcq = array_key_exists('isAcquisition', $in) ? (!empty($in['isAcquisition']) ? 1 : 0) : 1;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE mkt_channels SET name=?, is_acquisition=? WHERE id=?");
            $stmt->execute([$in['name'], $isAcq, $in['id']]);
        } else {
            $maxRow = $pdo->query("SELECT COALESCE(MAX(sort_order),0) mx FROM mkt_channels")->fetch();
            $stmt = $pdo->prepare("INSERT INTO mkt_channels (name, is_acquisition, sort_order) VALUES (?,?,?)");
            $stmt->execute([$in['name'], $isAcq, (int)$maxRow['mx'] + 1]);
        }
        reply(['ok' => true]);
    }

    case 'mkt_channels_delete': {
        need($pdo, 'channel.delete');
        $in = input();
        $stmt = $pdo->prepare("SELECT COUNT(*) c FROM customers WHERE channel_id=?");
        $stmt->execute([$in['id']]);
        if ($stmt->fetch()['c'] > 0) fail('این کانال برای مشتریان استفاده شده و قابل حذف نیست', 409);
        $stmt = $pdo->prepare("SELECT COUNT(*) c FROM mkt_ads WHERE channel_id=?");
        $stmt->execute([$in['id']]);
        if ($stmt->fetch()['c'] > 0) fail('این کانال در تبلیغات استفاده شده و قابل حذف نیست', 409);
        $stmt = $pdo->prepare("DELETE FROM mkt_channels WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- CHANNEL STATS (visitors/leads per channel per month) ----------
    case 'channel_stats_list': {
        require_login();
        reply($pdo->query("SELECT * FROM channel_stats")->fetchAll());
    }

    case 'channel_stats_save': {
        require_login();
        $in = input();
        need($pdo, ['channel.stats', 'channel.import']);
        // ردیف قدیمیِ همین ماه که سالش با ارقام فارسی ذخیره شده، به ارقام انگلیسی منتقل می‌شود تا تکراری ساخته نشود
        $faYear = strtr((string)$in['year'], ['0'=>'۰','1'=>'۱','2'=>'۲','3'=>'۳','4'=>'۴','5'=>'۵','6'=>'۶','7'=>'۷','8'=>'۸','9'=>'۹']);
        if ($faYear !== $in['year']) {
            try { $pdo->prepare("UPDATE IGNORE channel_stats SET year=? WHERE channel_id=? AND year=? AND month=?")->execute([$in['year'], (int)$in['channelId'], $faYear, $in['month']]); }
            catch (PDOException $e) {}
        }
        $stmt = $pdo->prepare("
            INSERT INTO channel_stats (channel_id, year, month, visitors, leads) VALUES (?,?,?,?,?)
            ON DUPLICATE KEY UPDATE visitors=VALUES(visitors), leads=VALUES(leads)
        ");
        $stmt->execute([(int)$in['channelId'], $in['year'], $in['month'], (int)($in['visitors'] ?? 0), (int)($in['leads'] ?? 0)]);
        reply(['ok' => true]);
    }

    // ---------- MARKETING ADS (تبلیغات — واحد بازاریابی و فروش) ----------
    case 'mkt_ads_list': {
        require_login();
        reply($pdo->query("SELECT * FROM mkt_ads ORDER BY year DESC, id DESC")->fetchAll());
    }

    case 'mkt_ads_save': {
        require_login();
        $in = input();
        need($pdo, !empty($in['id']) ? 'ad.edit' : ['ad.create', 'ad.import']);
        $campaignId = !empty($in['campaignId']) ? (int)$in['campaignId'] : null;
        $inputVal = ($in['input'] !== '' && isset($in['input'])) ? (int)$in['input'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE mkt_ads SET year=?, month=?, day=?, year_to=?, month_to=?, day_to=?, title=?, channel_id=?, campaign_id=?, type=?, input=?, input_type=?, cost=?, output=?, output_type=?, note=? WHERE id=?");
            $stmt->execute([$in['year'], $in['month'], $in['day'], $in['yearTo'] ?: null, $in['monthTo'] ?: null, $in['dayTo'] ?: null, $in['title'] ?? '', (int)$in['channelId'], $campaignId, $in['type'] ?? '', $inputVal, $in['inputType'] ?? '', (int)$in['cost'], (int)($in['output'] ?? 0), $in['outputType'] ?? '', $in['note'] ?? '', $in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO mkt_ads (year, month, day, year_to, month_to, day_to, title, channel_id, campaign_id, type, input, input_type, cost, output, output_type, note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
            $stmt->execute([$in['year'], $in['month'], $in['day'], $in['yearTo'] ?: null, $in['monthTo'] ?: null, $in['dayTo'] ?: null, $in['title'] ?? '', (int)$in['channelId'], $campaignId, $in['type'] ?? '', $inputVal, $in['inputType'] ?? '', (int)$in['cost'], (int)($in['output'] ?? 0), $in['outputType'] ?? '', $in['note'] ?? '']);
            $newAd = (int)$pdo->lastInsertId();
            ad_sync_payment($pdo, 'm:' . $newAd, $in['year'], $in['month'], $in['day'], $in['cost'] ?? 0, $in['title'] ?? '', (int)($in['payAccountId'] ?? 0));
            reply(['ok' => true, 'id' => $newAd]);
        }
        ad_sync_payment($pdo, 'm:' . (int)$in['id'], $in['year'], $in['month'], $in['day'], $in['cost'] ?? 0, $in['title'] ?? '', (int)($in['payAccountId'] ?? 0));
        reply(['ok' => true, 'id' => (int)$in['id']]);
    }

    // تبلیغ‌هایی که مبلغ دارند ولی سند پرداخت ندارند (قبل از این قابلیت ثبت شده‌اند): یک‌بار برایشان سند پرداخت ساخته می‌شود
    case 'ads_sync_payments': {
        need($pdo, 'payment.create');
        $n = 0; $dry = !empty($_GET['count']); $accId = (int)(input()['accountId'] ?? 0);
        if (!$dry && !$accId) fail('حساب پرداخت را انتخاب کنید', 400);
        try {
            foreach ($pdo->query("SELECT id, year, month, day, channel, type, cost FROM ads WHERE cost>0")->fetchAll() as $a) {
                $st = $pdo->prepare("SELECT COUNT(*) FROM fin_transactions WHERE ad_ref=?"); $st->execute(['a:' . $a['id']]);
                if (!(int)$st->fetchColumn() && ($dry || ad_sync_payment($pdo, 'a:' . $a['id'], $a['year'], $a['month'], $a['day'], $a['cost'], $a['channel'] . ' ' . $a['type'], $accId))) $n++;
            }
            foreach ($pdo->query("SELECT id, year, month, day, title, cost FROM mkt_ads WHERE cost>0")->fetchAll() as $a) {
                $st = $pdo->prepare("SELECT COUNT(*) FROM fin_transactions WHERE ad_ref=?"); $st->execute(['m:' . $a['id']]);
                if (!(int)$st->fetchColumn() && ($dry || ad_sync_payment($pdo, 'm:' . $a['id'], $a['year'], $a['month'], $a['day'], $a['cost'], $a['title'], $accId))) $n++;
            }
        } catch (PDOException $e) { fail('اول مایگریشن 0112 را اجرا کنید', 500); }
        reply(['ok' => true, 'created' => $n]);
    }
    // ---------- AD TYPES (انواع تبلیغات) ----------
    case 'ad_types_list': {
        require_login();
        reply($pdo->query("SELECT * FROM ad_types ORDER BY sort_order, name")->fetchAll());
    }
    case 'ad_types_reorder': {
        need($pdo, 'mktSettings.edit');
        $in = input();
        $stmt = $pdo->prepare("UPDATE ad_types SET sort_order=? WHERE id=?");
        foreach ($in['order'] as $item) {
            $stmt->execute([(int)$item['sortOrder'], (int)$item['id']]);
        }
        reply(['ok' => true]);
    }
    case 'ad_types_save': {
        need($pdo, 'mktSettings.edit');
        $in = input();
        if (!empty($in['id'])) {
            $old = $pdo->prepare("SELECT name FROM ad_types WHERE id=?");
            $old->execute([$in['id']]);
            $oldName = $old->fetchColumn();
            $stmt = $pdo->prepare("UPDATE ad_types SET name=? WHERE id=?");
            $stmt->execute([$in['name'], $in['id']]);
            if (array_key_exists('category', $in)) { try { $pdo->prepare("UPDATE ad_types SET category=? WHERE id=?")->execute([mb_substr((string)$in['category'], 0, 10) ?: null, $in['id']]); } catch (PDOException $e) {} }
            if ($oldName !== false && $oldName !== $in['name']) {
                $upd = $pdo->prepare("UPDATE mkt_ads SET type=? WHERE type=?");
                $upd->execute([$in['name'], $oldName]);
            }
            reply(['ok' => true, 'id' => (int)$in['id']]);
        } else {
            $maxRow = $pdo->query("SELECT COALESCE(MAX(sort_order),0) mx FROM ad_types")->fetch();
            $stmt = $pdo->prepare("INSERT INTO ad_types (name, sort_order) VALUES (?,?)");
            $stmt->execute([$in['name'], (int)$maxRow['mx'] + 1]); $nid = (int)$pdo->lastInsertId();
            if (!empty($in['category'])) { try { $pdo->prepare("UPDATE ad_types SET category=? WHERE id=?")->execute([mb_substr((string)$in['category'], 0, 10), $nid]); } catch (PDOException $e) {} }
            reply(['ok' => true, 'id' => $nid]);
        }
    }
    case 'ad_types_delete': {
        need($pdo, 'mktSettings.edit');
        $in = input();
        $row = $pdo->prepare("SELECT name FROM ad_types WHERE id=?");
        $row->execute([$in['id']]);
        $name = $row->fetchColumn();
        if ($name !== false && $name !== '') {
            $chk = $pdo->prepare("SELECT COUNT(*) c FROM mkt_ads WHERE type=?");
            $chk->execute([$name]);
            if ($chk->fetch()['c'] > 0) fail('این روش تبلیغ در تبلیغات ثبت‌شده استفاده شده و قابل حذف نیست', 409);
        }
        $stmt = $pdo->prepare("DELETE FROM ad_types WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    case 'mkt_ads_delete': {
        require_login();
        $in = input();
        need($pdo, 'ad.delete');
        $stmt = $pdo->prepare("DELETE FROM mkt_ads WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- CAMPAIGNS (کمپین — فعلاً سبک) ----------
    case 'campaigns_list': {
        require_login();
        try {
            reply($pdo->query("SELECT c.*, (SELECT GROUP_CONCAT(channel_id) FROM campaign_channels WHERE campaign_id=c.id) AS channel_ids FROM campaigns c ORDER BY c.name")->fetchAll());
        } catch (Exception $e) {
            reply($pdo->query("SELECT * FROM campaigns ORDER BY name")->fetchAll());
        }
    }
    case 'campaigns_save': {
        need($pdo, !empty(input()['id']) ? 'campaign.edit' : 'campaign.create');
        $in = input();
        if (!empty($in['id'])) {
            $id = (int)$in['id'];
            $pdo->prepare("UPDATE campaigns SET name=? WHERE id=?")->execute([$in['name'], $id]);
        } else {
            $pdo->prepare("INSERT INTO campaigns (name) VALUES (?)")->execute([$in['name']]);
            $id = (int)$pdo->lastInsertId();
        }
        // Optional parts: only touched when the caller sends them (the ads page sends just a name).
        if (array_key_exists('processId', $in)) {
            $pdo->prepare("UPDATE campaigns SET process_id=? WHERE id=?")->execute([!empty($in['processId']) ? (int)$in['processId'] : null, $id]);
        }
        if (array_key_exists('extra', $in)) {
            $pdo->prepare("UPDATE campaigns SET extra=? WHERE id=?")->execute([$in['extra'], $id]);
        }
        if (array_key_exists('channelIds', $in) && is_array($in['channelIds'])) {
            $pdo->prepare("DELETE FROM campaign_channels WHERE campaign_id=?")->execute([$id]);
            $ins = $pdo->prepare("INSERT IGNORE INTO campaign_channels (campaign_id, channel_id) VALUES (?,?)");
            foreach ($in['channelIds'] as $cid) $ins->execute([$id, (int)$cid]);
        }
        reply(['ok' => true, 'id' => $id]);
    }
    case 'campaign_fields_list': {
        require_login();
        reply($pdo->query("SELECT * FROM campaign_fields ORDER BY sort_order, id")->fetchAll());
    }
    case 'campaign_fields_save': {
        need($pdo, 'campaign.edit');
        $in = input();
        $fields = is_array($in['fields'] ?? null) ? $in['fields'] : [];
        $keep = [];
        foreach ($fields as $i => $f) {
            $opts = isset($f['options']) ? json_encode($f['options'], JSON_UNESCAPED_UNICODE) : null;
            if (!empty($f['id'])) {
                $pdo->prepare("UPDATE campaign_fields SET label=?, type=?, options=?, required=?, sort_order=? WHERE id=?")
                    ->execute([$f['label'], $f['type'], $opts, !empty($f['required']) ? 1 : 0, $i, (int)$f['id']]);
                $keep[] = (int)$f['id'];
            } else {
                $pdo->prepare("INSERT INTO campaign_fields (label, type, options, required, sort_order) VALUES (?,?,?,?,?)")
                    ->execute([$f['label'], $f['type'], $opts, !empty($f['required']) ? 1 : 0, $i]);
                $keep[] = (int)$pdo->lastInsertId();
            }
        }
        if ($keep) {
            $pdo->exec("DELETE FROM campaign_fields WHERE id NOT IN (" . implode(',', $keep) . ")");
        } else {
            $pdo->exec("DELETE FROM campaign_fields");
        }
        reply(['ok' => true]);
    }
    case 'campaigns_delete': {
        need($pdo, 'campaign.delete');
        $in = input();
        $stmt = $pdo->prepare("DELETE FROM campaigns WHERE id=?");
        $stmt->execute([$in['id']]);
        reply(['ok' => true]);
    }

    // ---------- CUSTOMER SEGMENTS ----------
    case 'cfb_list': {
        need($pdo, 'cfeedback.view');
        reply($pdo->query("SELECT f.*, c.name AS customer_name, c.phone AS customer_phone FROM customer_feedback f LEFT JOIN customers c ON c.id=f.customer_id ORDER BY f.id DESC LIMIT 5000")->fetchAll());
    }
    case 'cfb_save': {
        require_login();
        $in = input(); $id = (int)($in['id'] ?? 0);
        need($pdo, $id ? 'cfeedback.edit' : 'cfeedback.create');
        $v = [!empty($in['customerId']) ? (int)$in['customerId'] : null, (string)($in['year'] ?? ''), (string)($in['month'] ?? ''), fa2en((string)($in['day'] ?? '')), mb_substr((string)($in['productReason'] ?? ''), 0, 2000), mb_substr((string)($in['whyUsReason'] ?? ''), 0, 2000), mb_substr((string)($in['note'] ?? ''), 0, 2000)];
        if ($id) { $v[] = $id; $pdo->prepare("UPDATE customer_feedback SET customer_id=?, year=?, month=?, day=?, product_reason=?, why_us_reason=?, note=? WHERE id=?")->execute($v); }
        else { $v[] = $_SESSION['user_id'] ?? null; $pdo->prepare("INSERT INTO customer_feedback (customer_id, year, month, day, product_reason, why_us_reason, note, source, created_by) VALUES (?,?,?,?,?,?,?, 'manual', ?)")->execute($v); $id = (int)$pdo->lastInsertId(); }
        reply(['ok' => true, 'id' => $id]);
    }
    case 'cfb_delete': {
        require_login(); need($pdo, 'cfeedback.delete');
        $in = input(); $pdo->prepare("DELETE FROM customer_feedback WHERE id=?")->execute([(int)($in['id'] ?? 0)]);
        reply(['ok' => true]);
    }
    case 'segment_groups_list': {
        require_login();
        reply($pdo->query("SELECT * FROM segment_groups ORDER BY sort_order, id")->fetchAll());
    }
    case 'segment_groups_save': {
        need($pdo, 'brand.edit');
        $in = input();
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE segment_groups SET name=? WHERE id=?");
            $stmt->execute([$in['name'], $in['id']]);
            reply(['ok'=>true, 'id'=>(int)$in['id']]);
        } else {
            $maxRow = $pdo->query("SELECT COALESCE(MAX(sort_order),0) mx FROM segment_groups")->fetch();
            $stmt = $pdo->prepare("INSERT INTO segment_groups (name, sort_order) VALUES (?,?)");
            $stmt->execute([$in['name'], (int)$maxRow['mx']+1]);
            reply(['ok'=>true, 'id'=>(int)$pdo->lastInsertId()]);
        }
    }
    case 'segment_groups_delete': {
        need($pdo, 'brand.edit');
        $in = input();
        $segIds = $pdo->prepare("SELECT id FROM customer_segments WHERE group_id=?");
        $segIds->execute([$in['id']]);
        foreach ($segIds->fetchAll() as $row) {
            $pdo->prepare("DELETE FROM customer_segment_members WHERE segment_id=?")->execute([$row['id']]);
        }
        $pdo->prepare("DELETE FROM customer_segments WHERE group_id=?")->execute([$in['id']]);
        $pdo->prepare("DELETE FROM segment_groups WHERE id=?")->execute([$in['id']]);
        reply(['ok'=>true]);
    }
    case 'segment_groups_reorder': {
        need($pdo, 'brand.edit');
        $in = input();
        $stmt = $pdo->prepare("UPDATE segment_groups SET sort_order=? WHERE id=?");
        foreach ($in['order'] as $item) {
            $stmt->execute([(int)$item['sortOrder'], (int)$item['id']]);
        }
        reply(['ok' => true]);
    }
    case 'segments_list': {
        require_login();
        $segments = $pdo->query("SELECT * FROM customer_segments ORDER BY sort_order, id")->fetchAll();
        reply($segments);
    }
    case 'segments_reorder': {
        need($pdo, 'brand.edit');
        $in = input();
        $stmt = $pdo->prepare("UPDATE customer_segments SET sort_order=? WHERE id=?");
        foreach ($in['order'] as $item) {
            $stmt->execute([(int)$item['sortOrder'], (int)$item['id']]);
        }
        reply(['ok' => true]);
    }
    case 'segments_save': {
        need($pdo, 'brand.edit');
        $in = input();
        $groupId = !empty($in['groupId']) ? (int)$in['groupId'] : null;
        if (!empty($in['id'])) {
            $stmt = $pdo->prepare("UPDATE customer_segments SET group_id=?, name=?, needs=?, value_proposition=? WHERE id=?");
            $stmt->execute([$groupId, $in['name'], $in['needs'] ?? '', $in['valueProposition'] ?? '', $in['id']]);
            reply(['ok'=>true, 'id'=>(int)$in['id']]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO customer_segments (group_id, name, needs, value_proposition, status) VALUES (?,?,?,?,'active')");
            $stmt->execute([$groupId, $in['name'], $in['needs'] ?? '', $in['valueProposition'] ?? '']);
            reply(['ok'=>true, 'id'=>(int)$pdo->lastInsertId()]);
        }
    }
    case 'segments_delete': {
        need($pdo, 'brand.edit');
        $in = input();
        $pdo->prepare("DELETE FROM customer_segment_members WHERE segment_id=?")->execute([$in['id']]);
        $pdo->prepare("DELETE FROM customer_segments WHERE id=?")->execute([$in['id']]);
        reply(['ok'=>true]);
    }

    // ---------- BRANDING ----------
    case 'branding_get': {
        require_login();
        $row = $pdo->query("SELECT * FROM branding_doc WHERE id=1")->fetch() ?: [];
        // Dynamic field titles (branding_fields); needs add_branding_fields.sql. Degrades to the old fixed fields if not run yet.
        try {
            $fields = $pdo->query("SELECT * FROM branding_fields ORDER BY sort_order, id")->fetchAll();
            $row['fields'] = $fields;
            if (!empty($row['extra'])) {
                $row['extra_obj'] = json_decode($row['extra'], true) ?: [];
            } else {
                // first run after the migration: seed extra from the old fixed columns, keyed by the default field ids (1..7)
                $row['extra_obj'] = [
                    '1' => $row['mission'] ?? '', '2' => $row['vision'] ?? '', '3' => $row['core_values'] ?? '',
                    '4' => $row['uvp'] ?? '', '5' => $row['persona'] ?? '', '6' => $row['tone'] ?? '', '7' => $row['visual_identity'] ?? '',
                ];
            }
        } catch (Exception $e) {
            $row['fields'] = [];
            $row['extra_obj'] = [];
        }
        reply($row);
    }
    case 'branding_save': {
        need($pdo, 'brand.edit');
        $in = input();
        $stmt = $pdo->prepare("UPDATE branding_doc SET extra=?, updated_year=?, updated_month=?, updated_day=? WHERE id=1");
        $stmt->execute([
            $in['extra'] ?? null, $in['updatedYear'] ?? '', $in['updatedMonth'] ?? '', $in['updatedDay'] ?? '',
        ]);
        reply(['ok'=>true]);
    }
    // بوم تجربه مشتری (CX): سه ردیف قبل / حین / بعد؛ ستون‌ها نقطهٔ تماس، درد و تجربهٔ پیشنهادی (0066؛ اگر مهاجرت هنوز اجرا نشده، همین‌جا ساخته می‌شود)
    case 'cx_canvas_get': {
        need($pdo, 'brand.view');
        cx_ensure($pdo);
        reply($pdo->query("SELECT phase, touchpoint, pain, proposal, updated_by, updated_at FROM cx_canvas")->fetchAll());
    }
    case 'cx_canvas_save': {
        need($pdo, 'brand.edit');
        cx_ensure($pdo);
        $in = input();
        foreach (['before', 'during', 'after'] as $ph) {
            $r = (array)(($in['rows'] ?? [])[$ph] ?? []);
            $pdo->prepare("UPDATE cx_canvas SET touchpoint=?, pain=?, proposal=?, updated_by=?, updated_at=NOW() WHERE phase=?")
                ->execute([mb_substr((string)($r['touchpoint'] ?? ''), 0, 4000), mb_substr((string)($r['pain'] ?? ''), 0, 4000), mb_substr((string)($r['proposal'] ?? ''), 0, 4000), $_SESSION['user_id'] ?? null, $ph]);
        }
        reply(['ok' => true]);
    }
    case 'branding_fields_list': {
        require_login();
        reply($pdo->query("SELECT * FROM branding_fields ORDER BY sort_order, id")->fetchAll());
    }
    case 'branding_fields_save': {
        need($pdo, 'brand.edit');
        $in = input();
        $fields = is_array($in['fields'] ?? null) ? $in['fields'] : [];
        $keep = [];
        foreach ($fields as $i => $f) {
            if (!empty($f['id'])) {
                $pdo->prepare("UPDATE branding_fields SET label=?, sort_order=? WHERE id=?")->execute([$f['label'], $i, (int)$f['id']]);
                $keep[] = (int)$f['id'];
            } else {
                $pdo->prepare("INSERT INTO branding_fields (label, sort_order) VALUES (?,?)")->execute([$f['label'], $i]);
                $keep[] = (int)$pdo->lastInsertId();
            }
        }
        if ($keep) {
            $pdo->exec("DELETE FROM branding_fields WHERE id NOT IN (" . implode(',', $keep) . ")");
        } else {
            $pdo->exec("DELETE FROM branding_fields");
        }
        reply(['ok'=>true]);
    }

    // ---------- بازاریابی (آزمایشی): جدول‌های جانبی mk_* (database/migrations/add_marketing_lab.sql) ----------
    // یک فرصت (بعد از ثبت/ویرایش، به‌جای خواندن دوبارهٔ همهٔ دادهٔ بازاریابی)
    case 'mk_lead_get': {
        need($pdo, ['opportunity.view', 'crmAction.view', 'report.crm', 'report.mkt']);
        $sql = 'SELECT id, name, phone, year, month, day, channel_id, campaign_id, ad_id, product_id, owner_user_id, stage, status, follow_n, follow_long, lost_reason, customer_id, note, product_ids, opp_kind, close_year, close_month, close_day, interest, legacy_ref, legacy_owner, source_detail FROM mk_leads ORDER BY id DESC';
        $sql = preg_replace('/ ORDER BY.*$/s', '', $sql) . (stripos($sql, ' WHERE ') !== false ? ' AND ' : ' WHERE ') . 'id=?';
        try { $st = $pdo->prepare($sql); $st->execute([(int)($_GET['id'] ?? 0)]); }
        catch (PDOException $e) { $st = $pdo->prepare(str_replace(', source_detail', '', $sql)); $st->execute([(int)($_GET['id'] ?? 0)]); }
        reply(scope_flag($st->fetchAll(), fn($r) => 'opportunity', fn($r) => [$r['owner_user_id'] ?? null, $r['created_by'] ?? null]));
    }
    case 'mk_data': {
        need($pdo, ['opportunity.view', 'crmAction.view', 'note.view', 'campaign.view', 'ad.view', 'channel.view', 'report.crm', 'report.person', 'report.mkt']);
        $out = ['ready' => true];
        // سوابق انجام‌شده و یادداشت‌ها با هر فرصت جدا گرفته می‌شوند (mk_history)؛ اینجا فقط اقدام‌های انجام‌نشده
        foreach (['leads' => 'SELECT id, name, phone, year, month, day, channel_id, campaign_id, ad_id, product_id, owner_user_id, stage, status, follow_n, follow_long, lost_reason, customer_id, note, product_ids, opp_kind, close_year, close_month, close_day, interest, legacy_ref, legacy_owner, source_detail FROM mk_leads ORDER BY id DESC',
                  'channel_meta' => 'SELECT * FROM mk_channel_meta', 'ad_meta' => 'SELECT * FROM mk_ad_meta',
                  'campaign_meta' => 'SELECT * FROM mk_campaign_meta', 'attribution' => 'SELECT * FROM mk_attribution', 'settings' => 'SELECT * FROM mk_settings',
                  'interactions' => 'SELECT id, lead_id, kind, text, due_year, due_month, due_day, due_time, done, done_at, user_id, legacy_user, created_at, (SELECT owner_user_id FROM mk_leads WHERE mk_leads.id=mk_interactions.lead_id) AS lead_owner FROM mk_interactions WHERE done=0 ORDER BY id'] as $k => $sql) {
            try { $out[$k] = $pdo->query($sql)->fetchAll();
                // «_v» = در دامنهٔ مشاهدهٔ فرصت/اقدام (فهرست‌ها)؛ بقیه برای گزارش‌ها و شمارش‌ها
                if ($k === 'leads') $out[$k] = scope_flag($out[$k], fn($r) => 'opportunity', fn($r) => [$r['owner_user_id'] ?? null, $r['created_by'] ?? null]);
                if ($k === 'interactions') $out[$k] = scope_flag($out[$k], fn($r) => 'crmAction', fn($r) => [$r['user_id'] ?? null, $r['lead_owner'] ?? null]); }
            catch (PDOException $e) {
                // پیش از اجرای 0027 ستون source_detail نیست
                try { $out[$k] = $k === 'leads' ? $pdo->query(str_replace(', source_detail', '', $sql))->fetchAll() : []; if ($k !== 'leads') $out['ready'] = false; }
                catch (PDOException $e2) { $out[$k] = []; $out['ready'] = false; }
            }
        }
        reply($out);
    }
    // سوابق کامل (همهٔ اقدام‌ها و یادداشت‌ها) یک فرصت یا همهٔ فرصت‌های یک شخص
    // CRM › اقدام: همهٔ اقدام‌های انجام‌نشده + اقدام‌هایی که سررسیدشان در بازهٔ [a, b] است (کلید تاریخ شمسی)
    case 'mk_interactions_list': {
        need($pdo, ['crmAction.view', 'report.crm']);
        $a = (int)($_GET['a'] ?? 0); $b = (int)($_GET['b'] ?? 99999999);
        $k = "(i.due_year*10000 + FIELD(i.due_month,'" . implode("','", FIN_MONTHS) . "')*100 + i.due_day)";
        $st = $pdo->prepare("SELECT i.id, i.lead_id, i.kind, i.text, i.due_year, i.due_month, i.due_day, i.due_time, i.done, i.done_at, i.user_id, i.legacy_user, i.created_at, l.name AS lead_name, l.customer_id, l.owner_user_id AS lead_owner
            FROM mk_interactions i LEFT JOIN mk_leads l ON l.id=i.lead_id WHERE i.done=0 OR ($k BETWEEN ? AND ?) ORDER BY i.id DESC LIMIT 6000");
        $st->execute([$a, $b]);
        reply(scope_flag($st->fetchAll(), fn($r) => 'crmAction', fn($r) => [$r['user_id'] ?? null, $r['lead_owner'] ?? null]));
    }
    // CRM › یادداشت: یادداشت‌های فرصت‌ها و اشخاص در بازهٔ تاریخ ثبت (میلادی، از مرورگر)
    case 'mk_notes_list': {
        need($pdo, 'note.view');
        $from = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($_GET['from'] ?? '')) ? $_GET['from'] : '2000-01-01';
        $to = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($_GET['to'] ?? '')) ? $_GET['to'] : '2100-01-01';
        $st = $pdo->prepare("SELECT n.id, n.entity_type, n.entity_id, n.text, n.user_id, n.legacy_user, n.created_at,
              CASE n.entity_type WHEN 'opportunity' THEN l.name ELSE c.name END AS entity_name, CASE n.entity_type WHEN 'opportunity' THEN l.customer_id ELSE n.entity_id END AS customer_id
            FROM notes n LEFT JOIN mk_leads l ON n.entity_type='opportunity' AND l.id=n.entity_id LEFT JOIN customers c ON n.entity_type='person' AND c.id=n.entity_id
            WHERE n.entity_type IN ('opportunity','person') AND n.created_at BETWEEN ? AND ? ORDER BY n.id DESC LIMIT 6000");
        $st->execute([$from . ' 00:00:00', $to . ' 23:59:59']);
        reply(array_values(array_filter(scope_flag($st->fetchAll(), fn($r) => 'note', fn($r) => [$r['user_id'] ?? null]), fn($r) => $r['_v'])));
    }
    case 'mk_history': {
        need($pdo, ['opportunity.view', 'crmAction.view', 'note.view', 'customer.view', 'lead.view']);
        if (!empty($_GET['customer'])) { $st = $pdo->prepare("SELECT id FROM mk_leads WHERE customer_id=?"); $st->execute([(int)$_GET['customer']]); $ids = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN)); }
        else $ids = [(int)($_GET['id'] ?? 0)];
        $ids = array_values(array_filter($ids));
        // یادداشت‌های خود شخص (مثلاً از دیدار، بدون معامله)
        $pn = [];
        if (!empty($_GET['customer'])) { $st = $pdo->prepare("SELECT id, entity_type, entity_id, text, user_id, legacy_user, created_at FROM notes WHERE entity_type='person' AND entity_id=? ORDER BY id"); $st->execute([(int)$_GET['customer']]); $pn = $st->fetchAll(); }
        if (!$ids) reply(['ids' => [], 'interactions' => [], 'notes' => [], 'person_notes' => $pn]);
        $in = implode(',', $ids);
        $histNotes = fn($rows) => can($pdo, 'note.view') ? array_values(array_filter(scope_flag($rows, fn($r) => 'note', fn($r) => [$r['user_id'] ?? null]), fn($r) => $r['_v'])) : [];
        $pn = $histNotes($pn);
        reply(['ids' => $ids, 'person_notes' => $pn,
            'interactions' => !can($pdo, 'crmAction.view') ? [] : array_values(array_filter(scope_flag($pdo->query("SELECT id, lead_id, kind, text, due_year, due_month, due_day, due_time, done, done_at, user_id, legacy_user, created_at, (SELECT owner_user_id FROM mk_leads WHERE mk_leads.id=mk_interactions.lead_id) AS lead_owner FROM mk_interactions WHERE lead_id IN ($in) ORDER BY id")->fetchAll(), fn($r) => 'crmAction', fn($r) => [$r['user_id'] ?? null, $r['lead_owner'] ?? null]), fn($r) => $r['_v'])),
            'notes' => $histNotes($pdo->query("SELECT id, entity_type, entity_id, text, user_id, legacy_user, created_at FROM notes WHERE entity_type='opportunity' AND entity_id IN ($in) ORDER BY id")->fetchAll())]);
    }
    case 'mk_leads_save': {
        $in = input();
        if (!empty($in['id'])) {
            $st = $pdo->prepare("SELECT owner_user_id, created_by FROM mk_leads WHERE id=?"); $st->execute([(int)$in['id']]); $ol = $st->fetch();
            if (!$ol) fail('فرصت یافت نشد', 404);
            need($pdo, 'opportunity.edit'); need_scope($pdo, 'opportunity', $ol['owner_user_id'], $ol['created_by']);
        } else need($pdo, 'opportunity.create');
        // فرصت تازه بدون مسئول، به ثبت‌کننده سپرده می‌شود
        if (empty($in['id']) && empty($in['ownerId'])) $in['ownerId'] = (int)$_SESSION['user_id'];
        $name = mb_substr(trim((string)($in['name'] ?? '')), 0, 150);
        if ($name === '' && !empty($in['customerId'])) {
            $st = $pdo->prepare("SELECT name FROM customers WHERE id=?"); $st->execute([(int)$in['customerId']]); $name = (string)($st->fetchColumn() ?: '');
        }
        if ($name === '') fail('شخص فرصت مشخص نیست');
        // مرحله و وضعیت (0025): فروش، نظرسنجی و هپی‌کال = موفق؛ ازدست‌رفته مرحله‌اش را نگه می‌دارد
        $stages = ['consult', 'follow', 'visit', 'sale', 'survey', 'happy', 'inform']; $after = ['sale', 'survey', 'happy', 'inform'];
        $stage = in_array($in['stage'] ?? '', $stages, true) ? $in['stage'] : 'consult';
        $status = in_array($in['status'] ?? '', ['open', 'won', 'lost'], true) ? $in['status'] : 'open';
        if ($status !== 'lost') $status = in_array($stage, $after, true) ? 'won' : ($status === 'won' ? 'won' : 'open');
        if ($status === 'won' && !in_array($stage, $after, true)) $stage = 'sale';
        $intOrNull = function ($v) { return !empty($v) ? (int)$v : null; };
        $prev = null;
        if (!empty($in['id'])) { $st = $pdo->prepare("SELECT status, close_year, close_month, close_day FROM mk_leads WHERE id=?"); $st->execute([(int)$in['id']]); $prev = $st->fetch() ?: null; }
        $vals = [$name, mb_substr((string)($in['phone'] ?? ''), 0, 30), $in['year'] ?? null, $in['month'] ?? null, $in['day'] ?? null,
            $intOrNull($in['channelId'] ?? null), $intOrNull($in['campaignId'] ?? null), $intOrNull($in['adId'] ?? null), $intOrNull($in['productId'] ?? null),
            $intOrNull($in['ownerId'] ?? null), $stage, $status === 'lost' ? mb_substr((string)($in['lostReason'] ?? ''), 0, 150) : null,
            $intOrNull($in['customerId'] ?? null), (string)($in['note'] ?? '')];
        // فرصت: چند محصول و نوع (جدید / خرید مجدد)
        $pids = implode(',', array_filter(array_map('intval', is_array($in['productIds'] ?? null) ? $in['productIds'] : [])));
        $kind = ($in['oppKind'] ?? '') === 'repeat' ? 'repeat' : 'new';
        // تاریخ بسته شدن: وقتی موفق یا ازدست‌رفته می‌شود امروز؛ باز شدن دوباره آن را پاک می‌کند
        $close = $prev && $prev['status'] === $status ? [$prev['close_year'], $prev['close_month'], $prev['close_day']] : ($status === 'open' ? [null, null, null] : getCurrentPersianYMD_server());
        try {
            if (!empty($in['id'])) {
                $vals[] = (int)$in['id'];
                $pdo->prepare("UPDATE mk_leads SET name=?, phone=?, year=?, month=?, day=?, channel_id=?, campaign_id=?, ad_id=?, product_id=?, owner_user_id=?, stage=?, lost_reason=?, customer_id=?, note=? WHERE id=?")->execute($vals);
                $leadId = (int)$in['id'];
            } else {
                $vals[] = $_SESSION['user_id'] ?? null;
                $pdo->prepare("INSERT INTO mk_leads (name, phone, year, month, day, channel_id, campaign_id, ad_id, product_id, owner_user_id, stage, lost_reason, customer_id, note, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")->execute($vals);
                $leadId = (int)$pdo->lastInsertId();
            }
            if (array_key_exists('productIds', $in)) $pdo->prepare("UPDATE mk_leads SET product_ids=?, opp_kind=? WHERE id=?")->execute([$pids ?: null, $kind, $leadId]);
            $pdo->prepare("UPDATE mk_leads SET status=?, close_year=?, close_month=?, close_day=? WHERE id=?")->execute([$status, $close[0], $close[1], $close[2], $leadId]);
            if (array_key_exists('followLong', $in)) $pdo->prepare("UPDATE mk_leads SET follow_long=? WHERE id=?")->execute([!empty($in['followLong']) ? 1 : 0, $leadId]);
            if ($status === 'won' && (!$prev || $prev['status'] !== 'won')) mk_schedule_happy($pdo, $leadId, $close[0], $close[1], $close[2], $_SESSION['user_id'] ?? null);
            reply(['ok' => true, 'id' => $leadId]);
        } catch (PDOException $e) { fail('جدول‌های فرصت به‌روز نیستند — مهاجرت‌های دیتابیس را اجرا کنید', 500); }
    }
    case 'mk_leads_delete': {
        need($pdo, 'opportunity.delete');
        $in = input();
        $lid = (int)($in['id'] ?? 0);
        $st = $pdo->prepare("SELECT owner_user_id, created_by FROM mk_leads WHERE id=?"); $st->execute([$lid]); $ol = $st->fetch();
        if (!$ol) fail('فرصت یافت نشد', 404);
        need_scope($pdo, 'opportunity', $ol['owner_user_id'], $ol['created_by']);
        $pdo->prepare("DELETE FROM mk_leads WHERE id=?")->execute([$lid]);
        try { $pdo->prepare("DELETE FROM mk_interactions WHERE lead_id=?")->execute([$lid]); } catch (PDOException $e) {}
        try { $pdo->prepare("DELETE FROM notes WHERE entity_type='opportunity' AND entity_id=?")->execute([$lid]); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }
    // اقدام‌های یک فرصت. انجام شدن یک تماس/پیام/پیگیری در مرحلهٔ «پیگیری» شمارندهٔ پیگیری را یکی بالا می‌برد؛
    // انجام شدن هپی‌کال، هپی‌کال بعدی را ۶ ماه بعد می‌گذارد.
    case 'mk_interactions_save': {
        require_login();
        $in = input();
        if (!empty($in['id'])) {
            $st = $pdo->prepare("SELECT user_id, done, kind, text FROM mk_interactions WHERE id=?"); $st->execute([(int)$in['id']]); $oi = $st->fetch();
            if (!$oi) fail('اقدام یافت نشد', 404);
            // فقط «انجام شد» زدن با «انجام‌شده زدن» هم ممکن است
            $onlyDone = can($pdo, 'crmAction.done') && ($in['kind'] ?? '') === $oi['kind'] && (string)($in['text'] ?? '') === (string)$oi['text'];
            if (!$onlyDone) need($pdo, 'crmAction.edit');
            // اقدام مال کسی است که ساخته یا صاحب فرصت است (اقدام‌های خودکار، قدیمی یا ساخته‌شده توسط همکار روی فرصت خودش هم قابل ویرایش‌اند)
            $lo = $pdo->prepare("SELECT owner_user_id, created_by FROM mk_leads WHERE id=?"); $lo->execute([(int)$oi['lead_id']]); $lead = $lo->fetch() ?: [];
            need_scope($pdo, 'crmAction', $oi['user_id'], $lead['owner_user_id'] ?? null, $lead['created_by'] ?? null);
        } else need($pdo, 'crmAction.create');
        $kinds = ['تماس', 'پیام', 'واتس‌آپ', 'پیگیری', 'مراجعه', 'جلسه', 'هپی کال', 'سایر'];
        $kind = in_array($in['kind'] ?? '', $kinds, true) ? $in['kind'] : 'تماس';
        $done = !empty($in['done']) ? 1 : 0;
        $leadId = (int)($in['oppId'] ?? 0);
        $vals = [$leadId, $kind, (string)($in['text'] ?? ''), $in['dueYear'] ?: null, $in['dueMonth'] ?: null, $in['dueDay'] ?: null,
            preg_match('/^\d{2}:\d{2}$/', (string)($in['dueTime'] ?? '')) ? $in['dueTime'] : null, $done];
        try {
            $was = null;
            if (!empty($in['id'])) { $st = $pdo->prepare("SELECT done, kind FROM mk_interactions WHERE id=?"); $st->execute([(int)$in['id']]); $was = $st->fetch() ?: null; }
            $pdo->beginTransaction();
            if ($was) {
                $vals[] = (int)$in['id'];
                $pdo->prepare("UPDATE mk_interactions SET lead_id=?, kind=?, text=?, due_year=?, due_month=?, due_day=?, due_time=?, done=?, done_at=IF(?=1, IFNULL(done_at, NOW()), NULL) WHERE id=?")
                    ->execute([$vals[0], $vals[1], $vals[2], $vals[3], $vals[4], $vals[5], $vals[6], $vals[7], $done, $vals[8]]);
                $id = (int)$in['id'];
            } else {
                $pdo->prepare("INSERT INTO mk_interactions (lead_id, kind, text, due_year, due_month, due_day, due_time, done, done_at, user_id) VALUES (?,?,?,?,?,?,?,?,IF(?=1,NOW(),NULL),?)")
                    ->execute([$vals[0], $vals[1], $vals[2], $vals[3], $vals[4], $vals[5], $vals[6], $vals[7], $done, $_SESSION['user_id'] ?? null]);
                $id = (int)$pdo->lastInsertId();
            }
            $wasDone = $was ? (int)$was['done'] : 0;
            if ($wasDone !== $done) {
                $st = $pdo->prepare("SELECT stage, status FROM mk_leads WHERE id=?"); $st->execute([$leadId]); $lead = $st->fetch();
                if ($lead && $lead['stage'] === 'follow' && in_array($kind, ['تماس', 'پیام', 'واتس‌آپ', 'پیگیری'], true))
                    $pdo->prepare("UPDATE mk_leads SET follow_n=GREATEST(0, follow_n+?) WHERE id=?")->execute([$done ? 1 : -1, $leadId]);
                if ($lead && $done && $kind === 'هپی کال' && $lead['status'] === 'won') {
                    $pdo->prepare("UPDATE mk_leads SET stage='happy' WHERE id=?")->execute([$leadId]);
                    [$ty, $tm, $td] = getCurrentPersianYMD_server();
                    mk_schedule_happy($pdo, $leadId, $ty, $tm, $td, $_SESSION['user_id'] ?? null);
                }
            }
            $pdo->commit();
            reply(['ok' => true, 'id' => $id]);
        } catch (PDOException $e) { if ($pdo->inTransaction()) $pdo->rollBack(); fail('جدول اقدام‌ها به‌روز نیست — مهاجرت‌های دیتابیس را اجرا کنید', 500); }
    }
    case 'mk_interactions_delete': {
        need($pdo, 'crmAction.delete');
        $in = input();
        $st = $pdo->prepare("SELECT i.user_id, l.owner_user_id, l.created_by FROM mk_interactions i LEFT JOIN mk_leads l ON l.id=i.lead_id WHERE i.id=?"); $st->execute([(int)($in['id'] ?? 0)]); $oi = $st->fetch();
        if ($oi) need_scope($pdo, 'crmAction', $oi['user_id'], $oi['owner_user_id'], $oi['created_by']);
        try { $pdo->prepare("DELETE FROM mk_interactions WHERE id=?")->execute([(int)($in['id'] ?? 0)]); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }
    // بانک یادداشت‌ها: هر یادداشت به یک موجودیت وصل است (فعلاً فرصت و شخص)
    case 'notes_save': {
        $in = input();
        if (!empty($in['id'])) {
            $st = $pdo->prepare("SELECT user_id FROM notes WHERE id=?"); $st->execute([(int)$in['id']]); $on = $st->fetch();
            if (!$on) fail('یادداشت یافت نشد', 404);
            need($pdo, 'note.edit'); need_scope($pdo, 'note', $on['user_id']);
        } else need($pdo, 'note.create');
        $type = in_array($in['entityType'] ?? '', ['opportunity', 'person'], true) ? $in['entityType'] : null;
        $text = trim((string)($in['text'] ?? ''));
        if (!$type || $text === '') fail('یادداشت نامعتبر است');
        try {
            if (!empty($in['id'])) {
                $pdo->prepare("UPDATE notes SET text=? WHERE id=?")->execute([$text, (int)$in['id']]);
                reply(['ok' => true, 'id' => (int)$in['id']]);
            }
            $pdo->prepare("INSERT INTO notes (entity_type, entity_id, text, user_id) VALUES (?,?,?,?)")->execute([$type, (int)($in['entityId'] ?? 0), $text, $_SESSION['user_id'] ?? null]);
            reply(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
        } catch (PDOException $e) { fail('جدول یادداشت‌ها ساخته نشده — add_opportunities.sql را اجرا کنید', 500); }
    }
    // حذف گروهی فرصت / اقدام / یادداشت: هم «حذف» و هم «حذف گروهی» همان بخش لازم است و دامنهٔ هر ردیف جدا بررسی می‌شود
    case 'crm_bulk_delete': {
        $in = input();
        $kind = (string)($in['kind'] ?? '');
        if (!in_array($kind, ['opportunity', 'crmAction', 'note'], true)) fail('نوع نامعتبر است');
        need($pdo, "$kind.delete"); need($pdo, "$kind.bulkDelete");
        $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', (array)($in['ids'] ?? []))))), 0, 500);
        $n = 0; $skipped = 0;
        foreach ($ids as $id) {
            try {
                if ($kind === 'opportunity') {
                    $st = $pdo->prepare("SELECT owner_user_id, created_by FROM mk_leads WHERE id=?"); $st->execute([$id]); $o = $st->fetch();
                    if (!$o) continue;
                    if (!in_scope(scope_ids($pdo, 'opportunity'), $o['owner_user_id'], $o['created_by'])) { $skipped++; continue; }
                    $pdo->prepare("DELETE FROM mk_leads WHERE id=?")->execute([$id]);
                    try { $pdo->prepare("DELETE FROM mk_interactions WHERE lead_id=?")->execute([$id]); } catch (PDOException $e) {}
                    try { $pdo->prepare("DELETE FROM notes WHERE entity_type='opportunity' AND entity_id=?")->execute([$id]); } catch (PDOException $e) {}
                } elseif ($kind === 'crmAction') {
                    $st = $pdo->prepare("SELECT user_id FROM mk_interactions WHERE id=?"); $st->execute([$id]); $o = $st->fetch();
                    if (!$o) continue;
                    if (!in_scope(scope_ids($pdo, 'crmAction'), $o['user_id'])) { $skipped++; continue; }
                    $pdo->prepare("DELETE FROM mk_interactions WHERE id=?")->execute([$id]);
                } else {
                    $st = $pdo->prepare("SELECT user_id FROM notes WHERE id=?"); $st->execute([$id]); $o = $st->fetch();
                    if (!$o) continue;
                    if (!in_scope(scope_ids($pdo, 'note'), $o['user_id'])) { $skipped++; continue; }
                    $pdo->prepare("DELETE FROM notes WHERE id=?")->execute([$id]);
                }
                $n++;
            } catch (PDOException $e) { $skipped++; }
        }
        reply(['ok' => true, 'deleted' => $n, 'skipped' => $skipped]);
    }
    case 'notes_delete': {
        need($pdo, 'note.delete');
        $in = input();
        $st = $pdo->prepare("SELECT user_id FROM notes WHERE id=?"); $st->execute([(int)($in['id'] ?? 0)]); $on = $st->fetch();
        if ($on) need_scope($pdo, 'note', $on['user_id']);
        try { $pdo->prepare("DELETE FROM notes WHERE id=?")->execute([(int)($in['id'] ?? 0)]); } catch (PDOException $e) {}
        reply(['ok' => true]);
    }
    case 'mk_channel_meta_save': {
        need($pdo, 'channel.edit');
        $in = input();
        try {
            $pdo->prepare("INSERT INTO mk_channel_meta (channel_id, grp, is_paid) VALUES (?,?,?) ON DUPLICATE KEY UPDATE grp=VALUES(grp), is_paid=VALUES(is_paid)")
                ->execute([(int)$in['channelId'], mb_substr((string)($in['grp'] ?? ''), 0, 30), !empty($in['isPaid']) ? 1 : 0]);
        } catch (PDOException $e) { fail('جدول‌های بازاریابی آزمایشی ساخته نشده‌اند — add_marketing_lab.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    case 'mk_ad_meta_save': {
        need($pdo, 'ad.edit');
        $in = input();
        try {
            $pdo->prepare("INSERT INTO mk_ad_meta (ad_id, campaign_id, impressions, clicks) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE campaign_id=VALUES(campaign_id), impressions=VALUES(impressions), clicks=VALUES(clicks)")
                ->execute([(int)$in['adId'], !empty($in['campaignId']) ? (int)$in['campaignId'] : null, max(0, (int)($in['impressions'] ?? 0)), max(0, (int)($in['clicks'] ?? 0))]);
        } catch (PDOException $e) { fail('جدول‌های بازاریابی آزمایشی ساخته نشده‌اند — add_marketing_lab.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    case 'mk_campaign_meta_save': {
        need($pdo, ['campaign.edit', 'campaign.create']);
        $in = input();
        $ids = function ($v) { return implode(',', array_filter(array_map('intval', is_array($v) ? $v : []))); };
        try {
            $pdo->prepare("INSERT INTO mk_campaign_meta (run_id, objective, start_year, start_month, start_day, end_year, end_month, end_day, budget, channel_ids, segment_id, product_ids, target_leads, target_revenue, manual_leads, owner_user_id)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                ON DUPLICATE KEY UPDATE objective=VALUES(objective), start_year=VALUES(start_year), start_month=VALUES(start_month), start_day=VALUES(start_day),
                  end_year=VALUES(end_year), end_month=VALUES(end_month), end_day=VALUES(end_day), budget=VALUES(budget), channel_ids=VALUES(channel_ids),
                  segment_id=VALUES(segment_id), product_ids=VALUES(product_ids), target_leads=VALUES(target_leads), target_revenue=VALUES(target_revenue),
                  manual_leads=VALUES(manual_leads), owner_user_id=VALUES(owner_user_id)")
                ->execute([(int)$in['runId'], mb_substr((string)($in['objective'] ?? ''), 0, 20),
                    $in['startYear'] ?: null, $in['startMonth'] ?: null, $in['startDay'] ?: null, $in['endYear'] ?: null, $in['endMonth'] ?: null, $in['endDay'] ?: null,
                    max(0, (int)($in['budget'] ?? 0)), $ids($in['channelIds'] ?? []), !empty($in['segmentId']) ? (int)$in['segmentId'] : null, $ids($in['productIds'] ?? []),
                    max(0, (int)($in['targetLeads'] ?? 0)), max(0, (int)($in['targetRevenue'] ?? 0)), max(0, (int)($in['manualLeads'] ?? 0)),
                    !empty($in['ownerId']) ? (int)$in['ownerId'] : null]);
        } catch (PDOException $e) { fail('جدول‌های بازاریابی آزمایشی ساخته نشده‌اند — add_marketing_lab.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    case 'mk_attribution_save': {
        need($pdo, ['campaign.edit', 'opportunity.edit']);
        $in = input();
        $cid = (int)($in['customerId'] ?? 0);
        $ch = !empty($in['channelId']) ? (int)$in['channelId'] : null;
        $cp = !empty($in['campaignId']) ? (int)$in['campaignId'] : null;
        try {
            if ($ch === null && $cp === null) $pdo->prepare("DELETE FROM mk_attribution WHERE customer_id=?")->execute([$cid]);
            else $pdo->prepare("INSERT INTO mk_attribution (customer_id, channel_id, campaign_id) VALUES (?,?,?) ON DUPLICATE KEY UPDATE channel_id=VALUES(channel_id), campaign_id=VALUES(campaign_id)")->execute([$cid, $ch, $cp]);
        } catch (PDOException $e) { fail('جدول‌های بازاریابی آزمایشی ساخته نشده‌اند — add_marketing_lab.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }
    case 'mk_settings_save': {
        need($pdo, 'mktSettings.edit');
        $in = input();
        $k = mb_substr(trim((string)($in['key'] ?? '')), 0, 60);
        if ($k === '') fail('کلید لازم است');
        try { $pdo->prepare("INSERT INTO mk_settings (k, v) VALUES (?,?) ON DUPLICATE KEY UPDATE v=VALUES(v)")->execute([$k, json_encode($in['value'] ?? null, JSON_UNESCAPED_UNICODE)]); }
        catch (PDOException $e) { fail('جدول‌های بازاریابی آزمایشی ساخته نشده‌اند — add_marketing_lab.sql را اجرا کنید', 500); }
        reply(['ok' => true]);
    }
}
