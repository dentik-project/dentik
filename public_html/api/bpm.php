<?php
// Dentik API — «فرایند (آزمایشی)» (migration 0038): processes as JSON documents, runs step by step. Separate from the old process engine.
// Reading and running: anyone who has «فرایند» or «تسک»; changing a process or a note: «فرایند» only.
// Included by api.php; reply() and fail() end the request.

function bpm_can_edit($pdo) { return has_cap($pdo, 'activities'); }
function bpm_can_use($pdo) { return has_cap($pdo, 'activities') || has_cap($pdo, 'meetingActionsAdmin'); }
function bpm_json($v) { $s = json_encode($v, JSON_UNESCAPED_UNICODE); if ($s === false || strlen($s) > 4000000) fail('محتوا بیش از اندازه است'); return $s; }

switch ($action) {
    case 'bpm_list': {
        require_login();
        if (!bpm_can_use($pdo)) fail('دسترسی ندارید', 403);
        try {
            $T = $pdo->query("SELECT id, kind, title, category, body, active, sort_order, updated_at FROM bpm_templates ORDER BY sort_order, id")->fetchAll();
            $R = $pdo->query("SELECT id, template_id, title, status, step_id, parent_id, assignee, body, created_by, created_at, updated_at FROM bpm_runs ORDER BY id DESC LIMIT 2000")->fetchAll();
        } catch (PDOException $e) { reply(['ready' => false]); }
        foreach ($T as &$t) $t['body'] = json_decode($t['body'] ?: '{}', true) ?: new stdClass(); unset($t);
        foreach ($R as &$r) $r['body'] = json_decode($r['body'] ?: '{}', true) ?: new stdClass(); unset($r);
        reply(['ready' => true, 'templates' => $T, 'runs' => $R, 'canEdit' => bpm_can_edit($pdo)]);
    }
    case 'bpm_template_save': {
        require_login();
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        if (!bpm_can_edit($pdo)) fail('برای تغییر فرایندها دسترسی «فرایند» لازم است', 403);
        $in = input(); $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 200);
        if ($title === '') fail('عنوان را بنویسید');
        $kind = ($in['kind'] ?? '') === 'note' ? 'note' : 'process';
        $cat = mb_substr(trim((string)($in['category'] ?? '')), 0, 80) ?: null;
        $body = bpm_json($in['body'] ?? new stdClass()); $uid = (int)$_SESSION['user_id']; $id = (int)($in['id'] ?? 0);
        if ($id) $pdo->prepare("UPDATE bpm_templates SET title=?, category=?, body=?, active=?, sort_order=?, updated_by=? WHERE id=?")
            ->execute([$title, $cat, $body, empty($in['inactive']) ? 1 : 0, (int)($in['sort'] ?? 0), $uid, $id]);
        else { $pdo->prepare("INSERT INTO bpm_templates (kind, title, category, body, sort_order, created_by, updated_by) VALUES (?,?,?,?,?,?,?)")
            ->execute([$kind, $title, $cat, $body, (int)($in['sort'] ?? 0), $uid, $uid]); $id = (int)$pdo->lastInsertId(); }
        reply(['id' => $id]);
    }
    case 'bpm_template_delete': {
        require_login();
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        if (!bpm_can_edit($pdo)) fail('دسترسی ندارید', 403);
        $id = (int)(input()['id'] ?? 0);
        $st = $pdo->prepare("SELECT COUNT(*) FROM bpm_runs WHERE template_id=?"); $st->execute([$id]);
        if ((int)$st->fetchColumn()) fail('این فرایند اجرا دارد؛ به‌جای حذف، غیرفعالش کنید');
        $pdo->prepare("DELETE FROM bpm_templates WHERE id=?")->execute([$id]);
        reply(['ok' => true]);
    }
    case 'bpm_run_save': {
        require_login();
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        if (!bpm_can_use($pdo)) fail('دسترسی ندارید', 403);
        $in = input(); $uid = (int)$_SESSION['user_id']; $id = (int)($in['id'] ?? 0);
        $title = mb_substr(trim((string)($in['title'] ?? '')), 0, 200); if ($title === '') fail('عنوان اجرا را بنویسید');
        $status = in_array($in['status'] ?? '', ['active', 'done', 'stopped'], true) ? $in['status'] : 'active';
        $step = mb_substr((string)($in['stepId'] ?? ''), 0, 40) ?: null;
        $parent = (int)($in['parentId'] ?? 0) ?: null; $asg = (int)($in['assignee'] ?? 0) ?: null;
        $body = bpm_json($in['body'] ?? new stdClass());
        if ($id) $pdo->prepare("UPDATE bpm_runs SET title=?, status=?, step_id=?, parent_id=?, assignee=?, body=?, updated_by=? WHERE id=?")->execute([$title, $status, $step, $parent, $asg, $body, $uid, $id]);
        else {
            $tid = (int)($in['templateId'] ?? 0);
            $st = $pdo->prepare("SELECT COUNT(*) FROM bpm_templates WHERE id=? AND kind='process'"); $st->execute([$tid]); if (!$st->fetchColumn()) fail('فرایند پیدا نشد');
            $pdo->prepare("INSERT INTO bpm_runs (template_id, title, status, step_id, parent_id, assignee, body, created_by, updated_by) VALUES (?,?,?,?,?,?,?,?,?)")->execute([$tid, $title, $status, $step, $parent, $asg, $body, $uid, $uid]);
            $id = (int)$pdo->lastInsertId();
        }
        reply(['id' => $id]);
    }
    case 'bpm_run_delete': {
        require_login();
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('فقط POST', 405);
        if (!bpm_can_edit($pdo)) fail('حذف اجرا فقط با دسترسی «فرایند»', 403);
        $pdo->prepare("DELETE FROM bpm_runs WHERE id=?")->execute([(int)(input()['id'] ?? 0)]);
        reply(['ok' => true]);
    }
}
