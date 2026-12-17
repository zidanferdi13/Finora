# Finora — Sprint Backlog

## Sprint 0 — Foundation
- Monorepo and TypeScript setup.
- React + Vite + MUI.
- Express backend.
- PostgreSQL Docker.
- Prisma schema and migrations.
- Linting, formatting, env validation.
- Health endpoint and basic CI.

Acceptance: frontend/backend run, DB connection works, Prisma migration works, Docker build succeeds.

## Sprint 1 — Authentication & Accounts
- User and Session models.
- Registration/invitation policy.
- Login/logout/current user.
- Argon2id and opaque sessions.
- CSRF and rate limiting.
- Account CRUD.
- Login and account UI.

Acceptance: session revocation, secure password hash, user ownership enforced, CRUD tests pass.

## Sprint 2 — Categories & Transactions
- System category seed.
- Custom category CRUD.
- Transaction CRUD and history.
- Search, filter, pagination.
- Soft delete.
- Balance calculation and Decimal handling.

Acceptance: correct income/expense, balance accurate, no floating-point error, tenant isolation tests pass.

> Sprint lanjutan setelah audit BA (input cepat, peringatan saldo negatif) ada di `.scratch/sprint-2-quick-add/spec.md`. Itu bukan "Sprint 2" di atas, yang sudah selesai.

## Sprint 3 — Transfers & Dashboard
- Transfer CRUD.
- Source/destination validation.
- Dashboard summary.
- Monthly cashflow and expense breakdown.
- Recent transactions.
- Responsive dashboard.

Acceptance: transfer adjusts both accounts correctly but is not income/expense; dashboard period filters work.

## Sprint 4 — Financial Planning
- Budget and budget items.
- Budget progress.
- Savings goals/contributions.
- Debt and debt payments.
- Basic reports.

Acceptance: progress correct, no duplicate debt expense, ownership validated.

## Sprint 5 — Production Hardening
Status: code/scripts/tests/docs done. Pi deployment reachable from phone via Tailscale Serve (2026-12-16, user-confirmed). Still unrecorded: full first-deploy checklist items (cookie flags, rate-limit IP, reboot persistence, restore drill) and Safari iPhone checklist details (see Raspberry-Pi-Setup.md).
- ARM64 build.
- Tailscale Serve.
- HTTPS cookie validation.
- Backup and restore.
- Security/performance tests.
- Safari iPhone testing.
- Error monitoring and docs review.

Acceptance: stable Raspberry Pi deployment, persistent data, tested restore, no cross-user access in tests.

## Phase 2 — AI
Read-only tools: financial summary, monthly expenses, budget status, account balances, savings progress, debt summary. No direct SQL access, no transaction mutation, no transfer capability.

## Definition of Done
Requirements implemented; validation, authorization, error handling, relevant tests, responsive UI, documentation, and migrations completed.
