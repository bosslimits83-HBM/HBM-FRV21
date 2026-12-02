#!/usr/bin/env bash
# Kiểm nhanh bản live/production + preview còn đúng bundle mới nhất không.
# Chạy: bash overstock1-replica/deploy/check_live.sh
# Exit 0 = mọi thứ khớp; exit 1 = có mục lệch (in rõ mục nào).
set -uo pipefail

SELF="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SITE="$SELF/site"
PROD="${SITE_PROD:-https://f21-cx7xzg.freebuff.site}"
PREVIEW="${SITE_PREVIEW:-https://f21-cx7xzg-preview.freebuff.site}"
FILES="i18n.js data.js store.js app.js styles.css luxury.css"
SPRITE_SPANS_EXPECT=34
FAIL=0

say()  { printf '%s\n' "$*"; }
bad()  { printf '  FAIL  %s\n' "$*"; FAIL=$((FAIL+1)); }
good() { printf '  ok    %s\n' "$*"; }

[[ -f "$SITE/index.html" ]] || { echo "Thiếu $SITE/index.html — chạy deploy/publish.sh trước." >&2; exit 1; }

ver_of() { # ver_of <html> <file> — ?v= là hash nội dung do publish.sh gắn
  grep -oE "$2\?v=[0-9a-z]+" <<<"$1" | head -1 | sed 's/.*?v=//'
}

LOCAL="$(cat "$SITE/index.html")"
say "== mong đợi (theo $SITE) =="
for f in $FILES; do printf '  %-12s v%s\n' "$f" "$(ver_of "$LOCAL" "$f")"; done

check_env() { # check_env <tên> <base-url>
  local name="$1" base="$2" code html v exp spans logos vcode
  say ""
  say "== $name — $base =="

  code="$(curl -sS -m 25 -o /tmp/f21check.$$ -w '%{http_code}' "$base/" || echo 000)"
  html="$(cat /tmp/f21check.$$ 2>/dev/null || true)"
  if [[ "$code" != "200" ]]; then
    bad "root HTTP $code — site KHÔNG published (404 'Not found' = đã unpublish)"
    say "        bật lại: sites_set_published published=true (production/preview), rồi chạy lại script này"
    rm -f /tmp/f21check.$$; return
  fi
  good "root HTTP 200 — published"

  for f in $FILES; do
    exp="$(ver_of "$LOCAL" "$f")"; v="$(ver_of "$html" "$f")"
    if [[ "$v" == "$exp" ]]; then good "$f?v=$v"; else bad "$f?v=${v:-<thiếu>} (mong đợi v$exp)"; fi
  done

  spans="$(grep -o 'partner-sprite' <<<"$html" | wc -l | tr -d ' ')"
  if [[ "$spans" == "$SPRITE_SPANS_EXPECT" ]]; then good "sprite: $spans ô .partner-sprite"; else bad "sprite: $spans ô (mong đợi $SPRITE_SPANS_EXPECT)"; fi

  logos="$(grep -oE '<img[^>]+assets/img/[A-Za-z0-9._-]+\.svg' <<<"$html" | wc -l | tr -d ' ')"
  if [[ "$logos" == "0" ]]; then good "không còn thẻ <img> logo SVG lẻ (đúng: chỉ 1 request sprite)"; else bad "còn $logos thẻ <img> trỏ tới SVG lẻ"; fi

  vcode="$(curl -sS -m 25 -o /dev/null -w '%{http_code} %{content_type}' "$base/assets/img/partners-sprite.svg")"
  [[ "$vcode" == 200\ image/svg* ]] && good "sprite tải: $vcode" || bad "sprite tải: $vcode"

  vcode="$(curl -sS -m 30 -r 0-1 -o /dev/null -w '%{http_code} %{content_type}' "$base/assets/img/hero-home.mp4")"
  [[ "$vcode" == 20*[[:space:]]video/mp4 ]] && good "video hero: $vcode (range request OK)" || bad "video hero: $vcode"

  vcode="$(curl -sS -m 25 -o /dev/null -w '%{http_code}' "$base/__health-missing-$$")"
  [[ "$vcode" == "404" ]] && good "URL rác trả 404 thật" || bad "URL rác trả $vcode (mong đợi 404)"

  rm -f /tmp/f21check.$$
}

check_env "production" "$PROD"
check_env "preview"    "$PREVIEW"

say ""
if [[ "$FAIL" -eq 0 ]]; then
  say "KẾT QUẢ: tất cả khớp bản mới nhất (exit 0)"
else
  say "KẾT QUẢ: $FAIL mục lệch — xem FAIL ở trên (exit 1)"
fi
say "Lưu ý: script suy ra published từ HTTP 200/404; cờ chính thức xem bằng tool sites_inspect."
[[ "$FAIL" -eq 0 ]]
