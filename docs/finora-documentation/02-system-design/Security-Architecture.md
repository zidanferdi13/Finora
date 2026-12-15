# Finora — Security Architecture

## 1. Authentication
- Password hashing menggunakan Argon2id.
- Login menghasilkan random opaque token dengan entropy kuat.
- Database hanya menyimpan hash token.
- Browser menyimpan token dalam cookie HTTP-only.
- Session memiliki expiration dan revocation.

Cookie: `HttpOnly`, `Secure` pada HTTPS, `SameSite=Lax`, `Path=/`, dan Max-Age sesuai kebijakan.

Jangan simpan session/access token di localStorage.

## 2. CSRF
Karena autentikasi menggunakan cookie:
- Terapkan CSRF protection untuk request mutasi.
- Validasi Origin/Referer sesuai kebijakan.
- Gunakan CSRF token sesuai implementasi.
- GET tidak boleh mengubah data.

## 3. Authorization
- Endpoint privat membutuhkan session valid.
- Query data privat dibatasi berdasarkan user dari session.
- Jangan percaya `userId` dari request body.
- Admin tidak otomatis dapat melihat transaksi pribadi.
- UUID tidak menggantikan ownership check.

## 4. Security Controls

| Area | Control |
|---|---|
| Password | Argon2id |
| Session | Random opaque token; hash di DB |
| Cookie | HTTP-only, Secure, SameSite |
| CSRF | Token + origin validation |
| Input | Zod |
| SQL | Prisma parameterized query |
| Authorization | Service ownership check |
| Login | Rate limiting |
| Transport | HTTPS via Tailscale Serve |
| Database | Tidak diekspos publik |
| Secrets | Environment secrets, tidak di Git |
| Audit | Audit aktivitas penting |
| Backup | Encrypted, off-device |

## 5. Network
- PostgreSQL hanya di internal Docker network.
- Nginx web bind ke loopback host, contoh `127.0.0.1:8080`.
- Tailscale Serve menyediakan HTTPS di tailnet.
- Tidak ada port forwarding publik.
- Login Finora tetap wajib.

Express `trust proxy` harus dikonfigurasi sesuai topologi proxy aktual; jangan mengaktifkan trust proxy secara luas tanpa memahami jalur ingress.

## 6. Threat Model
Ancaman: session theft, CSRF, brute force, IDOR, secret leakage, SQL injection, backup theft, storage failure, excessive admin access, prompt injection pada fase AI.

Mitigasi harus dibuktikan dengan pengujian.

## 7. Future AI Security
AI tidak memiliki SQL access langsung. Tool read-only awal:
- `getFinancialSummary`
- `getMonthlyExpenses`
- `getBudgetStatus`
- `getAccountBalances`
- `getSavingsProgress`
- `getDebtSummary`

Setiap tool wajib:
- Memakai user context terautentikasi.
- Membatasi query pada data pemilik.
- Memvalidasi parameter.
- Membatasi output.
- Mencatat tool invocation.
- Tidak mengubah transaksi atau memindahkan uang.

## 8. Security Acceptance Checklist
- [ ] Password tidak plaintext.
- [ ] Session token tidak plaintext di DB.
- [ ] Logout mencabut session.
- [ ] Expired session ditolak.
- [ ] CSRF aktif.
- [ ] Login rate limiting aktif.
- [ ] User A tidak bisa membaca data User B.
- [ ] User A tidak bisa mengubah data User B.
- [ ] PostgreSQL tidak terbuka pada interface publik.
- [ ] Secret tidak masuk repository.
- [ ] Backup terenkripsi.
- [ ] Restore diuji.
- [ ] Audit log tidak memuat token/password.
