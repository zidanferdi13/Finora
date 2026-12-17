# Finora — Change Log

## Sprint 2 (lanjutan, input cepat) — 2026-12-17
Catatan nomor: "Sprint 2" di `Sprint-Backlog.md` (Categories & Transactions) adalah rencana awal dan sudah selesai. Ini sprint lanjutan setelah audit BA; spec di `.scratch/sprint-2-quick-add/spec.md`.
- Quick-add transaksi baru: jumlah fokus otomatis; akun, jenis, dan kategori terakhir diingat per perangkat (`localStorage` `finora.lastTx`); kategori jadi chip (terbaru dulu, maksimal 12 lalu "Lainnya"); tanggal/deskripsi/catatan dilipat di "Lainnya". Mode ubah tidak berubah.
- Peringatan saldo negatif: `POST`/`PATCH /transactions` dan `POST`/`PATCH /transfers` menambah `meta.warnings` (`NEGATIVE_BALANCE`) saat saldo akun menyeberang dari >= 0 ke < 0. Data tetap tersimpan (warn, bukan block). `meta` tetap `null` bila tidak ada peringatan.
- Setup test frontend memakai `expect.extend(matchers)` eksplisit; import `@testing-library/jest-dom/vitest` sebelumnya membuat matcher tidak terdaftar pada run multi-file (`Invalid Chai property`); penyebab pastinya belum ditemukan.

## PWA — 2026-12-16
- Installable PWA: `manifest.webmanifest`, icons (180/192/512), hand-written `sw.js` (no new dependency). Registered in production only.
- Service worker caches app shell and `/assets/*` only. `/api/*` is never cached (financial data). Offline shows shell; data requires network.
- Mobile UI redesign (bottom nav, sheets, swatch picker) shipped earlier same day.

## Sprint 4 — 2026-12-16
- Budgets and items: per-currency, WIB calendar-day periods; progress = EXPENSE transactions only (transfers, savings and debt payments never count). Status OK / WARNING (>= 80%) / OVER (> 100%).
- Savings goals and contributions: contribution is an allocation only (no balance or expense effect); real money movement stays a Transfer.
- Debts and payments: payment never creates an expense. Optional `transactionId` links an existing EXPENSE once (partial unique index); status ACTIVE <-> PAID derives from payments; overpayment rejected.
- Reports: `GET /reports/period` (income/expense/net, by category, by account with transfers separate) and `GET /reports/transactions.csv` (formula-injection safe, max 366 days / 50k rows).
- Resolves open items: savings contribution and debt payment relational semantics.

## Sprint 5 — 2026-12-16
- Production hardening: Dockerfiles (API multi-stage non-root, web nginx-unprivileged), `docker-compose.yml`, `nginx/default.conf` (security headers, CSP, `/api` proxy), log rotation.
- `.env.example` now includes `CSRF_SECRET`; `TRUST_PROXY_HOPS=2` for Tailscale Serve + nginx.
- `scripts/backup.sh`, `scripts/restore.sh` (verify mode + guarded live restore).
- Tests: unauthenticated sweep of all protected routes, `__Host-` Secure/HttpOnly/SameSite cookie over HTTPS origin, malformed/oversized body, SQL-ish input, 3000-transaction latency ceilings.
- Verified 2026-12-16: app opens from phone over Tailscale (HTTPS). Full test run: backend 95/95 (one test needs `--testTimeout=30000` on Pi; default 5s flaky), frontend 14/14, typecheck clean.
- Not yet recorded: cookie flag check, rate-limit IP check, reboot persistence, restore drill, Safari iPhone checklist results (Raspberry-Pi-Setup.md).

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
- Finalize composite ownership constraints.
- Produce and validate complete Prisma schema and SQL migrations.
- Validate final Dockerfiles and Compose on ARM64.
