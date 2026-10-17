#!/usr/bin/env bash
# Dentik — checks to run before every release:  bash tools/test/run.sh
#  1. php -l on every PHP file        2. migrations naming + additive-only rule, no secrets tracked
#  3. (if a test DB is reachable) baseline + every migration on a throwaway database
#  4. app.min.js signature matches the sources (otherwise the server falls back to the slower unminified files)
set -u
cd "$(dirname "$0")/../.."
fail=0
echo "== php lint"; for f in $(git ls-files '*.php'); do php -l "$f" >/dev/null 2>&1 || { echo "LINT FAIL: $f"; fail=1; }; done
echo "== static"; php tools/test/check_static.php || fail=1
if [ -n "${DK_DB:-}" ] || [ -n "${DK_USER:-}" ]; then echo "== fresh migrate"; php tools/test/migrate_fresh.php || fail=1; else echo "== fresh migrate skipped (set DK_DB/DK_USER/DK_PASS/DK_HOST)"; fi
echo "== bundle signature"
php -r 'require "public_html/app_version.php"; $v = dk_app_version(); exit($v[1] ? 0 : 1);' || { echo "app.min.js is stale: run tools/build_app.sh"; fail=1; }
[ $fail = 0 ] && echo "ALL OK" || echo "SOMETHING FAILED"
exit $fail
