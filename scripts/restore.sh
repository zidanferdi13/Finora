#!/usr/bin/env bash
# Restore a backup made by backup.sh.
#   restore.sh FILE.dump            verify: restore into scratch DB, print row counts, drop it (safe, default)
#   restore.sh FILE.dump --live     replace the live DB (stops api/web, keeps a safety dump first)
# For .age files decrypt first:  age -d -i KEY -o FILE.dump FILE.dump.age
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077

file="${1:?usage: restore.sh FILE.dump [--live]}"
mode="${2:-verify}"
[ -f "$file" ] || { echo "no such file: $file" >&2; exit 1; }

dc() { docker compose "$@"; }
# $1 = db name (shell-expanded inside the container), $2 = SQL (sent on stdin, so no quoting issues)
psql_db() { printf '%s\n' "$2" | dc exec -T finora-db sh -c "psql -U \"\$POSTGRES_USER\" -v ON_ERROR_STOP=1 -d $1 -At"; }
counts="select (select count(*) from \"User\")||' users, '||(select count(*) from \"Account\")||' accounts, '||(select count(*) from \"Transaction\")||' transactions'"

restore_into() { # $1 = target db name
  dc exec -T finora-db sh -c "pg_restore -U \"\$POSTGRES_USER\" -d $1 --no-owner --exit-on-error" < "$file"
}

if [ "$mode" = "verify" ]; then
  scratch="finora_restore_check"
  dc exec -T finora-db sh -c "dropdb -U \"\$POSTGRES_USER\" --if-exists $scratch && createdb -U \"\$POSTGRES_USER\" $scratch"
  restore_into "$scratch"
  echo "restored into scratch DB: $(psql_db "$scratch" "$counts")"
  psql_db "$scratch" "select 'last migration: '||migration_name from _prisma_migrations order by finished_at desc limit 1"
  dc exec -T finora-db sh -c "dropdb -U \"\$POSTGRES_USER\" $scratch"
  echo "verify OK (live DB untouched)"
elif [ "$mode" = "--live" ]; then
  read -r -p "This REPLACES the live database. Type RESTORE to continue: " ans
  [ "$ans" = "RESTORE" ] || { echo "aborted"; exit 1; }
  BACKUP_DIR="${BACKUP_DIR:-./backups}" "$(dirname "$0")/backup.sh"   # safety copy of current state
  dc stop finora-web finora-api
  dc exec -T finora-db sh -c 'dropdb -U "$POSTGRES_USER" --force "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'
  restore_into '"$POSTGRES_DB"'
  dc up -d
  echo "live restore done: $(psql_db '"$POSTGRES_DB"' "$counts")"
else
  echo "unknown mode: $mode" >&2; exit 1
fi
