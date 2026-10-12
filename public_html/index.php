<?php
// برنامه (~۱.۶ مگابایت) فشرده فرستاده می‌شود و اگر از بار قبل عوض نشده باشد اصلاً دوباره فرستاده نمی‌شود (ETag → 304)
header('Cache-Control: no-cache'); header('Vary: Accept-Encoding');
ob_start(function ($buf) {
    $etag = '"' . md5($buf) . '"'; header('ETag: ' . $etag);
    if (trim($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) { http_response_code(304); return ''; }
    if (function_exists('gzencode') && strpos($_SERVER['HTTP_ACCEPT_ENCODING'] ?? '', 'gzip') !== false && !ini_get('zlib.output_compression')) { header('Content-Encoding: gzip'); return gzencode($buf, 6); }
    return $buf;
});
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
<script>try{ if(localStorage.getItem('dentik.look')!=='classic') document.documentElement.setAttribute('data-look','glass'); }catch(e){ document.documentElement.setAttribute('data-look','glass'); }</script>
</head>
<body>
<div id="app"></div>

<script>
<?php foreach (glob(__DIR__ . '/app/*.js') as $f) readfile($f); ?></script>
</body>
</html>
