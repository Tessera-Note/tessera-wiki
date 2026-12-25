#!/usr/bin/env bash
# Back up both databases and the attachments.
#
#   scripts/backup.sh              into backups/<time>/
#   scripts/backup.sh /some/where  into /some/where/<time>/
#
# A file gets its final name only when it is complete.
set -euo pipefail
base="${1:-$(dirname "${BASH_SOURCE[0]}")/../backups}"
umask 077
mkdir -p "$base"
out="$(cd "$base" && pwd)/$(date -u +%Y%m%dT%H%M%SZ)"
cd "$(dirname "${BASH_SOURCE[0]}")/.."

for service in tessera-db tessera-hub-db tessera-storage; do
  if ! docker compose ps --status running --services | grep -x "$service" >/dev/null; then
    echo "$service is not running, start the wiki first: ./start.sh" >&2
    exit 1
  fi
done

mkdir "$out"
echo "writing the backup into $out"

dump() {
  local service="$1" name="$2"
  echo "  $name"
  docker compose exec -T "$service" pg_dump --clean --if-exists --no-owner --no-privileges -U "$name" -d "$name" \
    | gzip -9 > "$out/$name.sql.gz.partial"
  mv "$out/$name.sql.gz.partial" "$out/$name.sql.gz"
}
dump tessera-db tessera
dump tessera-hub-db tessera_hub

echo "  attachments"
mkdir "$out/attachments.partial"
docker compose run --rm -T --no-deps --user "$(id -u):$(id -g)" -v "$out/attachments.partial:/out" \
  --entrypoint sh tessera-storage-init -c '
    set -eu
    export RC_CONFIG_DIR="$(mktemp -d)"
    rc alias set tessera http://tessera-storage:9000 tessera "$RUSTFS_SECRET_KEY" --region us-east-1 >/dev/null
    rc mirror --quiet --overwrite tessera/tessera /out
  '
mv "$out/attachments.partial" "$out/attachments"

echo "done, $(du -sh "$out" | cut -f1)"
echo "Keep a copy of .env and of the license file next to it: they are not inside."
echo "restore: scripts/restore.sh $out --yes"
