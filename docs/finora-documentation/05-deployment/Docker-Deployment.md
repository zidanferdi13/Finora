# Finora — Docker Deployment Guide

## Services
1. `finora-db`: PostgreSQL 17.
2. `finora-migrate`: one-shot Prisma migration runner.
3. `finora-api`: Express API.
4. `finora-web`: Nginx + React build.

## Startup Dependency
PostgreSQL healthy → migration completed successfully → API starts → web serves app.

API must depend on migration service with `condition: service_completed_successfully`. Production API must not run migrations on every startup.

## Compose Baseline
```yaml
services:
  finora-db:
    image: postgres:17-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - finora_postgres_data:/var/lib/postgresql/data
    networks: [finora-internal]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 10s
      timeout: 5s
      retries: 5

  finora-migrate:
    build:
      context: ./backend
      target: build
    command: ["npx", "prisma", "migrate", "deploy"]
    restart: "no"
    environment:
      DATABASE_URL: ${DATABASE_URL}
    depends_on:
      finora-db:
        condition: service_healthy
    networks: [finora-internal]

  finora-api:
    build:
      context: ./backend
      target: production
    restart: unless-stopped
    environment:
      NODE_ENV: production
      DATABASE_URL: ${DATABASE_URL}
      APP_ORIGIN: ${APP_ORIGIN}
    depends_on:
      finora-db:
        condition: service_healthy
      finora-migrate:
        condition: service_completed_successfully
    networks: [finora-internal]

  finora-web:
    build:
      context: ./frontend
    restart: unless-stopped
    ports:
      - "127.0.0.1:8080:80"
    depends_on:
      - finora-api
    networks: [finora-internal]

volumes:
  finora_postgres_data:

networks:
  finora-internal:
    internal: true
```

The repo root holds the real `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile` and `nginx/default.conf` (Sprint 5). Differences from the baseline above: build context is the repo root (npm workspaces, one lockfile); API image runs as non-root `node` with a `/api/v1/health/ready` healthcheck; web is `nginx-unprivileged` on 8080 and waits for a healthy API; web is also on a non-internal `finora-edge` network, because an `internal: true` network cannot publish ports; logs rotate (10 MB x 5).

Status: files written and syntax-reviewed on x86 dev host; **not yet built or run on the Pi** (no Docker on dev host). First deploy must run the checklist in Raspberry-Pi-Setup.md.

## Environment
`.env.example`:
```env
NODE_ENV=production
POSTGRES_DB=finora
POSTGRES_USER=finora
POSTGRES_PASSWORD=CHANGE_ME
DATABASE_URL=postgresql://finora:CHANGE_ME@finora-db:5432/finora
APP_ORIGIN=https://YOUR-TAILSCALE-HOSTNAME
SESSION_TTL_HOURS=168
CSRF_SECRET=CHANGE_ME   # openssl rand -hex 32
TRUST_PROXY_HOPS=2      # Tailscale Serve -> nginx -> API
```

Use strong unique secrets; do not commit `.env`. Add separate secrets where required by implementation. APP_ORIGIN must match actual HTTPS origin.

## Commands
```bash
docker compose config
docker compose build
docker compose up -d
docker compose ps
docker compose logs -f
```

## Tailscale Serve
After web binds to host loopback port 8080:
```bash
sudo tailscale serve --bg http://127.0.0.1:8080
tailscale serve status
```

No public router port-forwarding. Keep application login enabled even within tailnet.

## Important
- Confirm ARM64 support.
- PostgreSQL must not have a public published port.
- Use persistent volume.
- Configure Express `trust proxy` for actual proxy topology, not blindly as `true`.
- Ensure migration failure blocks API startup.
- Production migration: `prisma migrate deploy`, not `prisma db push`.
