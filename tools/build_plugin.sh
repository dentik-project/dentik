#!/usr/bin/env bash
# افزونهٔ وردپرس را زیپ می‌کند و در public_html/downloads می‌گذارد (لینک دانلودش در DENTIK › ارتباطات › نصب روی سایت است)
set -e
cd "$(dirname "$0")/wordpress"
mkdir -p ../../public_html/downloads
rm -f ../../public_html/downloads/dentik-connect.zip
zip -qr ../../public_html/downloads/dentik-connect.zip dentik-connect
