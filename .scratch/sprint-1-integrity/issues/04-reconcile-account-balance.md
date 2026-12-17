# 04 — Rekonsiliasi saldo akun

Status: resolved
Blocked by: 01, 08
Spec: ../spec.md (S2)

> **Keputusan (user, 2026-12-17): opsi (b).** Kategori koreksi dikecualikan dari income/expense/breakdown/budget lewat `Category.excludeFromReports` (tiket 08). Koreksi tetap ikut saldo akun.

## Apa

### Backend
`POST /api/accounts/:id/reconcile` body `{ actualBalance: string, date?: ISO datetime }` (strict). `requireAuth` + `requireCsrf`.

Dalam **satu** `prisma.$transaction` (baca saldo harus di dalam transaksi):
1. Ambil akun milik user, `deletedAt null`, `isActive`. Selain itu 404/400 seperti service akun.
2. `current = openingBalance + netByAccount(...)` (reuse `AccountsService.netByAccount`; jadikan bisa menerima tx client).
3. `diff = actualBalance − current` (Decimal).
   - `diff = 0` → return `{ adjustment: null, currentBalance }`; tidak menulis apa pun, tidak audit.
   - `diff > 0` → INCOME, kategori sistem "Koreksi Saldo (Masuk)".
   - `diff < 0` → EXPENSE, kategori sistem "Koreksi Saldo (Keluar)", amount `|diff|`.
4. Insert transaksi: `transactionDate = date ?? now`, `description = 'Rekonsiliasi saldo'`.
5. Audit `account.reconcile`, metadata `{ before, after, diff }` (string desimal).

Validasi: `signedAmountSchema` baru — boleh negatif (kartu kredit), maks 18 digit + 2 desimal, tidak `-0`. Jangan pakai `amountSchema` positif.

Respons: `{ adjustment: TransactionDto | null, currentBalance: string }`.

Lookup kategori pakai konstanta dari tiket 01. Jika kategori sistem tidak ada (seed belum jalan) → 500 dengan log jelas, bukan membuat diam-diam.

### Frontend
- `AccountCard`: aksi "Sesuaikan saldo" → `BottomSheet`/`FormDialog`.
- Tampil saldo tercatat, input saldo sebenarnya, **preview selisih** ("Akan dicatat pengeluaran Rp 12.500" / "Saldo sudah sesuai"), tombol konfirmasi. Pakai `AmountText` dan util `money.ts`; minus U+2212 seperti konvensi proyek.
- Kategori "Koreksi Saldo (…)" disembunyikan dari picker `TransactionDialog` agar tidak dipakai manual. Pakai `category.excludeFromReports` (tersedia sejak tiket 08), bukan nama. Catatan: ini juga menyembunyikan kategori ber-flag lain di masa depan; itu memang diinginkan.
- `accounts.api.ts`: `reconcileAccount`.

## Acceptance

- [ ] diff positif, negatif, nol: masing-masing test; saldo akhir == `actualBalance` persis.
- [ ] Panggil dua kali dengan nilai sama → panggilan kedua no-op.
- [ ] Dua request paralel tidak menghasilkan saldo salah.
- [ ] `actualBalance` negatif diterima; `1e3`, `abc`, `10.123` ditolak.
- [ ] Akun user lain → 404; akun nonaktif → ditolak.
- [ ] Audit ada dengan before/after/diff.
- [ ] Test: `backend/test/reconcile.test.ts`; frontend test sheet (pola `Planning.test.tsx`).

## Comments

2026-12-17 — Done.
- `POST /accounts/:id/reconcile` (`AccountsService.reconcile`): one interactive `$transaction`; the account row is locked with `SELECT … FOR UPDATE` first, so concurrent reconciles serialize and the later ones see the new balance (-> no-op). Balance = opening + `netByAccount` (now takes an optional tx client). Zero diff -> `{ adjustment: null, currentBalance }`, no write, no audit. Otherwise INCOME/EXPENSE correction in `SYSTEM_CATEGORIES.reconcileIn/Out` (flagged `excludeFromReports`, tiket 08), dated `date ?? now`, description `Rekonsiliasi saldo`, audit `account.reconcile` with before/after/diff. Response: `{ adjustment, currentBalance }`.
- `actualBalance` uses the signed `moneySchema` (negative allowed for credit cards). Unknown account/other tenant/deleted -> 404, inactive -> 400, bad body -> 422.
- Shared `systemCategoryId(db, spec)` added to `common/references.ts`; `DebtsService` now uses it too (same 500-with-seed-hint behaviour as tiket 05).
- UI: "Sesuaikan saldo" button on active accounts -> `ReconcileDialog` with recorded balance, real-balance input (negative OK, ≤2 decimals), exact preview ("Akan dicatat pengeluaran/pemasukan koreksi …" / "Saldo sudah sesuai"), success notice. Preview uses new `diffMoney` (BigInt cents, no float). `TransactionDialog` hides `excludeFromReports` categories from the picker, except the one an edited transaction already uses.

Tests: `backend/test/reconcile.test.ts` (income/expense/negative, no-op + repeat, with existing expenses and transfers, analytics exclusion + audit, date, 3 concurrent calls -> 1 transaction, validation, tenant/inactive/deleted/auth/CSRF, missing seed). Frontend: `AccountsPage.test.tsx` (4), `money.test.ts` (`diffMoney`), `TransactionsPage.test.tsx` (2 picker cases).
Verification: backend `tsc` clean; frontend `tsc` clean, 80/80 vitest. Backend integration tests **not run** (no Postgres).
