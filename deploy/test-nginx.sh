#!/usr/bin/env bash
# Runs deploy/nginx-site.conf in the site's nginx image and checks its redirects. Needs Docker.
# Usage: deploy/test-nginx.sh
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
image="nginxinc/nginx-unprivileged:1.30-alpine"
name="pol-nginx-test-$$"
port="${NGINX_TEST_PORT:-18080}"
root="$(mktemp -d)"
trap 'docker rm -f "$name" >/dev/null 2>&1 || true; rm -rf "$root"' EXIT

mkdir -p "$root/html"
echo '<div id="root"></div>' >"$root/html/index.html"
for page in 404.html problem.html proposed.html; do cp "$root/html/index.html" "$root/html/$page"; done
# The content upstream is never reached by the redirects; any address nginx can parse will do.
sed 's|${CONTENT_UPSTREAM}|http://127.0.0.1:9|g' "$here/nginx-site.conf" >"$root/default.conf"

docker run -d --name "$name" -p "127.0.0.1:$port:8080" \
  -v "$root/default.conf:/etc/nginx/conf.d/default.conf:ro" \
  -v "$root/html:/usr/share/nginx/html:ro" "$image" >/dev/null
for _ in $(seq 1 50); do
  curl -fs "http://127.0.0.1:$port/healthz" >/dev/null 2>&1 && break
  sleep 0.2
done

fail=0
# expect <path> <status> <Location or "">
expect() {
  local got loc
  got="$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "http://127.0.0.1:$port$1")"
  loc="${got#* }"
  loc="${loc#http://127.0.0.1:$port}"
  if [[ "${got%% *}" != "$2" || "$loc" != "$3" ]]; then
    echo "FAIL $1: got $got, want $2 $3"
    fail=1
  else
    echo "ok   $1 -> $2 $3"
  fi
}

# Proposed problems lived at /community/<id> until 2026-12-16; shared links must still land.
expect /community/c-a823b528d95a 301 /problems/proposed/c-a823b528d95a
expect /community/c-a823b528d95a/ 301 /problems/proposed/c-a823b528d95a
expect "/community/c-a823b528d95a?bounty=thanks" 301 "/problems/proposed/c-a823b528d95a?bounty=thanks"
expect /en/community/c-a823b528d95a 301 /community/c-a823b528d95a
expect /cards/community/c-a823b528d95a.png 301 /cards/proposed/c-a823b528d95a.png
expect /community 301 "/problems?source=proposed"
# The language prefix still moves.
expect /en/problems 301 /problems

exit "$fail"
