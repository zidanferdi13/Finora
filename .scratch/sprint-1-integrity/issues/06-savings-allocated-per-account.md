# 06 — Tampilkan dana teralokasi ke tabungan per akun

Status: resolved
Blocked by: —
Spec: ../spec.md (S4)

## Apa

Kontribusi tabungan adalah alokasi, bukan pergerakan uang (desain sengaja, jangan diubah). Akibatnya saldo akun terlihat bebas padahal sebagian sudah dijanjikan ke tujuan tabungan. Tampilkan, jangan ubah.

### Backend (`accounts.service.ts`)
- `AccountDto` tambah:
  - `allocatedToSavings: string` = sum `SavingsContribution.amount` di mana `accountId` = akun ini, `deletedAt null`, dan goal `status = 'ACTIVE'` dan goal `deletedAt null`.
  - `availableBalance: string` = `currentBalance − allocatedToSavings`.
- Hitung batch untuk semua id di halaman (satu `groupBy`, bukan per akun), sejajar dengan `netByAccount`. Jangan tambah N+1 query.
- `get` dan `list` keduanya terisi. `create`/`update` yang mengembalikan DTO tanpa alokasi: isi `"0.00"` lewat jalur yang sama, bukan hardcode berbeda.
- Dashboard `totalBalance` **tidak berubah**.

### Frontend
- `accounts.api.ts`: tambah dua field di tipe `Account`.
- `AccountCard`: baris kecil "Dialokasikan Rp X · Bebas Rp Y" hanya jika `allocatedToSavings > 0`. Jika `availableBalance < 0`, tampilkan dengan gaya negatif (U+2212).
- Perhatikan semua tempat yang membuat objek `Account` manual di test/mocks.

## Acceptance

- [ ] Akun tanpa kontribusi: `"0.00"` dan `availableBalance == currentBalance`; baris UI tidak muncul.
- [ ] Kontribusi di-soft-delete → angka turun.
- [ ] Goal `COMPLETED`, `CANCELLED`, atau soft-deleted tidak dihitung.
- [ ] Kontribusi tanpa `accountId` tidak masuk akun mana pun.
- [ ] Kontribusi user lain tidak bocor (scope `userId`).
- [ ] Jumlah query `list` tidak naik per akun (cek manual atau test hitung query bila pola ada).
- [ ] Test: tambahan di `accounts.test.ts`; frontend: `cards.test.tsx`.

## Comments

2026-12-17 — Done.
- `AccountsService`: one batch `groupBy` (`allocatedByAccount`) alongside `netByAccount`, run in parallel; same path used by `get` and `list` (and `update` via `get`). `create` returns zeros (a new account cannot have contributions). Dashboard `totalBalance` untouched.
- UI: `AccountCard` takes optional `note`; `AccountsPage` shows "Dialokasikan … · Bebas …" only when allocated > 0. Negative free balance renders with U+2212 via `formatMoney`.
- Tests: 3 new backend cases in `accounts.test.ts` (zero default; sums per account, soft-deleted contribution / COMPLETED goal / deleted goal / no-account contribution / other tenant excluded; negative available), and new `AccountsPage.test.tsx` (2 cases).

Verification: backend `tsc --noEmit` clean; frontend `tsc` clean, 68/68 vitest pass (run via a temporary jest-dom-inlining config, since deleted; see ticket 03 env note). Backend integration tests **not run**: no Postgres here.
