# FINORA — Product Requirements Document

**Versi:** 1.0  
**Status:** Baseline / Draft untuk validasi  
**Platform:** Responsive Web Application / PWA  
**Tanggal:** 15 Desember 2026

## 1. Product Overview

### 1.1 Nama Produk
**Finora — Personal Finance Management Platform**

### 1.2 Deskripsi
Finora adalah aplikasi pengelolaan keuangan pribadi berbasis web yang memungkinkan pengguna mencatat, mengelola, memantau, dan menganalisis kondisi keuangan secara mandiri.

Pencatatan transaksi dilakukan secara manual. Sistem tidak bergantung pada integrasi API bank atau e-wallet.

Finora dirancang sebagai aplikasi multi-user dengan isolasi data per pengguna. Aplikasi di-host pada server pribadi berbasis Raspberry Pi ARM64 dan dapat diakses melalui jaringan privat Tailscale.

### 1.3 Problem Statement
- Pengguna kesulitan mengetahui total aset dan saldo aktual.
- Pengeluaran tidak terdokumentasi dengan baik.
- Sulit membandingkan pengeluaran bulanan dengan anggaran.
- Target tabungan tidak terpantau.
- Cicilan dan utang tidak tercatat dalam satu sistem.
- Riwayat keuangan sulit dianalisis.

### 1.4 Product Goals
1. Menyediakan satu tempat untuk pencatatan keuangan.
2. Menampilkan ringkasan kondisi keuangan.
3. Membantu mengontrol pengeluaran melalui anggaran.
4. Memantau target tabungan dan kewajiban utang.
5. Menyediakan histori transaksi yang dapat ditelusuri.
6. Menyiapkan fondasi data untuk analisis dan AI pada fase berikutnya.

### 1.5 Non-Goals untuk MVP
- Integrasi otomatis rekening bank atau e-wallet.
- Open banking.
- Pembayaran atau transfer uang sungguhan.
- Trading dan investasi.
- AI financial assistant.
- Sinkronisasi transaksi offline yang kompleks.
- Multi-currency conversion otomatis.

## 2. Target Users

### 2.1 Primary User
Individu yang ingin mencatat dan mengelola keuangan pribadi.

### 2.2 User Roles

| Role | Deskripsi |
|---|---|
| USER | Mengelola data keuangannya sendiri |
| ADMIN | Mengelola akun pengguna dan administrasi sistem |

ADMIN tidak otomatis memiliki akses ke detail transaksi pribadi pengguna. Akses administratif harus dibatasi dan diaudit.

### 2.3 Multi-User Requirements
- Setiap pengguna memiliki data keuangan sendiri.
- Pengguna tidak boleh membaca atau mengubah data pengguna lain.
- Identitas pemilik data ditentukan dari session terautentikasi.
- Frontend tidak boleh menentukan `userId` sebagai otoritas.
- Isolasi data antar pengguna wajib diuji.

## 3. Platform & Technology

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript + Vite |
| UI | Material UI |
| Backend | Node.js 24 + TypeScript |
| API | Express.js REST |
| Database | PostgreSQL 17 |
| ORM | Prisma |
| Validation | Zod |
| Authentication | Opaque server-side sessions |
| Password Hash | Argon2id |
| Deployment | Docker Compose |
| Host | Raspberry Pi ARM64, Debian 13 |
| Private Access | Tailscale |
| Application | Responsive PWA |

## 4. Functional Requirements

### 4.1 Authentication & User Management
- **FR-AUTH-001 Registration:** mekanisme pembuatan akun; registrasi publik dapat dinonaktifkan. Untuk deployment privat, akun dapat dibuat melalui admin atau undangan.
- **FR-AUTH-002 Login:** email dan password; session acak disimpan di server; browser menerima cookie HTTP-only.
- **FR-AUTH-003 Logout:** session dicabut dan cookie dihapus.
- **FR-AUTH-004 Session:** expiration, revocation, rate limiting, dan CSRF protection.

### 4.2 Dashboard
Dashboard menampilkan:
- Total saldo akun.
- Total pemasukan dan pengeluaran.
- Net cashflow.
- Transaksi terbaru.
- Ringkasan anggaran.
- Progress target tabungan.
- Ringkasan kewajiban utang.

Periode: bulan berjalan, bulan sebelumnya, atau rentang tanggal.

### 4.3 Account Management
Pengguna dapat membuat akun bertipe `CASH`, `BANK`, `EWALLET`, `OTHER`.

Data akun: nama, tipe, institusi, nomor akun opsional, mata uang, saldo awal, warna, ikon, status aktif.

Pengguna dapat melihat, mengubah, dan menonaktifkan akun. Akun yang sudah memiliki transaksi tidak dihapus secara fisik melalui operasi normal.

### 4.4 Category Management
- Kategori default pemasukan dan pengeluaran.
- Pengguna dapat membuat kategori pribadi.
- Kategori memiliki nama, tipe, ikon, warna, dan status aktif.
- Kategori sistem dapat digunakan semua pengguna tetapi tidak dapat diubah pengguna biasa.

### 4.5 Transaction Management
- Pencatatan pemasukan dan pengeluaran manual.
- Data: akun, kategori, tipe, nominal, tanggal, deskripsi, catatan.
- Histori dapat difilter berdasarkan periode, akun, kategori, tipe, dan nominal.
- Transaksi dapat diubah dan di-soft-delete.
- Nominal menggunakan Decimal, bukan floating-point.

### 4.6 Transfer Management
- Mencatat perpindahan dana antar akun.
- Data: akun sumber, akun tujuan, nominal, tanggal, catatan.
- Transfer bukan pemasukan atau pengeluaran.
- Kedua akun harus berbeda dan dimiliki pengguna yang sama.

### 4.7 Budget Management
- Anggaran berdasarkan periode.
- Anggaran dapat terdiri dari beberapa kategori pengeluaran.
- Sistem menghitung limit, aktual, sisa, dan persentase penggunaan.
- Indikator saat penggunaan mendekati atau melewati batas.

### 4.8 Savings Goals
- Pengguna membuat target tabungan.
- Data: nama, target nominal, tanggal target opsional, deskripsi, status.
- Kontribusi menampilkan nominal terkumpul dan persentase pencapaian.
- Kontribusi adalah alokasi, bukan otomatis pengeluaran. Perpindahan dana nyata dicatat sebagai transfer.

### 4.9 Debt Management
- Mencatat utang/kewajiban, nominal awal, tanggal mulai, jatuh tempo, status.
- Pengguna mencatat pembayaran.
- Pembayaran dapat dikaitkan dengan transaksi pengeluaran agar tidak dihitung dua kali.

### 4.10 Audit & History
- Aktivitas penting dicatat.
- Perubahan data keuangan dapat ditelusuri.
- Soft delete menyimpan waktu penghapusan.
- Audit log tidak dapat diubah pengguna biasa.

## 5. Non-Functional Requirements

### Security
- Argon2id password hashing.
- Random opaque session token; hash token disimpan di DB.
- Cookie HTTP-only, SameSite=Lax, Secure pada HTTPS.
- CSRF protection, rate limiting, Zod validation.
- Authorization di backend dan isolasi data.
- PostgreSQL tidak diekspos ke internet.

### Performance
- Query agregasi dashboard efisien.
- Histori transaksi memakai pagination.
- Index pada kolom pencarian dan relasi.
- Hindari N+1 query.
- Target awal API CRUD p95 <500 ms pada beban ringan jaringan lokal, tidak termasuk latensi jaringan eksternal.

### Reliability
- Persistent Docker volume.
- Backup terjadwal.
- Restore diuji.
- Production migration menggunakan `prisma migrate deploy`.

### Usability
- Mobile-first, optimal untuk Safari iPhone.
- PWA dapat diinstal.
- Navigasi sederhana dan input transaksi cepat.

### Privacy
- Data keuangan privat.
- Tidak mengirim transaksi ke pihak ketiga tanpa persetujuan.
- AI masa depan hanya mengakses data melalui tool yang dibatasi.

## 6. MVP Scope

### Phase 1 — MVP
1. Authentication.
2. User management dasar.
3. Account management.
4. Category management.
5. Transaction management.
6. Transfer management.
7. Dashboard.
8. Docker deployment.
9. Backup dan restore.

### Phase 2 — Financial Planning
1. Budget.
2. Savings goals.
3. Debt management.
4. Financial reports.
5. Export CSV.

### Phase 3 — AI Assistant
1. Ringkasan keuangan bahasa natural.
2. Analisis pengeluaran.
3. Analisis anggaran.
4. Rekomendasi berdasarkan data.
5. Read-only tools.
6. Audit pemanggilan tool.

## 7. Acceptance Criteria
- Login dan logout berfungsi.
- Session dicabut tidak dapat digunakan.
- Pengguna dapat mengelola akun.
- Pengguna dapat mencatat income dan expense.
- Pengguna dapat mencatat transfer.
- Saldo konsisten.
- Dashboard agregasi benar.
- User A tidak dapat mengakses data User B.
- Data tetap ada setelah container restart.
- Backup dapat direstore.
- Aplikasi dapat diakses melalui Tailscale HTTPS.
- UI berfungsi di desktop dan Safari iPhone.

## 8. Business Rules
1. Nominal memakai Decimal.
2. Transaksi harus terkait akun milik pengguna.
3. Kategori harus kategori sistem atau milik pengguna.
4. Transfer bukan income/expense.
5. Kontribusi tabungan bukan expense otomatis.
6. Pembayaran utang tidak boleh dihitung dua kali.
7. Saldo = saldo awal + income - expense - transfer keluar + transfer masuk.
8. Transaksi terhapus tidak masuk perhitungan saldo.
9. Data antar pengguna terisolasi.
10. Mutasi multi-tabel menggunakan database transaction.

## 9. Product Success Metrics
- Seluruh transaksi tercatat dan dapat ditelusuri.
- Tidak ada kebocoran data antar pengguna pada pengujian otorisasi.
- Saldo dashboard sesuai perhitungan.
- Backup dan restore berhasil.
- Transaksi dapat dicatat dari perangkat mobile.
- Tidak ada kehilangan data karena restart container.

## 10. Open Decisions
- Registrasi mandiri atau hanya undangan?
- Apakah satu pengguna boleh memakai lebih dari satu mata uang?
- Apakah transaksi mendukung status pending?
- Apakah PDF export masuk MVP?
- Apakah recurring transaction diperlukan?
- Apakah admin memerlukan impersonation? Rekomendasi awal: tidak.
