# Finora — Backup & Recovery

## Backup Policy
- Schedule regular database backups.
- Encrypt backups before off-device storage.
- Keep at least one backup outside the Raspberry Pi.
- Restrict file permissions.
- Define retention policy.
- Record backup time, app version, and migration state.
- Test restoration regularly.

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
