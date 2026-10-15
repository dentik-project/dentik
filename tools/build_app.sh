#!/usr/bin/env bash
# ساخت public_html/app.min.js از public_html/app/*.js (فشرده؛ نام توابع سراسری دست نمی‌خورد).
# خط اول فایل امضای محتوای فایل‌های منبع است؛ app_version.php فقط وقتی app.min.js را می‌فرستد که امضا بخواند،
# وگرنه همان فایل‌های app/*.js فرستاده می‌شوند — پس فراموش کردن ساخت هیچ‌وقت کد کهنه به کاربر نمی‌دهد.
# استفاده: bash tools/build_app.sh   (نیاز به node؛ esbuild خودکار گرفته می‌شود)
set -euo pipefail
cd "$(dirname "$0")/.."
APP=public_html/app
sig=""
for f in "$APP"/*.js; do sig+="$(basename "$f"):$(md5sum "$f" | cut -d' ' -f1);"; done
hash=$(printf '%s' "$sig" | md5sum | cut -d' ' -f1)
tmp=$(mktemp -d)
cat "$APP"/*.js > "$tmp/all.js"
ESB="${ESBUILD:-npx --yes esbuild@0.24.0}"
$ESB "$tmp/all.js" --minify --charset=utf8 --target=es2019 --legal-comments=none --log-level=error --outfile="$tmp/min.js"
{ printf '/*dk:%s*/\n' "$hash"; cat "$tmp/min.js"; } > public_html/app.min.js
rm -rf "$tmp"
echo "app.min.js: $(wc -c < public_html/app.min.js) bytes, gzip $(gzip -9 -c public_html/app.min.js | wc -c) bytes"
