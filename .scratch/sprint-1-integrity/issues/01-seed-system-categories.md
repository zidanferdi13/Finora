# 01 — Seed kategori sistem untuk koreksi saldo dan bayar utang

Status: resolved
Blocked by: —
Spec: ../spec.md (S2, S3)

## Apa

Tambah 3 kategori sistem di `backend/prisma/seed.ts` (`DEFAULT_CATEGORIES`):

| name | type | icon | color |
|---|---|---|---|
| Koreksi Saldo (Masuk) | INCOME | `sync_alt` | `#64748B` |
| Koreksi Saldo (Keluar) | EXPENSE | `sync_alt` | `#64748B` |
| Pembayaran Utang | EXPENSE | `account_balance` | `#7C3AED` |

Seed sudah idempotent (lookup by `userId null + isSystem + type + name`). Tidak ada perubahan skema.

## Kenapa

Tiket 04 dan 05 butuh kategori ini ada. Nama dipakai sebagai kunci lookup, jadi harus tetap stabil.

## Catatan

- Ekspor konstanta nama (mis. `SYSTEM_CATEGORY` di `backend/src/common/`) agar tiket 04/05 tidak hardcode string dua kali. Seed mengimpornya.
- Deploy: `pnpm db:seed` / `npm run` seed harus dijalankan ulang. Jangan jalankan terhadap host non-localhost tanpa persetujuan user.
- Jika open question #1 di spec dijawab (b), flag `excludeFromReports` ditambahkan di tiket terpisah; tiket ini tidak berubah.

## Acceptance

- [ ] Seed dijalankan dua kali: kedua kali sukses, jumlah kategori tidak bertambah di run kedua.
- [ ] Ketiga kategori punya `isSystem = true`, `userId = null`.
- [ ] Test: `categories.test.ts` — user tidak bisa edit atau hapus ketiga kategori ini (jika belum tercakup, tambah).
- [ ] `npm run typecheck` dan `npm test -w backend` hijau.

## Comments

2026-12-17 — Done. Names live in `backend/src/common/system-categories.ts` (`SYSTEM_CATEGORIES.reconcileIn | reconcileOut | debtPayment`); `prisma/seed.ts` spreads them into `DEFAULT_CATEGORIES`, so the existing idempotent lookup covers them. Backend `tsc --noEmit` clean.

Not done / not run:
- Seed **not executed** (no Postgres here, and the auto-mode rule bars `db:seed` against non-localhost). Run `npm run db:seed -w backend` against each real DB after deploy.
- No new test: system-category immutability is already covered category-agnostically by `categories.test.ts` ("system categories are readable but immutable (403)"), and `categories.test.ts` already imports `DEFAULT_CATEGORIES` and checks the list has no duplicate type+name pairs, which now covers the three new rows. (Correction, 2026-12-17: an earlier version of this note said `seed.ts` cannot be imported by a test. It can, but importing it runs `main()` against `DATABASE_URL`, so that test needs `DATABASE_URL` set, normally from `.env`.)
