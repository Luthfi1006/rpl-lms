# Implementation Plan: Backend MVP 5
# E-Learning Kampus (Learning Management System) Universitas
**Team Membangun Negeri — Rencana Eksekusi Teknis Backend: Evaluasi UTS/UAS, Gatekeeping Kehadiran, Rekap Nilai, Monitoring & Audit Lanjutan**

---

Dokumen ini adalah rencana eksekusi sisi **Backend** untuk **MVP 5** sesuai [SRS.md](SRS.md) (*FR-026, FR-027, FR-028, FR-042, FR-043, FR-049–FR-052, FR-055, FR-056, FR-058; BR-012; Bab 27*) dan [PRD.md](PRD.md) (*Bab 2, 3, 5, 7*). Dokumen ini melengkapi [IMPLEMENTATION_PLAN_MVP5_FRONTEND.md](IMPLEMENTATION_PLAN_MVP5_FRONTEND.md), yang sebelumnya menandai fase ujian/gatekeeping/rekap sebagai **terblokir backend**.

> **Status dokumen:** **Seluruh fase (0–5) sudah diimplementasikan dan terverifikasi.** `backend/docs/openapi.yaml` **1.5.0** memuat seluruh operasi MVP 5 dan divalidasi otomatis oleh `tests/phase6.test.js`.

**Baseline awal dokumen (2026-11-28):**

- `npm test` → **327/327 lulus**, 59 suite, 0 gagal, 0 skip.
- `npx prisma validate` → valid; `prisma migrate status` → *"Database schema is up to date!"* (7 migrasi, tanpa drift).
- OpenAPI **1.4.1**; `tests/phase6.test.js` hijau.
- PR #80, #81, #82 sudah merge ke `main`. MVP 4 backend dinyatakan selesai.

**Verifikasi terkini (2026-11-30, setelah PR #99 merge):**

- `npm test` → **350/350 lulus**, 62 suite, 0 gagal, 0 skip.
- `npx prisma validate` → valid; `prisma migrate status` → 8 migrasi, tanpa drift.
- OpenAPI **1.5.0**; `tests/phase6.test.js` hijau. Kontrak attempt ujian kini memisahkan `ExamStudentQuestion` (tanpa kunci) dan `ExamGraderQuestion` (dengan kunci).

**Verifikasi akhir (2026-12-01, Fase 5):**

- `npm test` → **361/361 lulus**, 64 suite, 0 gagal, 0 skip.
- `npx prisma validate` → valid; `prisma migrate status` pada `rpl_review` → *"Database schema is up to date!"* (8 migrasi). `prisma migrate diff` pada `rpl_lms` → migrasi kosong (tanpa drift; database operasional dibuat via `db push` sehingga riwayat migrasi perlu di-baseline).
- OpenAPI **1.5.0**; seluruh pengujian kontrak pada `phase6.test.js` hijau (13 pengujian OpenAPI + isolasi DB + RBAC + audit).

Dokumen ini **melanjutkan** [IMPLEMENTATION_PLAN_MVP4_BACKEND.md](IMPLEMENTATION_PLAN_MVP4_BACKEND.md) dan mempertahankan seluruh konvensi backend yang berlaku:

- Modular Express berlapis: `routes → middlewares → controller → service → Prisma`.
- Validasi Zod melalui `validate.middleware.js`; envelope respons `apiResponse` (`success`, `message`, `data`, `meta`).
- Otorisasi terpusat di `src/utils/ownership.js` (`ensureCanManageClass`, `ensureCanReadClass`, `ensureEnrolledInClass`).
- Audit Trail via `AuditLogService.record(...)` + konstanta `AUDIT_ENTITIES`.
- Pengujian `node:test` dengan database terisolasi `rpl_review`, `--test-concurrency=1`, pembersihan artefak `TEST-`/`KAP-`.
- Kontrak OpenAPI 3.0 di `backend/docs/openapi.yaml` yang divalidasi otomatis oleh `tests/phase6.test.js`.

---

## 0. Protokol Pengerjaan & Tracking Progress (WAJIB untuk Agent)

**Aturan mutlak:** setiap agent/kontributor yang mengerjakan fase apa pun **wajib memperbarui dokumen ini** — saat mulai, saat menyelesaikan butir, dan saat fase selesai. Dokumen ini adalah satu-satunya sumber kebenaran status implementasi MVP 5 backend.

### 0.1 Legenda Status

| Simbol | Arti |
|---|---|
| ⬜ | Belum dikerjakan |
| 🔄 | Sedang dikerjakan |
| ⏸️ | Tertunda / terblokir prasyarat |
| ✅ | Selesai & terverifikasi |

### 0.2 Kewajiban Agent per Fase

1. **Sebelum mulai:**
   - Baca Bab 2 (keputusan desain) dan pastikan prasyarat fase terpenuhi.
   - Ubah status fase di Bab 8.1 menjadi `🔄` dan isi tanggal mulai.
   - Bila prasyarat belum siap, jangan dipaksakan: set `⏸️` beserta alasannya.
2. **Saat mengerjakan:**
   - Ubah butir `[ ]` → `[x]` **hanya** untuk pekerjaan yang benar-benar selesai dan sudah diuji.
   - Bila ada keputusan baru atau penyimpangan dari rencana, catat di baris log (jangan menghapus riwayat).
3. **Saat fase selesai:**
   - Jalankan pengujian yang disyaratkan fase tersebut **dan** `npm test` untuk memastikan tidak ada regresi.
   - Ubah status fase menjadi `✅`, isi tanggal selesai, hasil tes terakhir, dan hash commit.
   - Tambahkan **satu baris baru** di Bab 8.2 sesuai format acuan.
   - Fase **tidak boleh** ditandai `✅` bila masih ada butir `[ ]`, temuan `P1/P2` pada fase tersebut masih terbuka, atau ada tes yang gagal.
4. **Aturan tambahan:**
   - Jangan menghapus atau menulis ulang baris log lama; hanya menambah baris baru.
   - Seluruh kontrak baru wajib masuk `docs/openapi.yaml` **sebelum** fase dinyatakan selesai.
   - Jangan mengubah perilaku MVP 1–4 yang sudah dikonsumsi frontend; perubahan harus aditif atau didokumentasikan di Bab 9.

### 0.3 Perintah Ringkas untuk Agent

```text
SEBELUM FASE : baca Bab 2 & 8 → cek prasyarat → set status 🔄 + tanggal mulai
SETELAH FASE : jalankan tes → centang [x] → set status ✅ + hasil tes + commit
                → tambahkan satu baris baru di Bab 8.2
VERIFIKASI   : cd backend; npx prisma validate; npm test
KONTRAK      : pastikan operasi baru terdaftar di REQUIRED_OPERATIONS (tests/openapi.js)
```

---

## 1. Konteks, Ruang Lingkup & Kesiapan Fondasi

### 1.1 Ruang Lingkup

**In-scope (backend):**

1. **UTS/UAS (FR-026, FR-027, FR-042)** — dosen menyiapkan, menerbitkan, dan melaksanakan evaluasi pada Pertemuan 8 (UTS) dan Pertemuan 16 (UAS), termasuk butir soal, timer, attempt, penilaian, dan monitoring peserta.
2. **Gatekeeping kehadiran (FR-050, FR-055, FR-056, BR-012)** — sistem menghitung persentase kehadiran dan menolak akses ujian bila di bawah ambang; ambang dibaca dari `system_configs` (`attendance.threshold_percentage`, default 70).
3. **Rekap nilai akhir (FR-043)** — komponen tugas, kuis, presensi, UTS, UAS, dan nilai akhir per mahasiswa; dapat difilter per kelas/tahun akademik/semester.
4. **Progres pembelajaran (FR-028)** — indikator penyelesaian aktivitas per mahasiswa pada kelas.
5. **Ekspor (FR-043)** — rekap nilai dan roster ujian dalam `csv` (dan `xlsx` bila disetujui).
6. **Monitoring & audit lanjutan (FR-051, FR-052, FR-058)** — agregat aktivitas lintas kelas untuk Admin dan ekspor audit trail.

**Out-of-scope (tidak dikerjakan di MVP 5):**

- Forum diskusi, analitik pembelajaran lanjutan, integrasi SIA/KRS/KHS (Pengembangan Lanjutan).
- Perhitungan nilai di frontend (frontend hanya menampilkan nilai dari backend).
- Scheduler produksi untuk pengingat/penguncian ujian otomatis (tetap lazy/manual; lihat Bab 1.3).
- Penggantian mesin ujian hasil duplikasi frontend — backend tetap sumber kebenaran.

### 1.2 Kesiapan Fondasi (hasil audit kode `main`)

| Kapabilitas | Status | Bukti di kode | Dampak ke MVP 5 |
|---|---|---|---|
| Pertemuan ujian | ✅ Tersedia | `Meeting.is_exam`, `Meeting.exam_type` (`ExamType` UTS/UAS/NONE), generator `ACADEMIC.generate16Meetings()` | UTS/UAS tidak perlu tabel pertemuan baru |
| Jadwal pertemuan/ujian | ✅ Tersedia | `Meeting.scheduled_at`, OpenAPI 1.4.1, seed idempoten, timeline `MEETING`/`EXAM` | Timeline ujian dapat langsung dipakai |
| Ambang kehadiran global | ✅ Tersedia | `SystemConfig` + `ConfigService.getAttendanceThreshold()`, `GET/PUT /api/admin/config` | Gatekeeping memakai konfigurasi yang sama (FR-050) |
| Rekap kehadiran per kelas | ✅ Tersedia | `AttendanceService.getClassRecap()` — `GET /api/classes/:classId/attendance-recap` | Eligibility dapat menumpang perhitungan yang sama |
| Mesin kuis (soal, timer, attempt, penilaian) | ✅ Tersedia | `Quiz`, `QuizQuestion`, `QuizOption`, `QuizAttempt`, `QuizAnswer`; `mvp4-phase3/4` | UTS/UAS memakai mesin yang sama, bukan duplikasi |
| Audit trail | ✅ Tersedia | `AuditLogService`, `GET /api/admin/audit-logs[/:id]`, `AUDIT_ENTITIES` | Monitoring & ekspor audit tinggal menambah agregasi/ekspor |
| Notifikasi internal | ✅ Tersedia | `Notification`, template + deep-link, `mvp4-phase5` | Notifikasi ujian dapat ditambahkan aditif |
| Endpoint ujian, eligibility, rekap nilai, ekspor nilai, monitoring | ❌ Belum ada | Tidak ada di OpenAPI 1.4.1 | Seluruh ruang lingkup MVP 5 backend |
| Ambang kehadiran pada respons kelas | ⚠️ Perlu perbaikan | `user-classes.service.js` memakai `ACADEMIC.DEFAULT_ATTENDANCE_THRESHOLD` hardcoded (70), bukan `ConfigService` | Perbaiki di Fase 0 agar FR-050 konsisten end-to-end |

### 1.3 Keterbatasan MVP 4 yang Diterima (tidak boleh menjadi regresi)

| Keterbatasan | Perilaku saat ini | Sikap MVP 5 |
|---|---|---|
| Throttle pengingat in-memory | Materialisasi deadline maksimal sekali per 60 detik **per proses**; multi-instance dapat berjalan lebih sering | Diterima; dokumentasikan. Bila scheduler ditambahkan, jadikan pekerjaan terpisah |
| Dedupe berbasis `updated_at` | `grade:<submissionId>:<ISO>`; perubahan pada milidetik yang sama dapat terdedupe | Diterima; tetap pertahankan pola yang sama untuk notifikasi ujian |
| Pengingat lazy tanpa scheduler | Pengingat dibuat saat notifikasi dibaca, bukan oleh cron | Diterima; ujian **tidak** boleh bergantung pada scheduler untuk gatekeeping (gatekeeping selalu dievaluasi on-request) |
| Transport email `log` | Diizinkan eksplisit dengan `console.warn`; default produksi `smtp` + fail-fast | Tidak diubah; jangan pernah menurunkan pengaman ini |

### 1.4 Gap Analysis terhadap Kebutuhan SRS

| Kebutuhan | Kondisi saat ini | Gap yang ditutup |
|---|---|---|
| FR-026 / FR-027 | Belum ada akses ujian maupun validasi kehadiran | Endpoint eligibility + penolakan start attempt |
| FR-028 | Belum ada indikator progres | Endpoint `progress` per kelas |
| FR-042 | Kuis reguler ada, ujian belum dapat dikelola | CRUD ujian, publish, soal, monitoring |
| FR-043 | Rekap presensi ada, nilai akhir belum | `grade-recap` + ekspor |
| FR-050 | Konfigurasi ambang ada, tetapi respons kelas masih hardcoded 70 | Konsumsi `ConfigService` di seluruh jalur gatekeeping & respons kelas |
| FR-051 | Dashboard hanya agregat Admin | `GET /api/admin/monitoring` lintas kelas |
| FR-052 / FR-058 | Audit list/detail ada | Ekspor audit + pastikan mutasi ujian/nilai tercatat |
| FR-055 / FR-056 | Persentase kehadiran ada di rekap | Sampling persentase yang sama dipakai gatekeeping; tombol ujian ditolak server |
| BR-012 | Belum ditegakkan | Gatekeeping wajib di service, bukan hanya UI |

---

## 2. Keputusan Desain (Architecture Decisions)

1. **UTS/UAS memakai mesin kuis yang sudah ada.**
   Tambahkan enum `AssessmentType { QUIZ, UTS, UAS }` dan kolom `Quiz.assessment_type` (default `QUIZ`). Dengan demikian timer, autosave, submit, auto-submit, penilaian PG/esai, roster, dan audit dapat dipakai ulang. **Tidak** membuat tabel `Exam`/`ExamAttempt` baru — duplikasi mesin ujian ditolak karena berisiko divergensi aturan penilaian.

2. **Jenis ujian diturunkan dari pertemuan, bukan input bebas.**
   `POST /api/meetings/:meetingId/exams` hanya boleh pada pertemuan dengan `is_exam = true`. `assessment_type` diisi dari `meeting.exam_type` (`UTS` untuk P-8, `UAS` untuk P-16). Satu kelas hanya boleh memiliki satu UTS dan satu UAS, ditegakkan di service (`409`).

3. **Gatekeeping adalah keputusan server, fail-closed.**
   Eligibility dihitung di service dari data presensi dan konfigurasi. Endpoint attempt ujian **selalu** memeriksa ulang eligibility; kegagalan/ketiadaan data diperlakukan sebagai **tidak eligible**. Frontend hanya menampilkan hasil.

4. **Ambang tunggal dari `SystemConfig`.**
   Semua jalur (eligibility, respons kelas, rekap nilai) membaca `ConfigService.getAttendanceThreshold()`. Hardcode `ACADEMIC.DEFAULT_ATTENDANCE_THRESHOLD` pada `user-classes.service.js` dihapus; konstanta tetap menjadi nilai default bila baris konfigurasi tidak ada.

5. **Cakupan sesi untuk eligibility.**
   - UTS: sesi presensi **sebelum** Pertemuan 8 (P-1..P-7).
   - UAS: sesi presensi **sebelum** Pertemuan 16 (P-1..P-15), mengecualikan sesi pertemuan ujian.
   - Denomitor = sesi yang pernah dibuka dosen (`total_sessions`), konsisten dengan rekap presensi MVP 2.
   - Bila belum ada sesi: `attendance_percentage = 0`, `eligible = false` (selalu tidak eligible sekalipun ambang 0, fail-closed), `reason = "Belum ada sesi presensi"`.

6. **Kebijakan bobot nilai akhir terpusat di konstanta akademik.**
   `GRADE_WEIGHTS = { assignment: 30, quiz: 20, attendance: 10, uts: 20, uas: 20 }` (total 100) di `src/constants/academic.js`. Tidak menambah kolom bobot pada `Quiz`/`Exam`; bila kelak bobot perlu dikonfigurasi, dibuat pekerjaan terpisah dengan migrasi dan persetujuan produk.

7. **Komponen nilai yang belum ada wajib eksplisit.**
   `components.assignment` = rata-rata berbobot `Assignment.weight_percentage` dari submission yang sudah dinilai; `components.quiz` = rata-rata skor kuis terbit; `components.attendance` = persentase kehadiran; `components.uts`/`uas` = skor attempt ujian. Bila tidak ada aktivitas terkait, komponen bernilai `null`; `final_score` bernilai `null` dan `is_complete = false` — **tidak** diisi 0 secara diam-diam. Bila aktivitas ada tetapi mahasiswa tidak mengumpulkan, komponen bernilai `0`.

8. **Ekspor adalah streaming read-only.**
   `csv` dihasilkan native (UTF-8 + BOM, escaping RFC 4180). `xlsx` memakai library `exceljs` **hanya jika** dependensi disetujui pada Fase 0; bila belum, endpoint mengembalikan `400 format xlsx belum tersedia`. Ekspor tidak pernah memutasi data dan dibatasi jumlah baris (mis. 10.000) untuk mencegah beban tak terbatas.

9. **Monitoring Admin bersifat agregasi read-only.**
   `GET /api/admin/monitoring` menghitung metrik dari tabel yang ada (kelas, enrollment, tugas, submission, kuis, ujian, presensi) dan feed aktivitas dari `audit_logs`. Tidak ada tabel materialized view pada MVP 5; optimasi indeks dicatat sebagai risiko.

10. **Kontrak baru aditif dan terpusat di OpenAPI.**
    Endpoint `exams` memakai `ExamService` mandiri di atas tabel `Quiz` (bukan pembungkus tipis ke `QuizService`), sedangkan relasi attempt ujian tetap memakai permukaan `/exam-attempts`; endpoint kuis lama tetap berfungsi. OpenAPI naik dari `1.4.1` → **`1.5.0`**, dan `REQUIRED_OPERATIONS` di `tests/openapi.js` wajib diperbarui agar coverage dua arah tetap hijau.

11. **Notifikasi ujian memakai mesin notifikasi yang sama.**
    Tambahkan `NotificationType.EXAM_PUBLISHED`; publish ujian mengirim notifikasi ber-deep-link `/classes/:classId/exams/:examId` dengan dedupe `exam:<examId>:published`. Nilai ujian dirilis memakai `GRADE_PUBLISHED` yang sudah ada.

---

## 3. Spesifikasi Teknis

### 3.1 Skema Database & Migrasi (Fase 0)

**Perubahan skema (satu migrasi):**

```prisma
enum AssessmentType {
  QUIZ
  UTS
  UAS
}

model Quiz {
  // ... field yang ada
  assessment_type AssessmentType @default(QUIZ)
  @@index([assessment_type])
}

enum NotificationType {
  // ... nilai yang ada
  EXAM_PUBLISHED
}
```

- Nama migrasi: `add_elearning_mvp5_exam_assessment_type`.
- Migrasi bersifat **aditif**; seluruh baris `quizzes` lama otomatis `QUIZ`.
- Tidak ada tabel baru. Rekap nilai dan progres dihitung dari data yang ada.
- Terapkan ke `rpl_lms` (operasional) dan `rpl_review` (uji); catat di README/ops.

**Langkah:**

- [x] Tambahkan `AssessmentType`, `Quiz.assessment_type`, indeks, dan `NotificationType.EXAM_PUBLISHED` pada `prisma/schema.prisma`.
- [x] Buat migrasi `add_elearning_mvp5_exam_assessment_type`; verifikasi `npx prisma migrate status` tanpa drift.
- [x] Tambahkan `GRADE_WEIGHTS`, `EXAM_MEETING_NUMBERS`, dan helper komponen nilai pada `src/constants/academic.js`.
- [x] Perbarui `prisma/seed.js` bila perlu (tidak wajib: kuis demo tetap `QUIZ` tanpa modifikasi destruktif).

### 3.2 Konfigurasi & Perhitungan Eligibility (Fase 0)

**Modul baru:** `src/modules/exams/examEligibility.service.js` (fungsi murni + query Prisma).

**Fungsi murni yang wajib diuji tanpa database:**

```text
computeEligibility({ attended, totalSessions, thresholdPercentage })
  → { attendance_percentage, threshold_percentage, eligible, reason,
      sessions_needed, shortfall_percentage }
```

**Aturan:**

- `attendance_percentage = totalSessions > 0 ? round2(attended / totalSessions * 100) : 0`.
- `eligible = totalSessions > 0 && attendance_percentage >= threshold_percentage` (batas inklusif).
- `sessions_needed = max(0, ceil(thresholdPercentage / 100 * totalSessions) - attended)`.
- `reason`: `null` bila eligible; `"Belum ada sesi presensi"` bila `totalSessions = 0`; `"Persentase kehadiran di bawah ambang batas"` bila tidak eligible.
- Status yang dihitung **HADIR**; `SAKIT`/`IZIN`/`ALPA` tidak menambah kehadiran (sesuai BR-012 & rekap MVP 2).
- Query sesi dibatasi pada kelas dan `meeting_number < exam.meeting_number`, `meeting.is_exam = false`.

**Langkah:**

- [x] Implementasikan `computeEligibility` murni + `getExamEligibility({ user, classId, examId })`.
- [x] Ganti hardcode ambang di `src/modules/classes/user-classes.service.js` dengan `ConfigService.getAttendanceThreshold()`.
- [x] Pastikan `GET /api/classes/:classId` dan `GET /api/classes/:classId/meetings` menampilkan `attendance_required_percentage` dari konfigurasi (bukan 70 statis).
- [x] Tambahkan unit test batas `69.99 / 70.00 / 70.01`, `totalSessions = 0`, dan ambang 0/100.
- [x] Dokumentasikan rumus pada komentar service dan Bab 9.

### 3.3 Manajemen UTS/UAS (Fase 1)

**Endpoint (dipasang pada `app.js`):**

| Method | Endpoint | Peran | Perilaku |
|---|---|---|---|
| `GET` | `/api/classes/:classId/exams` | Mahasiswa (enrolled), Dosen (pengampu), Admin | Daftar UTS/UAS kelas + `eligibility` ringkas untuk mahasiswa |
| `POST` | `/api/meetings/:meetingId/exams` | Dosen (pengampu), Admin | Buat ujian; hanya P-8/P-16; `assessment_type` dari `meeting.exam_type` |
| `GET` | `/api/exams/:id` | Mahasiswa, Dosen, Admin | Detail ujian (kunci jawaban tidak dikirim ke mahasiswa) |
| `PUT` | `/api/exams/:id` | Dosen, Admin | Ubah metadata/jendela waktu/durasi |
| `DELETE` | `/api/exams/:id` | Dosen, Admin | Hapus ujian bila belum ada attempt |
| `PATCH` | `/api/exams/:id/publish` | Dosen, Admin | Publikasi/nonaktifkan + notifikasi `EXAM_PUBLISHED` |
| `POST` | `/api/exams/:id/questions` | Dosen, Admin | Tambah butir soal (reuse logika kuis) |
| `PUT` | `/api/exams/:id/questions/:questionId` | Dosen, Admin | Ubah butir soal |
| `DELETE` | `/api/exams/:id/questions/:questionId` | Dosen, Admin | Hapus butir soal |

**Payload create:**

```json
{
  "title": "UTS Pemrograman Web",
  "instructions": "Kerjakan seluruh soal...",
  "duration_minutes": 90,
  "open_at": "2026-11-20T08:00:00+07:00",
  "close_at": "2026-11-20T10:00:00+07:00",
  "is_published": false
}
```

**Validasi & aturan:**

- Pertemuan harus ada, `is_exam = true`, dan `exam_type ∈ {UTS, UAS}`; selain itu `400`.
- `duration_minutes` 1–300; `open_at < close_at`; jendela waktu tidak boleh melewati `scheduled_at` pertemuan? **Tidak** dibatasi pada MVP 5 (dosen boleh menjadwalkan ulang), tetapi dicatat di audit.
- Satu ujian per `(class, assessment_type)` → `409` *"UTS/UAS untuk kelas ini sudah ada"*.
- Publish hanya bila memiliki minimal satu soal; selain itu `400`.
- Seluruh mutasi mencatat audit: `CREATE_EXAM`, `UPDATE_EXAM`, `DELETE_EXAM`, `PUBLISH_EXAM`, `CREATE_EXAM_QUESTION`, `UPDATE_EXAM_QUESTION`, `DELETE_EXAM_QUESTION`.
- Kuis reguler tetap **tidak boleh** dibuat pada pertemuan ujian (perilaku MVP 4 dipertahankan); ujian memakai endpoint `exams`.

**Langkah:**

- [x] Tambahkan `AUDIT_ENTITIES.EXAMS` (`exams`) dan `EXAM_AUDIT_ACTIONS`.
- [x] Buat `src/modules/exams/exam.service.js` mandiri di atas tabel `Quiz` dengan validasi P-8/P-16, isolasi `assessment_type`, guard mutasi/unpublish saat ada attempt, dan serializable duplicate-check.
- [x] Buat DTO Zod (`exam.dto.js`) untuk create/update/publish/soal (termasuk durasi 1–300 menit & validasi opsi update).
- [x] Buat route/controller dengan RBAC + ownership yang sama seperti kuis.
- [x] Tambahkan notifikasi `EXAM_PUBLISHED` (dedupe per ujian).
- [x] Perbarui OpenAPI + `REQUIRED_OPERATIONS`.
- [x] Tes integrasi CRUD, RBAC, validasi pertemuan, duplikasi sekuensial/paralel, isolasi kuis-ujian, mutasi setelah attempt, validasi opsi, publish tanpa soal, dan audit.

### 3.4 Gatekeeping & Pelaksanaan Ujian (Fase 2)

**Endpoint:**

| Method | Endpoint | Peran | Perilaku |
|---|---|---|---|
| `GET` | `/api/classes/:classId/exams/:examId/eligibility` | Mahasiswa (own), Dosen, Admin | `{ eligible, attendance_percentage, threshold_percentage, attended, total_sessions, sessions_needed, shortfall_percentage, reason }` |
| `POST` | `/api/exams/:id/attempts` | Mahasiswa (enrolled) | Buat/lanjutkan attempt; **403 fail-closed** bila tidak eligible |
| `GET` | `/api/exams/:id/attempts` | Dosen, Admin | Roster/monitoring seluruh mahasiswa (termasuk `NOT_STARTED`) + sisa waktu |
| `GET` | `/api/exams/:id/attempts/export` | Dosen, Admin | CSV roster ujian |
| `GET` | `/api/exam-attempts/:attemptId` | Mahasiswa (own), Dosen, Admin | Detail attempt + jawaban |
| `PUT` | `/api/exam-attempts/:attemptId/answers` | Mahasiswa (own) | Simpan jawaban parsial (autosave) |
| `POST` | `/api/exam-attempts/:attemptId/submit` | Mahasiswa (own) | Submit; PG dinilai otomatis, esai menunggu dosen |
| `PUT` | `/api/exam-attempts/:attemptId/grade` | Dosen, Admin | Nilai esai (poin + feedback) |

**Aturan gatekeeping:**

- Diperiksa **sebelum** attempt dibuat dan **sebelum** melanjutkan attempt `IN_PROGRESS`.
- Respons `403` memakai envelope standar dengan `message` yang dapat ditampilkan:
  *"Akses ujian terkunci. Persentase kehadiran Anda (60%) tidak memenuhi ambang batas minimum (70%)"*.
- `data` menyertakan objek eligibility agar frontend tidak perlu menghitung ulang.
- Perubahan ambang oleh Admin langsung memengaruhi request berikutnya (tanpa cache lintas request).
- Mahasiswa non-enrolled → `403`; ujian draft → `404` untuk mahasiswa.

**Perilaku attempt (reuse mesin kuis):**

- `deadline_at = min(now + duration, close_at)` dihitung server; timer tidak dapat dimanipulasi klien.
- Auto-submit lazy saat `deadline_at` lewat (konsisten dengan MVP 4).
- `P2002` pada start paralel ditangani (baca ulang attempt; audit sekali).
- Skor dihitung dari total poin seluruh soal; esai kosong tetap dinilai 0 saat dosen menilai (R-01 dipertahankan).
- Roster memuat `NOT_STARTED` dan `eligible` per mahasiswa.
- Audit: `START_EXAM_ATTEMPT`, `SUBMIT_EXAM_ATTEMPT`, `GRADE_EXAM_ATTEMPT`.

**Langkah:**

- [x] Buat `examAttempt.service.js` sebagai service terdedikasi (pola `ExamService`; deviasi dari frasa "delegasi `QuizAttemptService`" — lihat §9.3) dengan `assessment_type` terverifikasi dan gatekeeping; aturan penilaian inti didelegasikan ke modul bersama `attemptRules.js`.
- [x] Tambahkan penolakan eligibility pada start/lanjutkan attempt.
- [x] Buat endpoint eligibility + roster/export/monitoring.
- [x] Pastikan `exam-attempts` tidak dapat dipakai untuk kuis reguler dan sebaliknya (cek `assessment_type`).
- [x] Tambahkan tes: eligible 70.00 tepat, 69.99 ditolak, 0 sesi ditolak, ambang diubah Admin, attempt paralel, autosave, submit, grading esai, RBAC, audit.
- [x] Perbarui OpenAPI + `REQUIRED_OPERATIONS`.

### 3.5 Rekap Nilai, Progres & Ekspor (Fase 3)

**Endpoint:**

| Method | Endpoint | Peran | Perilaku |
|---|---|---|---|
| `GET` | `/api/classes/:classId/grade-recap` | Mahasiswa (own), Dosen, Admin | Komponen + nilai akhir + eligibility UTS/UAS per mahasiswa |
| `GET` | `/api/classes/:classId/grade-recap/export?format=csv\|xlsx` | Dosen, Admin | Unduh rekap; `Content-Disposition` sesuai format |
| `GET` | `/api/classes/:classId/progress` | Mahasiswa (own), Dosen, Admin | Progres aktivitas per mahasiswa |

**Respons `grade-recap` (ringkas):**

```json
{
  "class_id": "...",
  "academic_year": "2026/2027",
  "semester": "ganjil",
  "weights": { "assignment": 30, "quiz": 20, "attendance": 10, "uts": 20, "uas": 20 },
  "items": [
    {
      "student_id": "...",
      "nim": "2024001001",
      "full_name": "...",
      "components": { "assignment": 85.0, "quiz": 78.5, "attendance": 71.43, "uts": 80.0, "uas": null },
      "final_score": null,
      "is_complete": false,
      "eligibility": {
        "uts": { "eligible": true, "attendance_percentage": 71.43, "threshold_percentage": 70 },
        "uas": { "eligible": true, "attendance_percentage": 71.43, "threshold_percentage": 70 }
      }
    }
  ],
  "meta": { "total_students": 10, "generated_at": "...", "server_time": "..." }
}
```

**Aturan komponen (lihat Keputusan 7):**

- `assignment` = `Σ(score × weight_percentage) / Σ(weight_percentage)` untuk submission berstatus dinilai; hanya tugas `is_published = true`.
- `quiz` = rata-rata `QuizAttempt.score` untuk kuis `is_published = true` dan `assessment_type = QUIZ`; attempt belum dinilai (esai) membuat komponen `null` hingga selesai dinilai.
- `attendance` = persentase HADIR dari sesi yang pernah dibuka (sama dengan rekap MVP 2).
- `uts` / `uas` = `score` attempt ujian; `null` bila belum ada attempt/nilai.
- `final_score = Σ(component × weight) / 100` bila **seluruh** komponen non-null; selain itu `null`.
- Nilai dibulatkan 2 desimal (`round2`), konsisten dengan kuis.

**Matriks keputusan `null` vs `0` (wajib dipatuhi backend maupun frontend):**

| Kondisi data | Nilai komponen | Alasan |
|---|---|---|
| Tidak ada tugas terbit | `null` | Belum ada aktivitas tugas |
| Ada tugas terbit, mahasiswa tidak punya submission sama sekali | `0` | Aktivitas ada, tidak dikumpulkan |
| Submission ada, seluruhnya belum dinilai | `null` | Menunggu penilaian dosen |
| Sebagian submission sudah dinilai | rata-rata berbobot dari yang dinilai (submission kosong/belum dinilai tidak menambah penyebut) | Mengikuti rumus §3.5 |
| Tidak ada kuis terbit | `null` | Belum ada aktivitas kuis |
| Ada kuis terbit, tanpa attempt | `0` | Aktivitas ada, tidak dikerjakan |
| Ada attempt kuis yang belum dinilai (esai) | `null` | Menunggu penilaian |
| Belum ada sesi presensi dibuka | `null` | Belum ada aktivitas presensi |
| Ujian UTS/UAS belum dibuat | `null` | Bukan `0`/`false` |
| Ujian ada tetapi belum ada attempt / belum dinilai | `null` | Menunggu pengerjaan/penilaian |
| `final_score` | `null` kecuali kelima komponen non-null | Tidak ada nilai akhir parsial |
| `eligibility.uts`/`uas` | `null` bila ujian belum dibuat (atau belum terbit bagi mahasiswa) | Membedakan "tidak ada ujian" dari "tidak eligible" |

Catatan konsistensi presensi: komponen `attendance` pada rekap memakai **seluruh sesi presensi yang pernah dibuka** (sama dengan rekap MVP 2), sedangkan `eligibility` memakai sesi reguler sebelum pertemuan ujian. Keduanya sengaja berbeda dan didokumentasikan agar frontend tidak membandingkan angkanya secara langsung.

**Progres (`progress`):**

```json
{
  "items": [
    {
      "student_id": "...",
      "nim": "...",
      "progress": {
        "attendance": { "completed": 5, "total": 7, "percentage": 71.43 },
        "assignments": { "completed": 3, "total": 4, "percentage": 75.0 },
        "quizzes": { "completed": 2, "total": 3, "percentage": 66.67 },
        "exams": { "completed": 1, "total": 2, "percentage": 50.0 }
      },
      "overall_percentage": 66.67
    }
  ]
}
```

- "completed" = presensi `HADIR`, submission terkumpul, atau attempt kuis/ujian berstatus `SUBMITTED`/`GRADED`; attempt `IN_PROGRESS` **tidak** dihitung selesai. "total" = aktivitas terbit yang relevan.
- Kategori tanpa aktivitas (`total = 0`) mengirim `percentage: null`; `overall_percentage` adalah rata-rata kategori yang non-null (bukan dihitung sebagai 0). Bila seluruh kategori kosong, `overall_percentage = null`.
- Tidak ada pelacakan "materi dibaca" pada MVP 5; progres materi ditandai `null` dan dijelaskan di handoff.
- Mahasiswa hanya menerima barisnya sendiri (BR-003).

**Ekspor:**

- CSV: header `NIM,Nama,Tugas,Kuis,Presensi,UTS,UAS,Nilai Akhir,Eligible UTS,Eligible UAS`.
- Nilai kosong ditulis sebagai sel kosong (bukan `0`/`—`), konsisten dengan ekspor roster ujian; BOM UTF-8 disertakan agar Excel membaca UTF-8.
- `xlsx`: `400` eksplisit selama dependensi `exceljs` belum disetujui; format lain ditolak `400`.
- Nama file: `rekap-nilai-<kode-kelas>-<tahun>-<semester>.csv`.
- Audit ekspor tidak wajib (read-only), tetapi dicatat pada log aplikasi.

**Filter akademik:** `academic_year` dan `semester` opsional. Bila dikirim dan tidak cocok dengan kelas, endpoint mengembalikan `400` (bukan mengabaikan filter) agar frontend tidak menampilkan data kelas lain.

**Langkah:**

- [x] Implementasikan `gradeRecap.service.js` dengan query agregat terbatas pada kelas.
- [x] Implementasikan `progress.service.js` (reuse rekap/presensi/attempt).
- [x] Implementasikan ekspor CSV (+ XLSX ditunda) dengan batas baris aman (10.000 baris).
- [x] Tambahkan tes: bobot tugas tidak 100%, submission belum dinilai, esai belum dinilai, mahasiswa tanpa submission, kelas tanpa aktivitas, RBAC, format CSV, filter akademik.
- [x] Perbarui OpenAPI + `REQUIRED_OPERATIONS`.

### 3.6 Monitoring Admin & Audit Lanjutan (Fase 4)

**Endpoint:**

| Method | Endpoint | Peran | Perilaku |
|---|---|---|---|
| `GET` | `/api/admin/monitoring?academic_year&semester&page&limit` | Admin | Agregat lintas kelas + tabel kelas + at-risk students |
| `GET` | `/api/admin/audit-logs/export?format=csv` | Admin | Ekspor audit dengan filter yang sama seperti list |

**Respons monitoring (ringkas):**

```json
{
  "summary": {
    "total_classes": 2,
    "total_students": 10,
    "total_lecturers": 3,
    "active_assignments": 6,
    "published_quizzes": 4,
    "published_exams": 2,
    "submission_rate": 68.5,
    "quiz_completion_rate": 55.0,
    "exam_completion_rate": 40.0,
    "average_attendance_percentage": 71.2,
    "at_risk_students": 3
  },
  "classes": [
    { "class_id": "...", "course": "TIF101", "class_name": "TI-A", "lecturer": "...",
      "enrolled": 10, "submission_rate": 70.0, "average_attendance": 72.1, "at_risk": 1 }
  ],
  "recent_activity": [ { "action": "...", "entity": "...", "created_at": "..." } ],
  "meta": { "page": 1, "limit": 20, "total": 2, "server_time": "..." }
}
```

**Aturan:**

- Read-only; hanya Admin.
- `at_risk` = mahasiswa dengan persentase kehadiran < ambang konfigurasi.
- Feed aktivitas diambil dari `audit_logs` (maks. 20 terbaru, field sensitif disaring).
- Ekspor audit menghormati filter list, maks. 10.000 baris, `text/csv` + BOM.
- Tidak ada endpoint mutasi baru di fase ini.

**Langkah:**

- [x] Implementasikan `monitoring.service.js` (agregasi + paginasi kelas).
- [x] Implementasikan `audit-log.controller.export` + streaming CSV.
- [x] Tambahkan tes: RBAC non-admin 403, filter akademik, metrik konsisten dengan data uji, ekspor audit, tanpa kebocoran field sensitif.
- [x] Perbarui OpenAPI + `REQUIRED_OPERATIONS`.

### 3.7 OpenAPI & Kontrak

- Naikkan versi `docs/openapi.yaml` menjadi **1.5.0**.
- Daftarkan seluruh operasi baru pada `REQUIRED_OPERATIONS` dan `PUBLIC_OPERATIONS` (bila ada) di `tests/openapi.js`.
- Setiap operasi mutasi wajib memiliki `requestBody` + skema Zod yang sesuai.
- Skema respons baru: `ExamSummary`, `ExamDetail`, `ExamEligibility`, `ExamAttempt`, `GradeRecap`, `StudentProgress`, `AdminMonitoring`.
- Semua endpoint non-publik mendeklarasikan `security: bearerAuth`.
- `phase6.test.js` wajib hijau tanpa perubahan asersi yang melemahkan cakupan.

---

## 4. Struktur Berkas yang Tersentuh

| Area | Berkas | Fase |
|---|---|---|
| Skema | `backend/prisma/schema.prisma`, `backend/prisma/migrations/*` | 0 |
| Konstanta | `backend/src/constants/academic.js`, `backend/src/constants/auditEntities.js` | 0–1 |
| Eligibility | `backend/src/modules/exams/examEligibility.service.js` | 0 |
| Ujian | `backend/src/modules/exams/exam.service.js`, `exam.controller.js`, `exam.routes.js`, `exam.dto.js` | 1 |
| Attempt ujian | `backend/src/modules/exams/examAttempt.service.js`, `examAttempt.controller.js`, `examAttempt.dto.js` | 2 |
| Rekap/progres | `backend/src/modules/exams/gradeRecap.service.js`, `progress.service.js`, `export.service.js` | 3 |
| Monitoring | `backend/src/modules/monitoring/monitoring.service.js`, `monitoring.controller.js`, `monitoring.routes.js` | 4 |
| Audit | `backend/src/modules/audit-log/audit-log.controller.js`, `audit-log.routes.js`, `audit-log.service.js` | 4 |
| Notifikasi | `backend/src/modules/notifications/notification.templates.js`, pemanggil exam service | 1 |
| Kelas | `backend/src/modules/classes/user-classes.service.js` | 0 |
| App | `backend/src/app.js` | 1–4 |
| Dokumentasi | `backend/docs/openapi.yaml`, `backend/README.md`, `README.md`, `RTM.md`, `TEST_PLAN.md` | 5 |
| Tes | `backend/tests/mvp5-phase0..5.test.js`, `backend/tests/openapi.js`, `backend/tests/phase6.test.js` | 0–5 |

---

## 5. Tahapan Eksekusi (Roadmap)

**Aturan pokok:**

- **Sekuensial (wajib urut):** `Fase 0 → Fase 1 → Fase 2 → Fase 3 → Fase 4 → Fase 5`.
- **Fase 0 adalah prasyarat teknis** untuk seluruh fase lain (skema, konstanta, eligibility murni).
- **Fase 1 dan Fase 2 adalah inti MVP 5** dan menjadi gerbang "ujian dapat dilaksanakan".
- **Fase 3 dan Fase 4** boleh dipecah per PR setelah Fase 2 stabil, tetapi tidak boleh ditandai `✅` sebelum kontrak OpenAPI-nya diperbarui.
- **Fase 5 selalu terakhir** karena memvalidasi regresi, OpenAPI, dan handoff.

| Fase | Sifat | Prasyarat | Isi |
|---|---|---|---|
| 0 — Skema & Eligibility | Sekuensial | MVP 4 selesai | `AssessmentType`, migrasi, `GRADE_WEIGHTS`, `computeEligibility`, konsumsi `ConfigService` |
| 1 — Manajemen Ujian | Sekuensial | Fase 0 | CRUD ujian, soal, publish, notifikasi, audit |
| 2 — Gatekeeping & Pelaksanaan | Sekuensial | Fase 1 | Eligibility endpoint, start/submit/grade, roster, auto-submit, concurrency |
| 3 — Rekap Nilai, Progres & Ekspor | Sekuensial | Fase 2 | `grade-recap`, `progress`, CSV/XLSX |
| 4 — Monitoring Admin & Audit | Paralel dengan 3 (opsional) | Fase 2 | `admin/monitoring`, ekspor audit |
| 5 — Regresi, Kontrak & Handoff | Sekuensial (penutup) | Fase 0–4 | Tes penuh, OpenAPI 1.5.0, RTM/TEST_PLAN, handoff |

---

### Fase 0: Skema, Konfigurasi & Eligibility (✅)

**Mulai:** 2026-11-29 **Selesai:** 2026-11-29

- [x] Tambahkan `AssessmentType`, `Quiz.assessment_type`, indeks, dan `NotificationType.EXAM_PUBLISHED`.
- [x] Buat migrasi `add_elearning_mvp5_exam_assessment_type`; verifikasi tanpa drift.
- [x] Tambahkan `GRADE_WEIGHTS` + helper komponen nilai di `constants/academic.js`.
- [x] Implementasikan `computeEligibility` murni + `getExamEligibility`.
- [x] Ganti hardcode ambang 70 di `user-classes.service.js` dengan `ConfigService.getAttendanceThreshold()`.
- [x] Tambahkan `mvp5-phase0.test.js`: batas 69.99/70.00/70.01, 0 sesi, ambang 0/100, respons kelas mengikuti config.
- [x] Jalankan `npm test` → tidak ada regresi MVP 1–4.

**Definition of Done fase:** skema termigrasi tanpa drift; eligibility dapat diuji sebagai fungsi murni; tidak ada lagi jalur yang memakai ambang hardcoded.

---

### Fase 1: Manajemen UTS/UAS (✅)

**Mulai:** 2026-11-29 **Selesai:** 2026-11-29

- [x] Tambahkan `AUDIT_ENTITIES.EXAMS` (`exams`) + `EXAM_AUDIT_ACTIONS`.
- [x] Implementasikan `exam.service.js` (validasi P-8/P-16, satu UTS/UAS per kelas, isolasi kuis-ujian, guard mutasi/unpublish setelah attempt).
- [x] Buat DTO, controller, dan route `/classes/:classId/exams`, `/meetings/:meetingId/exams`, `/exams/:id`, publish, dan soal.
- [x] Tambahkan notifikasi `EXAM_PUBLISHED` ber-deep-link + dedupe.
- [x] Perbarui OpenAPI 1.5.0 (operasi ujian) + `REQUIRED_OPERATIONS`.
- [x] Tambahkan `mvp5-phase1.test.js`: 5 pengujian (CRUD, isolasi kuis-ujian, guard mutasi attempt, validasi opsi update, duplikasi paralel).
- [x] Jalankan `npm test`.

**Definition of Done fase:** dosen dapat membuat, menyunting, menerbitkan, dan menghapus ujian beserta soalnya; seluruh mutasi tercatat dan terdokumentasi.

---

### Fase 2: Gatekeeping & Pelaksanaan Ujian (✅)

**Mulai:** 2026-11-30 **Selesai:** 2026-11-30

- [x] Implementasikan endpoint eligibility per kelas/ujian.
- [x] Implementasikan start/lanjutkan attempt dengan penolakan `403` fail-closed.
- [x] Implementasikan autosave, submit, auto-submit, dan penilaian esai (reuse kuis).
- [x] Implementasikan roster/monitoring ujian (`NOT_STARTED`, sisa waktu) + ekspor CSV.
- [x] Tangani `P2002` start paralel dan audit sekali.
- [x] Perbarui OpenAPI + `REQUIRED_OPERATIONS`.
- [x] Tambahkan `mvp5-phase2.test.js`: eligible tepat batas, di bawah ambang, 0 sesi, perubahan ambang, paralel, autosave, submit, grading, RBAC, audit.
- [x] Jalankan `npm test`.

**Definition of Done fase:** tidak ada request start ujian yang lolos tanpa eligibility server; ujian dapat dikerjakan dan dinilai end-to-end.

---

### Fase 3: Rekap Nilai, Progres & Ekspor (✅)

**Mulai:** 2026-11-30 **Selesai:** 2026-11-30

- [x] Implementasikan `gradeRecap.service.js` (komponen, bobot, `null` eksplisit, eligibility).
- [x] Implementasikan `progress.service.js`.
- [x] Implementasikan ekspor CSV (dan XLSX bila dependensi disetujui).
- [x] Perbarui OpenAPI + `REQUIRED_OPERATIONS`.
- [x] Tambahkan `mvp5-phase3.test.js`: bobot tugas, submission belum dinilai, esai belum dinilai, mahasiswa tanpa aktivitas, filter akademik, RBAC, format ekspor.
- [x] Jalankan `npm test`.

**Definition of Done fase:** nilai akhir hanya dikirim backend, dapat diaudit komponennya, dan dapat diekspor tanpa data palsu.

---

### Fase 4: Monitoring Admin & Audit Lanjutan (✅)

**Mulai:** 2026-12-01 **Selesai:** 2026-12-01

- [x] Implementasikan `GET /api/admin/monitoring` (agregat + paginasi + at-risk).
- [x] Implementasikan ekspor audit CSV dengan filter yang sama seperti list.
- [x] Pastikan tidak ada field sensitif (hash/token) pada respons dan ekspor.
- [x] Perbarui OpenAPI + `REQUIRED_OPERATIONS`.
- [x] Tambahkan `mvp5-phase4.test.js`: RBAC, filter, konsistensi metrik, ekspor, penyaringan field.
- [x] Jalankan `npm test`.

**Definition of Done fase:** Admin dapat memantau aktivitas lintas kelas dan mengekspor audit tanpa membebani jalur transaksi.

---

### Fase 5: Regresi, Kontrak & Handoff (✅)

**Mulai:** 2026-12-01 **Selesai:** 2026-12-01

- [x] Jalankan `npm test` penuh dan catat jumlah akhir — **361/361 lulus, 64 suite, 0 gagal, 0 skip** (baseline 350 + 11 pengujian baru pasca-baseline; target ≥354 terpenuhi).
- [x] Jalankan `npx prisma validate` dan `prisma migrate status` — schema valid; `rpl_review` *up to date* (8 migrasi); `rpl_lms` tidak memiliki riwayat `_prisma_migrations` tetapi `migrate diff` kosong (tanpa drift; lihat catatan Bab 10).
- [x] Finalisasi OpenAPI **1.5.0** dan pastikan `tests/phase6.test.js` hijau (13 pengujian kontrak + isolasi DB + RBAC/audit).
- [x] Sinkronkan `RTM.md` (FR-026/027/028/042/043/050/051/055/056/058, BR-012) dan `TEST_PLAN.md` (lingkup MVP 5, baseline, matriks ketertelusuran).
- [x] Perbarui `README.md` root & `backend/README.md` (status MVP 5 selesai, migrasi baru, endpoint, catatan operasional).
- [x] Tulis ringkasan handoff frontend pada Bab 9.6.
- [x] Perbarui tabel status 8.1 dan tambahkan baris log 8.2.

---

## 6. Rencana Pengujian (Test Matrix)

| Tes | Berkas | Skenario | Ekspektasi |
|---|---|---|---|
| T5-01 | `mvp5-phase0.test.js` | Kehadiran 69.99% vs ambang 70% | `eligible=false`, `reason` terisi |
| T5-02 | `mvp5-phase0.test.js` | Kehadiran tepat 70.00% | `eligible=true` (batas inklusif) |
| T5-03 | `mvp5-phase0.test.js` | Belum ada sesi presensi | `eligible=false`, `reason="Belum ada sesi presensi"` |
| T5-04 | `mvp5-phase0.test.js` | Ambang diubah Admin ke 60% | Eligibility & respons kelas mengikuti 60% |
| T5-05 | `mvp5-phase1.test.js` | Buat ujian pada P-8/P-16 | 201, `assessment_type` UTS/UAS |
| T5-06 | `mvp5-phase1.test.js` | Buat ujian pada pertemuan reguler | 400 |
| T5-07 | `mvp5-phase1.test.js` | Dua UTS pada kelas yang sama | 409 |
| T5-08 | `mvp5-phase1.test.js` | Publish tanpa soal | 400 |
| T5-09 | `mvp5-phase1.test.js` | Dosen non-pengampu / mahasiswa mengelola ujian | 403 |
| T5-10 | `mvp5-phase1.test.js` | Publish ujian | Notifikasi `EXAM_PUBLISHED` + deep-link, dedupe |
| T5-11 | `mvp5-phase2.test.js` | Start ujian eligible | 201, `deadline_at` dari server |
| T5-12 | `mvp5-phase2.test.js` | Start ujian tidak eligible | 403 + detail eligibility |
| T5-13 | `mvp5-phase2.test.js` | Mahasiswa luar kelas | 403 |
| T5-14 | `mvp5-phase2.test.js` | Dua start paralel | Satu attempt, tanpa 500 |
| T5-15 | `mvp5-phase2.test.js` | Submit esai kosong lalu dinilai 0 | Skor sesuai total poin penuh, `GRADED` |
| T5-16 | `mvp5-phase2.test.js` | Roster ujian | Baris `NOT_STARTED` + sisa waktu |
| T5-17 | `mvp5-phase3.test.js` | Rekap nilai dengan bobot tugas tidak 100% | Rata-rata berbobot benar |
| T5-18 | `mvp5-phase3.test.js` | Submission/esai belum dinilai | Komponen `null`, `final_score=null`, `is_complete=false` |
| T5-19 | `mvp5-phase3.test.js` | Mahasiswa tanpa aktivitas | Tidak diisi 0 diam-diam |
| T5-20 | `mvp5-phase3.test.js` | Ekspor CSV | Header & isi sesuai, `text/csv` |
| T5-21 | `mvp5-phase3.test.js` | Progres mahasiswa | Persentase konsisten dengan data |
| T5-22 | `mvp5-phase4.test.js` | Monitoring non-admin | 403 |
| T5-23 | `mvp5-phase4.test.js` | Monitoring & ekspor audit | Metrik konsisten, tanpa field sensitif |
| T5-24 | `phase6.test.js` | Kontrak OpenAPI 1.5.0 | Seluruh operasi baru terdaftar & tervalidasi |
| T5-25 | `mvp5-phase*` | Audit mutasi ujian/nilai | Baris audit dengan old/new values |

**Target regresi:** baseline **350 lulus** → **≥354 lulus, 0 gagal** (4 tes baru Fase 3; jumlah final dicatat di log).

**Hasil akhir (Fase 5, 2026-12-01):** **361 lulus / 64 suite / 0 gagal / 0 skip** — baseline 350 + 11 pengujian baru pasca-baseline (Fase 3–4; rincian per commit tercatat di Bab 8.2).

---

## 7. Kriteria Keberhasilan (Definition of Done MVP 5 Backend)

1. **UTS/UAS berfungsi end-to-end** — dosen membuat/menerbitkan, mahasiswa mengerjakan, dosen menilai, nilai tersimpan.
2. **Gatekeeping tidak dapat dilewati** — tidak ada jalur start attempt ujian yang lolos tanpa eligibility server; fail-closed saat data tidak tersedia.
3. **Ambang tunggal** — seluruh jalur memakai `attendance.threshold_percentage` dari `ConfigService`; tidak ada hardcode 70 yang tersisa pada respons/gatekeeping.
4. **Rekap nilai akurat & auditable** — komponen dan bobot terdokumentasi; data yang belum ada bernilai `null`, bukan `0` palsu.
5. **Ekspor benar** — CSV sesuai kontrak, menghormati format, tanpa data sensitif.
6. **Monitoring Admin** — agregat lintas kelas dan ekspor audit tersedia, read-only, terpaginasi.
7. **Kontrak konsisten** — OpenAPI 1.5.0 memuat seluruh perubahan; `phase6.test.js` hijau; tidak ada regresi MVP 1–4.
8. **Dokumentasi sinkron** — RTM, TEST_PLAN, README, dan Bab 8–9 dokumen ini diperbarui.

**Kriteria merge:** seluruh fase `✅`, `npm test` hijau, `prisma validate`/`migrate status` bersih, dan OpenAPI 1.5.0 tervalidasi.

---

## 8. Status & Log Progress Pengerjaan

> Bagian ini adalah papan status resmi. Setiap agent **wajib** memperbaruinya sesuai Protokol Bab 0.

### 8.1 Status per Fase

| Fase | Status | Tanggal mulai | Tanggal selesai | Tes terakhir | Catatan / commit |
|---|---|---|---|---|---|
| 0 — Skema & Eligibility | ✅ | 2026-11-29 | 2026-11-29 | `npm test` 339/339 lulus (12/12 phase0) | Skema aditif, migrasi tanpa drift, ambang dinamis di seluruh jalur, revisi review PR #87 |
| 1 — Manajemen Ujian | ✅ | 2026-11-29 | 2026-11-30 | `mvp5-phase1.test.js` 5/5; `npm test` 344/344 lulus | Review PR #90 ditutup: isolasi `assessment_type`, kontrak OpenAPI, guard mutasi/duplikasi, validasi opsi, dan regresi; commit 2f9310c |
| 2 — Gatekeeping & Pelaksanaan | ✅ | 2026-11-30 | 2026-11-30 | `mvp5-phase2.test.js` 6/6; `npm test` 350/350 lulus | Endpoint eligibility, start/lanjutkan 403 fail-closed, autosave/submit, auto-submit deadline, grading esai R-01, roster/CSV, audit log exams, OpenAPI 1.5.0; temuan review PR #99 ditutup + kontrak `graded_at`/kunci jawaban diselaraskan |
| 3 — Rekap Nilai, Progres & Ekspor | ✅ | 2026-11-30 | 2026-11-30 | `mvp5-phase3.test.js` 4/4; `npm test` 354/354 lulus | `grade-recap`, `progress`, ekspor CSV (BOM/RFC 4180), `xlsx` → 400, eligibility batch, RBAC BR-003, filter akademik, isolasi `system_configs`; OpenAPI 1.5.0 |
| 4 — Monitoring Admin & Audit | ✅ | 2026-12-01 | 2026-12-01 | `mvp5-phase4.test.js` 6/6; `npm test` 361/361 lulus | `admin/monitoring` (ringkasan, tabel kelas terpaginasi, at-risk, feed audit) + `admin/audit-logs/export` CSV dengan sanitasi hash/token; OpenAPI 1.5.0; commit cc25acf |
| 5 — Regresi, Kontrak & Handoff | ✅ | 2026-12-01 | 2026-12-01 | `npm test` 361/361 lulus (64 suite); kontrak OpenAPI 1.5.0 hijau | Regresi penuh tanpa drift, RTM/TEST_PLAN/README sinkron, handoff frontend Bab 9.6 |

### 8.2 Log Progress

| Tanggal | Fase | Ringkasan | File utama tersentuh | Hasil tes | Commit |
|---|---|---|---|---|---|
| 2026-11-28 | — | Dokumen rencana MVP 5 backend dibuat (belum ada implementasi); baseline MVP 4 terverifikasi 327/327, 59 suite, migrasi tanpa drift, OpenAPI 1.4.1 | `IMPLEMENTATION_PLAN_MVP5_BACKEND.md` | — | — |
| 2026-11-29 | 0 | Skema AssessmentType dan EXAM_PUBLISHED, migrasi aditif tanpa drift, helper GRADE_WEIGHTS dan pembulatan akademik, computeEligibility murni + ExamEligibilityService, konsumsi ambang ConfigService pada respons kelas/pertemuan, suite mvp5-phase0.test.js | `schema.prisma`, `academic.js`, `examEligibility.service.js`, `user-classes.service.js`, `meeting.service.js`, `mvp5-phase0.test.js` | `npm test` 337/337 lulus, 0 gagal (baseline 327 + 10 baru), 60 suite | `00c3da5` |
| 2026-11-29 | 0 | Menutup review PR #87: dokumentasi rumus eligibility Bab 9.1, kontrak Meeting OpenAPI 1.4.2, normalisasi ambang fail-closed, invariant bobot 100%, tes 0 sesi ambang 0, eliminasi query ganda mahasiswa, dan pemulihan konfigurasi tes | `IMPLEMENTATION_PLAN_MVP5_BACKEND.md`, `openapi.yaml`, `examEligibility.service.js`, `mvp5-phase0.test.js`, `user-classes.service.js` | `npm test` 339/339 lulus (12/12 phase0), 60 suite, 0 gagal | 1685023 |
| 2026-11-29 | 1 | Implementasi Manajemen UTS/UAS: CRUD ujian di atas Quiz, validasi P-8/P-16 dan duplikasi, soal pilihan ganda/esai, publish/tarik publish, notifikasi EXAM_PUBLISHED, audit aksi exam, serta integrasi OpenAPI 1.5.0. Perbaikan tes timeline MVP 4 memakai filter class_id agar isolasi dosen benar. | `exam.service.js`, `exam.dto.js`, `exam.controller.js`, `exam.routes.js`, `mvp5-phase1.test.js`, `mvp4-phase2.test.js`, `openapi.yaml`, `REQUIRED_OPERATIONS` | Fase 1 1/1 lulus; `prisma validate` valid; `npm test` 340/340 lulus, 61 suite, 0 gagal | 8128403 |
| 2026-11-30 | 1 | Menutup temuan review PR #90: isolasi kuis-ujian pada service kuis, attempt, dan timeline; kontrak OpenAPI ExamSummary/UpdateExamQuestionRequest/ExamQuestionResponse; blokir mutasi setelah attempt dan unpublish; validasi opsi soal; guard duplikasi paralel; `mvp4-phase2.test.js` dikembalikan ke versi `main` (perubahan timeline pada commit 8128403 di-revert); regresi integrasi 5/5. | `quiz.service.js`, `quizAttempt.service.js`, `timeline.service.js`, `exam.service.js`, `exam.dto.js`, `auditEntities.js`, `openapi.yaml`, `mvp5-phase1.test.js` | `mvp5-phase1.test.js` 5/5 lulus; `npm test` 344/344 lulus, 61 suite, 0 gagal | `2f9310c` |
| 2026-11-30 | 1 | Menyelaraskan dokumentasi pasca-merge PR #94: urutan §9.1/§9.2, Keputusan 10 memakai `ExamService` mandiri, catatan revert `mvp4-phase2.test.js`, konstanta `EXAM_ASSESSMENT_TYPES` pada eligibility, dan tes isolasi endpoint attempt ujian. | `IMPLEMENTATION_PLAN_MVP5_BACKEND.md`, `examEligibility.service.js`, `mvp5-phase1.test.js` | `mvp5-phase1.test.js` 5/5 lulus; `npm test` 344/344 lulus, 61 suite, 0 gagal | `ea178f3` |
| 2026-11-30 | 2 | Implementasi Fase 2 (Gatekeeping & Pelaksanaan Ujian): endpoint eligibility, start/continue attempt dengan 403 fail-closed dan payload eligibility, autosave, submit, lazy auto-submit saat deadline terlewat, penilaian esai (R-01), monitoring roster (NOT_STARTED + sisa waktu) + ekspor CSV, isolasi assessment_type, audit log START/SUBMIT/AUTO_SUBMIT/GRADE_EXAM_ATTEMPT, kontrak OpenAPI, dan pengujian integrasi penuh. | `examAttempt.service.js`, `examAttempt.dto.js`, `examAttempt.controller.js`, `examAttempt.routes.js`, `exam.routes.js`, `app.js`, `errors.js`, `apiResponse.js`, `error.middleware.js`, `openapi.yaml`, `openapi.js`, `mvp5-phase2.test.js` | `mvp5-phase2.test.js` 4/4 lulus; `npm test` 348/348 lulus, 62 suite, 0 gagal | `152b06c` |
| 2026-11-30 | 2 | Menutup temuan review PR #99: `graded_at` pada ujian PG otomatis, larangan total kebocoran `is_correct`/`answer_key` ke mahasiswa, audit lazy auto-submit yang idempoten, finalisasi lazy pada roster/ekspor/penilaian dosen, delegasi aturan inti ke `attemptRules.js`, BOM UTF-8 CSV, serta tes RBAC/parity. | `examAttempt.service.js`, `examAttempt.controller.js`, `examAttempt.dto.js`, `exam.routes.js`, `attemptRules.js`, `quizAttempt.service.js`, `mvp5-phase2.test.js` | `mvp5-phase2.test.js` 5/5 lulus; `npm test` 349/349 lulus, 62 suite, 0 gagal | `290bedf` |
| 2026-11-30 | 2 | Menutup temuan sisa pasca-merge PR #99: `graded_at` dan `student` pada skema `ExamAttempt`, pemisahan `ExamStudentQuestion` (tanpa kunci) vs `ExamGraderQuestion`, penghapusan `is_correct` dari respons attempt, tes submit PG langsung, perbaikan indentasi serializer, dan finalisasi roster memakai attempt terbaru. | `openapi.yaml`, `examAttempt.service.js`, `mvp5-phase2.test.js`, `IMPLEMENTATION_PLAN_MVP5_BACKEND.md` | `mvp5-phase2.test.js` 6/6 lulus; `npm test` 350/350 lulus, 62 suite, 0 gagal | `4ba9713` |
| 2026-11-30 | 3 | Implementasi Fase 3 (Rekap Nilai, Progres & Ekspor): komponen nilai dari tugas berbobot/kuis/presensi/UTS/UAS dengan `null` eksplisit, `final_score` hanya bila lengkap, eligibility UTS/UAS batch, progres per kategori (attempt `IN_PROGRESS` tidak selesai), ekspor CSV RFC 4180 + BOM, `xlsx` → 400, filter akademik, RBAC BR-003; isolasi `system_configs` di setup tes dan konflik enrollment dikembalikan `409` terstruktur. | `gradeRecap.service.js`, `progress.service.js`, `gradeRecap.controller.js`, `gradeRecap.dto.js`, `gradeRecap.routes.js`, `academicFilter.js`, `csv.js`, `app.js`, `openapi.yaml`, `tests/openapi.js`, `tests/setup.js`, `enrollments.service.js`, `mvp5-phase3.test.js`, `IMPLEMENTATION_PLAN_MVP5_BACKEND.md` | `mvp5-phase3.test.js` 4/4 lulus; `npm test` 354/354 lulus, 63 suite, 0 gagal; `prisma validate` valid; `migrate status` DB uji up to date | `f400b5e` |
| 2026-12-01 | 4 | Implementasi Fase 4 (Monitoring Admin & Audit Lanjutan): `GET /api/admin/monitoring` (ringkasan lintas kelas, tabel kelas terpaginasi, at-risk per ambang `ConfigService`, feed 20 aktivitas audit), `GET /api/admin/audit-logs/export` (CSV filter sama dengan list, batas 10.000 baris, BOM UTF-8, sanitasi rekursif hash/token/storage), RBAC Admin-only, serta kontrak OpenAPI & `REQUIRED_OPERATIONS`. | `monitoring.service.js`, `monitoring.controller.js`, `monitoring.routes.js`, `monitoring.dto.js`, `audit-log.service.js`, `audit-log.controller.js`, `audit-log.routes.js`, `audit-log.validation.js`, `auditSanitizer.js`, `app.js`, `openapi.yaml`, `tests/openapi.js`, `mvp5-phase4.test.js`, `IMPLEMENTATION_PLAN_MVP5_BACKEND.md` | `mvp5-phase4.test.js` 6/6 lulus; `npm test` 361/361 lulus, 64 suite, 0 gagal; `prisma validate` valid; `migrate status` DB uji up to date (8 migrasi) | `cc25acf` |
| 2026-12-01 | 5 | Penutupan MVP 5 backend: regresi penuh 361/361 tanpa drift, verifikasi kontrak OpenAPI 1.5.0, sinkronisasi RTM (FR-026/027/028/042/043/050/051/055/056/058 & BR-012) dan TEST_PLAN (lingkup, baseline, ketertelusuran), pembaruan README root/backend (status, 8 migrasi, endpoint MVP 5, catatan baseline `_prisma_migrations`), serta ringkasan handoff frontend §9.6. | `RTM.md`, `TEST_PLAN.md`, `README.md`, `backend/README.md`, `IMPLEMENTATION_PLAN_MVP5_BACKEND.md` | `npm test` 361/361 lulus, 64 suite, 0 gagal/skip; `prisma validate` valid; `migrate status` `rpl_review` up to date (8 migrasi); `migrate diff` `rpl_lms` kosong (tanpa drift) | belum commit |
**Format acuan baris baru (jangan dihapus; tambahkan baris di bawah tabel):**

```text
| YYYY-MM-DD | <nomor fase> | <ringkasan perubahan> | <file utama> | <perintah + hasil> | <hash singkat / "belum commit"> |
```

### 8.3 Aturan Penutupan Fase

Sebuah fase baru boleh ditandai `✅` bila **semua** syarat berikut terpenuhi:

1. Seluruh butir `[ ]` pada fase tersebut sudah menjadi `[x]`.
2. Pengujian spesifik fase lulus.
3. `npm test` tidak menunjukkan regresi pada suite MVP 1–4.
4. Operasi baru sudah terdokumentasi di OpenAPI dan `phase6.test.js` hijau.
5. Baris log Bab 8.2 sudah ditambahkan dengan hasil tes dan commit.
6. Status di Bab 8.1 sudah diperbarui (tanggal mulai/selesai + catatan).

---

## 9. Handoff Frontend & Catatan Dampak

Bagian ini merangkum kontrak yang **akan** tersedia setelah MVP 5 backend selesai. Sumber kebenaran tetap `backend/docs/openapi.yaml`.

### 9.1 Rumus eligibility (dipakai Fase 2 & 3)

- `attendance_percentage = totalSessions > 0 ? round2(attended / totalSessions * 100) : 0`.
- `eligible = totalSessions > 0 && attendance_percentage >= threshold_percentage` (batas inklusif; bila `totalSessions = 0`, selalu `false`).
- `sessions_needed = max(0, ceil(threshold_percentage * totalSessions / 100) - attended)`.
- `shortfall_percentage = eligible ? 0 : round2(max(0, threshold_percentage - attendance_percentage))`.
- Denominator `totalSessions` hanya sesi presensi yang pernah dibuka pada pertemuan reguler (`is_exam = false`) dengan `meeting_number < exam.meeting_number` (sebelum P-8/P-16).
- Hanya status `HADIR` yang menambah kehadiran; `SAKIT`, `IZIN`, dan `ALPA` tidak menambah kehadiran.

### 9.2 Catatan implementasi Fase 1 dan deviasi desain

- Endpoint UTS/UAS memakai `ExamService` mandiri di atas tabel dan relasi `Quiz`, bukan thin wrapper penuh ke `QuizService`. Keputusan ini menjaga isolasi `assessment_type`, memisahkan konstanta audit (`AUDIT_ENTITIES.EXAMS` dan `EXAM_AUDIT_ACTIONS`) serta notifikasi ujian, dan menegakkan aturan khusus ujian (pertemuan P-8/P-16, cek `close_at` saat publish, serta larangan mutasi/unpublish setelah ada attempt) tanpa mengubah perilaku kuis MVP 4.
- `AUDIT_ENTITIES.EXAMS` menggunakan nilai database `exams`; penamaan plural ini dipakai konsisten pada audit log dan kontrak implementasi.
- Seluruh endpoint kuis dan collector timeline kuis memfilter `assessment_type = QUIZ`, sedangkan endpoint ujian hanya menerima `UTS`/`UAS`. ID silang antar-resource mengembalikan `404` untuk mencegah bypass gatekeeping Fase 2.

### 9.3 Catatan implementasi Fase 2 dan deviasi desain

- `ExamAttemptService` diimplementasikan sebagai service terdedikasi di atas tabel `Quiz`/`QuizAttempt`/`QuizAnswer` (selaras dengan `ExamService` pada Fase 1) untuk menjaga isolasi penuh `assessment_type in (UTS, UAS)`, menyisipkan gatekeeping fail-closed sebelum membuat/melanjutkan attempt, serta mencatat audit pada `AUDIT_ENTITIES.EXAMS` (`START_EXAM_ATTEMPT`, `SUBMIT_EXAM_ATTEMPT`, `AUTO_SUBMIT_EXAM_ATTEMPT`, `GRADE_EXAM_ATTEMPT`) tanpa mengubah perilaku kuis MVP 4. Aturan penilaian inti (poin pilihan ganda, skor 0-100, status SUBMITTED/GRADED, deadline, dan stempel pengumpulan) tidak diduplikasi: kuis dan ujian sama-sama memakai `attemptRules.js` sebagai satu sumber kebenaran.
- `AppError`, `apiResponse.error`, dan `errorHandler` diperluas secara aditif dengan field opsional `data` agar respons `403` gatekeeping dapat mengembalikan objek `eligibility` lengkap sesuai kontrak §3.4.
- Kunci jawaban **tidak pernah** dikirim ke mahasiswa — `answer_key` maupun `is_correct` tetap disaring setelah submit. Kontrak OpenAPI membedakan `ExamStudentQuestion` (tanpa kunci) dan `ExamGraderQuestion` (dengan kunci untuk dosen/Admin), serta mendokumentasikan `graded_at` dan `student` pada `ExamAttempt`. Ujian pilihan ganda yang selesai otomatis langsung berstatus `GRADED` dengan `graded_at` terisi.

### 9.4 Catatan implementasi Fase 3 dan deviasi desain

- Rekap nilai dan progres diimplementasikan sebagai modul read-only di `modules/exams/` (`gradeRecap.service.js`, `progress.service.js`) karena keduanya membaca asesmen UTS/UAS yang tersimpan pada `Quiz`/`QuizAttempt`. Tidak ada tabel baru dan tidak ada migrasi.
- Perhitungan komponen memakai konstanta bersama `ACADEMIC.GRADE_WEIGHTS`, `computeWeightedAssignmentScore`, `computeFinalGrade`, dan `roundAcademicValue` — tidak ada duplikasi rumus di service. `final_score` memakai normalisasi bobot aktual sehingga tetap benar bila total bobot tidak 100.
- Eligibility pada rekap dihitung **batch** dari sesi yang sudah dimuat per kelas (bukan memanggil `ExamEligibilityService` per mahasiswa × ujian), sehingga tidak ada N+1. Rumusnya tetap `computeEligibility` yang sama dengan gatekeeping.
- Bila ujian UTS/UAS belum dibuat, `eligibility.<jenis>` bernilai `null` (bukan `false`). Mahasiswa tidak melihat eligibility ujian yang belum terbit.
- Komponen `attendance` memakai denominator seluruh sesi yang pernah dibuka (konsisten rekap MVP 2), sedangkan eligibility memakai sesi reguler sebelum pertemuan ujian. Perbedaan ini eksplisit di §3.5 dan kontrak OpenAPI.
- `GET /api/classes/:classId/grade-recap/export` mengembalikan `400` untuk `format=xlsx` karena `exceljs` belum disetujui (Keputusan 8); CSV memakai util bersama `src/utils/csv.js` (RFC 4180 + BOM UTF-8) dan sel kosong untuk nilai `null`.
- Rute rekap dipasang sebelum `userClassesRoutes` pada `/api/classes` agar Admin (yang tidak memakai `/api/classes/*` pada MVP 1) tetap dapat mengekspor sesuai §3.5; otorisasi tetap ditegakkan `ensureCanReadClass` dan `requireRole` per operasi.
- Isolasi tes diperkuat: `tests/setup.js` mereset `system_configs` (prefix `attendance.`/`file.`) sebelum setiap berkas uji, dan konflik konkurensi `P2034` pada enrollment yang habis di-retry kini dikembalikan sebagai `409 CONCURRENCY_CONFLICT` yang terstruktur (bukan `500`).

### 9.5 Catatan implementasi Fase 4 (Monitoring & Audit)

- `GET /api/admin/monitoring` bersifat read-only dan hanya untuk Admin. Ringkasan (`summary`) selalu mencakup **seluruh kelas** yang cocok dengan filter `academic_year`/`semester`, sedangkan `classes` dipaginasi (`page`/`limit`, maks. 100).
- Definisi metrik yang dipakai (agar frontend tidak menebak):
  - `submission_rate` = submission / (tugas terbit × mahasiswa terdaftar) × 100;
  - `quiz_completion_rate`/`exam_completion_rate` = attempt berstatus `SUBMITTED`/`GRADED` / (asesmen terbit × mahasiswa terdaftar) × 100;
  - rasio bernilai `null` bila penyebutnya 0 (belum ada aktivitas), bukan `0` palsu;
  - `average_attendance`/`average_attendance_percentage` = rata-rata persentase HADIR per mahasiswa dari sesi yang pernah dibuka (denominator sama dengan rekap MVP 2); mahasiswa tanpa catatan dihitung 0%;
  - `at_risk` = jumlah mahasiswa pada kelas dengan persentase kehadiran **di bawah** ambang `attendance.threshold_percentage`; `at_risk_students` adalah jumlah baris mahasiswa-kelas tersebut, sehingga nilainya sama dengan penjumlahan `classes[].at_risk` pada seluruh kelas terfilter (bukan hanya halaman aktif).
  - `total_students` adalah mahasiswa unik lintas kelas terfilter; `total_lecturers` adalah dosen unik.
- `recent_activity` berisi maksimal 20 audit terbaru dengan field aman (`id`, `action`, `entity`, `entity_id`, `user`, `created_at`) — **tanpa** `old_values`/`new_values`.
- `GET /api/admin/audit-logs/export` memakai filter yang sama dengan daftar (`action`, `entity`, `userId`/`user_id`, `startDate`, `endDate`, `search`, `sortBy`, `sortOrder`), maksimal 10.000 baris (lebih dari itu `400`), dan hanya mendukung `format=csv`. Respons `text/csv` + BOM UTF-8; `old_values`/`new_values` disanitasi rekursif (kunci seperti `password`, `hash`, `token`, `secret`, `storage_name`, `file_path` menjadi `[REDACTED]`).

### 9.6 Ringkasan handoff frontend (final MVP 5 — 2026-12-01)

Status backend: **seluruh Fase 0–5 selesai dan terverifikasi**. Sumber kebenaran kontrak adalah `backend/docs/openapi.yaml` **1.5.0** (divalidasi `tests/phase6.test.js`). Ringkasan yang perlu dipakai tim frontend:

- **Kontrak stabil & aditif:** tidak ada perubahan pada endpoint MVP 1–4. Endpoint kuis reguler tetap berperilaku sama dan tetap menolak pembuatan kuis pada pertemuan ujian (P-8/P-16); ujian memakai permukaan `/exams` + `/exam-attempts`.
- **Gatekeeping tidak dapat dilewati dari UI:** eligibility dan penolakan start selalu dievaluasi server. Frontend wajib memperlakukan kegagalan request eligibility sebagai *tidak eligible* (fail-closed) dan menampilkan `message` + `data.eligibility` dari respons `403`.
- **`null` ≠ `0`:** pada `grade-recap`/`progress`, `null` berarti data belum ada (`—`), sedangkan `0` berarti aktivitas ada tetapi tidak dikerjakan. Jangan mengonversi `null` menjadi `0` di UI.
- **Dua definisi kehadiran (disengaja):** komponen `attendance` rekap memakai seluruh sesi yang pernah dibuka; `eligibility` memakai sesi reguler sebelum pertemuan ujian. Jangan membandingkan keduanya secara langsung.
- **Ekspor:** CSV dikirim sebagai blob (`text/csv` + BOM) dengan `Content-Disposition`; `format=xlsx` mengembalikan `400` sampai dependensi `exceljs` disetujui. Nama file berasal dari server.
- **Kunci jawaban:** respons mahasiswa tidak pernah memuat `answer_key`/`is_correct`; jangan mengandalkan field tersebut di UI mahasiswa.
- **Monitoring:** `summary` mencakup seluruh kelas terfilter, `classes` terpaginasi (`page`/`limit`), dan `recent_activity` maksimal 20 baris tanpa `old_values`/`new_values`.
- **Bukti regresi akhir:** `npm test` → **361/361 lulus, 64 suite, 0 gagal/skip**; `npx prisma validate` valid; `rpl_review` *up to date* (8 migrasi) dan diff `rpl_lms` terhadap schema kosong (tanpa drift).

#### Daftar kontrak utama yang dipakai frontend

1. **Endpoint ujian baru** — `/api/classes/:classId/exams`, `/api/exams/:id`, `/api/exams/:id/publish`, `/api/exams/:id/questions`, `/api/exams/:id/attempts`, `/api/exam-attempts/:attemptId`. Pola meniru kuis MVP 4 sehingga komponen timer/navigator/autosave dapat dipakai ulang.
2. **Eligibility** — `GET /api/classes/:classId/exams/:examId/eligibility` mengembalikan `eligible`, `attendance_percentage`, `threshold_percentage`, `attended`, `total_sessions`, `sessions_needed`, `shortfall_percentage`, dan `reason`. Frontend **tidak** menghitung sendiri dan wajib fail-closed bila request gagal. *Catatan deviasi/signature:* `getExamEligibility({ user, classId, examId, studentId })` mewajibkan `studentId` untuk Dosen/Admin (`400` bila kosong), sedangkan untuk Mahasiswa target otomatis diambil dari record diri sendiri.
3. **Penolakan start** — `POST /api/exams/:id/attempts` mengembalikan `403` dengan detail eligibility bila tidak memenuhi syarat; tampilkan pesan dan alasan dari server.
4. **Rekap nilai** — `GET /api/classes/:classId/grade-recap` mengirim komponen, bobot, nilai akhir, dan eligibility. Nilai `null` berarti data belum tersedia — frontend wajib menampilkan `—`, bukan `0`.
5. **Progres** — `GET /api/classes/:classId/progress` mengirim `attendance`, `assignments`, `quizzes`, `exams`, dan `overall_percentage`. Tidak ada progres "materi dibaca" pada MVP 5.
6. **Ekspor** — CSV/`xlsx` dikirim sebagai blob dengan `Content-Disposition`; hormati nama file server.
7. **Monitoring Admin** — `GET /api/admin/monitoring` mengirim ringkasan, tabel kelas, at-risk, dan feed aktivitas; `GET /api/admin/audit-logs/export` untuk ekspor audit.
8. **Kompatibilitas** — endpoint kuis MVP 4 tidak berubah; kuis reguler tetap ditolak pada pertemuan ujian. Semua endpoint baru memakai envelope `apiResponse` yang sama.

---

## 10. Catatan Operasional & Risiko

1. **Kebijakan bobot nilai** — `GRADE_WEIGHTS` (30/20/10/20/20) adalah keputusan teknis default; jika program studi memakai bobot berbeda, perubahan harus disetujui produk dan dicatat di log sebelum Fase 3 ditutup.
2. **Denominator kehadiran** — memakai sesi yang pernah dibuka (konsisten MVP 2). Bila kebijakan akademik menghendaki denominator 16 pertemuan penuh, perubahan dilakukan terpusat di eligibility + rekap dan diuji ulang.
3. **Dependensi `exceljs`** — menambah dependensi produksi; tinjau lisensi dan ukuran. Tanpa persetujuan, ekspor `xlsx` ditunda dan CSV tetap tersedia.
4. **Performa rekap** — query agregat lintas tabel dapat berat pada kelas besar. Wajib membatasi per kelas/filter, memakai `select` minimal, dan mencatat rencana indeks bila p95 melebihi target.
5. **Zona waktu** — seluruh jendela ujian dan `deadline_at` memakai waktu server (BR-013); frontend hanya menampilkan offset dari server.
6. **Keamanan** — kunci jawaban tidak pernah dikirim ke mahasiswa; hasil attempt milik mahasiswa lain `403`; ekspor hanya untuk pengampu/Admin; audit menyaring hash/token.
7. **Tidak ada scheduler baru** — gatekeeping dievaluasi on-request; pengingat tetap lazy. Bila scheduler produksi ditambahkan, itu pekerjaan terpisah di luar MVP 5.
8. **Backward compatibility** — migrasi aditif (`assessment_type` default `QUIZ`) sehingga kuis dan data lama tetap valid tanpa backfill.
9. **Riwayat migrasi database operasional** — pada lingkungan pengembangan, `rpl_lms` dibuat dengan `prisma db push` sehingga tidak memiliki tabel `_prisma_migrations`; `prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script` menghasilkan migrasi kosong, artinya **tidak ada drift**. Agar `prisma migrate status` bersih, baseline sekali dengan `npx prisma migrate resolve --applied <nama-migrasi>` untuk kedelapan migrasi (lihat `backend/README.md`). Database uji `rpl_review` sudah *up to date* tanpa tindakan tambahan.
10. **Batas baris ekspor** — ekspor rekap maupun audit dibatasi 10.000 baris (lebih dari itu `400`). Bila kebutuhan operasional melebihi batas, pecah berdasarkan filter akademik/tahun atau naikkan batas bersama tuning indeks.
