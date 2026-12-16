# Finora — Backup & Recovery

## Backup Policy
- Schedule regular database backups.
- Encrypt backups before off-device storage.
- Keep at least one backup outside the Raspberry Pi.
- Restrict file permissions.
- Define retention policy.
- Record backup time, app version, and migration state.
- Test restoration regularly.

## Scripts (Sprint 5)
- `scripts/backup.sh`: `pg_dump -Fc` run inside the db container (credentials never on host argv), writes `finora-<UTC>.dump` + `.meta` (time, git rev, last migration, sha256), mode 600, prunes after `RETENTION_DAYS` (14). Set `AGE_RECIPIENT` to encrypt with `age`; unencrypted backups warn.
- `scripts/restore.sh FILE.dump`: **verify mode (default)** restores into scratch DB `finora_restore_check`, prints user/account/transaction counts and last migration, drops it. Live DB untouched.
- `scripts/restore.sh FILE.dump --live`: needs typed `RESTORE`, takes a safety backup first, stops web/api, recreates DB, restores, restarts.
- Verified on dev host (Postgres 17 tools, docker shimmed): backup, metadata, verify-mode restore. `--live` mode and `age` encryption not exercised. Run a verify restore on the Pi after first deploy and monthly.
- Cron example: `15 3 * * * cd /opt/finora && AGE_RECIPIENT=age1... ./scripts/backup.sh >> backups/cron.log 2>&1`. Copy `.age` files off the Pi (Tailscale `scp`/rsync).

## Example Logical Backup
Run with credentials supplied securely by the deployment environment:
```bash
docker compose exec -T finora-db \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  > finora-backup.sql
```

Note: host shell variables are not automatically populated from Compose `.env`. Use a secure wrapper or controlled environment to supply credentials. Avoid putting passwords directly in shell history or process arguments.

## Recovery
1. Stop application writes.
2. Provision a clean compatible PostgreSQL instance.
3. Restore the backup to the target database.
4. Verify schema/migration state.
5. Start API and web.
6. Validate account balances and recent transactions.
7. Record recovery result.

Never overwrite the only production database without first preserving a separate backup.
