# 07 — Selaraskan label UI: kapan saldo berubah

Status: resolved
Blocked by: 05, 06
Spec: ../spec.md (S5)

## Apa

Hanya teks UI, tanpa perubahan API.

- **Dialog kontribusi tabungan** (`SavingsPage.tsx`): helper text di bawah pilihan akun — "Tidak mengurangi saldo akun. Akun ini hanya menandai sumber dana yang dialokasikan." Jika ingin memindahkan uang sungguhan, arahkan ke menu Transfer (link teks).
- **Dialog bayar utang** (`DebtsPage.tsx`): di bawah toggle dari tiket 05 — ON: "Saldo akun akan berkurang sebesar jumlah bayar." OFF: "Hanya mencatat progres utang. Saldo akun tidak berubah."
- Cek konsistensi istilah di seluruh UI: "Alokasi" vs "Kontribusi" vs "Setoran" untuk tabungan; pilih satu. Cocokkan dengan `GLOSSARY.md` bila ada (jika belum ada, jangan buat file; pakai istilah yang sudah dominan di `SavingsPage`).

## Kenapa

Dua perilaku "tidak mengubah saldo" ini yang membuat user mengira ada bug. Label jelas lebih murah daripada support.

## Acceptance

- [ ] Kedua helper text tampil dan benar sesuai state toggle/pilihan.
- [ ] Tidak ada string lama yang bertentangan tersisa (grep `Kontribusi`, `Setoran`, `Alokasi` di `frontend/src`).
- [ ] Test frontend yang mencocokkan teks diperbarui; semua hijau.
- [ ] Kontras dan aria: helper text terhubung ke input lewat `FormHelperText`/`aria-describedby`.

## Comments

2026-12-17 — Done, plus one addition the ticket assumed already existed:
- **The contribution dialog had no account picker**, so `SavingsContribution.accountId` was never set from the UI and tiket 06's "Dialokasikan · Bebas" line could never appear for real data. Added an optional "Akun sumber dana (opsional)" select (active accounts only, default "Tidak ditandai"); `addContribution` sends `accountId` only when chosen.
- Contribution dialog helper: "Tidak mengurangi saldo akun. Akun ini hanya menandai sumber dana yang dialokasikan. Untuk memindahkan uang sungguhan, gunakan menu Transfer." with a real link to `/transfers`.
- Debt payment dialog: helper under the switch, tied to it with `aria-describedby` — ON "Saldo akun akan berkurang sebesar jumlah bayar." / OFF "Hanya mencatat progres utang. Saldo akun tidak berubah."; the link select got "Jika uangnya sudah tercatat sebagai pengeluaran, tautkan agar tidak dihitung dua kali." (moved out of the info Alert, which now only shows the remaining debt).
- Terminology: kept **Kontribusi** for the act (page, button, dialog) and **dialokasikan** for the state (account card, helper). No "Setoran" anywhere (grep). No GLOSSARY.md exists; none created.

Tests: `Savings.test.tsx` (+4: helper + link + active-only accounts, no `accountId` when unmarked, `accountId` when marked), `Planning.test.tsx` (helper text both states, `toHaveAccessibleDescription`). Frontend `tsc` clean, 80/80 vitest.
