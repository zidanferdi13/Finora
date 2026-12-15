# Finora — User Flows

## 1. First Access
1. Pengguna membuka hostname Finora melalui Tailscale.
2. Frontend menampilkan halaman login.
3. Pengguna memasukkan email dan password.
4. Backend memverifikasi password.
5. Backend membuat session dan mengirim cookie HTTP-only.
6. Pengguna diarahkan ke dashboard.

## 2. Record Expense
1. Pengguna memilih Tambah Transaksi.
2. Memilih tipe Pengeluaran.
3. Memilih akun.
4. Memilih kategori pengeluaran.
5. Mengisi nominal, tanggal, deskripsi, dan catatan opsional.
6. Frontend mengirim request ke API.
7. Backend memvalidasi session, payload, ownership akun, dan kategori.
8. Backend menyimpan transaksi.
9. Dashboard dan saldo diperbarui.

## 3. Record Income
Alur sama dengan expense, tetapi tipe transaksi adalah `INCOME` dan kategori harus bertipe pemasukan.

## 4. Transfer Between Accounts
1. Pengguna memilih akun sumber dan tujuan.
2. Memasukkan nominal dan tanggal.
3. Backend memastikan kedua akun milik pengguna yang sama, berbeda, dan currency sesuai aturan MVP.
4. Transfer disimpan secara atomik.
5. Saldo akun sumber berkurang dan akun tujuan bertambah.

## 5. Logout
1. Pengguna memilih Logout.
2. Backend mencabut session.
3. Cookie dihapus.
4. Pengguna diarahkan ke halaman login.
