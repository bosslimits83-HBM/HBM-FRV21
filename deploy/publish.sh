#!/usr/bin/env bash
# Cap nhat trang live: dung lai deploy/site tu code da sua roi in ra manifest de deploy de.
#   bash deploy/publish.sh
# Sau khi script xong, chi can goi sites_deploy voi manifest in ra o dong cuoi.
set -euo pipefail

DEPLOY="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$DEPLOY/.." && pwd)"
TOOLS="$REPO/tools"

echo "== 1/3 dong bo sprite logo doi tac"
python "$TOOLS/build_partner_sprite.py"

echo "== 2/3 dung lai deploy/site (chi file duoc tham chieu)"
python "$TOOLS/build_deploy_site.py"

echo "== 3/3 kiem tra goi upload"
miss=0
for f in index.html styles.css store.js data.js owner.config.js assets/img/partners-sprite.svg; do
  if [ -f "$DEPLOY/site/$f" ]; then
    printf '   ok  %s\n' "$f"
  else
    printf '   THIEU %s\n' "$f" >&2
    miss=1
  fi
done
for f in worker.js sites.json; do
  [ -f "$DEPLOY/$f" ] || { printf '   THIEU %s\n' "$f" >&2; miss=1; }
done
[ "$miss" -eq 0 ] || { echo "Goi upload khong hop le, dung lai (khong deploy)." >&2; exit 1; }

# manifestPath cho sites_deploy: duong dan tu thu muc workspace, khong phai tuyet doi
WS="$(dirname "$REPO")"
MANIFEST="${DEPLOY#"$WS"/}/sites.json"

SITE_ID="019850b4-a33c-4335-a9dd-19c1b7d2dbff"
echo
echo "San sang. Deploy de len ban dang chay:"
echo "  sites_deploy siteId=$SITE_ID environment=production requestId=<moi> manifestPath=$MANIFEST"
echo "  (preview: environment=preview, cung manifest)"
