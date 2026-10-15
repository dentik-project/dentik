<?php
// کد برنامه به‌صورت یک فایل جدا با کش بلندمدت: هر نسخه یک بار دانلود می‌شود و تا عوض نشود مرورگر دوباره نمی‌گیرد.
// app.min.js (ساختهٔ tools/build_app.sh) اگر از همهٔ app/*.js تازه‌تر باشد فرستاده می‌شود؛ وگرنه همان فایل‌ها پشت سر هم (هیچ‌وقت کد کهنه نمی‌رود).
require __DIR__ . '/app_version.php';
[$ver, $useMin, $files] = dk_app_version();
header('Content-Type: application/javascript; charset=utf-8');
header('Vary: Accept-Encoding');
header('X-Content-Type-Options: nosniff');
if (($_GET['v'] ?? '') === $ver) header('Cache-Control: public, max-age=31536000, immutable');
else header('Cache-Control: no-cache');
$gz = function_exists('gzencode') && strpos($_SERVER['HTTP_ACCEPT_ENCODING'] ?? '', 'gzip') !== false && !ini_get('zlib.output_compression');
// نسخهٔ فشرده یک بار ساخته و کنار فایل‌ها نگه داشته می‌شود (اگر پوشه قابل نوشتن نبود، هر بار فشرده می‌شود)
$cacheDir = __DIR__ . '/app/.cache'; $cacheFile = "$cacheDir/app.$ver.js" . ($gz ? '.gz' : '');
if (is_file($cacheFile)) { if ($gz) header('Content-Encoding: gzip'); header('Content-Length: ' . filesize($cacheFile)); readfile($cacheFile); exit; }
$js = $useMin ? file_get_contents(__DIR__ . '/app.min.js') : implode("\n", array_map('file_get_contents', $files));
$out = $gz ? gzencode($js, 6) : $js;
if (@is_dir($cacheDir) || @mkdir($cacheDir, 0755)) {
    foreach (glob("$cacheDir/app.*") ?: [] as $old) if (strpos($old, ".$ver.") === false) @unlink($old);
    @file_put_contents($cacheFile . '.tmp', $out) && @rename($cacheFile . '.tmp', $cacheFile);
}
if ($gz) header('Content-Encoding: gzip');
header('Content-Length: ' . strlen($out));
echo $out;
