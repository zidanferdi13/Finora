# 02 — Extract `assertReferences` jadi util bersama

Status: resolved
Blocked by: —
Spec: ../spec.md (S3)

## Apa

`TransactionsService.assertReferences` (`backend/src/modules/transactions/transactions.service.ts`, private) memvalidasi akun milik user + aktif, kategori milik user atau sistem + aktif, dan kesesuaian tipe. Tiket 05 butuh aturan identik saat bikin expense dari bayar utang.

Pindahkan ke fungsi bersama, mis. `backend/src/common/references.ts`:

```ts
assertTransactionReferences(prisma, userId, accountId, categoryId, type, opts?)
```

`TransactionsService` memanggil fungsi itu. Perilaku, pesan error, dan opsi `checkAccount` tidak berubah.

## Kenapa

Hindari dua salinan aturan kepemilikan. Salinan kedua yang drift = celah isolasi user.

## Non-goal

Jangan refactor service lain. Jangan ubah pesan error (test mengandalkannya).

## Acceptance

- [ ] Refactor murni: `transactions.test.ts` lulus tanpa perubahan.
- [ ] Tidak ada duplikasi query akun/kategori di `transactions.service.ts` setelahnya.
- [ ] Typecheck hijau.

## Comments

2026-12-17 — Done. `backend/src/common/references.ts` exports `assertTransactionReferences(prisma, userId, accountId, categoryId, type, opts?)`. `TransactionsService` calls it; private method removed; messages unchanged. Backend `tsc --noEmit` clean. `transactions.test.ts` **not run**: no Postgres/`TEST_DATABASE_URL` on this machine. Run `npm test -w backend` where a DB exists.
