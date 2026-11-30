## Ringkasan

Menyelesaikan Frontend MVP 1 **Fase 4 — Master Data Admin & Konfigurasi Sistem** dan memperbaiki dua ketidaksesuaian kontrak dengan backend yang selama ini lolos oleh mock MSW.

## Perubahan

- **4 modul admin** terhubung API riil (zero fixture): Manajemen Pengguna, Master Mata Kuliah, Pembukaan Kelas, Konfigurasi Sistem.
- **fix(kontrak)**: `GET /admin/users` mengirim `full_name` **top-level** (bukan `profile.full_name`) dan objek `dosen` **tanpa `id`**. Frontend kini memakai `resolveAdminUserName`; backend `users.service.js#getUsers` diselaraskan agar menyertakan `dosen.id` — **wajib** karena Pembukaan Kelas memakai Dosen record id sebagai `lecturer_id` (`prisma.dosen.findUnique({ where: { id } })`). Sebelumnya dropdown dosen kosong di produksi meski lolos MSW. Kontrak dijaga test backend baru + catatan `UserDetailResponse` di `docs/openapi.yaml`.
- **fix(kontrak)**: `PUT /admin/users/:id/reset-password` hanya menerima `newPassword`; alias `new_password` yang ikut terkirim dihapus; skema Zod `adminResetPasswordSchema` mencerminkan aturan kompleksitas backend.
- **tests**: `admin.users.test.tsx`, `admin.courses.test.tsx`, `admin.classes.test.tsx`, `admin.config.test.tsx`; mock `GET /admin/users` dibuat meniru bentuk respons backend nyata. Termasuk test **pra-validasi 400** (form invalid ditolak Zod per-field tanpa memanggil API) untuk users/courses/classes dan test NaN pada Konfigurasi Sistem.
- **fix(review)**: `KonfigurasiSistem.tsx` kini memakai `systemConfigSchema` (sebelumnya dead code) + guard `Number.isFinite` — nilai di luar rentang (termasuk input kosong) ditolak di klien dan tidak pernah terkirim ke server.
- **chore(review)**: hapus BOM UTF-8 dari 16 file yang tersentuh branch; koreksi log progres Bab 10.1/10.2 di `IMPLEMENTATION_PLAN_MVP1_FRONTEND.md` (urutan kronologis, baris duplikat, teks korup, klaim gate yang belum terverifikasi).

## Deviasi dari plan

- Ambang kehadiran ujian (FR-050) diimplementasi di MVP 1 lewat `PUT /admin/config` — plan Bab 2.1 semula menempatkannya di MVP 5. Diwajarkan karena satu kontrak konfigurasi yang sama; dicatat di log progres.

## Verifikasi

- [x] `npm run typecheck` — 0 error
- [x] `npm run test` — 373/373 lulus (37 file)
- [x] `npm run build` — sukses
- [x] Backend `npm test` — 351/351 lulus (full suite, database uji `rpl_review`)

> Angka di atas dari verifikasi ulang pascaperbaikan review dan rebase ke main terkini (merge MVP 2–4).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
