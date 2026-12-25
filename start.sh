#!/usr/bin/env bash
# Start the wiki. The first run creates .env with generated secrets.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker with the Compose plugin is required: https://docs.docker.com/engine/install/" >&2
  exit 1
fi

first_run=""
if [ ! -f .env ]; then
  first_run=1
  command -v openssl >/dev/null || { echo "openssl is required to generate the secrets" >&2; exit 1; }
  # Written under another name first: an interrupted run must not leave half a file.
  (
    umask 077
    APP_SECRET="$(openssl rand -hex 32)" POSTGRES_PASSWORD="$(openssl rand -hex 24)" \
    RUSTFS_SECRET_KEY="$(openssl rand -hex 24)" COLLAB_INTERNAL_TOKEN="$(openssl rand -hex 24)" \
    awk -F= '/^(APP_SECRET|POSTGRES_PASSWORD|RUSTFS_SECRET_KEY|COLLAB_INTERNAL_TOKEN)=$/ { print $1 "=" ENVIRON[$1]; next } { print }' \
      .env.example > .env.new
  )
  mv .env.new .env
  echo ".env is created, the secrets in it are generated. Keep a copy of this file."
fi

echo "starting, the first run downloads the images and takes a few minutes"
docker compose up -d

setting() { { grep -E "^$1=" .env || true; } | tail -1 | cut -d= -f2-; }
port="$(setting LOCAL_PORT)"
address="$(setting APP_URL)"
host="$(setting BIND_ADDRESS)"
if [ -z "$host" ] || [ "$host" = 0.0.0.0 ]; then host=localhost; fi
health="http://$host:${port:-8080}/api/health"

echo "waiting for $health"
for _ in $(seq 1 60); do
  if curl -fsS --max-time 3 -o /dev/null "$health" 2>/dev/null; then
    echo
    echo "ready: ${address:-http://$host:${port:-8080}}"
    if [ -n "$first_run" ]; then
      echo "Create the workspace and its owner on the first screen,"
      echo "then upload the license file on Settings > License."
      echo "The free license of the first year: https://tesseradocs.com/#trial"
    fi
    exit 0
  fi
  sleep 2
done

echo "the wiki did not answer in two minutes, look at the logs:" >&2
echo "  docker compose ps -a" >&2
echo "  docker compose logs --tail 50 tessera-server" >&2
exit 1
