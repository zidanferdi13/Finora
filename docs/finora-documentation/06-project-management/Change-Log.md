# Finora — Change Log

## Sprint 3 — 2026-12-16
- Transfer CRUD (soft delete, DB checks: amount > 0, source != destination, composite ownership FKs).
- Account balance now includes incoming/outgoing transfers; transfers are never income/expense.
- Dashboard API: summary (period filter), expense breakdown, monthly cashflow, recent transactions. Month boundaries fixed to WIB (Asia/Jakarta); single currency per call (default IDR).
- Frontend: Dashboard and Transfers pages; default route is now `/dashboard`.

## 1.0 — 2026-12-15
- Established product baseline and MVP scope.
- Confirmed React + MUI frontend.
- Confirmed Node.js + TypeScript + Express backend.
- Confirmed PostgreSQL + Prisma.
- Confirmed multi-user model.
- Confirmed Raspberry Pi ARM64 / Debian 13 deployment.
- Confirmed Tailscale private access and separate application login.
- Deferred AI to later phase, read-only initially.
- Defined conceptual ERD, API outline, security architecture, roadmap, and deployment pattern.

## Open items
- Finalize self-registration vs invitation-only.
- Finalize multi-currency policy.
- Finalize pending/recurring transaction requirements.
- Finalize savings contribution and debt payment relational semantics.
- Finalize composite ownership constraints.
- Produce and validate complete Prisma schema and SQL migrations.
- Validate final Dockerfiles and Compose on ARM64.
