<?php
// نسخهٔ کد برنامه: از زمان و اندازهٔ فایل‌های app/*.js و app.min.js؛ با هر تغییر عوض می‌شود
function dk_app_version() {
    $files = glob(__DIR__ . '/app/*.js') ?: [];
    $newest = 0; $sig = '';
    foreach ($files as $f) { $m = (int)@filemtime($f); if ($m > $newest) $newest = $m; $sig .= basename($f) . ':' . $m . ':' . (int)@filesize($f) . ';'; }
    $min = __DIR__ . '/app.min.js';
    // فایل فشرده فقط وقتی معتبر است که با همین فایل‌ها ساخته شده باشد (امضای داخل فایل)
    $useMin = false;
    if (is_file($min)) { $h = fopen($min, 'r'); $first = $h ? fgets($h, 200) : ''; if ($h) fclose($h);
        $useMin = trim($first) === '/*dk:' . md5(dk_app_src_sig($files)) . '*/'; }
    return [substr(md5($sig . ($useMin ? 'm' : 'c')), 0, 12), $useMin, $files];
}
// امضای محتوای فایل‌ها (نه زمانشان؛ زمان فایل بعد از آپلود عوض می‌شود)
function dk_app_src_sig($files) { $s = ''; foreach ($files as $f) $s .= basename($f) . ':' . md5_file($f) . ';'; return $s; }
