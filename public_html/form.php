<?php
// Dentik — صفحهٔ عمومی فرم‌ساز: فرمی که در «ارتباطات › فرم‌ساز» ساخته شده روی خود دنتیک نمایش داده می‌شود.
// هر جا کافی است لینک این صفحه یا یک iframe با همین آدرس گذاشته شود (نه اسکریپتی روی سایت مقصد، نه تنظیم دامنه):
//   form.php?c=<کد فرم>        (iframe: ارتفاع خودکار با postMessage {dentikForm:'height', h})
require __DIR__ . '/config.php';
require __DIR__ . '/api/core.php';
require_once __DIR__ . '/api/site_lib.php';

header('Content-Type: text/html; charset=utf-8');
header('Content-Security-Policy: frame-ancestors *');   // جاسازی در هر سایتی مجاز است
header('X-Robots-Tag: noindex');
$pdo = get_db(); $cfg = site_cfg($pdo);
$code = preg_replace('/[^a-zA-Z0-9]/', '', (string)($_GET['c'] ?? ''));
$preview = !empty($_GET['preview']);   // پیش‌نمایش زندهٔ فرم‌ساز: پیش‌نویس با POST می‌آید و ذخیره نمی‌شود
if ($preview) {
    $draft = json_decode((string)($_POST['d'] ?? ''), true);
    $d = is_array($draft) ? ['code' => 'preview', 'name' => site_clean($draft['name'] ?? 'فرم', 150), 'active' => 1, 'fields_a' => site_form_clean_fields($draft['fields'] ?? []), 'settings_a' => site_form_clean_settings($draft['settings'] ?? [])] : null;
} else
try { $d = $code !== '' ? site_form_def($pdo, $code) : null; }
catch (Throwable $e) { dk_error_log($pdo, 'site', 'صفحهٔ فرم باز نشد: ' . $e->getMessage(), 'کد فرم: ' . $code); http_response_code(500); echo '<!doctype html><meta charset="utf-8"><body style="font-family:Tahoma,sans-serif;direction:rtl;padding:24px;color:#555">فرم موقتاً در دسترس نیست. (مدیر: جزئیات در تنظیمات › گزارش خطاها)</body>'; exit; }
$h = fn($x) => htmlspecialchars((string)$x, ENT_QUOTES, 'UTF-8');
if (!$d || !(int)$d['active']) { http_response_code(404); echo '<!doctype html><meta charset="utf-8"><body style="font-family:Tahoma,sans-serif;direction:rtl;padding:24px;color:#555">این فرم پیدا نشد یا غیرفعال است.</body>'; exit; }

$S = $d['settings_a'] + ['title' => '', 'desc' => '', 'button' => 'ارسال', 'accent' => '#111111', 'radius' => 12, 'theme' => 'light', 'font' => 'inherit'];
$fontFam = ($S['font'] ?? 'dentik') === 'system' ? 'Tahoma,"Segoe UI",sans-serif' : "'Vazirmatn',Tahoma,sans-serif";
$acc = preg_match('/^#[0-9a-fA-F]{6}$/', (string)$S['accent']) ? $S['accent'] : '#111111'; $rad = max(0, min(28, (int)$S['radius'])); $dark = $S['theme'] === 'dark';
$fields = $d['fields_a'];
foreach ($fields as &$f) if (($f['optionsFrom'] ?? '') === 'products') $f['options'] = array_values((array)$cfg['products']); unset($f);
$embed = !empty($_GET['e']);   // حالت جاسازی: بدون حاشیه و پس‌زمینه

function render_field($f, $h) {
    $id = 'k_' . $f['id']; $req = !empty($f['required']) ? '<span class="r">*</span>' : ''; $ph = $h($f['placeholder'] ?? ''); $type = $f['type']; $opts = $f['options'] ?? [];
    $lab = $f['label'] !== '' ? '<label class="l"' . (in_array($type, ['radio', 'checkbox'], true) ? '' : ' for="' . $id . '"') . '>' . $h($f['label']) . $req . '</label>' : '';
    if ($type === 'textarea') $c = '<textarea id="' . $id . '" name="' . $h($f['id']) . '" placeholder="' . $ph . '"></textarea>';
    elseif ($type === 'select') $c = '<select id="' . $id . '" name="' . $h($f['id']) . '"><option value="">' . ($ph ?: 'انتخاب کنید') . '</option>' . implode('', array_map(fn($o) => '<option>' . $h($o) . '</option>', $opts)) . '</select>';
    elseif ($type === 'radio' || $type === 'checkbox') $c = implode('', array_map(fn($o) => '<label class="o"><input type="' . $type . '" name="' . $h($f['id']) . '" value="' . $h($o) . '"/>' . $h($o) . '</label>', $opts));
    elseif ($type === 'consent') return '<div class="w' . (($f['width'] ?? '') === 'half' ? ' h' : '') . '"><label class="o"><input type="checkbox" name="' . $h($f['id']) . '" value="1"/>' . $h($f['label']) . $req . '</label></div>';
    else {
        $it = $type === 'mobile' ? 'tel' : ($type === 'email' ? 'email' : ($type === 'date' ? 'date' : 'text'));
        $ltr = in_array($type, ['mobile', 'email', 'number'], true) ? ' dir="ltr" style="text-align:right"' : '';
        $im = $type === 'mobile' ? ' inputmode="tel"' : ($type === 'number' ? ' inputmode="decimal"' : '');
        $c = '<input id="' . $id . '" name="' . $h($f['id']) . '" type="' . $it . '" placeholder="' . $ph . '"' . $im . $ltr . '/>';
    }
    return '<div class="w' . (($f['width'] ?? '') === 'half' ? ' h' : '') . '">' . $lab . $c . (!empty($f['help']) ? '<div class="hp">' . $h($f['help']) . '</div>' : '') . '</div>';
}
?><!doctype html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title><?= $h($S['title'] ?: $d['name']) ?></title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@300..700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}html,body{margin:0}
body{font-family:<?= $fontFam ?>;font-size:14px;line-height:1.75;color:<?= $dark ? '#ececec' : '#1b1b1b' ?>;background:<?= $embed || $preview ? 'transparent' : ($dark ? '#111' : '#f4f4f2') ?>;<?= $embed || $preview ? '' : 'min-height:100vh;display:flex;align-items:flex-start;justify-content:center;padding:24px 14px' ?>}
.card{width:100%;max-width:520px;<?= $embed || $preview ? '' : 'background:' . ($dark ? '#1c1c1e' : '#fff') . ';border-radius:' . ($rad + 6) . 'px;box-shadow:0 8px 30px rgba(0,0,0,.07);padding:24px' ?>}
<?= ($embed || $preview) && $dark ? '.card{background:#1c1c1e;border-radius:' . ($rad + 6) . 'px;padding:18px}' : '' ?>
h1{margin:0 0 2px;font-size:17px;font-weight:700}.d{margin:0 0 14px;font-size:12.5px;opacity:.7}.g{display:flex;flex-wrap:wrap;gap:10px}.w{flex:1 1 100%;min-width:0}.w.h{flex:1 1 calc(50% - 5px)}
label.l{display:block;font-size:12px;font-weight:500;margin-bottom:3px;opacity:.85}.r{color:#d33;margin-right:3px}.hp{font-size:11.5px;opacity:.6;margin-top:2px}
input[type=text],input[type=tel],input[type=email],input[type=date],select,textarea{width:100%;font:inherit;font-size:13.5px;color:inherit;background:<?= $dark ? 'rgba(255,255,255,.06)' : '#fff' ?>;border:1px solid <?= $dark ? 'rgba(255,255,255,.16)' : '#e4e4e4' ?>;border-radius:<?= $rad ?>px;padding:7px 11px;outline:none;-webkit-appearance:none;appearance:none;transition:border-color .15s,box-shadow .15s}
textarea{min-height:74px;resize:vertical}input:focus,select:focus,textarea:focus{border-color:<?= $acc ?>;box-shadow:0 0 0 3px <?= $acc ?>1f}
.o{display:flex;align-items:center;gap:8px;font-size:13.5px;margin:4px 0;cursor:pointer}.o input{width:auto;accent-color:<?= $acc ?>}
.b{margin-top:14px;display:inline-block;width:auto;font:inherit;font-weight:600;font-size:13.5px;color:#fff;background:<?= $acc ?>;border:0;border-radius:<?= $rad ?>px;padding:7px 22px;cursor:pointer;transition:opacity .15s,transform .15s}.b:hover{opacity:.9}.b:active{transform:scale(.98)}.b[disabled]{opacity:.55;cursor:default}
.m{margin-top:10px;font-size:13px;min-height:1.3em}.m.ok{color:#2E7D46;font-weight:600}.m.err{color:#c0392b}.hpx{position:absolute;opacity:0;height:0;width:0;padding:0;border:0;overflow:hidden;pointer-events:none}
@media(max-width:480px){.w.h{flex-basis:100%}<?= $embed || $preview ? '' : '.card{padding:18px}' ?>}
</style></head><body>
<form class="card" id="f" novalidate>
<?php if ($S['title']): ?><h1><?= $h($S['title']) ?></h1><?php endif; ?>
<?php if ($S['desc']): ?><p class="d"><?= $h($S['desc']) ?></p><?php endif; ?>
<div class="g"><?php foreach ($fields as $f) echo render_field($f, $h); ?></div>
<input class="hpx" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"/>
<button class="b" type="submit"><?= $h($S['button'] ?: 'ارسال') ?></button><div class="m" role="status"></div>
</form>
<script>
(function(){
  var CODE = <?= json_encode($d['code']) ?>, FIELDS = <?= json_encode($fields, JSON_UNESCAPED_UNICODE) ?>;
  var f = document.getElementById('f'), msg = f.querySelector('.m'), btn = f.querySelector('.b');
  function tell(){ try{ parent.postMessage({ dentikForm:'height', code:CODE, h:Math.ceil(document.documentElement.scrollHeight) }, '*'); }catch(e){} }
  tell(); window.addEventListener('load', tell); window.addEventListener('resize', tell); if(window.ResizeObserver) new ResizeObserver(tell).observe(document.body);
  f.addEventListener('submit', function(e){
    e.preventDefault(); var vals = {};
    FIELDS.forEach(function(fl){ var els = f.querySelectorAll('[name="'+fl.id+'"]');
      if(fl.type==='checkbox') vals[fl.id] = Array.prototype.filter.call(els, function(x){ return x.checked; }).map(function(x){ return x.value; });
      else if(fl.type==='radio'){ var r = Array.prototype.filter.call(els, function(x){ return x.checked; })[0]; vals[fl.id] = r ? r.value : ''; }
      else if(fl.type==='consent') vals[fl.id] = els[0] && els[0].checked ? 1 : 0;
      else vals[fl.id] = els[0] ? els[0].value : ''; });
    btn.disabled = true; msg.className = 'm'; msg.textContent = '';
    if(<?= $preview ? 'true' : 'false' ?>){ msg.className = 'm ok'; msg.textContent = 'پیش‌نمایش؛ ارسال نمی‌شود'; btn.disabled = false; return; }
    fetch('site.php?action=hosted_submit', { method:'POST', headers:{ 'Content-Type':'text/plain' }, body:JSON.stringify({ code:CODE, values:vals, page:document.referrer || location.href, website:(f.querySelector('[name=website]')||{}).value||'' }) })
      .then(function(r){ return r.json().then(function(j){ if(!r.ok) throw new Error(j && j.error || 'خطا'); return j; }); })
      .then(function(r){ msg.className = 'm ok'; msg.textContent = r.message || 'ثبت شد'; f.reset(); tell(); try{ parent.postMessage({ dentikForm:'sent', code:CODE }, '*'); }catch(e){} if(r.redirect) setTimeout(function(){ location.href = r.redirect; }, 1200); })
      .catch(function(err){ msg.className = 'm err'; msg.textContent = err.message; tell(); })
      .then(function(){ btn.disabled = false; });
  });
})();
</script></body></html>
