#!/usr/bin/env bash
# Logical backup of the Finora database (custom format) plus a metadata file.
# Credentials come from inside the db container, never from host shell variables or argv.
# Env: BACKUP_DIR (default ./backups), RETENTION_DAYS (default 14), AGE_RECIPIENT (optional, encrypts with `age`).
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077

dir="${BACKUP_DIR:-./backups}"
keep="${RETENTION_DAYS:-14}"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$dir"
out="$dir/finora-$stamp.dump"

docker compose exec -T finora-db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$out"
[ -s "$out" ] || { echo "backup empty, aborting" >&2; rm -f "$out"; exit 1; }

migration="$(docker compose exec -T finora-db sh -c \
  'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "select migration_name from _prisma_migrations where finished_at is not null order by finished_at desc limit 1"' | tr -d '\r')"
{
  echo "created_utc=$stamp"
  echo "git_rev=$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
  echo "last_migration=$migration"
  echo "sha256=$(sha256sum "$out" | cut -d' ' -f1)"
} > "$out.meta"

if [ -n "${AGE_RECIPIENT:-}" ]; then
  age -r "$AGE_RECIPIENT" -o "$out.age" "$out"
  rm -f "$out"
  echo "encrypted: $out.age"
else
  echo "WARNING: not encrypted (set AGE_RECIPIENT) - do not copy off-device as-is" >&2
  echo "created: $out"
fi

find "$dir" -maxdepth 1 -name 'finora-*' -mtime "+$keep" -delete
