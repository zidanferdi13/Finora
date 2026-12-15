# Finora — Entity Relationship Diagram

## 1. Entity Overview
| Entity | Purpose |
|---|---|
| User | Identitas pengguna |
| Session | Sesi autentikasi |
| Account | Rekening/dompet |
| Category | Kategori income/expense |
| Transaction | Pemasukan/pengeluaran |
| Transfer | Perpindahan dana |
| Budget | Anggaran periode |
| BudgetItem | Anggaran per kategori |
| SavingsGoal | Target tabungan |
| SavingsContribution | Kontribusi target |
| Debt | Utang/kewajiban |
| DebtPayment | Pembayaran utang |
| AuditLog | Riwayat aktivitas |

## 2. ERD

```mermaid
erDiagram
    USER ||--o{ SESSION : has
    USER ||--o{ ACCOUNT : owns
    USER ||--o{ CATEGORY : creates
    USER ||--o{ TRANSACTION : records
    USER ||--o{ TRANSFER : records
    USER ||--o{ BUDGET : creates
    USER ||--o{ SAVINGS_GOAL : creates
    USER ||--o{ SAVINGS_CONTRIBUTION : records
    USER ||--o{ DEBT : owns
    USER ||--o{ DEBT_PAYMENT : records
    USER ||--o{ AUDIT_LOG : generates

    ACCOUNT ||--o{ TRANSACTION : contains
    CATEGORY ||--o{ TRANSACTION : classifies
    ACCOUNT ||--o{ TRANSFER : source
    ACCOUNT ||--o{ TRANSFER : destination
    BUDGET ||--o{ BUDGET_ITEM : contains
    CATEGORY ||--o{ BUDGET_ITEM : allocates
    SAVINGS_GOAL ||--o{ SAVINGS_CONTRIBUTION : receives
    ACCOUNT ||--o{ SAVINGS_CONTRIBUTION : source
    DEBT ||--o{ DEBT_PAYMENT : receives
    TRANSACTION o|--o| DEBT_PAYMENT : linked_to

    USER {
      uuid id PK
      string email UK
      string passwordHash
      string name
      string role
    }
    SESSION {
      uuid id PK
      uuid userId FK
      string tokenHash UK
      datetime expiresAt
      datetime revokedAt
    }
    ACCOUNT {
      uuid id PK
      uuid userId FK
      string name
      string type
      decimal openingBalance
      string currency
    }
    CATEGORY {
      uuid id PK
      uuid userId FK
      string name
      string type
      boolean isSystem
    }
    TRANSACTION {
      uuid id PK
      uuid userId FK
      uuid accountId FK
      uuid categoryId FK
      string type
      decimal amount
      datetime transactionDate
    }
    TRANSFER {
      uuid id PK
      uuid userId FK
      uuid sourceAccountId FK
      uuid destinationAccountId FK
      decimal amount
    }
    BUDGET {
      uuid id PK
      uuid userId FK
      string name
      date periodStart
      date periodEnd
      decimal totalLimit
    }
    BUDGET_ITEM {
      uuid id PK
      uuid budgetId FK
      uuid categoryId FK
      decimal limitAmount
    }
    SAVINGS_GOAL {
      uuid id PK
      uuid userId FK
      string name
      decimal targetAmount
      string status
    }
    SAVINGS_CONTRIBUTION {
      uuid id PK
      uuid userId FK
      uuid savingsGoalId FK
      uuid accountId FK
      decimal amount
    }
    DEBT {
      uuid id PK
      uuid userId FK
      string name
      decimal principalAmount
      string status
    }
    DEBT_PAYMENT {
      uuid id PK
      uuid userId FK
      uuid debtId FK
      uuid transactionId FK
      decimal amount
    }
    AUDIT_LOG {
      uuid id PK
      uuid userId FK
      string action
      string entityType
      uuid entityId
      json metadata
    }
```

## 3. Ownership Constraints
Prisma relation biasa belum menjamin `userId` pada semua relasi lintas tabel sama. Service layer wajib memeriksa:
- Transaction.accountId dimiliki transaction.userId.
- Transaction.categoryId adalah kategori sistem atau kategori milik transaction.userId.
- Kedua akun transfer dimiliki transfer.userId.
- BudgetItem.categoryId adalah kategori expense yang valid bagi pemilik budget.
- SavingsContribution.goal dan account dimiliki user yang sama.
- DebtPayment.debt dan transaction dimiliki user yang sama.

Perkuat dengan composite unique key dan composite foreign key pada SQL migration bila memungkinkan. Tambahkan negative tests lintas pengguna.

## 4. Important Decisions
- UUID sebagai primary key.
- Decimal/NUMERIC untuk nilai uang.
- TIMESTAMPTZ untuk waktu.
- Soft delete untuk transaksi dan data finansial.
- Kategori sistem memakai `userId = NULL`; kategori pribadi memiliki `userId`.
- Transfer tidak masuk agregasi income/expense.
- Kontribusi tabungan adalah alokasi, bukan otomatis expense.
- DebtPayment yang terhubung ke Transaction tidak boleh dihitung dua kali.
