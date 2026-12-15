# Finora — Database Design

**Database:** PostgreSQL 17  
**ORM:** Prisma

## 1. Design Principles
1. UUID primary keys.
2. Data privat memiliki `userId`.
3. Nominal memakai `NUMERIC(20,2)` dan Prisma `Decimal`.
4. Timestamp disimpan konsisten, direkomendasikan `TIMESTAMPTZ`.
5. Soft delete untuk data finansial.
6. Audit log untuk aktivitas penting.
7. Ownership relasi divalidasi.
8. Transfer, tabungan, dan pembayaran utang tidak boleh double-count.
9. Database hanya diakses backend.
10. Migration menggunakan Prisma Migrate.

## 2. Entities & Fields

### User
`id UUID PK`, `email VARCHAR UNIQUE`, `passwordHash TEXT`, `name VARCHAR`, `role ENUM(USER, ADMIN)`, `isActive BOOLEAN`, `createdAt`, `updatedAt`.

### Session
`id UUID PK`, `userId UUID FK`, `tokenHash TEXT UNIQUE`, `expiresAt TIMESTAMPTZ`, `revokedAt TIMESTAMPTZ NULL`, `createdAt`, `lastUsedAt NULL`.

Token asli hanya ada di cookie browser. Database menyimpan hash token.

### Account
`id`, `userId`, `name`, `type ENUM(CASH,BANK,EWALLET,OTHER)`, `institution NULL`, `accountNumber NULL`, `currency CHAR(3) DEFAULT IDR`, `openingBalance NUMERIC(20,2)`, `color NULL`, `icon NULL`, `isActive`, `createdAt`, `updatedAt`, `deletedAt NULL`.

### Category
`id`, `userId NULL untuk kategori sistem`, `name`, `type ENUM(INCOME,EXPENSE)`, `icon NULL`, `color NULL`, `isSystem`, `isActive`, `createdAt`, `updatedAt`.

Kategori sistem dapat digunakan semua pengguna; kategori pribadi hanya pemiliknya.

### Transaction
`id`, `userId`, `accountId`, `categoryId`, `type ENUM(INCOME,EXPENSE)`, `amount NUMERIC(20,2)`, `transactionDate TIMESTAMPTZ`, `description NULL`, `notes NULL`, `createdAt`, `updatedAt`, `deletedAt NULL`.

Rules: amount > 0; akun milik user; kategori sesuai tipe dan merupakan kategori sistem atau milik user.

### Transfer
`id`, `userId`, `sourceAccountId`, `destinationAccountId`, `amount NUMERIC(20,2)`, `transferDate`, `description NULL`, `createdAt`, `updatedAt`, `deletedAt NULL`.

Rules: source != destination; kedua akun milik user; currency sama pada MVP.

### Budget
`id`, `userId`, `name`, `periodStart DATE`, `periodEnd DATE`, `totalLimit NUMERIC(20,2)`, `createdAt`, `updatedAt`, `deletedAt NULL`.

### BudgetItem
`id`, `budgetId`, `categoryId`, `limitAmount NUMERIC(20,2)`, `createdAt`, `updatedAt`.

Kategori harus bertipe EXPENSE dan valid bagi pemilik budget.

### SavingsGoal
`id`, `userId`, `name`, `targetAmount NUMERIC(20,2)`, `targetDate DATE NULL`, `description NULL`, `status ENUM(ACTIVE,COMPLETED,CANCELLED)`, `createdAt`, `updatedAt`, `deletedAt NULL`.

### SavingsContribution
`id`, `userId`, `savingsGoalId`, `accountId NULL sesuai keputusan pencatatan`, `amount NUMERIC(20,2)`, `contributionDate`, `notes NULL`, `createdAt`.

Kontribusi merupakan alokasi. Jika ada perpindahan dana aktual antar akun, catat sebagai Transfer dan tautkan sebagai referensi alokasi sesuai model final.

### Debt
`id`, `userId`, `name`, `type ENUM(PERSONAL,INSTALLMENT,CREDIT,OTHER)`, `principalAmount NUMERIC(20,2)`, `startDate DATE`, `dueDate DATE NULL`, `status ENUM(ACTIVE,PAID,CANCELLED)`, `notes NULL`, `createdAt`, `updatedAt`, `deletedAt NULL`.

### DebtPayment
`id`, `userId`, `debtId`, `transactionId NULL`, `amount NUMERIC(20,2)`, `paymentDate`, `notes NULL`, `createdAt`.

Jika payment terkait expense transaction, jangan hitung nominal payment sebagai expense kedua.

### AuditLog
`id`, `userId NULL untuk system event`, `action`, `entityType`, `entityId NULL`, `metadata JSONB NULL`, `ipAddress INET NULL`, `createdAt`.

Jangan menyimpan password, session token, atau secret dalam metadata.

## 3. Balance Formula

`Opening Balance + Income - Expense - Outgoing Transfer + Incoming Transfer`

Contoh:
| Aktivitas | Nilai |
|---|---:|
| Saldo awal | Rp1.000.000 |
| Pemasukan | Rp2.000.000 |
| Pengeluaran | Rp500.000 |
| Transfer keluar | Rp300.000 |
| Transfer masuk | Rp100.000 |
| Saldo akhir | Rp2.300.000 |

Hanya transaksi aktif dan transfer valid yang dihitung.

## 4. Index Strategy
- `User(email)` UNIQUE.
- `Session(tokenHash)` UNIQUE.
- `Session(userId, expiresAt)`.
- `Account(userId, isActive)`.
- `Category(userId, type, isActive)`.
- `Transaction(userId, transactionDate)`.
- `Transaction(userId, accountId, transactionDate)`.
- `Transaction(userId, categoryId, transactionDate)`.
- `Transfer(userId, transferDate)`.
- `Budget(userId, periodStart, periodEnd)`.
- `SavingsGoal(userId, status)`.
- `Debt(userId, status)`.
- `AuditLog(userId, createdAt)`.

Pertimbangkan partial index untuk record aktif jika query selalu memakai `deletedAt IS NULL`.

## 5. Database Constraints
Tambahkan constraint:
- `amount > 0`.
- `targetAmount > 0`.
- `periodEnd >= periodStart`.
- `sourceAccountId <> destinationAccountId`.
- Unique category item per budget.
- Unique token hash.
- Validasi kepemilikan lintas tabel.

## 6. Migration Rules
- Gunakan Prisma Migrate.
- Production: `prisma migrate deploy`.
- Jangan gunakan `prisma db push` di produksi.
- Jangan mengedit migration yang sudah diterapkan.
- Perubahan schema dibuat sebagai migration baru.
- Backup sebelum migration berisiko.
- Uji migration pada development/staging.

## 7. Finalization Required
Sebelum migration produksi, finalisasi:
- Ownership constraints dan composite FK.
- Multi-currency policy.
- Relasi DebtPayment dan Transaction.
- Model kontribusi tabungan.
- Unique constraints periode budget dan kategori.
- Retensi audit log.
- Perilaku saat account/category dinonaktifkan.
