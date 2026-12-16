# Finora — Raspberry Pi Setup

## Target
- Debian 13 ARM64 / aarch64.
- Docker Engine and Docker Compose plugin.
- Tailscale installed and authenticated.
- Prefer SSD storage for database volume.
- Sufficient free disk space and reliable power.

## Verify
```bash
uname -m
docker info --format '{{.Architecture}}'
docker version
docker compose version
tailscale status
```

## Deployment
1. Clone repository.
2. Create `.env` from `.env.example`.
3. Set strong secrets and actual `APP_ORIGIN`.
4. Review Compose and Dockerfiles.
5. Build ARM64 images.
6. Start services.
7. Verify migration completed.
8. Verify API and web readiness.
9. Configure Tailscale Serve.
10. Test login and CRUD from iPhone Safari.

## Operational Commands
```bash
docker compose ps
docker compose logs --tail=200 finora-api
docker compose logs --tail=200 finora-db
docker compose restart finora-api
docker system df
df -h
```

Do not use broad prune commands without checking whether volumes or images are needed.

## First-Deploy Checklist (Sprint 5)
1. `docker compose config` clean; `docker compose build` (ARM64 native, 10-20 min first time).
2. `docker compose up -d`; `docker compose ps` shows migrate `exited (0)`, api/db `healthy`.
3. `docker compose exec finora-db true` ok; `ss -tlnp | grep 5432` shows nothing on host (db not published).
4. `curl -s http://127.0.0.1:8080/api/v1/health/ready`.
5. Provision first user: `docker compose exec finora-api node dist/scripts/provision-admin.js --email you@example.com --name "Your Name"` (password via hidden TTY prompt; use `exec`, not `-T`).
6. `sudo tailscale serve --bg http://127.0.0.1:8080`; open `https://<host>.ts.net`.
7. Cookie: devtools shows `__Host-finora_session`, Secure, HttpOnly, SameSite=Lax. Login from HTTP must not work.
8. Rate limit IP check: 6 bad logins from one device lock only that client (confirms TRUST_PROXY_HOPS=2 matches the real chain; if all clients share one IP, adjust).
9. `docker compose restart` and `reboot`: data persists, login sessions survive.
10. `scripts/backup.sh` then `scripts/restore.sh <file>` (verify mode).

## Safari iPhone Checklist
Add to Home Screen optional. Verify: login keeps session after app switch; forms usable with keyboard open (no clipped dialogs, `viewport-fit=cover` safe areas); amount fields show numeric keypad; date pickers; tables scroll horizontally, no layout overflow; CSV download; logout; 3rd-party cookies not needed (same origin). Record device, iOS version, result.

## Monitoring
No external service (private, single host). API logs JSON with `requestId`; 5xx logged sanitized (no stack/body). Check: `docker compose logs --since 1h finora-api | grep '"level":"error"'`. Container healthchecks + `restart: unless-stopped`. Watch `df -h` and `docker system df`.
