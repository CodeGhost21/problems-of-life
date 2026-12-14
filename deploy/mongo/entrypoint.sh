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

# The official entrypoint creates the root and app logins (from .env.mongo) only on the very first start,
# when /data/db is empty. Started without them, the database would have no users and would have to be
# wiped. So on a first start without them, wait: once .env.mongo exists, `docker compose up -d mongo`
# starts it properly. Later starts never need the file.
if [ -z "$(ls -A /data/db 2>/dev/null)" ]; then
  for name in MONGO_INITDB_ROOT_USERNAME MONGO_INITDB_ROOT_PASSWORD MONGO_APP_USER MONGO_APP_PASSWORD; do
    if [ -z "${!name:-}" ]; then
      echo "mongo: waiting, not started: $name is not set. Create .env.mongo (deploy/README.md), then: docker compose up -d mongo" >&2
      exec sleep infinity
    fi
  done
fi
exec docker-entrypoint.sh "$@"
