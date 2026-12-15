# Finora Documentation Pack

Versi: 1.0 (Baseline)  
Tanggal: 15 Desember 2026

Paket ini berisi dokumentasi awal Finora Personal Finance Management Platform.

## Struktur
- `01-product/` — PRD, user flows, feature backlog
- `02-system-design/` — architecture, ERD, database design, security
- `03-api/` — REST API specification, error handling, authentication
- `04-development/` — project structure, coding standards, testing
- `05-deployment/` — Docker, Raspberry Pi, backup & recovery
- `06-project-management/` — roadmap, sprint backlog, change log

## Baseline keputusan
- Frontend: React + TypeScript + Vite + MUI
- Backend: Node.js 24 + TypeScript + Express
- Database: PostgreSQL 17 + Prisma
- Validation: Zod
- Authentication: opaque server-side sessions, HTTP-only cookie
- Password hashing: Argon2id
- Deployment: Docker Compose pada Raspberry Pi ARM64, Debian 13
- Access: Tailscale private network + HTTPS
- Product: multi-user, manual transaction entry, responsive PWA
- AI: fase berikutnya, read-only pada tahap awal

## Status penting
Dokumen ini adalah baseline spesifikasi, bukan implementasi yang sudah diuji. Sebelum production, finalisasi constraint kepemilikan lintas tabel, relasi DebtPayment, pencatatan kontribusi tabungan, kebijakan registrasi, dan migration database.

Lihat `06-project-management/Change-Log.md` untuk catatan perubahan.
