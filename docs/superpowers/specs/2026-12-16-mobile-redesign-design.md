# Finora mobile-first UI redesign

## Intent
Finora dipakai harian di HP: catat transaksi cepat, lihat kondisi uang dalam 3 detik. UI sekarang desktop (AppBar atas, 9 tombol nav scroll horizontal, MUI polos).

## Goals
- Semua 9 halaman (dashboard, transaksi, transfer, anggaran, tabungan, utang, laporan, akun, kategori) + login jadi mobile-first.
- Komponen bersama, composable, di `frontend/src/components/`.
- Tes frontend yang ada tetap hijau.

## Non-goals
- Tanpa perubahan backend/API. Tanpa dependensi baru. Tanpa layout desktop khusus (desktop = kolom mobile terpusat, max ~480px).

## Anti-goals
- Warna sebagai satu-satunya penanda negatif/positif. Target sentuh < 44px. Layar tanpa state kosong/loading/error.

## Approaches
1. **Retheme MUI 9 + komponen bersama (dipilih).** Sudah terpasang, tes tetap jalan, diff terkecil.
2. Tailwind/UI kit baru: dependensi baru, tulis ulang semua. Ditolak.
3. CSS manual tanpa MUI: ulang kerja, tes pecah. Ditolak.

## Design
- **Shell:** nav bawah 4 tab (Beranda, Transaksi, Anggaran, Lainnya) + FAB `+` tengah untuk tambah transaksi. "Lainnya" = bottom sheet: Transfer, Tabungan, Utang, Laporan, Akun, Kategori, Keluar. Ikon + label. Header tipis dengan judul halaman.
- **Beranda:** kartu saldo besar; ringkasan pemasukan/pengeluaran bulan ini; anggaran hampir habis (amber); 5 transaksi terakhir.
- **Form:** `FormDialog` jadi bottom sheet. Daftar = kartu per baris, bukan tabel.
- **Tema:** `theme/theme.ts` — angka tabular, radius besar, hijau pemasukan / merah pengeluaran (plus tanda +/−), mode gelap ikut sistem (`prefers-color-scheme`), primary tetap `#2563EB`.
- **Komponen baru:** `BottomNav`, `BottomSheet`, `AmountText`, `ListCard`, `EmptyState`.
- **Rute:** tidak berubah.

## Left to builder
Detail ikon (pakai `@mui/icons-material` hanya jika sudah terpasang, kalau tidak SVG inline), spasi, urutan migrasi halaman.

## Referensi
Procreator, The Skins Factory, G&Co, Fuselab (blog vendor 2026, bukan standar).
