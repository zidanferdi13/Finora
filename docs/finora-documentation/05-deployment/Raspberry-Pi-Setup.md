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
