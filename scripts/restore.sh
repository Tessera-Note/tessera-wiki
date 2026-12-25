#!/usr/bin/env bash
# Restore a backup made by scripts/backup.sh.
#
#   scripts/restore.sh backups/20260918T101500Z --yes
#
# It overwrites what the wiki holds now, so it does nothing without --yes.
set -euo pipefail
dir="${1:-}"
if [ -z "$dir" ] || [ ! -f "$dir/tessera.sql.gz" ] || [ ! -f "$dir/tessera_hub.sql.gz" ] || [ ! -d "$dir/attachments" ]; then
  echo "usage: scripts/restore.sh <directory of a complete backup> --yes" >&2
  exit 2
fi
dir="$(cd "$dir" && pwd)"
cd "$(dirname "${BASH_SOURCE[0]}")/.."

echo "about to replace the databases and the attachments with $dir"
echo "everything the wiki holds now is overwritten"
if [ "${2:-}" != "--yes" ]; then
  echo "nothing is done without --yes" >&2
  exit 1
fi
gzip -t "$dir/tessera.sql.gz" "$dir/tessera_hub.sql.gz"

for service in tessera-db tessera-hub-db tessera-storage; do
  if ! docker compose ps --status running --services | grep -x "$service" >/dev/null; then
    echo "$service is not running, start the wiki first: ./start.sh" >&2
    exit 1
  fi
done

echo "stopping what writes into the databases"
docker compose stop tessera-proxy tessera-server tessera-collab tessera-web tessera-hub

load() {
  local service="$1" name="$2"
  echo "  $name"
  gunzip -c "$dir/$name.sql.gz" | docker compose exec -T "$service" psql -v ON_ERROR_STOP=1 -U "$name" -d "$name" >/dev/null
}
load tessera-db tessera
load tessera-hub-db tessera_hub

echo "  attachments"
docker compose run --rm -T --no-deps --user "$(id -u):$(id -g)" -v "$dir/attachments:/in:ro" \
  --entrypoint sh tessera-storage-init -c '
    set -eu
    export RC_CONFIG_DIR="$(mktemp -d)"
    rc alias set tessera http://tessera-storage:9000 tessera "$RUSTFS_SECRET_KEY" --region us-east-1 >/dev/null
    rc bucket create --ignore-existing tessera/tessera
    rc mirror --quiet --overwrite --compare etag /in tessera/tessera
  '

echo "starting the wiki"
exec ./start.sh
