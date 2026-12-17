# Sprint 2 — Input Cepat & Rasa Aman

Status: needs-triage
Source: lanjutan Sprint 1 (`../sprint-1-integrity/spec.md`), 2026-12-17

> Catatan nomor: "Sprint 2" di `Sprint-Backlog.md` (Categories & Transactions) sudah selesai dan itu rencana awal. Spec ini adalah sprint lanjutan setelah audit BA. Nama folder `sprint-2-quick-add` supaya tidak tertukar.

## Goal

Mencatat satu transaksi harian dari HP harus cukup dengan beberapa ketukan, dan Finora memberi tahu user sebelum saldo akun jadi negatif tanpa sengaja. Sprint 1 membuat angka bisa dipercaya; sprint ini membuat mencatat angka itu tidak malas.

**Tebakan, belum dikonfirmasi user:** masalah utamanya terlalu banyak ketukan per transaksi, bukan lupa mencatat. Kalau salah, lihat "Di luar scope" untuk alternatifnya.

## Yang sudah selesai (commit `afaef5e`)

`TransactionDialog` untuk transaksi baru:
- Jumlah jadi field pertama dan fokus otomatis.
- Akun dan kategori terisi dari transaksi terakhir yang berhasil disimpan (`localStorage` `finora.lastTx`, kategori per jenis). ID yang sudah tidak ada diabaikan.

Alur sekarang: FAB, ketik jumlah, Simpan. Dua test baru di `TransactionsPage.test.tsx`.

## Scope

### S1 — Kategori sebagai chip (sisa quick-add)

**Masalah:** kategori masih dropdown, jadi pindah kategori butuh dua ketukan plus scroll. Prefill hanya menolong kalau kategori sama dengan yang terakhir.

**Behavior**
- Transaksi baru: tampilkan kategori sebagai chip yang bisa di-wrap, difilter per jenis. Chip terpilih = kategori yang diingat.
- Urutan chip: kategori yang terakhir dipakai dulu (MRU, disimpan lokal di `finora.lastTx`).
- Edit transaksi: tetap dropdown, tidak berubah.
- Kategori `excludeFromReports` tetap disembunyikan (aturan yang sudah ada).
- Kalau kategori lebih dari 12, chip dipotong dan ada chip "Lainnya" yang menampilkan semua chip (bukan dropdown; lebih sederhana).
- Frontend saja, tidak ada perubahan API.

**Acceptance**
- [ ] Ganti jenis mengosongkan pilihan dan menampilkan chip jenis baru.
- [ ] Jumlah + 1 ketukan chip + Simpan = 1 POST yang benar.
- [ ] Chip punya `role` dan nama yang bisa dibaca screen reader; terpilih ditandai `aria-pressed`.
- [ ] Test lama yang memakai dropdown kategori tetap hijau untuk mode edit.

### S2 — Tanggal dilipat, jenis terakhir diingat

**Masalah:** `datetime-local` berat di HP dan hampir selalu dibiarkan "sekarang". Deskripsi dan catatan jarang diisi saat cepat.

**Behavior**
- Transaksi baru: tanggal, deskripsi, catatan dilipat di bawah tombol "Lainnya". Default tanggal tetap sekarang.
- Kalau user membuka "Lainnya" dan mengisi apa pun, state tetap terkirim; melipat lagi tidak membuang isian.
- Jenis terakhir (Pengeluaran/Pemasukan) diingat di `finora.lastTx` dan dipakai sebagai default. Data lama tanpa field ini jatuh ke Pengeluaran.
- Edit transaksi: semua field tetap tampil.

**Acceptance**
- [ ] Transaksi baru yang hanya diisi jumlah menghasilkan POST dengan `transactionDate` ISO hari ini.
- [ ] Isian di "Lainnya" ikut terkirim walau panelnya dilipat lagi.
- [ ] Setelah simpan Pemasukan, form baru dibuka sebagai Pemasukan.

### S3 — Peringatan saldo negatif

**Masalah:** user bisa mencatat pengeluaran yang membuat saldo akun kas/bank jadi negatif tanpa sadar, biasanya karena salah akun atau salah angka.

**Rekomendasi: warn, bukan block.** Alasan: Finora mengizinkan saldo negatif sengaja (rekonsiliasi memperbolehkan `actualBalance` negatif untuk kartu kredit, dan `AccountType` tidak punya tipe kartu kredit). Memblokir akan memaksa user memalsukan data.

**Behavior**
- `POST` dan `PATCH /transactions`, dan `POST /transfers`: setelah hitung, kalau saldo akun sumber **sebelum ≥ 0 dan sesudah < 0**, respons sukses (201/200) tetap menyimpan data dan menambah `meta.warnings: [{ code: 'NEGATIVE_BALANCE', accountId, balance }]`. `balance` string desimal.
- Peringatan hanya muncul saat saldo **menyeberang** dari ≥ 0 ke < 0. Akun yang sudah negatif tidak diperingatkan terus-menerus.
- Hitung di dalam `prisma.$transaction` yang sama dengan insert, pakai `AccountsService.netByAccount(..., tx)` yang sudah menerima tx client. Jangan hitung dua kali di luar transaksi.
- Frontend: setelah simpan, snackbar "Saldo {akun} sekarang negatif ({jumlah})" dengan aksi "Ubah" membuka transaksi tadi. Tidak memblokir alur.
- Tidak ada perubahan skema. Tidak ada flag per akun di sprint ini.

**Perubahan bentuk respons:** `meta` yang sebelumnya `null` pada create/update jadi objek berisi `warnings` hanya bila ada. Cek apakah `api()` di `frontend/src/services/api.ts` dan test backend memperlakukan `meta` null secara spesifik.

**Acceptance**
- [ ] Pengeluaran yang menurunkan saldo dari positif ke negatif: 201 + warning dengan saldo akhir yang tepat (Decimal, 2 desimal).
- [ ] Saldo sudah negatif lalu pengeluaran lagi: tidak ada warning.
- [ ] Pemasukan, atau pengeluaran yang saldonya tetap ≥ 0: `meta` tanpa `warnings`.
- [ ] Edit yang memindahkan transaksi ke akun lain: warning dihitung untuk akun tujuan edit, bukan akun lama.
- [ ] Transfer yang membuat akun sumber negatif: warning untuk akun sumber saja.
- [ ] Data tetap tersimpan ketika ada warning (tidak ada rollback).
- [ ] Akun milik user lain: tetap 404, tidak bocor lewat warning.

### S4 — Perbaiki suite test frontend

**Masalah:** `npx vitest run` penuh di `frontend/` gagal 67 dari 82 test dengan `Invalid Chai property: toBeInTheDocument` dan `toHaveStyle`, sedangkan `vitest run src/modules/transactions` hijau. Terjadi juga dengan perubahan di-stash, jadi sudah ada sebelumnya.

**Behavior**
- Cari kenapa matcher jest-dom tidak termuat pada run penuh (dugaan awal: urutan atau path `setupFiles` di `vitest.config.ts`, atau isolasi worker; belum diverifikasi). Perbaiki akar masalahnya.
- Jangan ubah test untuk menyiasati.

**Acceptance**
- [ ] `vitest run` penuh di `frontend/` hijau di Windows.
- [ ] Pengaturan 2 worker (`29e8343`, flake CPU Pi) tidak dilonggarkan.

### S5 — Dokumen

- Catat quick-add dan peringatan saldo negatif di `Change-Log.md`.
- Tambahkan sprint ini ke `Sprint-Backlog.md`, beri catatan bahwa "Sprint 2" lama adalah Categories & Transactions.
- Kalau `meta.warnings` dipakai, dokumentasikan di `03-api/API-Specification.md`.

## Pertanyaan terbuka

1. **Urutan chip (S1):** *dipilih: lokal saja (MRU)*, tanpa API baru. Konsekuensinya: urutan per-perangkat dan mulai kosong di perangkat baru.
2. **Warn vs block (S3):** *dipakai: warn* (belum dikonfirmasi user, user hanya bilang "kerjakan").
3. **Akun mana yang diperingatkan (S3):** *dipakai: semua tipe*, karena tidak ada cara membedakan kartu kredit tanpa tipe baru. Kalau tipe `CREDIT` ditambah nanti, kecualikan di situ.

## Di luar scope (dengan alasan)

| Item | Alasan |
|---|---|
| Flag "boleh negatif" per akun | Butuh migrasi skema. Tambah kalau warn terbukti mengganggu pemilik kartu kredit. |
| Tipe akun kartu kredit | Migrasi + ubah semantik saldo. Sprint 3+, satu paket dengan piutang. |
| Pengingat/notifikasi mencatat | Masalahnya lupa mencatat, bukan terlalu banyak ketukan. Butuh push notification, jauh lebih besar. Cabang kalau tebakan di atas salah. |
| Template/transaksi berulang | Sama: cabang untuk "lupa mencatat". |
| Shortcut PWA dari home screen | Bisa ditambah murah lewat `manifest` `shortcuts` ke `/transactions?new=1`. Belum diminta; usulan tambahan sprint ini kalau mau. |
| Offline queue (`OFFLINE-01`) | Backlog "Future". Service worker sekarang hanya shell. |
| Piutang, multi-currency | Sudah ditunda di spec Sprint 1 ke Sprint 3+. |

## Status pengerjaan (2026-12-17)

| Slice | Status |
|---|---|
| Quick-add dasar | selesai, `afaef5e` |
| S1 chip kategori | selesai, frontend test hijau |
| S2 lipat field + ingat jenis | selesai, frontend test hijau |
| S3 saldo negatif | kode + test ditulis. Frontend test hijau. **Test backend `negative-balance.test.ts` belum pernah dijalankan** (tidak ada Postgres/`TEST_DATABASE_URL` di mesin ini). Jalankan `npm test -w backend` sebelum percaya. |
| S4 suite vitest | diperbaiki di `src/test/setup.ts`, 90/90 hijau |
| S5 dokumen | selesai |

Penyimpangan dari spec: snackbar punya aksi "Ubah" hanya di halaman Transaksi, bukan Transfer.

## Rencana pecah tiket

Satu file per tiket di `.scratch/sprint-2-quick-add/issues/`. Belum dibuat.

| # | Tiket | Blocked by |
|---|---|---|
| 01 | Chip kategori di form transaksi baru (S1) | — |
| 02 | Lipat tanggal/deskripsi/catatan + ingat jenis terakhir (S2) | 01 (file yang sama) |
| 03 | `meta.warnings` NEGATIVE_BALANCE di transaksi dan transfer, backend (S3) | keputusan pertanyaan 2 dan 3 |
| 04 | Snackbar peringatan saldo negatif, frontend (S3) | 03 |
| 05 | Perbaiki suite vitest penuh (S4) | — |
| 06 | Update dokumen (S5) | 03 |

Tiket 05 independen dan sebaiknya dikerjakan lebih dulu, supaya tiket lain bisa diverifikasi dengan suite penuh.
