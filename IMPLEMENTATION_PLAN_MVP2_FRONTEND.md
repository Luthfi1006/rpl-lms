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
4. **Aturan tambahan:** satu baris log = satu sesi kerja bermakna; jangan menandai `✅` bila masih ada butir `[ ]`, tes gagal, atau build gagal. Butir yang terhambat/ditunda ditandai `[!]` beserta alasannya.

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

### Fase 1 — Rute & Daftar Kelas (✅)

- [x] Tambah rute `/classes`, `/classes/:classId`, `/classes/:classId/meetings/:meetingId`, `/classes/:classId/attendance`, `/classes/:classId/my-attendance`.
- [x] `ClassListPage`: grid kartu kelas (kode, nama MK, SKS, dosen, tahun/semester, jumlah mahasiswa, kapasitas), search + filter tahun/semester, pagination.
- [x] Mahasiswa: label "Kelas Saya"; dosen: "Kelas Diampu"; admin: daftar seluruh kelas.
- [x] Empty state: "Belum ada kelas" + penjelasan; dosen diarahkan ke admin bila kelas kosong.
- [x] Skeleton kartu (6 placeholder) saat loading; error state + retry.
- [x] Test: render 3 peran, filter, pagination, empty state.

**DoD fase:** daftar kelas berasal dari API untuk ketiga peran; navigasi ke detail berfungsi.

---

### Fase 2 — Ruang Kelas & Timeline 16 Pertemuan (✅)

- [x] `ClassDetailPage`: header kelas (MK, dosen, tahun/semester, kapasitas, progress pertemuan).
- [x] `MeetingTimeline`: 16 pertemuan vertikal/horizontal; tandai P-8 UTS dan P-16 UAS dengan badge khusus.
- [x] Setiap item pertemuan menampilkan judul, tipe, jumlah materi, status sesi presensi, dan tautan detail.
- [x] Pertemuan terkunci/`is_published=false` tidak menampilkan konten ke mahasiswa (backend sudah memfilter; UI tetap menandai "Belum dibuka").
- [x] Dosen/Admin: form ubah judul (≤150), deskripsi (≤2000), dan status publikasi (`PUT /meetings/:id`) dengan validasi panjang.
- [x] Navigasi "Pertemuan sebelumnya/berikutnya" di halaman detail.
- [x] Test: 16 item dirender, badge UTS/UAS benar, edit pertemuan sukses/gagal.

**DoD fase:** ruang kelas menampilkan siklus 16 pertemuan dari API dan dosen dapat menyunting metadata pertemuan.

---

### Fase 3 — Materi Pembelajaran (✅)

- [x] `MaterialList`: tabel/kartu materi (judul, deskripsi, nama berkas, ukuran, waktu), tombol unduh.
  - **Deviasi kontrak:** kolom pengunggah tidak dikirim backend; UI tidak menampilkannya.
- [x] `MaterialUploadDialog`: drag-and-drop + input file, validasi ekstensi/ukuran dari config, judul wajib, deskripsi opsional.
- [x] Upload multipart dengan progress; tangani 400 (format/ukuran) dan 403 (bukan pengampu).
  - **Deviasi kontrak:** backend mengembalikan **400** (bukan 413) untuk berkas melebihi batas; frontend menangani keduanya.
- [x] Dosen/Admin: edit judul/deskripsi materi dan hapus dengan konfirmasi destruktif.
- [x] Mahasiswa: tombol unduh saja (tanpa aksi ubah/hapus).
- [x] Unduhan memakai `downloadFile()`; toast sukses/gagal + tautan fallback nama berkas.
- [x] Test: validasi klien, upload sukses, ukuran berlebih, unduh blob, hapus.

**DoD fase:** dosen dapat mendistribusikan materi dan mahasiswa dapat mengunduhnya secara terautentikasi.

---

### Fase 4 — Presensi Digital (✅)

- [x] `AttendanceSessionPanel` (dosen): status sesi, waktu buka, toleransi, tombol **Buka Sesi** / **Tutup Sesi**.
- [x] Buka sesi: modal toleransi 1–180 menit (default 15), konfirmasi.
- [x] Tutup sesi: konfirmasi yang menjelaskan ALPA otomatis bagi yang belum check-in.
- [x] `AttendanceTable`: daftar mahasiswa (NIM, nama), status, waktu check-in, catatan, aksi koreksi.
- [x] Koreksi status: pilih HADIR/SAKIT/IZIN/ALPA + catatan ≤1000 karakter.
  - **Deviasi kontrak:** `is_auto_generated` tidak dikirim `serializeRecord`; baris ALPA ber-catatan `AUTO_ABSENCE_NOTE` diinferensikan sebagai "otomatis" (tiket backend diajukan).
- [x] Mahasiswa: kartu check-in dengan status sesi, pesan "Sesi ditutup", dan status kehadiran pribadi; tangani 400/409.
  - **Deviasi:** countdown berbasis `server_time` belum ada di MVP 2 (backend belum mengirim).
- [x] Polling ringan saat sesi OPEN (20 detik); berhenti saat tab tidak aktif atau sesi ditutup.
- [x] Test: buka/tutup, check-in sukses, check-in ganda 409, sesi tertutup 400, koreksi status, polling.

**DoD fase:** siklus presensi lengkap berfungsi: dosen membuka → mahasiswa check-in → dosen menutup → ALPA otomatis → koreksi.

---

### Fase 5 — Rekapitulasi Kehadiran (✅)

- [x] `AttendanceRecapPage` (dosen/admin): matriks mahasiswa × pertemuan, total HADIR/SAKIT/IZIN/ALPA, persentase kehadiran.
- [x] Filter rentang pertemuan, pencarian mahasiswa, sticky header & kolom NIM/nama.
- [x] Sorot mahasiswa di bawah ambang; ambang dari `attendance.threshold_percentage` (fallback 70), informasi saja.
- [x] Mahasiswa: halaman status presensi pribadi (`/classes/:classId/my-attendance`).
- [!] Ekspor CSV rekap (opsional MVP 2) — ditunda ke MVP 5 sesuai rencana.
- [x] Test: persentase benar, filter, tampilan mahasiswa hanya data sendiri.

**DoD fase:** dosen dan mahasiswa dapat membaca rekapitulasi kehadiran dari API.

---

### Fase 6 — Hardening & Handoff (✅)

- [x] Skeleton, empty state, error state pada seluruh halaman MVP 2.
- [x] Audit responsif 375/768/1440 (timeline pertemuan → daftar vertikal di mobile; tabel → kartu).
- [x] Audit aksesibilitas: label tombol ikon, `aria-live` untuk status sesi, fokus modal.
- [x] Pastikan tidak ada fixture tersisa di modul kelas/materi/presensi.
- [x] `npm run typecheck`, `npm run test`, `npm run build` hijau (0 · 360/360 · build sukses).
- [x] Catat handoff ke MVP 3 (slot tugas per pertemuan) dan MVP 4 (slot kuis + timeline) — lihat Catatan Handoff.
- [x] E2E Playwright dijalankan pada backend nyata (3/3 lulus, dapat diulang): `tests/e2e/materi.spec.ts` (dosen unggah → mahasiswa unduh → dosen sunting & hapus) dan `tests/e2e/presensi.spec.ts` (dosen buka sesi → mahasiswa check-in → dosen koreksi → tutup sesi) dengan helper `tests/e2e/helpers/api.ts` (login API, enrollment via admin, pemilihan pertemuan bersih, pembersihan materi E2E).
- [x] Zod-runtime kontrak diimplementasikan: `types/kelas.schema.ts` (classes/meetings/materials/attendance) dipasang di `services/endpoints/*` setelah normalisasi; pelanggaran kontrak melempar `HttpApiError` `E_CONTRACT`; test kontrak `tests/integration/contracts.test.ts`.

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
| 1 — Rute & Daftar Kelas | P0 | ✅ | 2026-11-29 | 2026-11-30 | typecheck 0 · test 156/156 · build ✅ | Admin memakai `/admin/classes` (dinormalisasi); filter/pagination tersinkron URL + debounce 300 ms; komponen design system |
| 2 — Ruang Kelas & 16 Pertemuan | P0 | ✅ | 2026-11-29 | 2026-11-30 | typecheck 0 · test 156/156 · build ✅ | Admin baca detail via `/admin/classes/:id`; timeline dengan aksi Sunting (MeetingEditDialog); slot materi/presensi aktif |
| 3 — Materi Pembelajaran | P1 | ✅ | 2026-11-30 | 2026-11-30 | typecheck 0 · test 156/156 · build ✅ | kolom pengunggah tidak di kontrak; backend 400 bukan 413 (ditangani keduanya) |
| 4 — Presensi Digital | P1 | ✅ | 2026-11-30 | 2026-11-30 | typecheck 0 · test 156/156 · build ✅ | `is_auto_generated` tidak di kontrak (inferensi); tanpa countdown server; polling 20 dtk saat OPEN |
| 5 — Rekapitulasi Kehadiran | P2 | ✅ | 2026-11-30 | 2026-11-30 | typecheck 0 · test 156/156 · build ✅ | total HADIR/SAKIT/IZIN/ALPA; ambang dari `attendance.threshold_percentage` (fallback 70); `total_meetings` dari API; ekspor CSV ditunda |
| 6 — Hardening & Handoff | P2 | ✅ | 2026-11-30 | 2026-12-01 | typecheck 0 · test 360/360 · E2E 3/3 · build ✅ | Kontrak Zod (`types/kelas.schema.ts`) + E2E Playwright terhadap backend nyata (`tests/e2e/`, dapat diulang pada DB yang sama); handoff tercatat di §10.3 |

### 10.2 Log Progress

| Tanggal | Fase | Ringkasan | File utama | Hasil tes | Commit |
|---|---|---|---|---|---|
| 2026-11-28 | — | Dokumen rencana frontend MVP 2 dibuat | `IMPLEMENTATION_PLAN_MVP2_FRONTEND.md` | — | — |
| 2026-11-29 | 1 | Rute kelas MVP 2 (`/classes`, `/classes/:classId`, `/classes/:classId/meetings/:meetingId`, `/classes/:classId/attendance`, `/classes/:classId/my-attendance`) + `ClassListPage` API untuk 3 peran (admin via `/admin/classes` dinormalisasi), search/filter/pagination tersinkron URL, skeleton/empty/error state, perbaikan legacy `?page=` redirect, CTA dasbor → `/classes` | `features/kelas/ClassListPage.tsx`, `ClassCard.tsx`, `hooks/useClasses.ts`, `services/endpoints/classes.ts`, `types/kelas.ts`, `routes/index.tsx`, `routes/legacy.tsx` | `npm run typecheck` ✅; `npm run test` 62 passed ✅; `npm run build` ✅ | PR #91 merged |
| 2026-11-29 | 2 | Ruang Kelas (`ClassDetailPage`: header kelas + progress pertemuan, admin via `/admin/classes/:id` dinormalisasi) + `MeetingTimeline` 16 pertemuan (badge UTS/UAS, jumlah materi, status sesi presensi, penanda "Belum dibuka") + `MeetingDetailPage` (navigasi prev/next) + sunting metadata pertemuan dosen/admin (`PUT /meetings/:id`, validasi ≤150/≤2000, error per field) | `features/kelas/ClassDetailPage.tsx`, `MeetingTimeline.tsx`, `MeetingDetailPage.tsx`, `components/MeetingEditDialog.tsx`, `meetingMeta.ts`, `hooks/useClassDetail.ts`, `hooks/useMeetings.ts`, `hooks/useMeeting.ts`, `services/endpoints/meetings.ts`, `types/kelas.ts`, `routes/index.tsx` | `npm run typecheck` ✅; `npm run test` 75 passed ✅; `npm run build` ✅ | PR #91 merged |
| 2026-11-30 | 3 | Fase 3 Materi: upload drag-and-drop + progress, validasi ekstensi/ukuran dari config, edit/hapus dengan konfirmasi, unduh blob terautentikasi, toast | `components/MaterialList.tsx`, `MaterialUploadDialog.tsx`, `MaterialEditDialog.tsx`, `hooks/useMaterials.ts`, `lib/materialValidation.ts`, `services/endpoints/materials.ts`, `services/download.ts` | `npm run typecheck` ✅; `npm run test` ✅; `npm run build` ✅ | PR #96 |
| 2026-11-30 | 4 | Fase 4 Presensi: buka/tutup sesi (toleransi 1–180), tabel kehadiran + koreksi, kartu check-in mahasiswa, polling 20 dtk saat OPEN untuk semua peran | `components/AttendanceSessionPanel.tsx`, `AttendanceTable.tsx`, `CheckInCard.tsx`, `hooks/useAttendance.ts`, `hooks/useMeeting.ts`, `services/endpoints/attendance.ts` | `npm run typecheck` ✅; `npm run test` ✅; `npm run build` ✅ | PR #96 |
| 2026-11-30 | 5 | Fase 5 Rekap: matriks kehadiran, total HADIR/SAKIT/IZIN/ALPA, persentase, filter/pencarian, ambang dari config, halaman presensi pribadi mahasiswa | `AttendanceRecapPage.tsx`, `MyAttendancePage.tsx`, `hooks/useAttendance.ts`, `services/endpoints/attendance.ts` | `npm run typecheck` ✅; `npm run test` ✅; `npm run build` ✅ | PR #96 |
| 2026-11-30 | review | Perbaikan review PR #96: rekonsiliasi `origin/main` (Fase 1–2 PR #91 + MVP 3 tetap utuh), `summary?.hadir`, `enabled` config query, BOM dihapus, URL sync + debounce + komponen design system Fase 1 dipulihkan, dokumen diselaraskan | `features/kelas/**`, `routes/index.tsx`, `tests/**`, `IMPLEMENTATION_PLAN_MVP2_FRONTEND.md` | `npm run typecheck` 0 · `npm run test` 156/156 ✅ · `npm run build` ✅ | `937a141` |
| 2026-11-30 | 6 | Kontrak runtime Zod MVP 2: skema `classes/meetings/materials/attendance` (`types/kelas.schema.ts`, cermin `types/kelas.ts` + bentuk aktual backend), dipasang di `services/endpoints/*` setelah normalisasi (`parseContract` → `HttpApiError` `E_CONTRACT`), `ClassDetail.meetings` dikoreksi ke bentuk legacy `toLegacyMeetingShape`, test kontrak + negatif | `types/kelas.schema.ts`, `types/kelas.ts`, `services/endpoints/{classes,meetings,materials,attendance}.ts`, `tests/integration/contracts.test.ts` | `npm run typecheck` 0 · `npm run test` 360/360 ✅ · `npm run build` ✅ | `0bda6b6` |
| 2026-12-01 | 6 | E2E Playwright MVP 2 terhadap backend nyata (bukan mock): materi (dosen unggah → mahasiswa unduh blob → dosen sunting & hapus) dan presensi (dosen buka sesi → mahasiswa check-in HADIR → dosen koreksi ke IZIN → tutup sesi, ALPA otomatis), helper API (login, enrollment via admin, pemilihan pertemuan bersih, pembersihan materi) agar dapat diulang pada DB seed yang sama | `tests/e2e/helpers/api.ts`, `tests/e2e/materi.spec.ts`, `tests/e2e/presensi.spec.ts` | `npx playwright test` 3/3 ✅ (2 run berturut-turut) | belum commit |

**Format baris baru:**

```text
| YYYY-MM-DD | <fase> | <ringkasan> | <file utama> | <perintah + hasil> | <hash / "belum commit"> |
```

---

### 10.3 Catatan Ketidaksesuaian (Dokumen vs Backend vs Frontend)

Diverifikasi terhadap `backend/src` + OpenAPI v1.4.1; tidak mengubah backend.

1. Rute rekap: dokumen memakai `/classes/:classId/attendance`, backend menyediakan `GET /api/classes/:classId/attendance-recap`. Frontend mendaftarkan keduanya (alias) dan memakai endpoint backend.
2. Admin read-only: `GET /api/classes*` menolak admin (403); admin memakai `/api/admin/classes*`, yang dinormalisasi ke bentuk data yang sama.
3. Pertemuan tak terbit: backend memfilter untuk mahasiswa; frontend menandai "Belum dibuka" untuk dosen/admin.
4. `is_auto_generated` tidak dikirim `serializeRecord`; frontend menginferensikan ALPA + catatan `AUTO_ABSENCE_NOTE` sebagai otomatis. Tiket kontrak backend diajukan.
5. Ukuran berkas melebihi batas mengembalikan **400** (bukan 413); frontend menangani 400/413. Ekstensi materi: `.pdf`, `.docx`, `.xlsx`, `.zip`.
6. Kolom pengunggah materi tidak ada di kontrak; UI tidak menampilkannya.
7. `GET /api/admin/config` admin-only; dosen memakai default aman (fallback 70%), 403 ditangani senyap, error lain dicatat. Query konfigurasi hanya berjalan untuk dosen/admin.
8. Rekap: `total_sessions` = sesi yang pernah dibuka; `percentage = total_hadir / total_sessions × 100`; mahasiswa hanya menerima baris sendiri; `total_meetings` dari API.
9. `PUT /meetings/:id`: `scheduled_at` ISO dengan offset; `.strict()`; `description` nullable.
10. Sesi tertutup yang dibuka ulang menghapus ALPA otomatis namun mempertahankan koreksi manual. `server_time` belum tersedia di MVP 2.
11. E2E Playwright dijalankan terhadap backend nyata (3/3 lulus; lihat Fase 6): skenario materi & presensi lintas peran dengan data seed, dapat diulang pada DB yang sama. Kontrak runtime Zod sudah diimplementasikan (`types/kelas.schema.ts` + `tests/integration/contracts.test.ts`, dipasang di `services/endpoints/*`); ekspor CSV rekap ditunda ke MVP 5.

### Catatan Handoff

- **Ke MVP 3 (tugas):** `MeetingDetailPage` menyediakan slot/section tugas dan tautan `/classes/:classId/assignments`; helper unduhan + upload multipart dapat dipakai untuk submission; rute tugas dari PR #97 tetap aktif dan dites (`assignments.test.tsx`).
- **Ke MVP 4 (kuis + timeline):** timeline 16 pertemuan, deep-link `/classes/:classId/meetings/:meetingId`, data `meeting + materials + attendance_session`, pola notifikasi/toast, roster mahasiswa, serta `ProgressRing`/kartu status dapat dipakai ulang.
- **Ke MVP 5 (gatekeeping):** ambang `attendance.threshold_percentage` masih informasi; keputusan gatekeeping dan ekspor rekap belum dibuat.

---

## 11. Dokumen Terkait

[PRD.md](PRD.md) · [SRS.md](SRS.md) · [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) · [DESIGN_INSTRUCTIONS_MVP2_UIUX.md](DESIGN_INSTRUCTIONS_MVP2_UIUX.md) · [IMPLEMENTATION_PLAN_MVP2_BACKEND.md](IMPLEMENTATION_PLAN_MVP2_BACKEND.md) · [IMPLEMENTATION_PLAN_MVP1_FRONTEND.md](IMPLEMENTATION_PLAN_MVP1_FRONTEND.md) · [IMPLEMENTATION_PLAN_MVP3_FRONTEND.md](IMPLEMENTATION_PLAN_MVP3_FRONTEND.md) · [QA_TESTING_GUIDE.md](QA_TESTING_GUIDE.md)
