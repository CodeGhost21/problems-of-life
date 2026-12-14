#!/bin/bash
# Wraps the official MongoDB entrypoint: makes the replica-set key file on first start (in the persistent
# config volume) with the owner and mode mongod insists on, then hands over.
set -euo pipefail
key=/data/configdb/keyfile
if [ ! -s "$key" ]; then
  head -c 756 /dev/urandom | base64 -w 0 > "$key"
fi
chown 999:999 "$key"
chmod 400 "$key"
exec docker-entrypoint.sh "$@"
