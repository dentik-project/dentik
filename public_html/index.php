<?php
// صفحه کوچک است و هر بار تازه فرستاده می‌شود؛ کد برنامه (app.php) جدا و با کش بلندمدت می‌آید و هر نسخه فقط یک بار دانلود می‌شود
header('Cache-Control: no-cache'); header('Vary: Accept-Encoding');
if (function_exists('gzencode') && strpos($_SERVER['HTTP_ACCEPT_ENCODING'] ?? '', 'gzip') !== false && !ini_get('zlib.output_compression')) {
    ob_start(function ($buf) { header('Content-Encoding: gzip'); return gzencode($buf, 6); });
}
require __DIR__ . '/app_version.php';
[$appVer] = dk_app_version();
$cssv = fn($f) => @filemtime(__DIR__ . "/$f") ?: 1; ?>
<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>DENTIK - tick your target</title>
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#ffffff">
<meta name="application-name" content="DENTIK">
<meta name="apple-mobile-web-app-title" content="DENTIK">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@100..900&display=swap" rel="stylesheet">
<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.13.0/mammoth.browser.min.js"></script>
<link rel="stylesheet" href="dentik.css?v=<?= $cssv('dentik.css') ?>">
<link rel="stylesheet" href="dentik-glass.css?v=<?= $cssv('dentik-glass.css') ?>">
<script>/* سیستم ضعیف (۴ هسته یا کمتر / ۴ گیگ رم یا کمتر): بلور شیشه‌ای خاموش و اگر کاربر ظاهری انتخاب نکرده باشد، ظاهر ساده؛ با «ظاهر شیشه‌ای» در منوی پایین هر وقت خواست برمی‌گردد */
try{ var d=document.documentElement, L=localStorage.getItem('dentik.look'), weak=(navigator.hardwareConcurrency||8)<=4 || (navigator.deviceMemory||8)<=4;
  if(weak) d.setAttribute('data-perf','lite');
  if(L!=='classic' && !(weak && L===null)) d.setAttribute('data-look','glass'); }catch(e){ document.documentElement.setAttribute('data-look','glass'); }</script>
</head>
<body>
<div id="app"></div>

<script src="app.php?v=<?= $appVer ?>"></script>
</body>
</html>
