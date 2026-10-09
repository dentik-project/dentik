<?php header('Cache-Control: no-cache, no-store, must-revalidate'); header('Pragma: no-cache'); $cssv = fn($f) => @filemtime(__DIR__ . "/$f") ?: 1; ?>
<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>DENTIK - tick your target</title>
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
