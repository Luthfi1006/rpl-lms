## Ringkasan

Menyelesaikan Frontend MVP 1 **Fase 4 — Master Data Admin & Konfigurasi Sistem** dan memperbaiki dua ketidaksesuaian kontrak dengan backend yang selama ini lolos oleh mock MSW.

## Perubahan

- **4 modul admin** terhubung API riil (zero fixture): Manajemen Pengguna, Master Mata Kuliah, Pembukaan Kelas, Konfigurasi Sistem.
- **fix(kontrak)**: `GET /admin/users` mengirim `full_name` **top-level** (bukan `profile.full_name`) dan objek `dosen` **tanpa `id`**. Frontend kini memakai `resolveAdminUserName`; backend `users.service.js#getUsers` diselaraskan agar menyertakan `dosen.id` — **wajib** karena Pembukaan Kelas memakai Dosen record id sebagai `lecturer_id` (`prisma.dosen.findUnique({ where: { id } })`). Sebelumnya dropdown dosen kosong di produksi meski lolos MSW.
- **fix(kontrak)**: `PUT /admin/users/:id/reset-password` hanya menerima `newPassword`; alias `new_password` yang ikut terkirim dihapus; skema Zod `adminResetPasswordSchema` mencerminkan aturan kompleksitas backend.
- **tests**: `admin.users.test.tsx`, `admin.courses.test.tsx`, `admin.classes.test.tsx`, `admin.config.test.tsx`; mock `GET /admin/users` dibuat meniru bentuk respons backend nyata.

## Verifikasi

- [ ] `npm run typecheck`
- [ ] `npm run test`
- [ ] `npm run build`

> ⚠️ Gate belum dijalankan saat pengembangan (classifier eksekusi perintah tidak tersedia). Mohon jalankan sebelum merge.

🤖 Generated with [Claude Code](https://claude.com/claude-code)