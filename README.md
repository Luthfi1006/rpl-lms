# E-Learning Kampus — Universitas

> **Sistem Pembelajaran Daring (Learning Management System)**
> **Team Membangun Negeri — RPL 2026**

---

## Tentang

E-Learning Kampus adalah sistem manajemen pembelajaran daring (*Learning Management System*) standalone untuk Universitas. Sistem ini mendukung perkuliahan daring dan *blended learning* dengan siklus **16 pertemuan terstruktur** per kelas (Pertemuan 8 = UTS, Pertemuan 16 = UAS).

Ruang lingkup sistem sengaja dipisahkan dari modul administrasi kampus (SIA, PMB, KRS manual, KHS, transkrip, sidang). Peran disederhanakan menjadi **3 role tunggal**: Admin, Dosen, dan Mahasiswa. Enrollment mahasiswa ke kelas dilakukan langsung oleh Admin tanpa proses KRS.

### Fitur yang tersedia

| Modul | Cakupan | Status |
| --- | --- | --- |
| **Autentikasi & Sesi** | Login multi-kredensial (username/email/NIM/NIDN/NIP), JWT access + refresh token, logout/revocation | ✅ Full-stack |
| **Profil Pengguna** | Data identitas, kontak, bio, avatar privat (JPG/PNG maks 2MB), ganti kata sandi | ✅ Full-stack |
| **Manajemen Pengguna** | CRUD akun, filter role/status, reset password, status `ACTIVE`/`INACTIVE`/`SUSPENDED` | ✅ Full-stack |
| **Master Mata Kuliah** | CRUD, validasi SKS 1–6, penonaktifan tanpa menghapus riwayat kelas | ✅ Full-stack |
| **Pembukaan Kelas** | CRUD kelas, penetapan dosen pengampu, validasi kapasitas, auto-generate 16 pertemuan | ✅ Full-stack |
| **Direct Enrollment** | Pendaftaran mahasiswa ke kelas (individu/batch), pencabutan kepesertaan | ✅ Full-stack |
| **Ruang Kelas & 16 Pertemuan** | Daftar pertemuan, detail pertemuan, pengubahan topik/deskripsi/publikasi oleh dosen | ✅ Full-stack |
| **Materi Perkuliahan** | Unggah (PDF/DOCX/XLSX/ZIP maks 10MB), ubah metadata, hapus, unduh terproteksi | ✅ Full-stack |
| **Presensi Digital** | Buka/tutup sesi, check-in mahasiswa saat sesi `OPEN`, koreksi status, auto-close berbasis toleransi | ✅ Full-stack |
| **Rekap Kehadiran** | Matriks kehadiran 16 pertemuan dan persentase kehadiran per mahasiswa | ✅ Full-stack |
| **Dasbor Kontekstual** | Ringkasan data sesuai role Admin, Dosen, dan Mahasiswa | ✅ Full-stack |
| **Audit Trail** | Pencatatan mutasi data sensitif + peninjauan, filter, diff masking, dan ekspor CSV untuk Admin | ✅ Full-stack |
| **Tugas & Penilaian** | Penerbitan tugas, validasi berkas submission, penilaian skor 0–100 + feedback, roster & unduh berkas | ✅ Full-stack |
| **Timeline & Kuis Interaktif** | Timeline terpusat, bank soal PG/esai, attempt berbasis timer server, roster lengkap & ekspor CSV, penilaian esai | ✅ Full-stack |
| **Notifikasi Internal** | Notifikasi tugas, kuis, presensi, nilai rilis, pengingat deadline, dengan deep-link & tandai dibaca | ✅ Full-stack |
| **UTS/UAS & Gatekeeping** | Ujian di atas mesin kuis, eligibility kehadiran *fail-closed*, monitoring peserta & penilaian esai | ✅ Full-stack |
| **Rekap Nilai & Ekspor** | Rekap komponen nilai + nilai akhir, badge kelayakan UTS/UAS, ekspor CSV (XLSX menunggu `exceljs` backend) | ✅ Full-stack |
| **Monitoring Admin** | Agregat aktivitas lintas kelas, tabel kelas terpaginasi, feed aktivitas terbaru dari audit log | ✅ Full-stack |
| **Konfigurasi Sistem** | Ambang kehadiran UTS/UAS & validasi berkas global, tersimpan di audit trail | ✅ Full-stack |
| **Antarmuka UI** | Routing path-based React Router 6, guard RBAC klien, tema terang/gelap, responsif 375/768/1440 | ✅ Frontend |

> **Catatan status frontend:** seluruh halaman modul MVP 1–5 (dasbor, profil, admin, kelas, materi, presensi, tugas, kuis, ujian, rekap nilai, monitoring, timeline, notifikasi) terintegrasi penuh ke API backend dengan validasi kontrak Zod. Halaman *legacy* MVP 2 awal (`/kelas-saya`, `/ruang-kelas`, `/rekap-kehadiran`, `/kelola-kelas`, `/daftar-hadir-koreksi`, `/pemeriksaan-tugas`, dll.) masih memakai data *fixture* lokal dan tetap dapat dijangkau lewat bookmark lama; fungsinya telah digantikan halaman path-based terintegrasi (`/classes/...`).

## Arsitektur

| Layer | Teknologi |
| --- | --- |
| Runtime Backend | Node.js v20+ (ES Modules) |
| Framework API | Express.js 4 |
| ORM | Prisma 6 |
| Database | PostgreSQL 16+ (database `rpl_lms`) |
| Autentikasi | JWT (access + refresh token) + bcryptjs |
| Validasi | Zod |
| Keamanan HTTP | Helmet, CORS terproteksi, express-rate-limit |
| Upload Berkas | Multer + penyimpanan privat di luar web root (BR-009) |
| Frontend | React 18 + TypeScript 5.9 + Vite 5 |
| Routing | React Router 6 (path-based, guard `RequireAuth`/`RequireRole`) |
| Styling | Tailwind CSS 3.4 (design token kustom) |
| HTTP Client | Axios |
| State Server | TanStack Query 5 (cache, retry, invalidasi) |
| State Sesi | Store kompatibel-Zustand berbasis `useSyncExternalStore` |
| Validasi Kontrak | Zod — skema respons API divalidasi *fail-closed* (`E_CONTRACT`) |
| Form | React Hook Form + resolver Zod |
| Pengujian Backend | Node.js native test runner + embedded-postgres |
| Pengujian Frontend | Vitest + Testing Library + MSW (57 file, 579 test) · E2E Playwright |

## Struktur Repositori

```
rpl-lms/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma          # 24 model + 10 enum (MVP 1–5)
│   │   ├── migrations/            # 8 artefak migrasi
│   │   └── seed.js                # Seeder idempoten
│   ├── docs/
│   │   └── openapi.yaml           # Dokumentasi OpenAPI 3.0
│   ├── scripts/
│   │   ├── run-pg.js              # Embedded PostgreSQL (port 5433)
│   │   ├── backfill-meetings.js   # Backfill 16 pertemuan kelas lama
│   │   └── prune-password-reset-tokens.js # Housekeeping token reset (jalankan berkala)
│   ├── src/
│   │   ├── app.js                 # Express app + registrasi rute
│   │   ├── server.js              # Entry point
│   │   ├── config/                # env.js, prisma.js
│   │   ├── constants/             # roles, permissions, academic, auditEntities
│   │   ├── middlewares/           # auth, rbac, audit, validate, error, rateLimit, upload
│   │   ├── modules/               # auth, profile, users, courses, classes,
│   │   │                          # enrollments, meetings, materials, attendance,
│   │   │                          # assignments, submissions, timeline, quizzes,
│   │   │                          # notifications, exams, monitoring, config,
│   │   │                          # dashboard, audit-log
│   │   └── utils/                 # apiResponse, errors, password, token, storage, ownership, csv
│   ├── storage/private/           # Berkas privat: avatars, materials, submissions
│   └── tests/                     # Suite pengujian backend (MVP 1–5)
├── frontend/
│   ├── src/
│   │   ├── components/            # AppShell, Sidebar, Header, UI kit (Button, Table, Modal, dst.)
│   │   ├── features/              # Implementasi halaman per modul
│   │   │   ├── admin/             # ManajemenPengguna, MasterMataKuliah, PembukaanKelas,
│   │   │   │                      # DirectEnrollment, JejakAudit, KonfigurasiSistem,
│   │   │   │                      # monitoring/ (MonitoringPage), config/ (ambang kehadiran)
│   │   │   ├── kelas/             # ClassList, ClassDetail, MeetingDetail, AttendanceRecap, MyAttendance
│   │   │   ├── tugas/             # AssignmentList, AssignmentDetail/Form, SubmissionRoster
│   │   │   ├── kuis/              # QuizList/Detail/Editor/Attempt/Roster + AttemptWorkspace
│   │   │   ├── ujian/             # ExamList/Detail/Editor/Attempt/Monitor/Eligibility + gatekeeping
│   │   │   ├── nilai/             # GradeRecapPage + ekspor CSV/XLSX
│   │   │   ├── timeline/          # CentralTimeline (GET /timeline + deep-link)
│   │   │   ├── notifications/     # NotificationsPage (filter, read-all, deep-link)
│   │   │   ├── dashboard/         # Dasbor kontekstual Admin/Dosen/Mahasiswa
│   │   │   ├── profile/           # ProfilePage (kontak, avatar, kata sandi)
│   │   │   ├── auth/              # LoginPage, ResetPasswordPage
│   │   │   └── (mahasiswa/, dosen/, akademik/, kelas/, shell/)  # halaman legacy MVP 2 (fixture)
│   │   ├── routes/                # Pohon rute React Router 6 + RequireAuth/RequireRole + legacy adapter
│   │   ├── services/              # api.ts (Axios) + endpoints/ per modul (parseContract Zod)
│   │   ├── types/                 # Tipe statis + skema Zod kontrak API
│   │   ├── stores/                # authStore, themeStore
│   │   ├── providers/             # AuthProvider (bootstrap sesi, silent refresh)
│   │   ├── hooks/                 # useMediaQuery (useCompactView), dll.
│   │   ├── lib/                   # format, serverTime, errors, validation, audit
│   │   └── utils/                 # cn, uuid
│   ├── tests/
│   │   ├── unit/                  # Helper murni (format, meta, sanitizer)
│   │   ├── integration/           # RTL + MSW per halaman/modul
│   │   ├── contracts/             # (di integration) validasi skema Zod vs fixture
│   │   ├── mocks/                 # Fixture MSW + handler
│   │   └── e2e/                   # Playwright (auth, admin, materi, presensi)
│   ├── index.html
│   ├── tailwind.config.js
│   ├── playwright.config.ts
│   └── vite.config.js             # Proxy /api → http://localhost:5000
├── designs/                       # Aset desain
├── SRS.md                         # Software Requirements Specification
├── PRD.md                         # Product Requirements Document
├── RTM.md                         # Requirements Traceability Matrix (FR/BR/NFR → test)
├── TEST_PLAN.md                   # Strategi & rencana pengujian
├── TEST_CASES.md                  # Detail skenario & kasus uji
├── DESIGN_SYSTEM.md               # Design system dan token
├── QA_TESTING_GUIDE.md            # Panduan pengujian
├── IMPLEMENTATION_PLAN_MVP1..5_*.md # Rencana & status implementasi per MVP (backend/frontend)
└── COLLABORATION_GUIDE.md         # Panduan kolaborasi tim
```

## Peran Pengguna

| Role | Deskripsi |
| --- | --- |
| **Admin** | Pengelola teknis & operasional (peleburan Super Admin / Admin Akademik / Admin LMS). Mengelola pengguna, mata kuliah, kelas, enrollment, dan audit. |
| **Dosen** | Tenaga pendidik pengampu kelas. Mengelola pertemuan, materi, sesi presensi, dan koreksi kehadiran. |
| **Mahasiswa** | Peserta didik yang terdaftar pada kelas. Mengakses ruang kelas, mengunduh materi, dan melakukan check-in presensi. |

## Prasyarat

- Node.js v20+ dan npm
- PostgreSQL 16+ (atau gunakan *embedded PostgreSQL* bawaan repo)
- Git

## Quick Start

```bash
# 1. Backend
cd backend
cp .env.example .env        # Sesuaikan DATABASE_URL
npm install
npx prisma migrate dev
npm run db:seed
npm run dev                 # http://localhost:5000

# 2. Frontend (terminal terpisah)
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

> PowerShell: gunakan `Copy-Item .env.example .env` sebagai pengganti `cp`.

Frontend mem-proxy seluruh permintaan `/api` ke backend di port **5000**, sehingga aplikasi dapat diakses melalui `http://localhost:5173` tanpa konfigurasi CORS tambahan.

## Cara Menjalankan

### 1. Backend (Server API)

**Persiapan:**
```bash
cd backend
cp .env.example .env
npm install
```

Sesuaikan variabel berikut di `backend/.env`:

| Variabel | Default / Contoh | Keterangan |
| --- | --- | --- |
| `PORT` | `5000` | Port server API |
| `NODE_ENV` | `development` | Mode lingkungan |
| `DATABASE_URL` | `postgresql://postgres:password@localhost:5432/rpl_lms?schema=public` | Koneksi database operasional |
| `DATABASE_URL_TEST` | `postgresql://postgres:password@localhost:5432/rpl_review?schema=public` | Database terisolasi untuk pengujian (opsional) |
| `JWT_ACCESS_SECRET` | — | Secret access token, minimal 32 karakter |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Masa berlaku access token |
| `JWT_REFRESH_SECRET` | — | Secret refresh token, minimal 32 karakter |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Masa berlaku refresh token |
| `CORS_ORIGIN` | `http://localhost:3000,http://localhost:5173` | Daftar origin yang diizinkan (dipisah koma) |

**Setup database:**
```bash
npx prisma migrate dev    # Jalankan seluruh migrasi
npm run db:seed           # Seed data akademik realistis (idempoten)
```

> **Data seed**: seeder mengisi 20 dosen, 300 mahasiswa (3 prodi × angkatan 2023–2026),
> 16 mata kuliah, 34 kelas (16 pertemuan per kelas), dan ±1.100 enrollment dengan
> nama asli Indonesia dari dataset
> [fadhilakbar/indonesian-names-dataset](https://huggingface.co/datasets/fadhilakbar/indonesian-names-dataset)
> (CC BY 4.0, lihat `backend/prisma/data/README.md`). Semua akun memakai password `password123`;
> login mahasiswa dengan NIM (mis. `2026100001`), dosen dengan NIDN.

**Menjalankan server:**
```bash
npm run dev               # Development (nodemon, hot reload)
npm start                 # Production
```

Server berjalan di `http://localhost:5000`. Cek kesehatan melalui `GET /health`.

### 2. Frontend (Aplikasi React)

```bash
cd frontend
npm install
npm run dev               # Vite dev server → http://localhost:5173
npm run build             # Build production ke frontend/dist
npm run preview           # Preview hasil build
```

### 3. Menjalankan Keduanya

**Opsi A — dua terminal:**
```bash
# Terminal 1
cd backend && npm run dev

# Terminal 2
cd frontend && npm run dev
```

**Opsi B — satu baris (bash/zsh):**
```bash
(cd backend && npm run dev) & (cd frontend && npm run dev)
```

### 4. Database Alternatif (Embedded PostgreSQL)

Jika tidak ingin memasang PostgreSQL secara manual, repo menyediakan *embedded PostgreSQL* pada port **5433**:

```bash
cd backend
node scripts/run-pg.js
```

Sesuaikan `DATABASE_URL` menjadi `postgresql://postgres:password@localhost:5433/rpl_lms?schema=public`, lalu jalankan migrasi dan seeder.

## Script Berguna

### Backend

| Script | Keterangan |
| --- | --- |
| `npm run dev` | Development server dengan nodemon |
| `npm start` | Menjalankan server production |
| `npm test` | Menjalankan seluruh suite pengujian |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:push` | `prisma db push` (tanpa artefak migrasi) |
| `npm run db:seed` | Seed data awal |
| `npm run db:backfill-meetings` | Membuat 16 pertemuan untuk kelas lama yang belum memilikinya |
| `npm run prune:reset-tokens` | Menghapus token reset kata sandi yang terpakai/kedaluwarsa (>7 hari) |
| `npm run db:studio` | Membuka Prisma Studio |
| `npm run prisma:generate` | Regenerasi Prisma Client |

> **Operasional (R-14):** `npm run prune:reset-tokens` dijalankan berkala
> (cron/automation, mis. harian) di luar request path untuk membersihkan
> `password_reset_tokens` yang sudah terpakai atau kedaluwarsa lebih dari
> 7 hari. Skrip idempoten dan aman dijalankan berulang.

### Frontend

| Script | Keterangan |
| --- | --- |
| `npm run dev` | Vite dev server (hot reload) |
| `npm run build` | Build production |
| `npm run preview` | Preview hasil build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest run (unit + integrasi + kontrak, MSW) |
| `npm run test:watch` | Vitest watch mode |
| `npm run test:e2e` | Playwright end-to-end |

## Pengujian

Backend menggunakan **Node.js native test runner**. Seluruh suite dijalankan secara serial (`--test-concurrency=1`) dan terhubung ke database terisolasi.

```bash
cd backend
npm test
```

### Isolasi Database Pengujian

`tests/setup.js` berjalan sebelum seluruh suite dan **memaksa pengujian memakai database non-operasional `rpl_review`**:

- Jika `DATABASE_URL` menunjuk `rpl_lms`, setup otomatis mengganti nama database menjadi `rpl_review`.
- `DATABASE_URL_TEST` dapat diisi eksplisit untuk memakai database uji lain.
- Guard terakhir menolak proses bila hasil resolusi tetap menunjuk `rpl_lms`.
- `cleanupTestArtifacts()` menyapu sisa kelas uji ber-prefix `TEST-` dan `KAP-`; data seed tidak tersentuh.

Siapkan database uji satu kali sebelum menjalankan pengujian:

```bash
createdb rpl_review
DATABASE_URL="postgresql://postgres:password@localhost:5432/rpl_review?schema=public" npx prisma migrate deploy
DATABASE_URL="postgresql://postgres:password@localhost:5432/rpl_review?schema=public" npm run db:seed
```

Suite yang tersedia mencakup:

- MVP 1: ownership & upload material, audit entity, autentikasi/RBAC, master data, enrollment, audit trail, dan kontrak OpenAPI.
- MVP 2: pertemuan, materi, presensi, auto-close sesi, serta rekapitulasi kehadiran.
- MVP 3: tugas, submission, validasi berkas, penilaian 0–100, dan roster.
- MVP 4: timeline, kuis interaktif, notifikasi internal, keamanan email/token reset.
- MVP 5: eligibility & gatekeeping, manajemen UTS/UAS, pelaksanaan ujian, rekap nilai & progres, ekspor, monitoring Admin & ekspor audit.
- Kontrak: `tests/phase6.test.js` memvalidasi `docs/openapi.yaml` (OpenAPI 1.5.0) terhadap seluruh operasi backend.

### Pengujian Frontend

Frontend diuji dengan **Vitest + Testing Library + MSW** (jaringan di-*mock* sehingga cepat dan deterministik) serta **Playwright** untuk E2E.

```bash
cd frontend
npm run typecheck        # tsc --noEmit
npm run test             # 57 file, 579 test
npm run test:e2e         # Playwright (butuh backend berjalan)
```

Cakupan suite:

- **Unit** — helper murni: format angka/tanggal, meta kuis/ujian/nilai/monitoring, masking diff audit, validasi filter.
- **Integrasi** (RTL + MSW) — render halaman per modul: auth, dasbor, admin (pengguna, mata kuliah, kelas, enrollment, jejak audit, konfigurasi, monitoring), kelas & materi, presensi, tugas, kuis, ujian & gatekeeping, rekap nilai & ekspor, timeline, notifikasi — termasuk state loading/error/empty, RBAC 403, dan paginasi.
- **Kontrak** — skema Zod divalidasi terhadap fixture MSW; payload yang melanggar kontrak gagal tertutup (*fail-closed*, `E_CONTRACT`), tidak pernah dirender sebagai data.
- **E2E (Playwright)** — skenario lintas halaman: auth, admin, materi, presensi (`tests/e2e/`).

## Akun Bawaan Seeder

Password default seluruh akun: **`password123`**

| Role | Username | Email | Keterangan |
| --- | --- | --- | --- |
| Admin | `admin` | `admin@kampus.ac.id` | Administrator E-Learning Kampus |
| Dosen | `198501152010121002` | `budi.santoso@kampus.ac.id` | NIDN sebagai username |
| Dosen | `199003202015042001` | `siti.aminah@kampus.ac.id` | NIDN sebagai username |
| Dosen | `197805102003122001` | `hadi.wijaya@kampus.ac.id` | NIDN sebagai username |
| Mahasiswa | `2024001001` – `2024001010` | `<nim>@mhs.kampus.ac.id` | NIM sebagai username |

> **Catatan login:** identifier dicocokkan **eksak** terhadap `username`, `email`, `nim`, `nidn`, atau `nip` — tanpa normalisasi spasi maupun angka nol di depan. Gunakan NIM persis seperti tercantum (mis. `2024001001`, bukan `0202400101`).

Seeder juga membuat:

- 5 master mata kuliah: `TIF101` Pemrograman Web, `TIF102` Basis Data Relasional, `TIF103` Rekayasa Perangkat Lunak, `TIF104` Jaringan Komputer, `TIF105` Pemrograman Berorientasi Objek.
- 2 kelas contoh: `TI-A` (TIF101) dan `SI-B` (TIF102) untuk tahun akademik `2026/2027` semester `ganjil`.
- 16 pertemuan otomatis pada setiap kelas.

Seeder **tidak** membuat enrollment. Mahasiswa harus didaftarkan ke kelas oleh Admin melalui modul Direct Enrollment.

## API Endpoints

Seluruh endpoint menggunakan path flat `/api/...` (bukan `/api/v1/...`). Format respons konsisten melalui helper `apiResponse`.

### Umum

| Method | Endpoint | Deskripsi | Akses |
| --- | --- | --- | --- |
| `GET` | `/health` | Status server | Publik |
| `GET` | `/api` | Informasi API & daftar endpoint | Publik |

### Autentikasi

| Method | Endpoint | Deskripsi | Akses |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | Login multi-kredensial & pembuatan sesi | Publik |
| `POST` | `/api/auth/refresh` | Perpanjang access token | Publik |
| `POST` | `/api/auth/logout` | Cabut refresh token | Terotentikasi (opsional) |
| `POST` | `/api/auth/forgot-password` | Pengajuan reset kata sandi | Publik |
| `PUT` | `/api/auth/change-password` | Ganti kata sandi dengan verifikasi sandi lama | Terotentikasi |

### Profil

| Method | Endpoint | Deskripsi | Akses |
| --- | --- | --- | --- |
| `GET` | `/api/profile` | Ambil data profil sendiri | Terotentikasi |
| `PUT` | `/api/profile` | Perbarui kontak & bio | Terotentikasi |
| `POST` | `/api/profile/avatar` | Unggah/ganti foto profil (JPG/PNG, maks 2MB) | Terotentikasi |
| `GET` | `/api/profile/avatar` | Stream foto profil privat | Terotentikasi |
| `PUT` | `/api/profile/password` | Ganti password mandiri | Terotentikasi |

### Dasbor

| Method | Endpoint | Deskripsi | Akses |
| --- | --- | --- | --- |
| `GET` | `/api/dashboard` | Data dasbor kontekstual sesuai role | Terotentikasi |

### Kelas, Pertemuan & Materi

| Method | Endpoint | Deskripsi | Akses |
| --- | --- | --- | --- |
| `GET` | `/api/classes` | Daftar kelas milik mahasiswa/dosen | Mahasiswa, Dosen |
| `GET` | `/api/classes/:id` | Detail kelas | Mahasiswa, Dosen |
| `GET` | `/api/classes/:classId/meetings` | 16 pertemuan + status materi & presensi | Mahasiswa (enrolled), Dosen (pengampu), Admin |
| `GET` | `/api/classes/:classId/attendance-recap` | Rekap kehadiran & persentase mahasiswa | Mahasiswa (enrolled), Dosen (pengampu), Admin |
| `GET` | `/api/meetings/:id` | Detail pertemuan | Mahasiswa (enrolled), Dosen (pengampu), Admin |
| `PUT` | `/api/meetings/:id` | Ubah topik, deskripsi, atau status publikasi | Dosen (pengampu), Admin |
| `POST` | `/api/meetings/:meetingId/materials` | Unggah materi (multipart form-data) | Dosen (pengampu), Admin |
| `PUT` | `/api/materials/:id` | Ubah metadata materi | Dosen (pengampu), Admin |
| `DELETE` | `/api/materials/:id` | Hapus materi | Dosen (pengampu), Admin |
| `GET` | `/api/materials/:id/download` | Unduh materi terproteksi | Mahasiswa (enrolled), Dosen, Admin |

### Presensi Digital

| Method | Endpoint | Deskripsi | Akses |
| --- | --- | --- | --- |
| `POST` | `/api/meetings/:meetingId/attendance/open` | Buka sesi presensi (status `OPEN`, catat `opened_at`) | Dosen (pengampu), Admin |
| `POST` | `/api/meetings/:meetingId/attendance/close` | Tutup sesi presensi (status `CLOSED`, catat `closed_at`) | Dosen (pengampu), Admin |
| `POST` | `/api/attendance/:sessionId/check-in` | Check-in mandiri mahasiswa saat sesi `OPEN` | Mahasiswa (enrolled) |
| `GET` | `/api/attendance/:sessionId/records` | Daftar rekaman kehadiran sesi | Dosen (pengampu), Admin |
| `PUT` | `/api/attendance/records/:id` | Koreksi status kehadiran (`HADIR`/`SAKIT`/`IZIN`/`ALPA`) | Dosen (pengampu), Admin |

Sesi presensi memiliki `tolerance_minutes` (default 15 menit). Sesi yang melewati batas toleransi ditutup otomatis, dan mahasiswa yang belum check-in dicatat `ALPA` dengan penanda `is_auto_generated`.

### Tugas & Submission (MVP 3)

| Method | Endpoint | Deskripsi | Akses |
| --- | --- | --- | --- |
| `POST` | `/api/meetings/:meetingId/assignments` | Terbitkan tugas (multipart: instruksi, file soal, bobot, deadline) | Dosen (pengampu), Admin |
| `GET` | `/api/classes/:classId/assignments` | Daftar tugas kelas | Mahasiswa (enrolled), Dosen, Admin |
| `GET` | `/api/assignments/:id` | Detail tugas | Mahasiswa (enrolled), Dosen, Admin |
| `PUT` | `/api/assignments/:id` | Ubah tugas | Dosen (pengampu), Admin |
| `DELETE` | `/api/assignments/:id` | Hapus tugas | Dosen (pengampu), Admin |
| `GET` | `/api/assignments/:id/download` | Unduh berkas soal terproteksi | Mahasiswa (enrolled), Dosen, Admin |
| `POST` | `/api/assignments/:assignmentId/submissions` | Unggah/resubmission jawaban | Mahasiswa (enrolled) |
| `GET` | `/api/assignments/:assignmentId/submission` | Submission milik mahasiswa | Mahasiswa (enrolled) |
| `GET` | `/api/assignments/:assignmentId/submissions` | Roster submission kelas | Dosen (pengampu), Admin |
| `GET` | `/api/submissions/:id/download` | Unduh berkas jawaban terproteksi | Mahasiswa (pemilik), Dosen, Admin |
| `PUT` | `/api/submissions/:id/grade` | Nilai tugas (skor 0–100 + feedback) | Dosen (pengampu), Admin |

### Timeline & Notifikasi (MVP 4)

| Method | Endpoint | Deskripsi | Akses |
| --- | --- | --- | --- |
| `GET` | `/api/timeline` | Timeline kronologis (`types`, `class_id`, rentang waktu) | Mahasiswa, Dosen |
| `GET` | `/api/notifications` | Daftar notifikasi pengguna (filter tipe, paginasi) | Terotentikasi |
| `GET` | `/api/notifications/unread-count` | Jumlah notifikasi belum dibaca | Terotentikasi |
| `PATCH` | `/api/notifications/:id/read` | Tandai satu notifikasi dibaca | Terotentikasi |
| `PATCH` | `/api/notifications/read-all` | Tandai seluruh notifikasi dibaca | Terotentikasi |

### Kuis Interaktif (MVP 4)

| Method | Endpoint | Deskripsi | Akses |
| --- | --- | --- | --- |
| `POST` | `/api/meetings/:meetingId/quizzes` | Buat kuis pada pertemuan reguler | Dosen (pengampu), Admin |
| `GET` | `/api/classes/:classId/quizzes` | Daftar kuis kelas (mahasiswa hanya yang terbit) | Mahasiswa, Dosen, Admin |
| `GET` | `/api/quizzes/:id` | Detail kuis (kunci jawaban tidak dikirim ke mahasiswa) | Mahasiswa, Dosen, Admin |
| `PUT` | `/api/quizzes/:id` | Ubah metadata kuis | Dosen (pengampu), Admin |
| `DELETE` | `/api/quizzes/:id` | Hapus kuis | Dosen (pengampu), Admin |
| `PATCH` | `/api/quizzes/:id/publish` | Publikasi/nonaktifkan kuis | Dosen (pengampu), Admin |
| `POST` | `/api/quizzes/:id/questions` | Tambah butir soal (PG/esai) | Dosen (pengampu), Admin |
| `PUT` | `/api/quizzes/:id/questions/:questionId` | Ubah butir soal | Dosen (pengampu), Admin |
| `DELETE` | `/api/quizzes/:id/questions/:questionId` | Hapus butir soal | Dosen (pengampu), Admin |
| `POST` | `/api/quizzes/:id/attempts` | Mulai percobaan kuis | Mahasiswa (enrolled) |
| `GET` | `/api/quizzes/:id/attempts` | Roster hasil kuis seluruh mahasiswa ter-enrolled | Dosen (pengampu), Admin |
| `GET` | `/api/quizzes/:id/attempts/export` | Ekspor roster kuis (CSV) | Dosen (pengampu), Admin |
| `GET` | `/api/quiz-attempts/:attemptId` | Detail percobaan & jawaban | Mahasiswa (pemilik), Dosen, Admin |
| `PUT` | `/api/quiz-attempts/:attemptId/answers` | Simpan jawaban parsial | Mahasiswa (pemilik) |
| `POST` | `/api/quiz-attempts/:attemptId/submit` | Kumpulkan percobaan (PG dinilai otomatis) | Mahasiswa (pemilik) |
| `PUT` | `/api/quiz-attempts/:attemptId/grade` | Nilai soal esai (poin + feedback) | Dosen (pengampu), Admin |

### UTS/UAS, Gatekeeping & Rekap Nilai (MVP 5)

| Method | Endpoint | Deskripsi | Akses |
| --- | --- | --- | --- |
| `GET` | `/api/classes/:classId/exams` | Daftar UTS/UAS kelas (+ eligibility ringkas) | Mahasiswa (enrolled), Dosen, Admin |
| `POST` | `/api/meetings/:meetingId/exams` | Buat ujian pada P-8 (UTS) / P-16 (UAS) | Dosen (pengampu), Admin |
| `GET` | `/api/exams/:id` | Detail ujian (kunci jawaban tidak dikirim ke mahasiswa) | Mahasiswa, Dosen, Admin |
| `PUT` | `/api/exams/:id` | Ubah metadata/jendela waktu/durasi ujian | Dosen (pengampu), Admin |
| `DELETE` | `/api/exams/:id` | Hapus ujian (hanya bila belum ada attempt) | Dosen (pengampu), Admin |
| `PATCH` | `/api/exams/:id/publish` | Publikasi/nonaktifkan ujian + notifikasi | Dosen (pengampu), Admin |
| `POST` | `/api/exams/:id/questions` | Tambah butir soal ujian (PG/esai) | Dosen (pengampu), Admin |
| `PUT` | `/api/exams/:id/questions/:questionId` | Ubah butir soal ujian | Dosen (pengampu), Admin |
| `DELETE` | `/api/exams/:id/questions/:questionId` | Hapus butir soal ujian | Dosen (pengampu), Admin |
| `GET` | `/api/classes/:classId/exams/:examId/eligibility` | Eligibility kehadiran untuk ujian | Mahasiswa (own), Dosen, Admin |
| `POST` | `/api/exams/:id/attempts` | Mulai/lanjutkan attempt; `403` bila tidak eligible | Mahasiswa (enrolled) |
| `GET` | `/api/exams/:id/attempts` | Roster/monitoring peserta (`NOT_STARTED`) + sisa waktu | Dosen (pengampu), Admin |
| `GET` | `/api/exams/:id/attempts/export` | Ekspor roster ujian (CSV) | Dosen (pengampu), Admin |
| `GET` | `/api/exam-attempts/:attemptId` | Detail attempt ujian & jawaban | Mahasiswa (pemilik), Dosen, Admin |
| `PUT` | `/api/exam-attempts/:attemptId/answers` | Simpan jawaban parsial (autosave) | Mahasiswa (pemilik) |
| `POST` | `/api/exam-attempts/:attemptId/submit` | Kumpulkan attempt ujian | Mahasiswa (pemilik) |
| `PUT` | `/api/exam-attempts/:attemptId/grade` | Nilai soal esai ujian | Dosen (pengampu), Admin |
| `GET` | `/api/classes/:classId/grade-recap` | Rekap komponen nilai + nilai akhir + eligibility | Mahasiswa (own), Dosen, Admin |
| `GET` | `/api/classes/:classId/grade-recap/export` | Unduh rekap nilai (`csv`; `xlsx` → `400`) | Dosen (pengampu), Admin |
| `GET` | `/api/classes/:classId/progress` | Progres aktivitas pembelajaran per mahasiswa | Mahasiswa (own), Dosen, Admin |
| `GET` | `/api/admin/monitoring` | Agregat monitoring lintas kelas + at-risk + feed audit | Admin |
| `GET` | `/api/admin/audit-logs/export` | Ekspor audit trail (`csv`) dengan filter list | Admin |

> **Catatan gatekeeping:** eligibility dihitung di server dan diperiksa ulang setiap start/lanjutkan attempt. Bila data presensi tidak tersedia, sistem *fail-closed* (tidak eligible). Ambang dibaca dari `attendance.threshold_percentage` pada `system_configs` (default 70).

### Admin — Pengguna

| Method | Endpoint | Deskripsi |
| --- | --- | --- |
| `GET` | `/api/admin/users` | Daftar akun (filter role, status, pencarian) |
| `POST` | `/api/admin/users` | Buat akun baru (`nim`/`prodi`/`angkatan` atau `nidn`/`nip` sesuai role) |
| `GET` | `/api/admin/users/:id` | Detail akun |
| `PUT` | `/api/admin/users/:id` | Ubah data akun |
| `PATCH` | `/api/admin/users/:id/status` | Ubah status akun |
| `PUT` | `/api/admin/users/:id/reset-password` | Reset kata sandi pengguna |

### Admin — Mata Kuliah, Kelas & Enrollment

| Method | Endpoint | Deskripsi |
| --- | --- | --- |
| `GET` | `/api/admin/courses` | Daftar mata kuliah (pencarian, filter status, paginasi) |
| `POST` | `/api/admin/courses` | Tambah mata kuliah |
| `GET` | `/api/admin/courses/:id` | Detail mata kuliah |
| `PUT` | `/api/admin/courses/:id` | Perbarui mata kuliah |
| `DELETE` | `/api/admin/courses/:id` | Nonaktifkan mata kuliah |
| `GET` | `/api/admin/classes` | Daftar kelas (filter semester, tahun akademik, mata kuliah) |
| `POST` | `/api/admin/classes` | Buka kelas |
| `GET` | `/api/admin/classes/:id` | Detail kelas |
| `PUT` | `/api/admin/classes/:id` | Perbarui kelas (validasi kapasitas) |
| `DELETE` | `/api/admin/classes/:id` | Hapus kelas tanpa enrollment |
| `GET` | `/api/admin/classes/:classId/enrollments` | Daftar mahasiswa terdaftar |
| `GET` | `/api/admin/classes/:classId/available-students` | Mahasiswa yang belum terdaftar |
| `POST` | `/api/admin/enrollments` | Daftarkan mahasiswa (individu/batch) |
| `DELETE` | `/api/admin/enrollments/:id` | Cabut kepesertaan |

### Admin — Konfigurasi

| Method | Endpoint | Deskripsi |
| --- | --- | --- |
| `GET` | `/api/admin/config` | Baca konfigurasi global (validasi file & ambang kehadiran ujian) |
| `PUT` | `/api/admin/config` | Ubah konfigurasi (dicatat pada audit trail) |

### Admin — Jejak Audit

| Method | Endpoint | Deskripsi |
| --- | --- | --- |
| `GET` | `/api/admin/audit-logs` | Riwayat audit dengan filter & paginasi |
| `GET` | `/api/admin/audit-logs/:id` | Detail log (`old_values` vs `new_values`) |
| `GET` | `/api/audit-logs` | Alias flat endpoint audit |

Dokumentasi OpenAPI lengkap: [`backend/docs/openapi.yaml`](backend/docs/openapi.yaml).

## Skema Database

`schema.prisma` mencakup **24 model** dan **10 enum** (MVP 1–5):

| Model | Keterangan |
| --- | --- |
| `User` | Akun login: `username`, `email`, `password_hash`, `role`, `status`, `last_login_at` |
| `Profile` | Data personal: `full_name`, `phone`, `bio`, `avatar_file_id` |
| `Mahasiswa` | `nim` (unik), `prodi`, `angkatan` — relasi 1:1 ke `User` |
| `Dosen` | `nidn`/`nip` (unik), `gelar_depan`, `gelar_belakang` — relasi 1:1 ke `User` |
| `RefreshToken` | Token refresh di-hash (SHA-256) dan disimpan di database |
| `PasswordResetToken` | Token reset kata sandi (hash + kedaluwarsa), dibersihkan oleh skrip housekeeping |
| `Course` | Master mata kuliah: `code` (unik), `name`, `credits`, `is_active` |
| `Class` | Pembukaan kelas: `course`, `lecturer`, `academic_year`, `semester`, `capacity` |
| `Enrollment` | Kepesertaan mahasiswa, unik per `(class_id, student_id)` |
| `Meeting` | 16 pertemuan per kelas; `meeting_number`, `is_exam`, `exam_type`, `scheduled_at`, `is_published` |
| `Material` | Materi per pertemuan; metadata `File` + judul/deskripsi |
| `AttendanceSession` | Sesi presensi per pertemuan (1:1); `status` `OPEN`/`CLOSED`, `tolerance_minutes` |
| `AttendanceRecord` | Kehadiran mahasiswa per sesi; `HADIR`/`SAKIT`/`IZIN`/`ALPA`, `is_auto_generated` |
| `Assignment` | Tugas pada pertemuan; `weight_percentage`, `due_date`, `allow_late`, `is_published` |
| `Submission` | Jawaban mahasiswa; `file`, `submitted_at`, `is_late`, `score` (0–100), `feedback` |
| `File` | Metadata berkas privat: nama, path, mime, ukuran, pengunggah |
| `SystemConfig` | Konfigurasi global key-value (validasi file & ambang kehadiran) |
| `AuditLog` | Jejak audit: action, entity, old/new values, IP address |
| `Quiz` | Kuis/UTS/UAS terikat pertemuan; `assessment_type` (`QUIZ`/`UTS`/`UAS`), `duration_minutes`, `open_at`, `close_at`, `is_published` |
| `QuizQuestion` | Butir soal PG/esai; `points`, `answer_key`, `order_index` |
| `QuizOption` | Opsi pilihan ganda; `is_correct` hanya dipakai server |
| `QuizAttempt` | Percobaan mahasiswa; satu per `(quiz_id, student_id)`, `deadline_at`, `score`, `status` |
| `QuizAnswer` | Jawaban per soal; `points_awarded` untuk PG otomatis dan esai manual |
| `Notification` | Notifikasi internal per pengguna; `type`, `dedupe_key`, `is_read`, `link` |

Enum: `UserRole`, `UserStatus`, `Semester`, `ExamType`, `AttendanceStatus`, `PresenceStatus`, `QuizQuestionType`, `QuizAttemptStatus`, `NotificationType`, `AssessmentType`.

### Migrasi

1. `20261012000000_init_spada_mvp1` — fondasi MVP 1.
2. `20261113125204_add_elearning_mvp2_meetings_attendance` — pertemuan, materi, presensi.
3. `20261116193012_add_is_auto_generated_attendance_record` — penanda kehadiran otomatis.
4. `20261127163147_add_elearning_mvp3_assignments_submissions` — tugas, submission, penilaian.
5. `20261128133547_add_password_reset_tokens` — token reset kata sandi.
6. `20261128133909_add_system_configs` — konfigurasi global (validasi file & ambang kehadiran).
7. `20261128134556_add_elearning_mvp4_quizzes_notifications` — kuis interaktif & notifikasi internal.
8. `20261129035655_add_elearning_mvp5_exam_assessment_type` — `AssessmentType` (`QUIZ`/`UTS`/`UAS`) pada `Quiz` + `NotificationType.EXAM_PUBLISHED` (aditif, baris lama otomatis `QUIZ`).

> Migrasi MVP 5 bersifat aditif dan tanpa tabel baru: rekap nilai, progres, dan monitoring dihitung dari tabel yang ada. Terapkan ke `rpl_lms` (operasional) dan `rpl_review` (uji) dengan `npx prisma migrate deploy`.

## Status Implementasi

### Backend

- ✅ **MVP 1** — Autentikasi, RBAC, profil, manajemen pengguna, mata kuliah, kelas, direct enrollment, dasbor, audit trail, keamanan HTTP, dokumentasi OpenAPI.
- ✅ **MVP 2** — 16 pertemuan terstruktur, distribusi materi terproteksi, sesi presensi, check-in mandiri, koreksi kehadiran, rekap persentase, auto-close sesi.
- ✅ **MVP 3** — Tugas, validasi berkas submission, penilaian skor 0–100 & feedback, audit perubahan nilai.
- ✅ **MVP 4** — Central Timeline, kuis interaktif (PG/esai, timer server, roster & CSV), notifikasi internal dengan deep-link, keamanan email/token reset.
- ✅ **MVP 5** — UTS/UAS di atas mesin kuis, *gatekeeping* kehadiran *fail-closed*, rekap nilai & progres, ekspor CSV, monitoring Admin, dan ekspor audit lanjutan (OpenAPI 1.5.0).

### Frontend

- ✅ **MVP 1** — Login terintegrasi `POST /auth/login` (React Hook Form + Zod), sesi & silent refresh via `AuthProvider`, guard `RequireAuth`/`RequireRole`, dasbor kontekstual 3 peran dari `GET /dashboard`, profil (kontak, avatar, kata sandi), modul admin (pengguna, mata kuliah, kelas, direct enrollment), routing path-based React Router 6.
- ✅ **MVP 2** — Daftar & detail kelas, 16 pertemuan, detail pertemuan, materi (unggah/unduh terproteksi), presensi digital (buka/tutup/check-in/koreksi), rekap & status kehadiran.
- ✅ **MVP 3** — Tugas (daftar, detail, form dosen), submission & unduh berkas, roster penilaian dosen.
- ✅ **MVP 4** — Central Timeline dengan deep-link, kuis interaktif end-to-end (editor, bank soal, pengerjaan ber-timer server, roster & penilaian esai, ekspor CSV), notifikasi internal (filter, read-all, deep-link).
- ✅ **MVP 5** — Ujian UTS/UAS & gatekeeping *fail-closed* (eligibility, attempt, monitoring, penilaian), rekap nilai & kehadiran + ekspor CSV, monitoring aktivitas Admin, ambang kehadiran dinamis, jejak audit (filter, diff masking, ekspor).
- ✅ **Hardening** — Audit state UI/responsif/aksesibilitas/keamanan seluruh halaman MVP 5: tabel → kartu pada layar sempit (`useCompactView`), `aria-live` status dinamis, detail kelayakan teraksesibel screen reader, gating query per peran; validasi kontrak Zod *fail-closed* di seluruh endpoint.
- 🟡 Halaman *legacy* MVP 2 (`/kelas-saya`, `/ruang-kelas`, `/rekap-kehadiran`, `/kelola-kelas`, `/daftar-hadir-koreksi`, `/pemeriksaan-tugas`, dll.) masih memakai *fixture* lokal; fungsinya telah digantikan halaman path-based terintegrasi dan menunggu penghapusan.
- ✅ Pengujian frontend: Vitest + RTL + MSW (57 file, 579 test) dan E2E Playwright; `npm run typecheck` dan `npm run build` hijau.

## Roadmap

| Tahap | Fokus |
| --- | --- |
| **MVP 1** | Fondasi & Akun — ✅ selesai (backend + frontend) |
| **MVP 2** | Ruang Kelas & Materi, Presensi Digital — ✅ selesai (backend + frontend) |
| **MVP 3** | Tugas, Validasi File, Submission, Penilaian 0–100 — ✅ selesai (backend + frontend) |
| **MVP 4** | Central Timeline, Kuis, Notifikasi — ✅ selesai (backend + frontend) |
| **MVP 5** | UTS/UAS, Gatekeeping Presensi ≥70%, Rekap Nilai, Monitoring, Audit Lanjutan — ✅ selesai (backend + frontend, termasuk hardening & sinkronisasi RTM) |
| **Lanjutan** | Penghapusan halaman legacy MVP 2 ber-fixture, ekspor XLSX rekap nilai (menunggu `exceljs` backend), eksekusi QA manual sesuai `TEST_PLAN.md` |

## Dokumen Referensi

- [`SRS.md`](SRS.md) — Software Requirements Specification (*single source of truth*)
- [`PRD.md`](PRD.md) — Product Requirements Document
- [`RTM.md`](RTM.md) — Requirements Traceability Matrix (FR/BR/NFR → test case → status)
- [`TEST_PLAN.md`](TEST_PLAN.md) — Strategi & rencana pengujian
- [`TEST_CASES.md`](TEST_CASES.md) — Detail skenario & kasus uji
- [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md) — Design system dan token
- [`DESIGN_INSTRUCTIONS_MVP1_UIUX.md`](DESIGN_INSTRUCTIONS_MVP1_UIUX.md) — Instruksi desain UI/UX MVP 1
- [`DESIGN_INSTRUCTIONS_MVP2_UIUX.md`](DESIGN_INSTRUCTIONS_MVP2_UIUX.md) — Instruksi desain UI/UX MVP 2
- [`IMPLEMENTATION_PLAN_MVP1_BACKEND.md`](IMPLEMENTATION_PLAN_MVP1_BACKEND.md) s.d. [`IMPLEMENTATION_PLAN_MVP5_BACKEND.md`](IMPLEMENTATION_PLAN_MVP5_BACKEND.md) — Rencana implementasi backend per MVP
- [`IMPLEMENTATION_PLAN_MVP1_FRONTEND.md`](IMPLEMENTATION_PLAN_MVP1_FRONTEND.md) s.d. [`IMPLEMENTATION_PLAN_MVP5_FRONTEND.md`](IMPLEMENTATION_PLAN_MVP5_FRONTEND.md) — Rencana & status frontend per MVP (MVP 5: Fase 1–6 ✅)
- [`QA_TESTING_GUIDE.md`](QA_TESTING_GUIDE.md) — Panduan pengujian QA
- [`COLLABORATION_GUIDE.md`](COLLABORATION_GUIDE.md) — Panduan kolaborasi tim
- [`backend/README.md`](backend/README.md) — Dokumentasi teknis backend
- [`backend/docs/openapi.yaml`](backend/docs/openapi.yaml) — Spesifikasi OpenAPI 3.0 (v1.5.0)

## Tim

**Team Membangun Negeri** — Rekayasa Perangkat Lunak, Universitas
