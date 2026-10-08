<?php
// One-off migration: folds the standalone `campaigns` table into the same "process run"
// model that خدمات پس از فروش already uses (a row in `activity_logs` against the
// "برگزاری کمپین بازاریابی" activity). Run this once from the command line on the server:
//   php database/migrations/legacy/merge_campaigns_into_runs.php
//
// Non-destructive: it only INSERTs/UPDATEs activity_logs, and remaps mkt_ads.campaign_id
// to the resulting run ids. The old `campaigns`, `campaign_channels` and `campaign_fields`
// tables are left exactly as they are — nothing is dropped or deleted. Safe to run more
// than once: campaigns that were already migrated (tagged with migratedFromCampaignId)
// are skipped on a second run.
//
// Before running this, back up the `campaigns` and `mkt_ads` tables (or the whole DB).

require __DIR__ . '/../../../config.php';

$pdo = get_db();

// 1) Find the campaign process, same fuzzy match the app itself uses (campaignProcess() in index.php).
$stmt = $pdo->query("SELECT id, title FROM activities WHERE parent_id IS NULL AND title LIKE '%برگزاری کمپین%' ORDER BY id LIMIT 1");
$proc = $stmt->fetch();
if (!$proc) {
    $stmt = $pdo->query("SELECT id, title FROM activities WHERE parent_id IS NULL AND title LIKE '%کمپین%' ORDER BY id LIMIT 1");
    $proc = $stmt->fetch();
}
if (!$proc) {
    fwrite(STDERR, "فرایند «برگزاری کمپین بازاریابی» پیدا نشد. اول از صفحهٔ «فرایندها» بسازیدش، بعد این اسکریپت را دوباره اجرا کنید.\n");
    exit(1);
}
$processId = (int)$proc['id'];
echo "فرایند کمپین: #{$processId} — {$proc['title']}\n";

// 2) Load every existing activity_logs run of that process, keyed by the campaignId it already points to (if any).
$existingRunByCampaignId = [];    // campaignId => run row (most recent kept)
$alreadyMigratedCampaignIds = []; // campaignId => run id, from a previous execution of this script
$stmt = $pdo->prepare("SELECT * FROM activity_logs WHERE activity_id=? ORDER BY id ASC");
$stmt->execute([$processId]);
foreach ($stmt->fetchAll() as $log) {
    $data = json_decode($log['result'] ?? '', true);
    if (!is_array($data)) continue;
    if (!empty($data['campaignId'])) $existingRunByCampaignId[(int)$data['campaignId']] = $log;
    if (!empty($data['migratedFromCampaignId'])) $alreadyMigratedCampaignIds[(int)$data['migratedFromCampaignId']] = (int)$log['id'];
}

// 3) Walk every campaign row and figure out which run id it should map to.
$campaignIdToRunId = [];
$stmt = $pdo->query("SELECT * FROM campaigns ORDER BY id ASC");
$campaigns = $stmt->fetchAll();
$created = 0; $reused = 0; $skipped = 0;

foreach ($campaigns as $c) {
    $cid = (int)$c['id'];

    if (isset($alreadyMigratedCampaignIds[$cid])) {
        $campaignIdToRunId[$cid] = $alreadyMigratedCampaignIds[$cid];
        $skipped++;
        continue;
    }

    if (isset($existingRunByCampaignId[$cid])) {
        // A run already exists for this campaign (started via the old "اجرای کمپین" button) — keep it,
        // just make sure its title carries the campaign's name and it's tagged as migrated.
        $log = $existingRunByCampaignId[$cid];
        $data = json_decode($log['result'] ?? '', true);
        if (!is_array($data)) $data = [];
        if (empty($data['title'])) $data['title'] = $c['name'];
        $data['migratedFromCampaignId'] = $cid;
        if (!empty($c['extra'])) $data['legacyCampaignFields'] = json_decode($c['extra'], true);
        $upd = $pdo->prepare("UPDATE activity_logs SET result=? WHERE id=?");
        $upd->execute([json_encode($data, JSON_UNESCAPED_UNICODE), $log['id']]);
        $campaignIdToRunId[$cid] = (int)$log['id'];
        $reused++;
        continue;
    }

    // No run at all yet for this campaign — create one so it shows up in the unified list.
    $data = [
        'status' => 'done',
        'campaignId' => null,
        'title' => $c['name'],
        'migratedFromCampaignId' => $cid,
        'steps' => [],
    ];
    if (!empty($c['extra'])) $data['legacyCampaignFields'] = json_decode($c['extra'], true);
    $ins = $pdo->prepare("INSERT INTO activity_logs (activity_id, log_date, user_id, note, result) VALUES (?, ?, ?, ?, ?)");
    $ins->execute([
        $processId,
        substr($c['created_at'] ?? date('Y-m-d H:i:s'), 0, 10),
        1, // system/admin — real ownership isn't tracked on the old campaigns table
        'منتقل‌شده از جدول کمپین‌های قدیم',
        json_encode($data, JSON_UNESCAPED_UNICODE),
    ]);
    $campaignIdToRunId[$cid] = (int)$pdo->lastInsertId();
    $created++;
}

echo "کمپین‌ها: {$created} اجرای جدید ساخته شد، {$reused} اجرای موجود به‌روزرسانی شد، {$skipped} از قبل منتقل شده بود.\n";

// 4) Remap mkt_ads.campaign_id from the old campaigns.id to the new/kept activity_logs id.
$upd = $pdo->prepare("UPDATE mkt_ads SET campaign_id=? WHERE campaign_id=?");
$remapped = 0;
foreach ($campaignIdToRunId as $oldId => $newId) {
    if ($oldId === $newId) continue;
    $n = $upd->execute([$newId, $oldId]);
    $remapped += $upd->rowCount();
}
echo "mkt_ads.campaign_id: {$remapped} ردیف به شناسهٔ جدید اشاره می‌کنند.\n";

echo "تمام شد. جدول‌های campaigns / campaign_channels / campaign_fields دست‌نخورده باقی ماندند.\n";
