# Finora — System Architecture

## 1. Architecture Style
Finora menggunakan Modular Monolith. Frontend dan backend dipisahkan sebagai aplikasi, sedangkan backend memakai satu deployment dengan modul domain terorganisir.

Keuntungan:
- Operasional lebih sederhana pada Raspberry Pi.
- Tidak memerlukan kompleksitas microservices.
- Transaksi database antar modul lebih mudah.
- Modul dapat diekstrak menjadi service terpisah jika kebutuhan berkembang.

## 2. High-Level Architecture

```mermaid
flowchart TD
    U[User: iPhone / Desktop Browser]
    TS[Tailscale Private Network]
    NG[Nginx Reverse Proxy]
    FE[React + MUI PWA]
    API[Node.js Express API]
    AUTH[Authentication Module]
    FIN[Finance Modules]
    PRISMA[Prisma ORM]
    DB[(PostgreSQL)]
    BK[Encrypted Backup]

    U --> TS --> NG --> FE
    FE -->|HTTPS /api| NG
    NG --> API
    API --> AUTH
    API --> FIN
    AUTH --> PRISMA
    FIN --> PRISMA
    PRISMA --> DB
    DB --> BK
```

## 3. Backend Modules
Auth, Users, Accounts, Categories, Transactions, Transfers, Dashboard, Budgets, Savings, Debts, Reports, Audit.

Setiap modul dapat memiliki routes, controller, service, validation, dan repository/data access. Business logic dan authorization ditempatkan di service layer.

## 4. Request Flow
1. Browser mengirim request.
2. Nginx meneruskan ke Express.
3. Middleware memvalidasi cookie/session.
4. Backend memperoleh identitas pengguna dari session.
5. Controller memvalidasi payload dengan Zod.
6. Service memvalidasi ownership dan business rules.
7. Prisma menjalankan query.
8. Backend mengembalikan JSON.
9. Aktivitas penting dicatat ke audit log.

## 5. Deployment Network
- Raspberry Pi menjalankan Docker Compose.
- PostgreSQL hanya tersedia di internal Docker network.
- Nginx dipublikasikan ke loopback host, contoh `127.0.0.1:8080`.
- Tailscale Serve menyediakan HTTPS dalam tailnet.
- Tidak ada port forwarding router ke aplikasi.
- Login Finora tetap diwajibkan walaupun pengguna telah terhubung ke Tailscale.

## 6. Readiness
Migration harus selesai sebelum API melayani request. API harus memiliki health/readiness check. Frontend tidak boleh mengakses database secara langsung.
