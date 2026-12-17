# 03 — Ubah nama dan kata sandi

Status: resolved
Blocked by: —
Spec: ../spec.md (S1)

## Apa

### Backend
- `PATCH /api/auth/me` body `{ name }` (`z.strictObject`, trim, 1–100). Email tidak bisa diubah.
- `POST /api/auth/change-password` body `{ currentPassword, newPassword }` (strict).
  - `newPassword`: `passwordSchema` dari `common/validation.ts` (sama dengan register).
  - `currentPassword`: `z.string().min(1).max(128)` (jangan bocorkan policy, ikuti `loginBody`).
  - Verifikasi dengan `verifyPassword`. Salah → error generik 401, tanpa membedakan penyebab.
  - `newPassword === currentPassword` → 400.
  - Sukses: update `passwordHash` (`hashPassword`), cabut semua sesi **kecuali sesi saat ini**, audit `auth.password_changed` (tanpa data password).
- Keduanya lewat `requireAuth` + `requireCsrf`. Change-password juga pakai `loginLimiters`.
- `SessionService.revokeAllForUser(userId, exceptSessionId?)`: tambah parameter opsional; perilaku lama tidak berubah bila tidak diisi.
- File: `auth.routes.ts`, `auth.controller.ts`, `auth.service.ts`, `auth.validation.ts`, `session.service.ts`.

### Frontend
- `settings.api.ts`: `updateProfile`, `changePassword`.
- `SettingsPage.tsx`: kartu "Ubah nama" dan "Ubah kata sandi". Hapus kalimat "Ubah profil dan kata sandi belum tersedia."
- Setelah ubah nama, `AuthContext` memperbarui `user.name` tanpa reload.
- Error ditampilkan lewat `Alert` seperti pola yang ada. Teks Indonesia.

## Acceptance

- [ ] Password lama salah → ditolak, `passwordHash` tidak berubah.
- [ ] Sukses → request di sesi lain mendapat 401; sesi saat ini tetap valid.
- [ ] Password baru gagal policy → 400 dengan pesan validasi.
- [ ] Audit log ada; isi `metadata` tidak memuat password/hash.
- [ ] Rate limit berlaku (test mengikuti pola `security.test.ts`).
- [ ] `PATCH /me` menolak field tak dikenal (strict) dan body kosong.
- [ ] Test baru `backend/test/auth.password.test.ts`; frontend: update `SettingsPage.test.tsx`.

## Comments

2026-12-17 — Done, with deviations from the plan above:
- Wrong current password returns **400**, not 401. `frontend/src/services/api.ts` calls the unauthenticated handler on any 401 except `/auth/login`, so a 401 would log the user out on a typo.
- Rate limit is a new `createPasswordLimiter` keyed by user id (failures only), not `loginLimiters`: those key on `req.body.email`, which this body lacks, so both would collapse to the IP key.
- `SessionService.revokeAllForUser` left unchanged. Hash update and "revoke other sessions" run in one `prisma.$transaction` inside `AuthService.changePassword`, so there is no window where the password changed but old sessions live.
- Added `AuthContext.updateUser`.

Verification: backend `tsc --noEmit` clean (incl. new `backend/test/auth.password.test.ts`). Frontend `tsc` clean; 66/66 vitest pass (4 new in `SettingsPage.test.tsx`). Backend integration tests **not run**: no Postgres here.

Env note: frontend `npm test` fails here on every `toBeInTheDocument` (pre-existing, jest-dom 8 vs vitest 5 under Node 22; project wants Node >=24). I ran with a temporary config inlining jest-dom, since deleted.
