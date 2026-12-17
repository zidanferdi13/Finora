# Sprint 1 — Data Integrity & Account Hygiene

Status: needs-triage
Source: BA audit, 2026-12-17

## Goal

Angka di Finora harus bisa dicocokkan dengan dunia nyata (saldo bank, utang, tabungan), dan akun bisa diamankan sendiri oleh user. Tanpa ini user tidak percaya angka, lalu berhenti mencatat.

## Audit correction (baca dulu)

Audit awal menyebut dua hal sebagai "bug". Setelah baca kode, keduanya **desain sengaja** (lihat komentar di `savings.service.ts:12-15` dan `debts.service.ts:21-24` + `schema.prisma` `DebtPayment`):

- Kontribusi tabungan = alokasi, tidak mengubah saldo akun.
- Pembayaran utang = pembukuan terhadap utang, uang keluar dicatat sebagai EXPENSE terpisah lalu di-link, supaya tidak dihitung dobel.

Model data tetap benar dan **tidak diubah**. Masalahnya adalah **UX/visibilitas**: user tidak tahu harus bikin dua langkah, dan tidak melihat dana yang sudah "dialokasikan". Spec ini memperbaiki itu tanpa merusak invarian anti-dobel.

## Scope (5 slice)

### S1 — Ubah password & nama profil

**Masalah:** `SettingsPage.tsx` tulis "Ubah profil dan kata sandi belum tersedia". Tidak ada endpoint.

**Behavior**
- `PATCH /api/auth/me` body `{ name }` (strict, trim, 1–100). Email tidak bisa diubah (di luar scope).
- `POST /api/auth/change-password` body `{ currentPassword, newPassword }`.
  - `newPassword` pakai `passwordSchema` yang sama dengan register.
  - Verifikasi `currentPassword` via `verifyPassword`; salah → 401-style error generik, sama rate limit dengan login (`loginLimiters`).
  - Sukses: update `passwordHash`, **cabut semua sesi lain** (bukan sesi saat ini), tulis audit `auth.password_changed`.
  - `newPassword === currentPassword` → 400.
- Keduanya `requireAuth` + `requireCsrf`.
- Frontend: kartu "Ubah nama" dan "Ubah kata sandi" di `SettingsPage`, hapus kalimat "belum tersedia".

**Perlu perubahan kecil:** `SessionService.revokeAllForUser` ada, tapi mencabut sesi saat ini juga. Tambah parameter `exceptSessionId`.

**Acceptance**
- [ ] Password lama salah → ditolak, hash tidak berubah.
- [ ] Sukses → login di sesi lain gagal (401), sesi saat ini tetap hidup.
- [ ] Audit log terisi, tanpa memuat password.
- [ ] Rate limit berlaku.

### S2 — Rekonsiliasi saldo akun

**Masalah:** saldo Finora melenceng dari bank (lupa catat, biaya admin). Tidak ada cara resmi mengoreksi selain edit `openingBalance`, yang merusak histori.

**Behavior**
- `POST /api/accounts/:id/reconcile` body `{ actualBalance: DecimalString, date?: ISO }`.
- Hitung `diff = actualBalance − currentBalance` (pakai `netByAccount` yang sudah ada, Decimal exact).
  - `diff = 0` → 200 `{ adjustment: null }`, tidak menulis apa pun.
  - `diff > 0` → buat transaksi INCOME kategori sistem **"Koreksi Saldo (Masuk)"**.
  - `diff < 0` → buat transaksi EXPENSE kategori sistem **"Koreksi Saldo (Keluar)"**, amount = `|diff|`.
  - Deskripsi otomatis: `Rekonsiliasi saldo`.
- Satu `prisma.$transaction`: hitung + insert + audit `account.reconcile` (metadata: before, after, diff).
- `actualBalance` boleh negatif (kartu kredit), jadi **tidak** pakai `amountSchema` positif; tulis `signedAmountSchema`.
- Akun nonaktif/terhapus → 400/404 seperti `assertReferences`.
- Seed: tambah 2 kategori sistem di `seed.ts` (idempotent sudah ada). Tandai `isSystem`, tidak bisa diedit/hapus user (cek `categories.service` sudah melarang; tambah test).
- Frontend: tombol "Sesuaikan saldo" di `AccountCard` → sheet: tampil saldo tercatat, input saldo sebenarnya, preview selisih ("Akan dicatat pengeluaran Rp 12.500"), konfirmasi.

**Catatan analitik:** koreksi akan masuk ke laporan/dashboard sebagai income/expense. Dua opsi, **butuh keputusan** (lihat Open questions).

**Acceptance**
- [ ] diff positif/negatif/nol masing-masing punya test; saldo akhir == `actualBalance` persis (2 desimal).
- [ ] Panggilan ganda dengan nilai sama → panggilan kedua no-op.
- [ ] Dua panggilan paralel tidak menghasilkan saldo salah (baca saldo di dalam transaksi DB).
- [ ] Akun milik user lain → 404.

### S3 — Pembayaran utang sekali jalan

**Masalah:** user harus bikin transaksi expense dulu, lalu buka utang, lalu link. Banyak yang lupa → saldo tidak turun.

**Behavior**
- Perluas `POST /api/debts/:id/payments`: field opsional `createExpense: { accountId, categoryId? }`.
  - Bertentangan dengan `transactionId` → 400 (pilih salah satu).
  - Jika ada: dalam satu `$transaction` buat EXPENSE (amount, `transactionDate = paymentDate`, deskripsi `Bayar utang: <nama utang>`) **lalu** buat `DebtPayment` ber-`transactionId`. Gagal salah satu → rollback keduanya.
  - `categoryId` default kategori sistem **"Pembayaran Utang"** (EXPENSE, seed baru).
  - Validasi akun/kategori lewat aturan yang sama dengan `TransactionsService.assertReferences` (extract jadi fungsi bersama, jangan duplikasi).
- Jalur lama (`transactionId` link manual, atau tanpa keduanya = hanya catat pembukuan) tetap berfungsi. **Tidak ada migrasi skema.**
- Hapus payment yang punya expense otomatis: tetap soft-delete payment saja (perilaku sekarang). UI menawarkan "hapus juga transaksinya?" → panggil `DELETE /transactions/:id` yang sudah ada. Tidak ada cascade diam-diam.
- Frontend `DebtsPage`: di dialog bayar, toggle default ON "Catat sebagai pengeluaran dari akun ▾".

**Acceptance**
- [ ] Bayar dengan `createExpense` → saldo akun turun tepat sebesar amount, `paidAmount` utang naik, total expense hanya naik sekali.
- [ ] Rollback: paksa gagal pada insert payment → tidak ada expense yatim.
- [ ] `transactionId` + `createExpense` bersamaan → 400.
- [ ] Test lama `planning.test.ts` tetap hijau.

### S4 — Tampilkan dana yang dialokasikan ke tabungan

**Masalah:** saldo akun terlihat Rp 5 jt padahal Rp 2 jt sudah "milik" tujuan tabungan. User mengira bebas dipakai.

**Behavior** (tanpa ubah model; `SavingsContribution.accountId` sudah ada)
- `AccountDto` tambah `allocatedToSavings` (sum kontribusi aktif non-deleted dengan `accountId` = akun ini, goal status `ACTIVE`) dan `availableBalance = currentBalance − allocatedToSavings`. Kedua string desimal.
- Hitung via satu `groupBy` tambahan di `netByAccount` flow (batch, bukan per akun).
- Frontend: `AccountCard` tampil baris kecil "Dialokasikan Rp X · Bebas Rp Y" hanya jika `allocatedToSavings > 0`. `SavingsPage` dialog kontribusi: label jelas "Tidak mengurangi saldo akun. Pilih akun untuk menandai sumber dana."
- Dashboard `totalBalance` **tidak berubah**.

**Acceptance**
- [ ] Akun tanpa kontribusi: field `"0.00"` dan baris UI tidak muncul.
- [ ] Goal `COMPLETED`/`CANCELLED` tidak dihitung.
- [ ] Kontribusi di-soft-delete → angka turun.

### S5 — Selaraskan label di UI (kecil)

- Dialog kontribusi dan dialog bayar utang menjelaskan kapan saldo berubah dan kapan tidak (teks Indonesia singkat).
- Tidak ada perubahan API.

## Non-goals (sengaja ditunda, dengan alasan)

| Item | Alasan ditunda |
|---|---|
| Piutang (arah debt) | Butuh migrasi skema + ubah semantik "expense/income" saat bayar. Sprint 3. |
| Peringatan saldo negatif | Perlu keputusan produk (warn vs block), mengubah bentuk respons. Sprint 2. |
| Multi-currency di dashboard | Butuh kurs. Sprint 3+. |
| Ubah email | Perlu verifikasi email; belum ada infra email. |
| Tabungan memindahkan uang sungguhan | Melanggar desain alokasi; ganti dengan Transfer jika user mau. |

## Rencana pecah tiket

Urutan dan dependensi. Satu file per tiket di `.scratch/sprint-1-integrity/issues/`.

| # | Tiket | Blocked by |
|---|---|---|
| 01 | Seed kategori sistem: Koreksi Saldo (Masuk/Keluar), Pembayaran Utang | — |
| 02 | Extract `assertReferences` jadi util bersama | — |
| 03 | `PATCH /auth/me` + `POST /auth/change-password` + `exceptSessionId` + UI | — |
| 04 | `POST /accounts/:id/reconcile` + UI sheet | 01, 08 |
| 05 | `createExpense` pada payment utang + UI toggle | 01, 02 |
| 06 | `allocatedToSavings`/`availableBalance` + UI | — |
| 07 | Selaraskan label UI (S5) | 05, 06 |
| 08 | `Category.excludeFromReports` + filter laporan | 01 |

03, 04, 06 independen → bisa paralel.

## Test plan

Pakai pola yang ada (`backend/test/*.test.ts` dengan `helpers.ts`, Vitest, DB nyata). Satu file baru per slice backend: `auth.password.test.ts`, `reconcile.test.ts`, tambahan di `planning.test.ts` (debt), `accounts.test.ts` (allocated). Frontend: test komponen untuk sheet rekonsiliasi dan toggle bayar utang, pola `Planning.test.tsx`.

## Open questions

1. **DIJAWAB 2026-12-17: opsi (b).** Koreksi saldo masuk laporan sebagai income/expense?
   - (a) Ya, tampil sebagai kategori biasa. Sederhana, tapi menggembungkan "pengeluaran" bulanan.
   - (b) Dikecualikan dari income/expense/breakdown/budget, hanya ikut saldo. Akurat secara analitik, tapi menambah filter di `dashboard.service.ts`, `reports.service.ts`, `budgets.service.ts` (3 tempat).
   - Rekomendasi: **(b)** lewat flag `Category.excludeFromReports` — tapi itu migrasi skema. Jika ingin hemat sprint ini, ambil (a) dan catat sebagai utang teknis.
2. Cukup nama + password, atau perlu foto profil juga? Asumsi: cukup nama + password.
3. Default toggle "catat sebagai pengeluaran" di bayar utang: ON (asumsi).

## Risiko

- Reconcile + hitung saldo non-atomik → saldo salah. Wajib di dalam satu `$transaction`.
- Ubah `AccountDto` menambah field: klien lama aman (additive). Cek `accounts.api.ts` typing.
- Kategori sistem baru muncul di dropdown transaksi manual. Pertimbangkan sembunyikan "Koreksi Saldo" dari picker (filter `name` / flag) agar tidak dipakai sembarang.
