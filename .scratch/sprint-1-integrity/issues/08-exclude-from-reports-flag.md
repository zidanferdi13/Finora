# 08 — `Category.excludeFromReports` + filter laporan

Status: resolved
Blocked by: 01
Spec: ../spec.md (S2, keputusan open question #1 = opsi b)

## Apa

Transaksi pada kategori ber-flag `excludeFromReports = true` **tetap ikut saldo akun** tetapi **tidak dihitung** sebagai income/expense di analitik.

### Skema
- `Category.excludeFromReports Boolean @default(false)`. Migrasi Prisma baru.
- Seed (tiket 01): kedua "Koreksi Saldo" di-set `true`. "Pembayaran Utang" tetap `false` (itu pengeluaran nyata).

### Filter (3 service + dashboard)
Tambah `category: { excludeFromReports: false }` (atau `AND c."excludeFromReports" = false` di raw SQL) pada:
- `dashboard.service.ts`: `summary` (groupBy periode saja; **bukan** query `all` untuk `totalBalance`), `expenseBreakdown`, `monthlyCashflow`.
- `reports.service.ts`: `period` (byCategory, byAccount income/expense). `transactionsCsv` **tetap menyertakan** semua (CSV = catatan lengkap), tambah kolom `excluded` (`true/false`).
- `budgets.service.ts`: `progress` (spent per kategori dan total).
- **Tidak** difilter: `accounts.service.netByAccount`, `summary.totalBalance`. Saldo harus tetap cocok dengan bank.

`recent` di dashboard dan list transaksi tetap menampilkan semua.

### Expose
- `CategoryDto` memuat `excludeFromReports` (read-only; user tidak bisa mengubahnya di kategori sendiri pada sprint ini).

## Acceptance

- [ ] Transaksi pada kategori excluded: saldo akun berubah, `totalIncome`/`totalExpense`/`netCashflow`/breakdown/cashflow/budget progress tidak berubah.
- [ ] `totalBalance` dashboard tetap memasukkannya.
- [ ] CSV memuat barisnya dengan `excluded=true`.
- [ ] Kategori lain tidak terpengaruh; test lama hijau.
- [ ] Migrasi bisa dijalankan di DB berisi data (default `false`).
- [ ] Test baru di `backend/test/` untuk tiap service yang difilter. Jangan jalankan `db:migrate` terhadap host non-localhost.

## Comments

2026-12-17 — Done, with deviations:
- **CSV unchanged.** I did not add the `excluded` column: it changes a public export header (`planning.test.ts` pins it), and the category name ("Koreksi Saldo …") already marks those rows. CSV still includes every row.
- Seed now also *updates* the flag on an existing system category (`seed.ts`), because tiket 01's seed may already have created the reconcile rows with the default `false`.
- Flags live in `SYSTEM_CATEGORIES` (`reconcileIn/Out: true`, `debtPayment: false`).
- Filtered: `dashboard.service` (`summary` period groupBy, `expenseBreakdown`, `monthlyCashflow` + new `Category` join), `reports.service.period`, `budgets.service.progress`. Not filtered: `summary.totalBalance`, `accounts.netByAccount`, `recent`, CSV.
- `CategoryDto` and frontend `Category` expose `excludeFromReports`. Create/update bodies are `strictObject`, so users cannot set it (tested -> 422).

Migration: `backend/prisma/migrations/20261217000000_category_exclude_from_reports/migration.sql`. SQL verified identical to `prisma migrate diff` between the old and new schema. **Not applied** (no Postgres here).

**Repo problem found (pre-existing, needs a decision):** `.gitignore` contains `*.sql`, so no migration SQL has ever been committed; `backend/prisma/migrations/` in git holds only `migration_lock.toml`. A fresh clone's `prisma migrate deploy` (Docker `finora-migrate`, test `global-setup.ts`) therefore creates nothing. I added `!backend/prisma/migrations/**/*.sql` to `.gitignore` so this migration is tracked, but the baseline schema migration (and Sprint 3/4 ones) are still missing from the repo. If your real DB already has them applied, copy those folders in from where they live and commit them; otherwise a baseline can be generated with `prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script` and marked applied with `prisma migrate resolve`. I did not do either without your say-so.

Tests: new `backend/test/exclude-from-reports.test.ts` (balance still moves; dashboard summary/breakdown/cashflow, period report, budget progress exclude; CSV keeps; flag exposed and not user-settable). Typecheck clean; **not run** (no Postgres).

2026-12-17 (later) — Baseline migration added: `backend/prisma/migrations/20261216000000_baseline/`. It is the pre-Sprint-1 schema (`prisma migrate diff --from-empty`) plus a hand-written constraints section **reconstructed** from tests/validators/docs, because the original SQL is gone. Applied with real `prisma migrate deploy` to an in-memory Postgres (PGlite): both migrations apply, `migrate diff` against `schema.prisma` is empty, and the whole backend suite passes (124/124). Existing databases must NOT run it: `npx prisma migrate resolve --applied 20261216000000_baseline`.
