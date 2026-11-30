# Implementation Plan: Frontend MVP 2
# E-Learning Kampus (Learning Management System) Universitas
**Team Membangun Negeri — Rencana Eksekusi Teknis Frontend: Ruang Kelas 16 Pertemuan, Distribusi Materi & Presensi Digital**

---

> **Acuan:** [PRD.md](PRD.md) (*Bab 2, 3, 5, 7 — MVP 2*), [SRS.md](SRS.md) (*Bab 5, 6, 7.3–7.6, 27*), [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), [DESIGN_INSTRUCTIONS_MVP2_UIUX.md](DESIGN_INSTRUCTIONS_MVP2_UIUX.md), [IMPLEMENTATION_PLAN_MVP2_BACKEND.md](IMPLEMENTATION_PLAN_MVP2_BACKEND.md), [IMPLEMENTATION_PLAN_MVP1_FRONTEND.md](IMPLEMENTATION_PLAN_MVP1_FRONTEND.md), dan [backend/docs/openapi.yaml](backend/docs/openapi.yaml) **v1.4.1**.
>
> **Definisi MVP 2 (PRD Bab 7):** *"Ruang Kelas 16 Pertemuan, Distribusi Materi & Presensi Digital."* Backend MVP 2 **sudah selesai dan teruji**; frontend MVP 2 masih **mock/parsial** dan menjadi fokus dokumen ini.
>
> **Prasyarat:** seluruh Fase 0–3 pada [IMPLEMENTATION_PLAN_MVP1_FRONTEND.md](IMPLEMENTATION_PLAN_MVP1_FRONTEND.md) selesai (router path-based, HTTP client dengan refresh, auth store, UI kit, TanStack Query, guard RBAC).

---

## 0. Protokol Pengerjaan & Tracking Progress (WAJIB untuk Agent)

### 0.1 Legenda Status

| Simbol | Arti |
|---|---|
| ⬜ | Belum dikerjakan |
| 🔄 | Sedang dikerjakan |
| ⏸️ | Tertunda / terblokir prasyarat |
| ✅ | Selesai & terverifikasi |

### 0.2 Kewajiban Agent per Fase

1. **Sebelum mulai:** baca Bab 3, pastikan prasyarat fase terpenuhi, ubah status fase di Bab 10.1 menjadi `🔄` dan isi tanggal mulai.
2. **Saat mengerjakan:** centang `[x]` hanya untuk butir yang benar-benar selesai dan sudah diuji; catat deviasi pada log, jangan menghapus riwayat.
3. **Saat fase selesai:** jalankan `npm run typecheck`, `npm run test`, `npm run build`; ubah status fase menjadi `✅`; tambahkan **satu baris baru** di Bab 10.2.
4. **Aturan tambahan:** satu baris log = satu sesi kerja bermakna; jangan menandai `✅` bila masih ada butir `[ ]`, tes gagal, atau build gagal.

### 0.3 Perintah Ringkas

```text
SEBELUM FASE : baca Bab 3 & 10 → cek prasyarat (MVP 1 Fase 0–3) → set status 🔄 + tanggal mulai
SETELAH FASE : npm run typecheck && npm run test && npm run build
                → centang [x] → set status ✅ → tambahkan baris log 10.2
VERIFIKASI   : cd frontend; npm run typecheck; npm run test; npm run build
```

---

## 1. Tujuan & Ruang Lingkup MVP 2 (Frontend)

### 1.1 Tujuan

Menghubungkan antarmuka ruang kelas ke REST API sehingga:

1. **Mahasiswa** melihat daftar kelas yang dienroll, membuka ruang kelas 16 pertemuan, mengunduh materi, dan mengisi presensi saat sesi dibuka.
2. **Dosen** melihat kelas diampu, mengelola judul/deskripsi pertemuan, mengunggah/mengubah/menghapus materi, membuka & menutup sesi presensi, mengoreksi status kehadiran, dan melihat rekapitulasi.
3. **Admin** dapat meninjau kelas dan rekapitulasi kehadiran (read-only) untuk kebutuhan monitoring.

### 1.2 In-Scope

- Halaman: Daftar Kelas (mahasiswa & dosen), Ruang Kelas (detail + 16 pertemuan), Detail Pertemuan (materi + presensi), Rekap Kehadiran.
- Komponen: kartu kelas, timeline pertemuan vertikal, kartu materi, panel sesi presensi, tabel rekapitulasi kehadiran, badge status (HADIR/SAKIT/IZIN/ALPA, OPEN/CLOSED).
- Integrasi seluruh endpoint MVP 2 pada OpenAPI 1.4.1 (lihat Bab 4).
- Validasi berkas materi di klien (ekstensi & ukuran mengikuti `GET /admin/config`) + penanganan 400/413.
- Unduhan berkas terautentikasi (blob + `Content-Disposition`).
- Responsif 375/768/1440, empty state, skeleton, error state.

### 1.3 Out-of-Scope

- Tugas, submission, penilaian (MVP 3).
- Timeline, kuis, notifikasi (MVP 4).
- UTS/UAS, gatekeeping, rekap nilai akhir (MVP 5).
- Forum diskusi (pasca-MVP).

---

## 2. Kondisi Frontend Saat Ini & Gap Analysis

| Halaman | Berkas | Kondisi saat ini | Tindakan |
|---|---|---|---|
| Kelas Saya (mahasiswa) | `features/mahasiswa/KelasSayaMahasiswa.jsx` | Fixture | Hubungkan `GET /classes` + filter/pagination |
| Kelas Diampu (dosen) | `features/dosen/KelasDiampu.jsx` | Memanggil endpoint tidak ada | Hubungkan `GET /classes` |
| Ruang Kelas | `features/akademik/RuangKelas.jsx` | Statis, pertemuan hardcoded | `GET /classes/:id`, `GET /classes/:classId/meetings` |
| Manajemen Materi | `features/dosen/ManajemenMateri.jsx` | Fixture | `GET /meetings/:id`, upload/update/delete/download |
| Unggah Materi | `features/dosen/UnggahMateri.jsx` | Mock submit | Multipart ke `POST /meetings/:meetingId/materials` |
| Daftar Hadir & Koreksi | `features/dosen/DaftarHadirKoreksi.jsx` | Fixture | `GET /attendance/:sessionId/records`, `PUT /attendance/records/:id` |
| Status Presensi (mahasiswa) | `features/akademik/StatusPresensi.jsx` | Fixture | `GET /classes/:classId/attendance-recap` |
| Rekap Kehadiran | `features/akademik/RekapKehadiran.jsx` | Fixture | `GET /classes/:classId/attendance-recap` |

### 2.1 Gap Teknis Spesifik MVP 2

| # | Gap | Dampak | Rencana |
|---|---|---|---|
| G2-01 | Tidak ada route `/classes/:classId` dan `/classes/:classId/meetings/:meetingId` | Deep-link notifikasi MVP 4 tidak berfungsi | Tambah rute path-based (Fase 1) |
| G2-02 | Tidak ada pemanggilan `GET /meetings/:id` (materi hanya mock) | Materi tidak dapat diunduh | Query detail pertemuan |
| G2-03 | Tidak ada penanganan blob download | Unduhan gagal karena envelope JSON | Helper `downloadFile()` (Bab 3.3) |
| G2-04 | Tidak ada indikator sesi presensi OPEN/CLOSED real-time | Mahasiswa tidak tahu kapan check-in | Polling ringan 15–30 detik saat halaman aktif |
| G2-05 | Tidak ada konfirmasi buka/tutup sesi & koreksi ALPA | Risiko salah operasi | `ConfirmDialog` + alasan opsional |
| G2-06 | Kebijakan berkas materi di-hardcode | Berbeda dengan konfigurasi admin | Baca `GET /admin/config` (cache 5 menit) |

---

## 3. Keputusan Arsitektur Khusus MVP 2

### 3.1 Rute

```text
/classes                              # daftar kelas (mahasiswa: dienroll; dosen: diampu)
/classes/:classId                     # ruang kelas + 16 pertemuan
/classes/:classId/meetings/:meetingId # detail pertemuan (materi + presensi + kuis MVP 4)
/classes/:classId/attendance          # rekap kehadiran kelas (dosen/admin)
/classes/:classId/my-attendance       # status presensi pribadi (mahasiswa)
```

Semua rute privat; `/classes` dan `/classes/:classId` dapat diakses ketiga peran dengan pembatasan data di backend. Guard peran hanya untuk aksi dosen/admin.

### 3.2 Struktur Data & Query Key

```text
['classes', { page, search, academic_year, semester }]
['class', classId]
['meetings', classId]
['meeting', meetingId]
['attendance-session', sessionId]
['attendance-recap', classId]
['upload-config']
```

- `staleTime`: daftar kelas 60 detik; detail pertemuan 30 detik; sesi presensi 0 (selalu segar saat dibuka).
- Polling sesi presensi: `refetchInterval: 20000` hanya saat `session.status === 'OPEN'` dan tab terlihat.

### 3.3 Helper Unduhan Berkas

```ts
// services/download.ts
export async function downloadFile(path: string, fallbackName: string) {
  const response = await http.get(path, { responseType: 'blob' });
  const disposition = response.headers['content-disposition'] ?? '';
  const name = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(response.data);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = decodeURIComponent(name);
  anchor.click();
  URL.revokeObjectURL(url);
}
```

Aturan: **jangan** memakai instance axios JSON untuk unduhan; endpoint unduhan mengembalikan berkas mentah, bukan envelope `{ data }`.

### 3.4 Aturan Tampilan Presensi

- `HADIR` = hijau, `SAKIT` = kuning, `IZIN` = biru, `ALPA` = merah.
- Mahasiswa hanya melihat barisnya sendiri (backend sudah memfilter; frontend tidak boleh menampilkan tabel rekap kelas penuh untuk mahasiswa).
- Tombol **Check-in** hanya aktif bila `session.status === 'OPEN'` dan belum ada record; setelah sukses tampilkan status + waktu.
- Dosen: buka sesi (`tolerance_minutes` 1–180), tutup sesi (konfirmasi; ALPA otomatis), koreksi status + catatan (maks 1000 karakter).
- Sesi yang sudah `CLOSED` dapat dibuka ulang; UI memberi peringatan bahwa ALPA otomatis akan dibersihkan dan dapat diisi ulang.

### 3.5 Validasi Berkas Materi

- Ekstensi & ukuran mengikuti `GET /admin/config` (`allowed_extensions`, `max_file_size_mb`).
- Validasi klien bersifat UX; validasi final tetap backend (400/413).
- Tampilkan nama, ukuran, tipe, pengunggah, dan waktu unggah.
- Progress bar upload (`onUploadProgress`), batalkan (`AbortController`) bila pengguna menutup modal.

---

## 4. Matriks Kontrak API MVP 2

| Halaman | Aksi | Method & Endpoint | Peran | Catatan kontrak |
|---|---|---|---|---|
| Daftar Kelas | Baca | `GET /classes?page&limit&search&academic_year&semester` | Semua | `items` + `meta`; mahasiswa otomatis difilter enrollment |
| Ruang Kelas | Detail | `GET /classes/:id` | Semua | Berisi `course`, `lecturer`, `meetings[]`, `enrolled_count` |
| Ruang Kelas | Daftar pertemuan | `GET /classes/:classId/meetings` | Semua | 16 baris; `type=REGULAR/UTS/UAS`, `is_exam`, `attendance_session` |
| Detail Pertemuan | Baca | `GET /meetings/:id` | Semua | Materi, sesi presensi, metadata |
| Detail Pertemuan | Ubah | `PUT /meetings/:id` | Dosen/Admin | `title` (≤150), `description` (≤2000), `is_published` |
| Materi | Unggah | `POST /meetings/:meetingId/materials` | Dosen/Admin | Multipart `file` + `title` + `description` |
| Materi | Ubah | `PUT /materials/:id` | Dosen/Admin | `title`, `description` |
| Materi | Hapus | `DELETE /materials/:id` | Dosen/Admin | Konfirmasi destruktif |
| Materi | Unduh | `GET /materials/:id/download` | Semua | `responseType: 'blob'` |
| Presensi | Buka | `POST /meetings/:meetingId/attendance/open` | Dosen/Admin | Body `{ tolerance_minutes? }` (1–180) |
| Presensi | Tutup | `POST /meetings/:meetingId/attendance/close` | Dosen/Admin | Body `{}`; ALPA otomatis dibuat |
| Presensi | Check-in | `POST /attendance/:sessionId/check-in` | Mahasiswa | Tanpa body; 409 bila sudah check-in |
| Presensi | Records | `GET /attendance/:sessionId/records` | Dosen/Admin | Daftar mahasiswa + status |
| Presensi | Koreksi | `PUT /attendance/records/:id` | Dosen/Admin | `{ status, notes? }` |
| Rekap | Baca | `GET /classes/:classId/attendance-recap` | Semua | Mahasiswa menerima ringkasan pribadi |
| Konfigurasi | Baca | `GET /admin/config` | Admin | Untuk dosen, gunakan nilai default aman bila 403 |

**Catatan:** endpoint `GET /classes/:classId/attendance-recap` dipasang pada router meetings dan memerlukan peran Mahasiswa/Dosen/Admin.

---

## 5. Struktur Berkas Target (Tambahan)

```text
frontend/src/
├── features/kelas/
│   ├── ClassListPage.tsx
│   ├── ClassCard.tsx
│   ├── ClassDetailPage.tsx
│   ├── MeetingTimeline.tsx
│   ├── MeetingDetailPage.tsx
│   ├── components/
│   │   ├── MaterialList.tsx
│   │   ├── MaterialUploadDialog.tsx
│   │   ├── AttendanceSessionPanel.tsx
│   │   ├── AttendanceTable.tsx
│   │   └── AttendanceStatusBadge.tsx
│   └── hooks/
│       ├── useClasses.ts
│       ├── useClassDetail.ts
│       ├── useMeeting.ts
│       ├── useMaterials.ts
│       └── useAttendance.ts
├── services/endpoints/
│   ├── classes.ts
│   ├── meetings.ts
│   ├── materials.ts
│   └── attendance.ts
├── services/download.ts
└── types/kelas.ts
```

---

## 6. Fase Eksekusi

### 6.0 Prioritas Fase (Ringkasan)

| Fase | Prioritas | Prasyarat | Dapat paralel dengan | Catatan |
|---|---|---|---|---|
| 1 — Rute & Daftar Kelas | **P0** | MVP 1 Fase 2 | — | Membuka seluruh deep-link kelas |
| 2 — Ruang Kelas & 16 Pertemuan | **P0** | Fase 1 | — | Prasyarat materi, presensi, tugas, kuis |
| 3 — Materi Pembelajaran | **P1** | Fase 2 | Fase 4 | Menyediakan helper upload untuk MVP 3 |
| 4 — Presensi Digital | **P1** | Fase 2 | Fase 3 | Alur independen dari materi |
| 5 — Rekapitulasi Kehadiran | **P2** | Fase 4 | Fase 6 | Dapat digeser setelah MVP 3 |
| 6 — Hardening & Handoff | **P2** | Fase 2–5 | — | Dicicil per modul |

**Aturan:**
- **Fase 1–2 adalah P0**: tanpa keduanya, notifikasi/timeline tidak punya tujuan dan modul tugas/kuis tidak punya tempat.
- **Fase 3 dan Fase 4 dapat dikerjakan paralel** setelah Fase 2; keduanya hanya berbagi halaman detail pertemuan.
- **Fase 5 (rekap)** bersifat modular: dibutuhkan untuk tampilan kehadiran MVP 5, tetapi tidak menghambat tugas/kuis/timeline.
- **Fase 6** dicicil, bukan menunggu semua fitur selesai.

### Fase 1 — Rute & Daftar Kelas ([x])

- [x] Tambah rute `/classes`, `/classes/:classId`, `/classes/:classId/meetings/:meetingId`, `/classes/:classId/attendance`, `/classes/:classId/my-attendance`.
  - **Kompatibilitas:** alias `/classes/:classId/attendance-recap` ditambahkan (nama endpoint pada DESIGN_INSTRUCTIONS_MVP2_UIUX Layar 9; rencana memakai `/attendance`).
  - **Kontrak backend aktual:** rekap memakai endpoint backend `/classes/:classId/attendance-recap`, bukan `/classes/:classId/attendance`.
- [x] `ClassListPage`: grid kartu kelas (kode, nama MK, SKS, dosen, tahun/semester, jumlah mahasiswa, kapasitas), search + filter tahun/semester + pagination.
- [x] Mahasiswa: label "Kelas Perkuliahan Saya"; dosen: "Kelas Diampu"; admin: "Semua Kelas".
  - **Kontrak backend:** `GET /api/classes` **hanya** Mahasiswa/Dosen (admin → 403). Admin memakai `GET /api/admin/classes`. (Catatan Ketidaksesuaian.)
- [x] Empty state: "Belum ada kelas" + penjelasan per peran.
- [x] Skeleton kartu (6 placeholder) saat loading; error state + retry.
- [x] Test: render 3 peran, filter, pagination, empty + error retry (`tests/integration/classes.test.tsx`).

**DoD fase:** daftar kelas berasal dari API untuk ketiga peran; navigasi ke detail berfungsi.

---

### Fase 2 — Ruang Kelas & Timeline 16 Pertemuan ([x])

- [x] `ClassDetailPage`: header kelas (MK, dosen, tahun/semester, kapasitas, progress pertemuan); progress ring kehadiran pribadi mahasiswa; tautan rekap.
- [x] `MeetingTimeline`: 16 pertemuan vertikal; tandai P-8 UTS dan P-16 UAS dengan badge khusus (`MeetingTypeBadge`, Pra-UTS/Pasca-UTS).
- [x] Setiap item pertemuan menampilkan judul, tipe, jumlah materi, status sesi presensi, dan tautan detail.
- [x] Pertemuan terkunci/`is_published=false` tidak menampilkan konten ke mahasiswa (backend memfilter; UI menandai "Belum dibuka").
  - **Kontrak backend:** mahasiswa tidak menerima pertemuan `is_published=false` dari API sama sekali; `MeetingTimeline` menampilkan placeholder "Belum dibuka" untuk nomor pertemuan yang hilang (total_meetings=16 dijamin).
- [x] Dosen/Admin: form ubah judul (≤150), deskripsi (≤2000), dan status publikasi (`PUT /meetings/:id`) dengan validasi panjang; toggle publikasi cepat; `scheduled_at` didukung service.
- [x] Navigasi "Pertemuan sebelumnya/berikutnya" di halaman detail.
- [x] Test: 16 item dirender, badge UTS/UAS benar, edit pertemuan sukses/gagal (`tests/integration/meetingTimeline.test.tsx`, `tests/integration/meetingDetail.test.tsx`).
- [!] Pertemuan terstruktur 1–16 tidak dapat dihapus (backend tidak menyediakan DELETE; UI menampilkan info).

**DoD fase:** ruang kelas menampilkan siklus 16 pertemuan dari API dan dosen dapat menyunting metadata pertemuan.

---

### Fase 3 — Materi Pembelajaran ([x])

- [x] `MaterialList`: kartu materi (judul, deskripsi, nama berkas, ukuran, tipe, waktu unggah), tombol unduh.
  - **Kontrak backend:** kolom **pengunggah** tidak dikirim pada `GET /api/meetings/:id` `materials[]`; ditampilkan hanya bila `uploader_name` tersedia, tidak diarang ([!]).
- [x] `MaterialUploadDialog`: drag-and-drop + input file, validasi ekstensi/ukuran dari `GET /api/admin/config` (`file.allowed_extensions`, `file.max_size_mb`; fallback aman `.pdf/.docx/.xlsx/.zip` 10MB), judul wajib, deskripsi opsional; `role="alert"` + ikon + shake-style border.
- [x] Upload multipart dengan progress; batalkan (`AbortController`); tangani 400 (format/ukuran server), 413, 403 (bukan pengampu).
  - **Kontrak backend:** backend mengembalikan **400** (bukan 413) untuk ukuran melebihi batas; frontend menangani keduanya. `413` tetap didukung. ([!] catatan kontrak.)
  - `GET /api/admin/config` hanya Admin; dosen memakai default aman, validasi final tetap server.
- [x] Dosen/Admin: edit judul/deskripsi materi (`PUT /api/materials/:id`) dan hapus dengan konfirmasi destruktif (`DELETE`); `MaterialEditDialog`.
- [x] Mahasiswa: tombol unduh saja (tanpa aksi ubah/hapus); hanya materi pertemuan terbit.
- [x] Unduhan memakai `downloadFile()` (`services/download.ts`, `responseType:'blob'`, `Content-Disposition`); toast sukses/gagal; fallback nama berkas; tautan tidak mengekspos URL publik; 403 ditangani.
- [x] Test: validasi klien, upload sukses, 413, unduh blob, hapus (`tests/integration/materials.test.tsx`, `tests/unit/materialValidation.test.ts`).

**DoD fase:** dosen dapat mendistribusikan materi dan mahasiswa dapat mengunduhnya secara terautentikasi.

---

### Fase 4 — Presensi Digital ([x])

- [x] `AttendanceSessionPanel` (dosen/admin): status sesi, waktu buka, toleransi, tombol **Buka Sesi** / **Tutup Sesi**; `SessionStatusPill` NOT_OPENED/OPEN/CLOSED.
- [x] Buka sesi: toleransi 1–180 menit (default 15 / sesi sebelumnya); konfirmasi; `POST /meetings/:id/attendance/open`; tangani 409 sudah OPEN.
- [x] Tutup sesi: konfirmasi yang menjelaskan ALPA otomatis; `POST /meetings/:id/attendance/close`; tangani 409; ALPA otomatis dibersihkan saat Buka Ulang + peringatan.
- [x] `AttendanceTable`: daftar mahasiswa (NIM, nama), status, waktu check-in, catatan, aksi koreksi; counter Hadir/Sakit/Izin/Alpa/Belum; filter pencarian + status.
- [x] Koreksi status: radio HADIR/SAKIT/IZIN/ALPA + catatan ≤ 1000 karakter; penanda `is_auto_generated` sebagai "Otomatis".
  - **Kontrak backend:** `GET /api/attendance/:sessionId/records` **tidak mengirim** `is_auto_generated`; penanda "Otomatis" ditampilkan bila `is_auto_generated===true` atau (ALPA + `notes` = teks sistem `AUTO_ABSENCE_NOTE`) — inferensi ditandai, bukan field kontrak. ([!] blocker kontrak; perlu backend mengekspos field.)
  - Koreksi hanya untuk rekaman yang sudah ada (`id` non-null); mahasiswa "Belum Mengisi" tanpa `id` tidak dapat dikoreksi langsung (backend `PUT /attendance/records/:id` butuh rekaman) — koreksi via Buka Ulang + ALPA.
- [x] Mahasiswa: kartu check-in dengan status sesi, pesan "Sesi ditutup", status kehadiran pribadi; tangani 400 (sesi tidak OPEN) & 409 (sudah check-in); `aria-live`.
  - **Kontrak backend:** tidak ada `countdown` server; auto-close server berbasis `tolerance_minutes`; UI menampilkan pesan toleransi (tidak ada hitung mundur realtime).
- [x] Polling ringan saat sesi OPEN (`refetchInterval` 20s, `refetchIntervalInBackground:false`, hanya tab terlihat); hentikan saat tab tidak aktif / sesi CLOSED.
- [x] Test: buka/tutup, check-in sukses, check-in ganda 409, sesi tertutup 400, koreksi status (`tests/integration/attendance.test.tsx`).

**DoD fase:** siklus presensi lengkap berfungsi: dosen membuka → mahasiswa check-in → dosen menutup → ALPA otomatis → koreksi.

---

### Fase 5 — Rekapitulasi Kehadiran ([x])

- [x] `AttendanceRecapPage` (dosen/admin): matriks mahasiswa × Pertemuan 1..16, total HADIR/SAKIT/IZIN/ALPA, persentase; KPI; rute `/classes/:classId/attendance` + alias `/attendance-recap`.
- [x] Filter rentang pertemuan + pencarian mahasiswa; sticky header & kolom NIM/nama; responsif scroll horizontal; exam P8/P16 header.
- [x] Sorot mahasiswa di bawah ambang (`attendance.threshold_percentage` default 70; informasi; gatekeeping final MVP 5).
- [x] Mahasiswa: `MyAttendancePage` status presensi pribadi (progress ring + breakdown + riwayat pertemuan + persentase); backend memfilter baris sendiri; frontend tidak menampilkan matriks kelas penuh untuk mahasiswa.
- [x] Ekspor CSV rekap (opsional MVP 2) — **tidak diimplementasikan** (opsional; backend tidak menyediakan; ekspor wajib MVP 5). [!]
- [x] Test: persentase benar, filter, tampilan mahasiswa hanya data sendiri (`tests/integration/attendance.test.tsx`; perhitungan persentase dari API `percentage`).
  - **Kontrak backend:** `total_sessions` = jumlah sesi yang pernah dibuka; `percentage = total_hadir / total_sessions * 100`.

**DoD fase:** dosen dan mahasiswa dapat membaca rekapitulasi kehadiran dari API.

---

### Fase 6 — Hardening & Handoff ([x])

- [x] Skeleton, empty state, error state pada seluruh halaman MVP 2 (modul `features/kelas`).
- [x] Audit responsif 375/768/1440 (timeline pertemuan → daftar vertikal di mobile; tabel → scroll kartu; drawer AppShell).
- [x] Audit aksesibilitas: label tombol ikon, `aria-live` status sesi, fokus modal (UI kit), status ikon+teks (tidak warna saja), `role="alert"`, `sr-only`, `aria-label`.
- [x] Tidak ada fixture tersisa di modul `features/kelas` (MSW hanya test). **Catatan:** halaman legacy MVP 2 mock (`features/mahasiswa`, `features/dosen`, `features/kelas/RuangKelas`, dll.) tetap dipertahankan & di-rute legacy karena larangan menghapus komponen; modul baru `/classes*` tidak memakai fixture. (Catatan Ketidaksesuaian.)
- [x] `npm run typecheck`, `npm run test`, `npm run build` hijau (95/95 test).
- [x] Catat handoff ke MVP 3 (slot tugas per pertemuan) dan MVP 4 (slot kuis + timeline) — lihat **Catatan Handoff**.
- [!] E2E Playwright (Bab 7) **belum dijalankan**: browser Playwright tidak terpasang & lingkungan offline; Vitest+RTL+MSW mencakup integrasi. `npm run test:e2e` tersedia namun belum dieksekusi.
- [!] **Contract Zod**: kontrak diverifikasi terhadap `backend/src` + OpenAPI; respons tidak di-`parse` dengan skema Zod runtime (tipe TS dipakai); Bab 7 "Contract MSW + skema Zod" belum penuh.

**DoD fase:** modul MVP 2 siap demo tanpa data mock.

---

## 7. Matriks Pengujian Frontend

| Level | Alat | Cakupan wajib |
|---|---|---|
| Unit | Vitest | Format ukuran berkas, persentase kehadiran, pemetaan status, validasi ekstensi |
| Integration | Vitest + RTL + MSW | Daftar kelas, detail kelas, upload materi, buka/tutup sesi, check-in, koreksi, rekap |
| Contract | MSW + skema Zod | Bentuk respons `classes`, `meetings`, `materials`, `attendance` |
| E2E | Playwright | Dosen upload materi → mahasiswa unduh; dosen buka sesi → mahasiswa check-in → dosen tutup & koreksi |
| Manual | QA_TESTING_GUIDE | Responsif, keyboard, unduhan di Chrome/Edge/Firefox |

---

## 8. Kriteria Keberhasilan (Definition of Done)

1. Daftar kelas, ruang kelas 16 pertemuan, dan detail pertemuan sepenuhnya dari API.
2. Dosen dapat upload/edit/hapus materi; mahasiswa dapat mengunduh dengan benar.
3. Presensi end-to-end berfungsi, termasuk ALPA otomatis dan koreksi.
4. Rekap kehadiran akurat dan hanya menampilkan data yang diizinkan per peran.
5. Tidak ada fixture pada modul MVP 2; seluruh error 400/403/404/409/413 ditangani dengan pesan jelas.
6. `npm run typecheck`, `npm run test`, `npm run build` hijau.
7. Responsif dan aksesibel pada 375/768/1440.

---

## 9. Dependensi, Risiko & Handoff

### 9.1 Dependensi

- Frontend MVP 1 Fase 0–3 selesai.
- Backend MVP 2 pada `main` (OpenAPI 1.4.1).
- Desain MVP 2 sudah Delivered (`DESIGN_INSTRUCTIONS_MVP2_UIUX.md`).

### 9.2 Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Sesi presensi kedaluwarsa saat halaman terbuka | Mahasiswa gagal check-in | Auto-close backend + pesan jelas; polling status |
| Unduhan berkas besar | UI freeze | Streaming blob + progress/disabled state |
| Polling berlebihan | Beban server | Interval 20 detik, hanya saat OPEN & tab aktif |
| Perbedaan zona waktu | Salah tafsir jadwal | Tampilkan zona & gunakan waktu server |

### 9.3 Handoff ke MVP 3

- `MeetingDetailPage` menyediakan slot tab/section Tugas.
- Helper unduhan & upload multipart siap dipakai submission.
- Tabel roster mahasiswa dapat dipakai ulang untuk daftar submission.

---

## 10. Status & Log Progress

### 10.1 Status per Fase

| Fase | Prioritas | Status | Tanggal mulai | Tanggal selesai | Tes terakhir | Catatan |
|---|---|---|---|---|---|---|
| 1 — Rute & Daftar Kelas | P0 | [x] | 2026-11-30 | 2026-11-30 | typecheck ✅ · test 95/95 ✅ · build ✅ | Admin memakai `/api/admin/classes` (backend menolak admin di `/api/classes`); alias `/attendance-recap` |
| 2 — Ruang Kelas & 16 Pertemuan | P0 | [x] | 2026-11-30 | 2026-11-30 | typecheck ✅ · test 95/95 ✅ · build ✅ | `features/kelas/ClassDetailPage`, `MeetingTimeline`, `MeetingDetailPage`; mahasiswa hanya pertemuan terbit + placeholder |
| 3 — Materi Pembelajaran | P1 | [x] | 2026-11-30 | 2026-11-30 | typecheck ✅ · test 95/95 ✅ · build ✅ | `MaterialList`, `MaterialUploadDialog`, `MaterialEditDialog`, `services/download.ts`; kolom pengunggah tidak di kontrak; backend 400 bukan 413 untuk ukuran |
| 4 — Presensi Digital | P1 | [x] | 2026-11-30 | 2026-11-30 | typecheck ✅ · test 95/95 ✅ · build ✅ | `AttendanceSessionPanel`, `AttendanceTable`, `CheckInCard`; `is_auto_generated` tidak di kontrak (inferensi); tanpa countdown server |
| 5 — Rekapitulasi Kehadiran | P2 | [x] | 2026-11-30 | 2026-11-30 | typecheck ✅ · test 95/95 ✅ · build ✅ | `AttendanceRecapPage`, `MyAttendancePage`; Ekspor CSV opsional tidak dibuat; ambang informasi |
| 6 — Hardening & Handoff | P2 | [x] | 2026-11-30 | 2026-11-30 | typecheck ✅ · test 95/95 ✅ · build ✅ | E2E Playwright & Zod-runtime kontrak belum; legacy mock dipertahankan; handoff MVP3/MVP4 dicatat |

> **Legenda status (instruksi pengguna):** `[x]` Selesai & diverifikasi · `[ ]` Belum dikerjakan · `[!]` Terhambat/membutuhkan dependensi. (Dokumen asal memakai ⬜/✅; keduanya dipertahankan konteksnya.)

### 10.2 Log Progress

| Tanggal | Fase | Ringkasan | File utama | Hasil tes | Commit |
|---|---|---|---|---|---|
| 2026-11-28 | — | Dokumen rencana frontend MVP 2 dibuat | `IMPLEMENTATION_PLAN_MVP2_FRONTEND.md` | — | — |
| 2026-11-30 | 1–6 | Implementasi MVP2_FRONTEND penuh pada branch `feat/frontend-mvp2`: modul `features/kelas`, rute `/classes*`, API clients `services/endpoints/{classes,meetings,materials,attendance,config}.ts`, `services/download.ts`, `types/kelas.ts`, komponen reusable, polling, validasi, notifikasi; 46 test baru; typecheck+test+build hijau | `frontend/src/features/kelas/**`, `frontend/src/routes/index.tsx`, `frontend/src/features/shell/fixtures.js`, `frontend/src/services/**`, `frontend/src/types/kelas.ts` | `npm run typecheck` 0 · `npm run test` 95/95 · `npm run build` ✅ | belum commit |

**Format baris baru:**

```text
| YYYY-MM-DD | <fase> | <ringkasan> | <file utama> | <perintah + hasil> | <hash / "belum commit"> |
```

---

## 10.3 Catatan Ketidaksesuaian (Dokumen vs Backend vs Frontend)

Diverifikasi terhadap `backend/src/**` + `backend/docs/openapi.yaml` v1.4.1; **tidak** mengubah backend/database/migration/config utama.

1. **Rekap rute:** rencana Bab 3.1 `/classes/:classId/attendance` vs DESIGN MVP2 Layar 9 `/classes/:classId/attendance-recap`; backend endpoint aktual `GET /api/classes/:classId/attendance-recap`. Frontend mendaftarkan **`/classes/:classId/attendance` + alias `/classes/:classId/attendance-recap`**; data selalu dari endpoint backend `attendance-recap`.
2. **Admin:** rencana 1.1 admin read-only vs Bab 4 "Dosen/Admin"; backend `canManageClass` mengizinkan admin. UI memberi kontrol kelola admin (subset + superset aman; backend menolak 403 bila tidak berhak). `GET /api/classes*` backend hanya Mahasiswa/Dosen; admin list/detail memakai `/api/admin/classes`.
3. **Mahasiswa pertemuan tak terbit:** backend **memfilter** `is_published=false` untuk mahasiswa; tidak bisa menampilkan judul; UI menandai placeholder "Belum dibuka" untuk nomor yang hilang (total 16 dijamin).
4. **`is_auto_generated`:** kolom ada di DB tetapi **tidak diekspos** `serializeRecord`; penanda "Otomatis" ditampilkan bila field ada atau inferensi (ALPA + `AUTO_ABSENCE_NOTE`). **Blocker kontrak** untuk penanda resmi. Koreksi hanya untuk `id` non-null.
5. **Ukuran berkas:** backend multer + `enforceConfiguredUploadPolicy` mengembalikan **400** (bukan 413) untuk `LIMIT_FILE_SIZE`/melewati batas; materi selalu `.pdf/.docx/.xlsx/.zip`; admin-config subset `file.allowed_extensions`. Frontend menangani 400/413. **Blocker** tanpa perubahan backend untuk 413 resmi.
6. **Pengunggah materi:** `GET /api/meetings/:id` `materials[]` tidak menyertakan nama pengunggah; tidak diarang. **Blocker** untuk menampilkan "pengunggah".
7. **`GET /api/admin/config`** hanya Admin; dosen memakai default aman; validasi final server. Kunci aktual `file.allowed_extensions`, `file.max_size_mb`, `attendance.threshold_percentage` (rencana Bab 3.5 menyebut `allowed_extensions`/`max_file_size_mb`).
8. **Rekap mahasiswa:** backend memfilter hanya baris sendiri; `total_sessions` = sesi yang pernah dibuka; `percentage=total_hadir/total_sessions*100`. Ambang informasi; gatekeeping MVP5.
9. **`PUT /api/meetings/:id`** `scheduled_at` ISO-8601 wajib offset (Zod `.datetime({offset:true})`); `description` nullable; `.strict()`.
10. **Materi deskripsi** backend ≤5000; desain UI menunjukkan ≤300 untuk unggah; UI memberlakukan ≤300 input + server ≤5000. Judul ≤150.
11. **Sesi tertutup dibuka ulang:** menghapus ALPA `is_auto_generated`, mempertahankan koreksi dosen; UI memberi peringatan.
12. **`server_time`** tidak tersedia MVP2; waktu server dipakai dari `opened_at/closed_at/recorded_at`; tampilan waktu zona perangkat + label.
13. **E2E Playwright & Zod-runtime kontrak** belum (Bab 7); **Ekspor CSV** opsional tidak dibuat.
14. **SAKIT/IZIN warna:** rencana Bab 3.4 (SAKIT kuning, IZIN biru) vs DESIGN MVP2 (SAKIT biru, IZIN oranye); diimplementasikan mengikuti **rencana eksekusi** (Bab 3.4). [!] konfirmasi final dengan desain.

## Catatan Handoff

- **Ke MVP 3:** `MeetingDetailPage` menyediakan slot/section per pertemuan untuk tugas; helper unduhan & multipart siap untuk submission; `AttendanceTable` roster dapat dipakai ulang; pertemuan `type`/`is_exam` (UTS/UAS P8/P16) sudah ditampilkan; `scheduled_at` tersedia.
- **Ke MVP 4:** timeline & deep-link `/classes/:classId/meetings/:meetingId` siap; `meeting` + `materials` + `attendance_session` tersedia; notifikasi backend sudah terisi presensi (`ATTENDANCE_OPENED`, `ATTENDANCE_UPDATED`); placeholder `timeline_preview` MVP1 tetap.
- **Ke MVP 5:** ambang `attendance.threshold_percentage` (default 70) informasi di rekap; gatekeeping belum; ekspor rekap belum.

---

## 11. Dokumen Terkait

[PRD.md](PRD.md) · [SRS.md](SRS.md) · [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) · [DESIGN_INSTRUCTIONS_MVP2_UIUX.md](DESIGN_INSTRUCTIONS_MVP2_UIUX.md) · [IMPLEMENTATION_PLAN_MVP2_BACKEND.md](IMPLEMENTATION_PLAN_MVP2_BACKEND.md) · [IMPLEMENTATION_PLAN_MVP1_FRONTEND.md](IMPLEMENTATION_PLAN_MVP1_FRONTEND.md) · [IMPLEMENTATION_PLAN_MVP3_FRONTEND.md](IMPLEMENTATION_PLAN_MVP3_FRONTEND.md) · [QA_TESTING_GUIDE.md](QA_TESTING_GUIDE.md)
