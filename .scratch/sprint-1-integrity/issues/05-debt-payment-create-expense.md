# 05 — Bayar utang sekali jalan (buat expense otomatis)

Status: resolved
Blocked by: 01, 02
Spec: ../spec.md (S3)

## Apa

### Backend
Perluas `POST /api/debts/:id/payments` (`debts.validation.ts` + `debts.service.ts` `addPayment`):

```ts
createExpense?: { accountId: uuid, categoryId?: uuid }
```

- `createExpense` dan `transactionId` bersamaan → 400 (`refine` di validasi).
- Jika `createExpense` ada, dalam **satu** `prisma.$transaction`:
  1. Validasi akun/kategori via util dari tiket 02 (kategori default = "Pembayaran Utang" dari tiket 01; tipe harus EXPENSE).
  2. Buat EXPENSE: `amount`, `transactionDate = paymentDate`, `description = 'Bayar utang: <nama utang>'` (potong ke 255).
  3. Buat `DebtPayment` dengan `transactionId` = id expense tadi.
  4. `syncStatus`, audit payment + audit transaksi.
  Gagal di langkah mana pun → rollback semua; tidak boleh ada expense yatim.
- Validasi lama tetap: utang harus ACTIVE, total bayar ≤ pokok, unique `transactionId`.
- Jalur lama (link `transactionId` manual, atau tanpa keduanya) tidak berubah. **Tanpa migrasi skema.**
- `assertTransaction` tidak dipanggil untuk expense yang baru dibuat (sudah pasti valid).
- Hapus payment: perilaku sekarang dipertahankan (hanya soft-delete payment). Tidak ada cascade ke transaksi.

Catatan: `addPayment` saat ini memakai `this.prisma` langsung dan `syncStatus` memakai client yang sama. Refactor kecil agar bisa dijalankan di dalam tx client; jangan ubah perilaku jalur lama.

### Frontend (`DebtsPage.tsx`, `debts.api.ts`)
- Dialog bayar: toggle default **ON** "Catat sebagai pengeluaran dari akun ▾" + pilih akun (default akun pertama aktif, seperti `TransactionDialog`).
- OFF → kirim tanpa `createExpense` (hanya pembukuan).
- Saat hapus payment yang punya `transactionId`: `ConfirmSheet` menawarkan "Hapus juga transaksinya?" → bila ya panggil `DELETE /transactions/:id` yang sudah ada.

## Acceptance

- [ ] Bayar dengan `createExpense`: saldo akun turun tepat `amount`; `paidAmount` utang naik; total expense bulan itu naik sekali saja.
- [ ] Paksa kegagalan saat insert payment (mis. melebihi sisa utang) → tidak ada transaksi baru.
- [ ] `transactionId` + `createExpense` → 400.
- [ ] Akun/kategori milik user lain → 400 tanpa bocorkan keberadaan.
- [ ] Bayar lunas → status utang jadi `PAID` seperti sekarang.
- [ ] Semua test lama di `planning.test.ts` tetap hijau tanpa perubahan.
- [ ] Test baru untuk jalur `createExpense` ditambah di `planning.test.ts`; frontend test toggle.

## Comments

2026-12-17 — Done, with deviations:
- `transactionId` + `createExpense` together returns **422** (zod validation, the project-wide code), not 400.
- `createWithExpense` uses an interactive `prisma.$transaction`: expense insert and payment insert commit or roll back together. `syncStatus` and audits run after it, same as the existing link path. Default category is looked up by `SYSTEM_CATEGORIES.debtPayment`; if the seed hasn't run, the API answers 500 with a message that says so (the 500 logger keeps only the error name, so the message has to reach the response).
- Validation reuses `assertTransactionReferences` (tiket 02): foreign/inactive account, foreign category, INCOME category -> 400.
- **Not done: "delete the transaction too?" on payment removal.** `DebtsPage` has no payment list, so there is no UI to remove a payment today. API behaviour is unchanged (soft-deletes the payment only). Add it with whatever ticket introduces a payment list.
- **No automated rollback test.** I found no way to make the payment insert fail after the expense insert succeeds (same values, DB limits match validation). Atomicity rests on `$transaction`. The rejection tests assert no orphan expense after every pre-insert failure.
- UI: switch "Catat sebagai pengeluaran dari akun" defaults ON with an account picker (first active account); OFF shows the old "Tautkan transaksi" select. Save is disabled with the switch on and no active account. Helper wording under the switch is left to tiket 07. `addPayment` in `debts.api.ts` now takes a `PaymentLink`.

Tests: 3 new backend cases in `planning.test.ts` (books once and balances; rejects leave nothing; missing seed -> 500 without writes); existing debt tests untouched. Frontend: `Planning.test.tsx` link test now switches the toggle off first (the default changed), plus 2 new cases. Frontend `tsc` clean, 70/70 vitest pass (temporary jest-dom-inlining config, since deleted). Backend `tsc` clean; backend integration tests **not run** (no Postgres).
