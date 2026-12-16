# Finora Mobile Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Semua halaman Finora jadi mobile-first: nav bawah, kartu, bottom sheet, tema modern + gelap.

**Architecture:** Retheme MUI 9 yang ada; komponen bersama di `frontend/src/components/`; `AppLayout` diganti shell mobile; tiap halaman dimigrasi memakai komponen bersama. Rute dan API tidak berubah.

**Tech Stack:** React 19, MUI 9 (`@mui/material` only), react-router-dom 7, vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-16-mobile-redesign-design.md`

## Global Constraints
- Tanpa dependensi baru. `@mui/icons-material` TIDAK terpasang: ikon = SVG inline via `SvgIcon` di `components/icons.tsx`.
- Kolom konten max 480px, terpusat. Target sentuh >= 44px.
- Primary `#2563EB`. Pemasukan hijau, pengeluaran merah, selalu disertai tanda `+` / `−` (U+2212). Warna bukan satu-satunya penanda.
- Mode gelap ikut `prefers-color-scheme` (`colorSchemes` + `cssVariables` di `createTheme`).
- Teks UI Bahasa Indonesia. Semua state: loading, kosong, error.
- Jangan ubah teks/aria-label yang dicari tes: `Ubah transaksi …`, `Hapus transaksi …`, `Tambah akun`, `Hapus <nama>`, tombol konfirmasi `Hapus`, `Simpan`, `Batal`, `Masuk`, `Memuat`, `Navigasi utama`, format `−IDR 125.000,5`.
- Perintah verifikasi: `npm test -w @finora/frontend` dan `npm run typecheck -w @finora/frontend` (dari `/home/ama-i/finora`).

## Review Focus
- Nama panjang akun/kategori/deskripsi: harus wrap, tidak overflow horizontal (uji `AmountText`/`ListCard` dengan 80 karakter).
- Angka besar (18 digit): `AmountText` tidak memotong, `overflowWrap: anywhere`.
- Nilai negatif dari API (`-500.00`, mis. saldo/net): tampil `−IDR 500`, bukan `--`.
- Bottom sheet saat submit gagal: error tampil, tombol aktif lagi, sheet tidak tertutup.
- Tab "Lainnya" aktif saat di rute Transfer/Tabungan/Utang/Laporan/Akun/Kategori.

---

### Task 1: Tema + ikon + AmountText

**Files:**
- Modify: `frontend/src/theme/theme.ts`
- Create: `frontend/src/components/icons.tsx`, `frontend/src/components/AmountText.tsx`
- Test: `frontend/src/components/AmountText.test.tsx`

**Interfaces:**
- Produces: `theme` (sama ekspor). `icons.tsx` ekspor `HomeIcon, ListIcon, PieIcon, MoreIcon, PlusIcon, SwapIcon, SavingsIcon, DebtIcon, ChartIcon, WalletIcon, TagIcon, LogoutIcon` (semua `() => JSX.Element`, `SvgIcon`). `AmountText({ value, currency, kind }: { value: string; currency: string; kind?: 'INCOME' | 'EXPENSE' | 'NEUTRAL' })` — render `+`/`−` + `formatMoney` dalam SATU text node (`{sign}{text}` digabung string), `fontVariantNumeric: 'tabular-nums'`.

- [ ] **Step 1: Test `AmountText.test.tsx`**
  - `renders EXPENSE as '−IDR 125.000,5'` (`value="125000.50"`) via `getByText('−IDR 125.000,5')`.
  - `renders INCOME as '+IDR 1.000'`.
  - `renders negative neutral value '-500.00' as '−IDR 500'` (tanda `-` API → U+2212, tanpa dobel).
  - `NEUTRAL positive has no sign`.
- [ ] **Step 2:** Jalankan `npm test -w @finora/frontend -- AmountText`; harapan FAIL (modul tidak ada).
- [ ] **Step 3:** Implement `AmountText` (pakai `formatMoney` dari `modules/accounts/money`; warna `success.main`/`error.main`/`text.primary`).
- [ ] **Step 4:** Implement `icons.tsx` (path SVG 24x24 sederhana, `aria-hidden`).
- [ ] **Step 5:** Implement `theme.ts`: `createTheme({ cssVariables: { colorSchemeSelector: 'media' }, colorSchemes: { light: true, dark: true }, palette primary #2563EB, shape.borderRadius 16, typography.fontFamily system-ui, components: MuiButton { minHeight 44, textTransform none }, MuiTextField/OutlinedInput size comfortable, MuiPaper no elevation + 1px outline })`.
- [ ] **Step 6:** Jalankan test penuh + typecheck; harapan semua PASS.
- [ ] **Step 7:** Commit `feat(ui): mobile theme, icons, AmountText`.

### Task 2: BottomSheet + FormDialog

**Files:**
- Create: `frontend/src/components/BottomSheet.tsx`
- Modify: `frontend/src/components/FormDialog.tsx`
- Test: `frontend/src/components/FormDialog.test.tsx`

**Interfaces:**
- Produces: `BottomSheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode })` — MUI `Drawer anchor="bottom"`, handle bar, `borderRadius` atas 24, max-height 90dvh, scroll, lebar max 480 terpusat. `FormDialog` props TIDAK berubah (`title, valid, onClose, onSubmit, children`), kini di dalam `BottomSheet`; tombol Batal/Simpan sticky bawah; `<form onSubmit>` membungkus.
- Consumes: `ApiError` dari `services/api`.

- [ ] **Step 1: Test `FormDialog.test.tsx`**
  - `submit calls onSubmit when valid` — tombol `Simpan` klik → `onSubmit` dipanggil sekali.
  - `Simpan disabled when valid=false`.
  - `shows ApiError message and re-enables Simpan when onSubmit rejects` (Review Focus: sheet tetap terbuka).
  - `Batal calls onClose`.
- [ ] **Step 2:** Jalankan; harapan FAIL pada kasus baru atau PASS bila perilaku lama sudah cukup (catat hasilnya).
- [ ] **Step 3:** Implement `BottomSheet`, refactor `FormDialog` ke sana (logika busy/error dipertahankan).
- [ ] **Step 4:** Jalankan test penuh (tes halaman yang membuka dialog harus tetap hijau); typecheck.
- [ ] **Step 5:** Commit `feat(ui): BottomSheet and sheet-based FormDialog`.

### Task 3: ListCard, EmptyState, PageHeader, ConfirmSheet

**Files:**
- Create: `frontend/src/components/ListCard.tsx`, `EmptyState.tsx`, `PageHeader.tsx`, `ConfirmSheet.tsx`
- Test: `frontend/src/components/cards.test.tsx`

**Interfaces:**
- Produces:
  - `ListCard({ title, subtitle?, trailing?, actions?, onClick? }: { title: string; subtitle?: string; trailing?: ReactNode; actions?: ReactNode; onClick?: () => void })` — `Paper` radius 16, title wrap (`overflowWrap: 'anywhere'`), actions di baris bawah.
  - `EmptyState({ message, action? }: { message: string; action?: ReactNode })`.
  - `PageHeader({ title, action? }: { title: string; action?: ReactNode })` — `<h1>` `variant="h5"`.
  - `ConfirmSheet({ open, title, message, confirmLabel, onConfirm, onCancel }: {...})` — `BottomSheet` dengan tombol `Batal` dan tombol merah `confirmLabel` (pengganti `Dialog` hapus).
- Consumes: `BottomSheet` (Task 2).

- [ ] **Step 1: Test `cards.test.tsx`**: `ListCard wraps an 80-char title without clipping` (elemen ada, style `overflowWrap: anywhere`), `ConfirmSheet calls onConfirm / onCancel`, `EmptyState shows message and action`.
- [ ] **Step 2:** Jalankan; harapan FAIL.
- [ ] **Step 3:** Implement keempat komponen.
- [ ] **Step 4:** Jalankan test + typecheck; PASS.
- [ ] **Step 5:** Commit `feat(ui): ListCard, EmptyState, PageHeader, ConfirmSheet`.

### Task 4: Shell mobile (BottomNav + MoreSheet + AppLayout)

**Files:**
- Create: `frontend/src/components/BottomNav.tsx`
- Modify: `frontend/src/layouts/AppLayout.tsx`
- Test: `frontend/src/layouts/AppLayout.test.tsx`

**Interfaces:**
- Consumes: `BottomSheet`, `icons`, `useAuth` (`user`, `logout`).
- Produces: `BottomNav({ onAdd, onMore, moreActive }: { onAdd: () => void; onMore: () => void; moreActive: boolean })` — `<nav aria-label="Navigasi utama">`; tab `Beranda`→`/dashboard`, `Transaksi`→`/transactions`, FAB `Tambah transaksi cepat` (tengah), `Anggaran`→`/budgets`, `Lainnya`→buka sheet. `AppLayout`: header tipis (nama app + nama user), `<main>` max 480px dengan padding bawah untuk nav (safe-area `env(safe-area-inset-bottom)`), `MoreSheet` berisi tautan Transfer `/transfers`, Tabungan `/savings`, Utang `/debts`, Laporan `/reports`, Akun `/accounts`, Kategori `/categories`, tombol `Keluar`. FAB navigasi ke `/transactions?new=1`; `TransactionsPage` membuka form baru bila query itu ada (Task 6).
- `moreActive` = pathname salah satu rute "Lainnya".

- [ ] **Step 1: Test `AppLayout.test.tsx`** (render `<App/>` dengan fetch mock seperti `App.test.tsx`, login ok, rute `/dashboard`):
  - `shows 4 tabs and FAB in nav 'Navigasi utama'`.
  - `Lainnya opens sheet with 6 links and Keluar`.
  - `Lainnya is aria-current at /accounts` (Review Focus).
  - `Keluar calls POST /api/v1/auth/logout`.
- [ ] **Step 2:** Jalankan; harapan FAIL.
- [ ] **Step 3:** Implement `BottomNav` + `AppLayout` baru (hapus `AppBar`).
- [ ] **Step 4:** Jalankan test penuh + typecheck; PASS (tes lama tetap hijau).
- [ ] **Step 5:** Commit `feat(ui): mobile shell with bottom navigation`.

### Task 5: Beranda (Dashboard)

**Files:**
- Modify: `frontend/src/modules/dashboard/DashboardPage.tsx`
- Test: `frontend/src/modules/dashboard/DashboardPage.test.tsx`

**Interfaces:**
- Consumes: `AmountText`, `ListCard`, `EmptyState`, `PageHeader`, `ProgressBar`, API `dashboard.api` (tidak berubah).

- [ ] **Step 1: Test**: dengan fetch mock summary/breakdown/cashflow/recent — `shows balance card with total saldo`, `shows income and expense tiles with signs`, `shows empty text 'Belum ada aktivitas.' when recent empty`, `shows error alert on API failure`, `Periode select changes request period`.
- [ ] **Step 2:** Jalankan; harapan FAIL.
- [ ] **Step 3:** Rombak layout: kartu saldo besar (gradien primary, teks putih, `Total saldo`), dua ubin Pemasukan/Pengeluaran, kartu anggaran/kategori, arus kas, 5 transaksi terbaru sebagai `ListCard`. `Periode` jadi `Select` kompak di header. Satu kolom, tanpa `Grid` md.
- [ ] **Step 4:** Test penuh + typecheck; PASS.
- [ ] **Step 5:** Commit `feat(ui): mobile dashboard`.

### Task 6: Transaksi

**Files:**
- Modify: `frontend/src/modules/transactions/TransactionsPage.tsx`, `TransactionDialog.tsx` (hanya bila perlu layout field)
- Test: `frontend/src/modules/transactions/TransactionsPage.test.tsx` (tambah kasus; kasus lama tidak diubah)

**Interfaces:**
- Consumes: `ListCard`, `AmountText`, `ConfirmSheet`, `BottomSheet`, `EmptyState`, `PageHeader`.

- [ ] **Step 1: Tambah test**: `opens new-transaction form when URL has ?new=1`; `filters live in a 'Filter' sheet and still send q/type params`; `row shows Ubah transaksi / Hapus transaksi buttons` (nama aksesibel sama seperti sebelumnya).
- [ ] **Step 2:** Jalankan; harapan FAIL pada kasus baru.
- [ ] **Step 3:** Ganti `Table` → `ListCard` per transaksi (`trailing`=`AmountText`, aksi `Ubah`/`Hapus` dengan aria-label lama). Kolom `Cari` tetap terlihat; filter lain di `BottomSheet` "Filter" (tombol ikon dengan label `Filter`). Hapus `Dialog` → `ConfirmSheet`. Baca `useSearchParams` untuk `new=1`; hapus param setelah dibuka.
- [ ] **Step 4:** Test penuh + typecheck; PASS (termasuk `−IDR 125.000,5`).
- [ ] **Step 5:** Commit `feat(ui): mobile transactions`.

### Task 7: Akun, Kategori, Transfer

**Files:**
- Modify: `modules/accounts/AccountsPage.tsx`, `modules/categories/CategoriesPage.tsx`, `modules/transfers/TransfersPage.tsx` (dan dialog-nya bila memakai `Dialog` langsung)
- Test: tes yang ada (`App.test.tsx`, `TransfersPage.test.tsx`) harus tetap hijau; tambah `accounts: long name renders` ke `App.test.tsx`.

**Interfaces:** Consumes komponen Task 2–3. Pertahankan nama aksesibel `Tambah akun`, `Hapus <nama akun>`, tombol konfirmasi `Hapus`.

- [ ] **Step 1:** Tambah test `account with 80-char name renders card without error` (Review Focus).
- [ ] **Step 2:** Jalankan; harapan PASS/FAIL dicatat.
- [ ] **Step 3:** Migrasi tiga halaman: `PageHeader` + `ListCard` + `EmptyState` + `ConfirmSheet`; saldo akun via `AmountText kind="NEUTRAL"`.
- [ ] **Step 4:** Test penuh + typecheck; PASS.
- [ ] **Step 5:** Commit `feat(ui): mobile accounts, categories, transfers`.

### Task 8: Anggaran, Tabungan, Utang, Laporan

**Files:**
- Modify: `modules/budgets/BudgetsPage.tsx`, `modules/savings/SavingsPage.tsx`, `modules/debts/DebtsPage.tsx`, `modules/reports/ReportsPage.tsx`
- Test: `modules/budgets/Planning.test.tsx` tetap hijau; tambah satu kasus `budget near limit shows amber progress and text '% terpakai'` bila belum ada.

**Interfaces:** Consumes `ListCard`, `ProgressBar` (ubah: tinggi 10, warna amber `warning.main` saat >= 80%, merah >= 100%, teks persen tetap ada), `ConfirmSheet`, `EmptyState`, `PageHeader`.

- [ ] **Step 1:** Tambah test anggaran di atas.
- [ ] **Step 2:** Jalankan; harapan FAIL.
- [ ] **Step 3:** Migrasi empat halaman; Laporan = kartu ringkasan + daftar, filter di sheet.
- [ ] **Step 4:** Test penuh + typecheck; PASS.
- [ ] **Step 5:** Commit `feat(ui): mobile budgets, savings, debts, reports`.

### Task 9: Login + final sweep

**Files:**
- Modify: `modules/auth/LoginPage.tsx`, `frontend/index.html` (viewport `viewport-fit=cover`, `theme-color`)
- Test: `App.test.tsx` login tests tetap hijau.

- [ ] **Step 1:** Login: kartu terpusat, logo teks "Finora", field besar; heading tetap `Masuk ke Finora`, label `Email`, `Kata sandi`, tombol `Masuk`.
- [ ] **Step 2:** `npm test -w @finora/frontend` dan `npm run typecheck -w @finora/frontend`; harapan semua PASS.
- [ ] **Step 3:** `npm run build -w @finora/frontend`; harapan sukses.
- [ ] **Step 4:** Jalankan `npm run dev -w @finora/frontend`, buka di viewport 390px, cek tiap rute: tanpa scroll horizontal, nav bawah tidak menutup konten, mode gelap OK.
- [ ] **Step 5:** Commit `feat(ui): mobile login and final polish`.
