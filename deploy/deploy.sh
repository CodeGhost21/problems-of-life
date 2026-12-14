#!/bin/bash
# Runs on the server as the forced command of the deploy key (see deploy/README.md).
# Reads a tar archive of the repo on stdin, replaces the checkout, rebuilds and restarts the container.
set -euo pipefail
app="$HOME/problems-of-life"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
tar -x -C "$tmp"
[ -f "$tmp/compose.yaml" ] && [ -f "$tmp/deploy/problemsoflife.xyz.conf" ] || { echo "not a problems-of-life archive" >&2; exit 1; }
mkdir -p "$app"
rsync -a --delete --exclude .env.local --exclude .env.mongo "$tmp"/ "$app"/
cd "$app"
docker compose up -d --build
# Only this project's old images: the host is shared with other projects.
docker image prune -f --filter label=xyz.problemsoflife.app=web >/dev/null
for _ in $(seq 1 30); do
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3220/en)" = 200 ] && { echo "deployed"; exit 0; }
  sleep 2
done
echo "site did not answer on 127.0.0.1:3220 after deploy" >&2
exit 1
