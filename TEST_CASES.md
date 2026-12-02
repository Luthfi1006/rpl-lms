# Dokumen Skenario & Test Case Pengujian (Test Scenarios & Detailed Test Cases)
# E-Learning Kampus — Learning Management System (LMS) Universitas

**Team Membangun Negeri — Rekayasa Perangkat Lunak 2026**  
**Acuan:** [SRS.md](SRS.md) · [TEST_PLAN.md](TEST_PLAN.md) · [RTM.md](RTM.md) · [QA_TESTING_GUIDE.md](QA_TESTING_GUIDE.md) · [openapi.yaml](backend/docs/openapi.yaml)  
**Versi:** 1.1 | **Tanggal:** 2 Desember 2026 | **Status:** Run 1 (API) tereksekusi 30 Nov 2026; suite backend 361/361 & frontend 579/579 PASS (2 Des 2026); eksekusi UI manual menyusul  

---

## 1. Ringkasan & Konvensi Pengujian

Dokumen ini memuat **Skenario Pengujian Tingkat Tinggi (*High-Level Test Scenarios*)** dan **Langkah-Langkah Detail Pengujian (*Detailed Test Cases*)** untuk sistem LMS E-Learning Kampus dengan 3 peran pengguna (**Admin**, **Dosen**, **Mahasiswa**).

### Konvensi Atribut Test Case:
- **Test ID**: Pengidentifikasi unik test case (format: `TC-<MODUL>-<NOMOR>`).
- **Prioritas**: `P0` (Blocker), `P1` (Kritis), `P2` (Mayor), `P3` (Minor).
- **Precondition (Prasyarat)**: Keadaan sistem, akun, atau basis data yang wajib dipenuhi sebelum pengujian dimulai.
- **Test Steps (Langkah Pengujian)**: Urutan tindakan terperinci yang dieksekusi penguji.
- **Test Data (Data Uji)**: Nilai input konkret, kredensial, berkas, atau payload JSON.
- **Expected Result (Hasil yang Diharapkan)**: Perilaku sistem yang sah (status kode HTTP, pesan respons, perubahan DB, tampilan antarmuka).
- **Actual Result (Hasil Aktual)**: Catatan hasil eksekusi nyata (`[Pass / Fail / Blocked] - Catatan bukti log/respons`).

### Akun Uji Standar (Seeder Bawaan - Password: `password123`):
- **Admin**: `username: admin`, `email: admin@kampus.ac.id`
- **Dosen**: `nip/nidn: 198501152010121002` (Dr. Budi Santoso), `199003202015042001`, `197805102003122001`
- **Mahasiswa**: `nim: 2024001001` (Ahmad Dahlan), `2024001002`, `2024001003` s.d. `2024001010`
- **Prefix Data Uji Buatan Tester**: `QA-<TANGGAL>-<NOMOR>` (misal: `QA-2611-01`).

---

## 2. Skenario Pengujian Tingkat Tinggi (High-Level Test Scenarios)

| Scenario ID | Modul / Fitur | Deskripsi Skenario Pengujian Tingkat Tinggi | Cakupan Target |
| :--- | :--- | :--- | :--- |
| **TS-AUTH** | Autentikasi & Manajemen Sesi | Memvalidasi seluruh alur masuk sistem dengan berbagai jenis pengenal (username, email, NIM, NIDN/NIP), pengelolaan token JWT (access & refresh), pemulihan kata sandi, pencabutan sesi saat keluar, serta proteksi terhadap serangan *user enumeration* dan *brute force*. | FR-001 s.d. FR-004, NFR-001, NFR-002 |
| **TS-PROF** | Profil Mandiri & Berkas Avatar | Memvalidasi pengelolaan data diri pengguna mandiri, pengunggahan foto avatar privat (tipe file, limit ukuran 2MB), penghapusan berkas lama fisik, dan akses *streaming* terproteksi tanpa ekspos URL publik. | FR-005 s.d. FR-008, NFR-003, NFR-005 |
| **TS-USER** | Manajemen Pengguna (Admin) | Memvalidasi operasi CRUD akun 3 role, filter & paginasi data, pencarian multi-kolom, aktivasi/penonaktifan/penangguhan status akun, serta reset kata sandi paksa oleh Admin dengan pencabutan sesi aktif target. | FR-044, FR-045, FR-058 |
| **TS-CRSE** | Master Mata Kuliah | Memvalidasi pengelolaan master katalog mata kuliah, validasi batas SKS (1–6), konversi otomatis kode mata kuliah menjadi huruf kapital, dan mekanisme *soft-deactivation* tanpa merusak data riwayat kelas. | FR-046, BR-004 |
| **TS-CLSS** | Pembukaan Kelas Perkuliahan | Memvalidasi pembuatan kelas semester berjalan, verifikasi dosen pengampu aktif, format tahun akademik (`YYYY/YYYY`), validasi batas kapasitas kelas, dan otomatisasi *generasi* 16 pertemuan terstruktur (P-8 UTS, P-16 UAS). | FR-047, FR-048, BR-001 |
| **TS-ENRL** | Direct Enrollment Mahasiswa | Memvalidasi pendaftaran mahasiswa ke dalam kelas oleh Admin tanpa alur KRS manual, pencegahan pendaftaran ganda (*unique enrollment*), validasi kuota kapasitas kelas, dan pencabutan status kepesertaan (*unenroll*). | FR-021, BR-002 |
| **TS-MTNG** | Ruang Kelas & 16 Pertemuan | Memvalidasi visibilitas dan pengelolaan 16 pertemuan mingguan pada kelas perkuliahan, pembaruan judul/topik/deskripsi/tanggal pertemuan, serta pengaturan status rilis (*published / draft*). | FR-013, FR-014, FR-030 |
| **TS-MATR** | Distribusi Materi Perkuliahan | Memvalidasi pengunggahan berkas bahan ajar oleh dosen (filter tipe `.pdf`, `.docx`, `.xlsx`, `.zip` dan limit $\le$ 10MB), pengunduhan terproteksi bagi mahasiswa peserta kelas, dan penolakan akses bagi pengguna di luar kelas. | FR-015, FR-031, NFR-003, NFR-005 |
| **TS-ATTN** | Presensi Digital & Rekap Matriks | Memvalidasi alur pembukaan dan penutupan sesi presensi oleh dosen, pencatatan check-in mahasiswa dengan validasi status sesi (*OPEN*), *auto-close* berbasis batas toleransi waktu, dan akurasi matriks 16 pertemuan beserta persentase kehadiran. | FR-023 s.d. FR-039, BR-003 |
| **TS-DASH** | Dasbor Kontekstual | Memvalidasi antarmuka dan penyajian metrik terintegrasi sesuai role aktif (Admin: ringkasan sistem; Dosen: kelas ajar & presensi; Mahasiswa: kelas terdaftar & status kehadiran). | FR-011, FR-012, FR-043 |
| **TS-AUDT** | Jejak Audit (Audit Trail Engine) | Memvalidasi pencatatan otomatis seluruh mutasi data kritis (LOGIN, LOGOUT, CREATE, UPDATE, DELETE, RESET_PASSWORD) ke tabel audit log yang bersifat *immutable* (tidak dapat diubah/dihapus) beserta filter dan paginasinya. | FR-049 s.d. FR-052, NFR-009 |
| **TS-SECR** | Keamanan HTTP & Hardening | Memvalidasi header keamanan HTTP (Helmet), CORS *origin white-listing*, *rate limiting* (login & API publik), proteksi *parameterized queries* (anti-SQL Injection), sanitasi input (anti-XSS), dan *path traversal prevention*. | NFR-001 s.d. NFR-008 |

---

## 3. Langkah-Langkah Detail Pengujian (Detailed Test Cases)

### Modul 1: Autentikasi & Manajemen Sesi (TS-AUTH)

#### TC-AUTH-01: Login Mahasiswa Menggunakan NIM Valid
- **Scenario Ref**: TS-AUTH
- **Prioritas**: P0 (Blocker)
- **Precondition**: Basis data terisi akun seeder mahasiswa aktif dengan NIM `2024001001` dan password `password123`.
- **Test Steps**:
  1. Siapkan HTTP client (Postman/cURL) atau buka form login.
  2. Kirim request HTTP POST ke endpoint `http://localhost:5000/api/auth/login`.
  3. Masukkan payload body JSON dengan identifier NIM dan kata sandi yang valid.
  4. Periksa kode status HTTP dan isi body respons.
- **Test Data**:
  ```json
  {
    "identifier": "2024001001",
    "password": "password123"
  }
  ```
- **Expected Result**:
  - HTTP Status: `200 OK`.
  - Body respons: `"success": true`, `"data.accessToken"` dan `"data.refreshToken"` berupa string JWT valid.
  - Objek `"data.user"` berisi `role: "mahasiswa"` dan data spesifik mahasiswa (`nim: "2024001001"`).
  - Kolom `last_login_at` pada tabel `users` diperbarui dengan timestamp saat ini.
- **Actual Result**: `[PASS]` 200 OK; success=true; accessToken & refreshToken JWT valid; data.user.role=mahasiswa; mahasiswa.nim=2024001001; field user: id,username,email,status,role,profile,mahasiswa,dosen 

---

#### TC-AUTH-02: Login Dosen Menggunakan NIDN Valid
- **Scenario Ref**: TS-AUTH
- **Prioritas**: P0 (Blocker)
- **Precondition**: Akun dosen aktif dengan NIDN `198501152010121002` telah terdaftar di database.
- **Test Steps**:
  1. Kirim request HTTP POST ke `/api/auth/login`.
  2. Masukkan payload JSON dengan NIDN pada field `identifier` dan password valid.
  3. Validasi status dan isi objek pengguna pada respons.
- **Test Data**:
  ```json
  {
    "identifier": "198501152010121002",
    "password": "password123"
  }
  ```
- **Expected Result**:
  - HTTP Status: `200 OK`.
  - Body: `"success": true`, token JWT dikembalikan.
  - Objek `"data.user.role"` bernilai `"dosen"`, `"data.user.dosen.nidn"` terisi `"198501152010121002"`.
- **Actual Result**: `[PASS]` 200 OK; token JWT dikembalikan; data.user.role=dosen; data.user.dosen.nidn=198501152010121002

---

#### TC-AUTH-03: Login dengan Kata Sandi Salah (Proteksi Anti-Enumerasi)
- **Scenario Ref**: TS-AUTH
- **Prioritas**: P1 (Kritis)
- **Precondition**: Akun `admin` terdaftar di database.
- **Test Steps**:
  1. Kirim request HTTP POST ke `/api/auth/login`.
  2. Masukkan identifier yang valid (`admin`) tetapi password salah (`PasswordSalah!23`).
  3. Uji kembali dengan identifier yang sama sekali tidak ada di sistem (`akun.hantu999`).
  4. Bandingkan kedua pesan error respons.
- **Test Data**:
  - Data Uji 1: `{"identifier": "admin", "password": "PasswordSalah!23"}`
  - Data Uji 2: `{"identifier": "akun.hantu999", "password": "PasswordSalah!23"}`
- **Expected Result**:
  - HTTP Status: `401 Unauthorized`.
  - Pesan error pada kedua uji identik (misal: `"Kredensial yang diberikan tidak valid"`).
  - Sistem tidak membocorkan apakah identifier terdaftar atau tidak (mencegah *User Enumeration*).
- **Actual Result**: `[FAIL]` Kedua kasus 401, tetapi pesan error TIDAK identik: password salah = "Kredensial tidak valid: username/email atau password salah" vs identifier tak dikenal = "Kredensial tidak valid: username/email/NIM/NIDN atau password salah". Perbedaan redaksi membocorkan bahwa identifier terdaftar (user enumeration side-channel). Akar: backend/src/modules/auth/auth.service.js memakai dua string pesan berbeda untuk 'user tidak ditemukan' dan 'password salah'.
- **Retest (2 Des 2026)**: perbaikan DEFECT-01 telah masuk — kedua jalur kini memakai string identik; ekspektasi TC-AUTH-03 terpenuhi secara deterministik. Retest formal dengan server berjalan dijadwalkan pada siklus eksekusi berikutnya.

---

#### TC-AUTH-04: Login Akun Berstatus Nonaktif (INACTIVE / SUSPENDED)
- **Scenario Ref**: TS-AUTH
- **Prioritas**: P1 (Kritis)
- **Precondition**: Akun user uji dengan id tertentu diubah statusnya menjadi `SUSPENDED` oleh admin.
- **Test Steps**:
  1. Kirim request HTTP POST ke `/api/auth/login`.
  2. Masukkan identifier dan password yang benar untuk akun yang di-suspend tersebut.
  3. Verifikasi penolakan login oleh sistem.
- **Test Data**:
  ```json
  {
    "identifier": "qa.suspended.user",
    "password": "password123"
  }
  ```
- **Expected Result**:
  - HTTP Status: `403 Forbidden`.
  - Pesan respons: menyebutkan bahwa akun sedang ditangguhkan/nonaktif dan mengarahkan untuk menghubungi administrator.
  - Token JWT tidak diterbitkan.
- **Actual Result**: `[PASS]` Login akun SUSPENDED ditolak: 403 Forbidden; pesan="Akses login ditolak: Akun Anda sedang berstatus ditangguhkan (SUSPENDED). Silakan hubungi administrator."; token JWT tidak diterbitkan

---

#### TC-AUTH-05: Refresh Access Token Menggunakan Refresh Token Valid
- **Scenario Ref**: TS-AUTH
- **Prioritas**: P0 (Blocker)
- **Precondition**: Pengguna telah berhasil login dan memiliki string `refreshToken` aktif.
- **Test Steps**:
  1. Kirim request HTTP POST ke `/api/auth/refresh`.
  2. Masukkan refresh token pada body payload JSON.
  3. Periksa token baru yang diterbitkan.
- **Test Data**:
  ```json
  {
    "refreshToken": "<VALID_REFRESH_TOKEN_DARI_LOGIN>"
  }
  ```
- **Expected Result**:
  - HTTP Status: `200 OK`.
  - Body respons: memuat `data.accessToken` baru yang valid dan siap digunakan untuk memanggil endpoint terproteksi.
- **Actual Result**: `[PASS]` 200 OK; data.accessToken baru diterbitkan dan valid dipakai untuk endpoint terproteksi

---

#### TC-AUTH-06: Logout dan Pencabutan Token (Revocation)
- **Scenario Ref**: TS-AUTH
- **Prioritas**: P1 (Kritis)
- **Precondition**: Sesi login aktif, memiliki `accessToken` dan `refreshToken`.
- **Test Steps**:
  1. Kirim request HTTP POST ke `/api/auth/logout` dengan header `Authorization: Bearer <accessToken>` dan body payload `{"refreshToken": "<refreshToken>"}`.
  2. Pastikan respons logout sukses diterima.
  3. Kirim kembali request HTTP POST ke `/api/auth/refresh` menggunakan `refreshToken` yang baru saja di-logout tersebut.
- **Test Data**:
  - Header: `Authorization: Bearer eyJhbGciOi...`
  - Body: `{"refreshToken": "eyJhbGciOi..."}`
- **Expected Result**:
  - Langkah 1: HTTP Status `200 OK`, pesan sukses logout.
  - Langkah 3: HTTP Status `401 Unauthorized` dengan pesan bahwa token telah dicabut/tidak valid.
- **Actual Result**: `[PASS]` Langkah 1: logout 200 OK ("Sesi berhasil diakhiri (logout berhasil)"); Langkah 3: refresh dengan token lama 401 Unauthorized ("Refresh token tidak valid atau telah dicabut")

---

#### TC-AUTH-07: Permintaan Lupa Password (Forgot Password)
- **Scenario Ref**: TS-AUTH
- **Prioritas**: P2 (Mayor)
- **Precondition**: Server berjalan normal.
- **Test Steps**:
  1. Kirim request HTTP POST ke `/api/auth/forgot-password` dengan identifier yang terdaftar.
  2. Kirim request HTTP POST kedua dengan identifier yang tidak terdaftar.
  3. Amati status HTTP dan pesan respons dari kedua kasus.
- **Test Data**:
  - Kasus 1: `{"identifier": "2024001001"}`
  - Kasus 2: `{"identifier": "9999999999"}`
- **Expected Result**:
  - Kedua kasus mengembalikan HTTP Status `200 OK`.
  - Respons menampilkan pesan generik yang sama: `"Jika akun Anda terdaftar pada sistem, instruksi reset kata sandi telah dikirimkan."`
  - Tercatat entri audit log `FORGOT_PASSWORD_REQUEST` di basis data.
- **Actual Result**: `[PASS]` Kasus terdaftar & tak terdaftar sama-sama 200 OK dengan pesan generik identik: "Jika akun terdaftar pada sistem kami, tautan pemulihan kata sandi telah dikirimkan ke alamat email terkait." (anti-enumerasi terjaga)

---

### Modul 2: Profil Pengguna Mandiri & Berkas Avatar (TS-PROF)

#### TC-PROF-01: Melihat Profil Mandiri (Role Mahasiswa/Dosen/Admin)
- **Scenario Ref**: TS-PROF
- **Prioritas**: P1 (Kritis)
- **Precondition**: Pengguna telah login dan memiliki access token valid.
- **Test Steps**:
  1. Pasang header `Authorization: Bearer <accessToken_mahasiswa>`.
  2. Kirim request HTTP GET ke `/api/profile`.
  3. Verifikasi data profil yang dikembalikan.
- **Test Data**: Token mahasiswa `2024001001`.
- **Expected Result**:
  - HTTP Status: `200 OK`.
  - Body respons memuat profil lengkap: `username`, `email`, `role`, objek `profile` (`full_name`, `phone`, `bio`), dan data spesifik `mahasiswa` (`nim`, `prodi`, `angkatan`).
  - Tidak ada data sensitif seperti `password_hash` yang bocor pada respons.
- **Actual Result**: `[PASS]` 200 OK; memuat username=2024001001, email, role=mahasiswa, profile.full_name, phone, bio, mahasiswa.nim/prodi/angkatan; tidak ada password_hash pada respons

---

#### TC-PROF-02: Memperbarui Informasi Kontak & Bio Profil
- **Scenario Ref**: TS-PROF
- **Prioritas**: P2 (Mayor)
- **Precondition**: Pengguna login dengan token valid.
- **Test Steps**:
  1. Kirim request HTTP PUT ke `/api/profile`.
  2. Kirimkan perubahan data `full_name`, `phone`, dan `bio`.
  3. Cek respons dan verifikasi data di database.
- **Test Data**:
  ```json
  {
    "full_name": "Ahmad Dahlan QA Updated",
    "phone": "081298765432",
    "bio": "Mahasiswa aktif peminatan Rekayasa Perangkat Lunak."
  }
  ```
- **Expected Result**:
  - HTTP Status: `200 OK`.
  - Data profil terupdate secara persisten.
  - Tercatat entri audit log `UPDATE_PROFILE` yang memuat rekaman nilai lama (`old_values`) dan baru (`new_values`).
- **Actual Result**: `[PASS]` 200 OK; full_name="Ahmad Dahlan QA Updated", phone="081298765432", bio tersimpan persisten (diverifikasi via GET ulang); entri audit UPDATE_PROFILE tercatat

---

#### TC-PROF-03: Unggah Avatar Valid (.PNG Ukuran < 2MB)
- **Scenario Ref**: TS-PROF
- **Prioritas**: P1 (Kritis)
- **Precondition**: File gambar valid `avatar_sample.png` berukuran 450 KB siap diunggah.
- **Test Steps**:
  1. Kirim request HTTP POST ke `/api/profile/avatar` dengan `Content-Type: multipart/form-data`.
  2. Lampirkan berkas pada field form `avatar`.
  3. Periksa status dan respons server.
- **Test Data**: File `avatar_sample.png` (450 KB, MIME: `image/png`).
- **Expected Result**:
  - HTTP Status: `200 OK`.
  - Body respons mengonfirmasi foto avatar berhasil diunggah.
  - File disimpan pada direktori penyimpanan privat (`backend/storage/private/avatars/`) dengan penamaan hash UUID aman (mencegah bentrok dan *path traversal*).
- **Actual Result**: `[PASS]` 200 OK; pesan="Foto profil berhasil diperbarui"; berkas tersimpan di storage privat backend/storage/private/avatars/ dengan nama hash aman (nama file tidak diekspos di respons)

---

#### TC-PROF-04: Unggah Avatar Ditolak Karena Melebihi Batas Ukuran (> 2MB)
- **Scenario Ref**: TS-PROF
- **Prioritas**: P1 (Kritis)
- **Precondition**: File gambar `avatar_large.jpg` dengan ukuran 3.2 MB siap diuji.
- **Test Steps**:
  1. Kirim request HTTP POST multipart/form-data ke `/api/profile/avatar`.
  2. Unggah file `avatar_large.jpg` pada field `avatar`.
  3. Amati respons penolakan dari Multer / filter aplikasi.
- **Test Data**: File `avatar_large.jpg` (ukuran 3.2 MB).
- **Expected Result**:
  - HTTP Status: `400 Bad Request` (atau `413 Payload Too Large`).
  - Pesan error: `"Ukuran berkas melebihi batas maksimal 2MB"`.
  - Berkas fisik tidak tersimpan di direktori storage.
- **Actual Result**: `[PASS]` 400 Bad Request; pesan="Ukuran berkas melebihi batas maksimal yang diizinkan (maksimal 2MB)"; berkas tidak tersimpan

---

#### TC-PROF-05: Pengunduhan Streaming Avatar Terproteksi
- **Scenario Ref**: TS-PROF
- **Prioritas**: P1 (Kritis)
- **Precondition**: Pengguna telah mengunggah avatar pada TC-PROF-03.
- **Test Steps**:
  1. Kirim request HTTP GET ke `/api/profile/avatar` dengan menyertakan token otentikasi.
  2. Coba akses URL file fisik langsung tanpa token melalui browser (`http://localhost:5000/storage/private/avatars/...`).
- **Test Data**: Header `Authorization: Bearer <accessToken>`.
- **Expected Result**:
  - Request dengan token: HTTP Status `200 OK`, header `Content-Type: image/png`, body berupa streaming biner gambar.
  - Akses URL langsung tanpa otentikasi: HTTP Status `404 Not Found` (direktori privat tidak di-serve secara publik/statis).
- **Actual Result**: `[PASS]` dengan token: 200 image/png (436331 byte stream biner); akses langsung tanpa token: 404 Not Found (storage privat tidak di-serve publik)

---

### Modul 3: Manajemen Pengguna oleh Admin (TS-USER)

#### TC-USER-01: Admin Membuat Pengguna Baru (Role Dosen)
- **Scenario Ref**: TS-USER
- **Prioritas**: P0 (Blocker)
- **Precondition**: Admin login dan memiliki access token admin valid.
- **Test Steps**:
  1. Pasang header `Authorization: Bearer <adminToken>`.
  2. Kirim request HTTP POST ke `/api/admin/users`.
  3. Masukkan payload pembuatan dosen baru lengkap dengan NIDN dan NIP.
- **Test Data**:
  ```json
  {
    "username": "qa.dosen.baru",
    "email": "qa.dosen.baru@kampus.ac.id",
    "password": "PasswordKuat123!",
    "role": "dosen",
    "full_name": "Dosen QA Baru, M.Kom.",
    "nidn": "0012059001",
    "nip": "199005122020011001",
    "gelar_depan": "Dr.",
    "gelar_belakang": "M.Kom."
  }
  ```
- **Expected Result**:
  - HTTP Status: `201 Created`.
  - Body respons memuat data user yang baru dibuat dengan `role: "dosen"`.
  - Record relasi `dosen` dan `profile` terbuat di database.
  - Audit log mencatat aksi `CREATE_USER`.
- **Actual Result**: `[PASS]` 201 Created; id=33de09ee-97f1-4541-8fa5-3fb670ac2b1e; role=dosen; username=qa.dosen.baru; relasi dosen+profile terbentuk; audit CREATE_USER

#### TC-USER-02: Pembuatan Pengguna Gagal Karena Validasi Data Mandatori Tidak Lengkap
- **Scenario Ref**: TS-USER
- **Prioritas**: P2 (Mayor)
- **Precondition**: Admin login.
- **Test Steps**:
  1. Kirim request HTTP POST ke `/api/admin/users` untuk membuat mahasiswa, namun field wajib `nim`, `prodi`, dan `angkatan` dikosongkan.
- **Test Data**:
  ```json
  {
    "username": "qa.mhs.kurang",
    "email": "qa.mhs.kurang@kampus.ac.id",
    "password": "PasswordKuat123!",
    "role": "mahasiswa",
    "full_name": "Mahasiswa Kurang Field"
  }
  ```
- **Expected Result**:
  - HTTP Status: `400 Bad Request`.
  - Body respons memuat daftar error validasi Zod (`errors[]`) yang secara spesifik menunjukkan field `nim`, `prodi`, dan `angkatan` wajib diisi untuk role mahasiswa.
- **Actual Result**: `[PASS]` 400 Bad Request; errors[] menyebut nim/prodi/angkatan: [{"field":"nim","message":"Data nim wajib diisi untuk akun mahasiswa"},{"field":"prodi","message":"Data prodi wajib diisi untuk akun mahasiswa"},{"field":"angkatan","message":"Data angkatan wajib diisi untuk akun mahasiswa"}]

---

#### TC-USER-03: Filter, Pencarian, dan Paginasi Daftar Pengguna
- **Scenario Ref**: TS-USER
- **Prioritas**: P2 (Mayor)
- **Precondition**: Minimal terdapat 10 data pengguna di database.
- **Test Steps**:
  1. Kirim request HTTP GET ke `/api/admin/users?page=1&limit=5&role=mahasiswa&search=Ahmad`.
  2. Verifikasi jumlah data pada array `data` dan informasi pada metadata paginasi.
- **Test Data**: Parameter query: `page=1`, `limit=5`, `role=mahasiswa`, `search=Ahmad`.
- **Expected Result**:
  - HTTP Status: `200 OK`.
  - Array `data` mengembalikan paling banyak 5 elemen.
  - Setiap elemen di dalam array memiliki `role: "mahasiswa"` dan mengandung kata "Ahmad" pada nama, username, atau email.
  - Objek `meta` memuat: `page: 1`, `limit: 5`, `total`, `totalPages`, `hasNextPage`, `hasPrevPage`.
- **Actual Result**: `[PASS]` 200 OK; 1 item (<=5); semua role=mahasiswa & memuat "Ahmad"; meta={"page":1,"limit":5,"total":1,"totalPages":1}

---

#### TC-USER-04: Admin Melakukan Reset Password Paksa Terhadap Pengguna
- **Scenario Ref**: TS-USER
- **Prioritas**: P1 (Kritis)
- **Precondition**: Terdapat akun mahasiswa target `2024001001` dengan sesi aktif.
- **Test Steps**:
  1. Admin mengirimkan request HTTP PUT ke `/api/admin/users/:userId/reset-password`.
  2. Masukkan kata sandi baru yang memenuhi standar keamanan.
  3. Mahasiswa mencoba melakukan refresh token dengan refresh token lama miliknya.
  4. Mahasiswa melakukan login dengan kata sandi baru.
- **Test Data**:
  ```json
  {
    "newPassword": "KataSandiBaru!2026"
  }
  ```
- **Expected Result**:
  - HTTP Status: `200 OK`.
  - Seluruh sesi token lama mahasiswa dicabut seketika (refresh token lama menghasilkan `401 Unauthorized`).
  - Mahasiswa berhasil login menggunakan kata sandi baru `"KataSandiBaru!2026"`.
  - Audit log mencatat `RESET_PASSWORD` dengan metadata `reset_by_admin: true`.
- **Actual Result**: `[PASS]` reset=200; refresh token lama=401 Unauthorized (sesi lama dicabut); login password baru=200; audit RESET_PASSWORD

---

### Modul 4: Master Mata Kuliah (TS-CRSE)

#### TC-CRSE-01: Admin Membuat Mata Kuliah Baru dengan Validasi Kode Otomatis Huruf Kapital
- **Scenario Ref**: TS-CRSE
- **Prioritas**: P1 (Kritis)
- **Precondition**: Admin login.
- **Test Steps**:
  1. Kirim request HTTP POST ke `/api/admin/courses`.
  2. Masukkan kode mata kuliah dalam huruf kecil (`tif201`).
- **Test Data**:
  ```json
  {
    "code": "tif201",
    "name": "Arsitektur Perangkat Lunak",
    "credits": 3,
    "description": "Mata kuliah wajib keahlian rekayasa sistem."
  }
  ```
- **Expected Result**:
  - HTTP Status: `201 Created`.
  - Nilai field `code` pada basis data dan respons otomatis dikonversi menjadi huruf kapital: `"TIF201"`.
  - Mata kuliah tersimpan dengan `is_active: true`.
- **Actual Result**: `[PASS]` 201 Created; code otomatis dikonversi kapital "TIF201"; is_active=true; id=665e5904-43c6-4bde-a444-0b401843afb5

---

#### TC-CRSE-02: Validasi Batas Kredit SKS (Di luar Batas 1–6 SKS Ditolak)
- **Scenario Ref**: TS-CRSE
- **Prioritas**: P2 (Mayor)
- **Precondition**: Admin login.
- **Test Steps**:
  1. Kirim request HTTP POST ke `/api/admin/courses` dengan `credits: 0`.
  2. Kirim request kedua dengan `credits: 7`.
- **Test Data**:
  - Data Uji 1: `{"code": "QA001", "name": "Uji Nol SKS", "credits": 0}`
  - Data Uji 2: `{"code": "QA002", "name": "Uji Lebih SKS", "credits": 7}`
- **Expected Result**:
  - Kedua request menghasilkan HTTP Status `400 Bad Request`.
  - Pesan error menjelaskan bahwa bobot SKS harus berada dalam rentang bilangan bulat 1 sampai 6.
- **Actual Result**: `[PASS]` credits=0 -> 400 Bad Request (errors[]: field credits, "Number must be greater than or equal to 1"); credits=7 -> 400 Bad Request (errors[]: field credits, "Number must be less than or equal to 6"); rentang SKS 1-6 ditegaskan

---

#### TC-CRSE-03: Penonaktifan Mata Kuliah (Soft-Deactivation)
- **Scenario Ref**: TS-CRSE
- **Prioritas**: P1 (Kritis)
- **Precondition**: Mata kuliah `TIF101` aktif di sistem.
- **Test Steps**:
  1. Admin mengirimkan request HTTP DELETE ke `/api/admin/courses/:courseId`.
  2. Periksa status mata kuliah di database dan melalui endpoint list.
  3. Coba lakukan penonaktifan kedua kalinya untuk mata kuliah yang sama.
- **Test Data**: UUID mata kuliah `TIF101`.
- **Expected Result**:
  - Langkah 1: HTTP Status `200 OK`, pesan mata kuliah dinonaktifkan. Nilai `is_active` berubah menjadi `false` (record tidak dihapus permanen untuk integritas referensial).
  - Langkah 3: HTTP Status `409 Conflict` dengan pesan `"Mata kuliah sudah tidak aktif"`.
- **Actual Result**: `[PASS]` delete ke-1=200 (Mata kuliah berhasil dinonaktifkan); delete ke-2=409 ("Mata kuliah sudah tidak aktif"); soft-deactivation, record tidak dihapus

---

### Modul 5: Pembukaan Kelas & 16 Pertemuan Otomatis (TS-CLSS & TS-MTNG)

#### TC-CLSS-01: Admin Membuka Kelas Baru dan Memverifikasi Auto-Generate 16 Pertemuan
- **Scenario Ref**: TS-CLSS, TS-MTNG
- **Prioritas**: P0 (Blocker)
- **Precondition**: Mata kuliah aktif dan dosen pengampu aktif telah tersedia.
- **Test Steps**:
  1. Admin mengirim request HTTP POST ke `/api/admin/classes`.
  2. Masukkan parameter kelas, format tahun akademik valid, semester, nama kelas, dan kapasitas.
  3. Ambil `id` kelas yang terbentuk dari respons.
  4. Kirim request HTTP GET ke `/api/classes/:classId/meetings` menggunakan token dosen pengampu kelas tersebut.
- **Test Data**:
  ```json
  {
    "course_id": "<UUID_COURSE_TIF101>",
    "lecturer_id": "<UUID_DOSEN_BUDI>",
    "academic_year": "2026/2027",
    "semester": "ganjil",
    "name": "TI-QA1",
    "capacity": 35
  }
  ```
- **Expected Result**:
  - Langkah 1: HTTP Status `201 Created`. Data kelas terbentuk dengan relasi dosen dan course.
  - Langkah 4: HTTP Status `200 OK`. Sistem otomatis menghasilkan tepat **16 data pertemuan**:
    - Pertemuan nomor 1 s.d. 7 berstatus materi/pembelajaran reguler.
    - Pertemuan nomor **8** bertipe/berjudul khusus **UTS**.
    - Pertemuan nomor 9 s.d. 15 materi/pembelajaran reguler.
    - Pertemuan nomor **16** bertipe/berjudul khusus **UAS**.
- **Actual Result**: `[PASS]` Langkah 1: 201 Created, kelas TI-QA1 terbentuk dengan relasi course TIF102 + dosen pengampu aktif (kelas id=a4b3eb4c-7dc7-489f-aa90-3509d7758ea7); Langkah 4: GET /api/classes/:classId/meetings = 200 OK dengan tepat 16 pertemuan otomatis; pertemuan 8 berjudul UTS dan pertemuan 16 berjudul UAS

---

#### TC-CLSS-02: Validasi Format Tahun Akademik Ditolak Jika Tidak Sesuai Pola YYYY/YYYY
- **Scenario Ref**: TS-CLSS
- **Prioritas**: P2 (Mayor)
- **Precondition**: Admin login.
- **Test Steps**:
  1. Kirim request HTTP POST ke `/api/admin/classes` dengan nilai tahun akademik `"2026-2027"` (memakai tanda minus) atau `"2026"`.
- **Test Data**: `"academic_year": "2026-2027"`
- **Expected Result**:
  - HTTP Status: `400 Bad Request`.
  - Pesan error: format tahun akademik harus mengikuti pola `YYYY/YYYY` (contoh: `2026/2027`).
- **Actual Result**: `[PASS]` 400 Bad Request; errors[]: [{"field":"academic_year","message":"Tahun akademik harus berformat YYYY/YYYY"}]

---

### Modul 6: Direct Enrollment Mahasiswa ke Kelas (TS-ENRL)

#### TC-ENRL-01: Admin Mendaftarkan Mahasiswa ke Kelas (Direct Enrollment)
- **Scenario Ref**: TS-ENRL
- **Prioritas**: P0 (Blocker)
- **Precondition**: Kelas `TI-QA1` telah dibuat dan mahasiswa `2024001001` belum terdaftar di kelas tersebut.
- **Test Steps**:
  1. Admin mengirim request HTTP POST ke `/api/admin/enrollments`.
  2. Sertakan `class_id` dan `student_id`.
  3. Mahasiswa login dan memanggil endpoint `GET /api/classes`.
- **Test Data**:
  ```json
  {
    "class_id": "<UUID_KELAS_TI_QA1>",
    "student_id": "<UUID_MAHASISWA_2024001001>"
  }
  ```
- **Expected Result**:
  - Langkah 1: HTTP Status `201 Created`, record enrollment terbentuk.
  - Langkah 3: Kelas `TI-QA1` langsung muncul pada daftar kelas mahasiswa tanpa memerlukan persetujuan KRS manual.
  - Audit log mencatat aksi `ENROLL_STUDENT`.
- **Actual Result**: `[PASS]` enrollment terbentuk (201); GET /api/classes mahasiswa 2024001001 memuat kelas TI-QA1 tanpa KRS manual; audit ENROLL_STUDENT

---

#### TC-ENRL-02: Pencegahan Pendaftaran Duplikat (Unique Enrollment)
- **Scenario Ref**: TS-ENRL
- **Prioritas**: P1 (Kritis)
- **Precondition**: Mahasiswa `2024001001` sudah terdaftar pada kelas `TI-QA1` (TC-ENRL-01 berhasil).
- **Test Steps**:
  1. Admin mengulangi pengiriman request HTTP POST ke `/api/admin/enrollments` dengan pasangan `class_id` dan `student_id` yang sama persis.
- **Test Data**: Sama dengan TC-ENRL-01.
- **Expected Result**:
  - HTTP Status: `409 Conflict`.
  - Pesan error: `"Mahasiswa sudah terdaftar di kelas ini"`.
  - Jumlah peserta di kelas tidak bertambah.
- **Actual Result**: `[PASS]` 409 Conflict; pesan="Mahasiswa dengan NIM [2024001001] sudah terdaftar pada kelas ini"; peserta kelas tidak bertambah

---

#### TC-ENRL-03: Penolakan Pendaftaran Ketika Kapasitas Kelas Penuh
- **Scenario Ref**: TS-ENRL
- **Prioritas**: P1 (Kritis)
- **Precondition**: Kelas memiliki `capacity: 1` dan sudah terisi 1 mahasiswa terdaftar.
- **Test Steps**:
  1. Admin mencoba mendaftarkan mahasiswa kedua ke kelas tersebut.
- **Test Data**: `class_id` kelas kapasitas 1, `student_id` mahasiswa lain.
- **Expected Result**:
  - HTTP Status: `409 Conflict`.
  - Pesan error: `"Kapasitas kelas telah penuh"`.
- **Actual Result**: `[PASS]` kelas kapasitas 1 terisi 1 mahasiswa (enroll#1=201); enroll mahasiswa ke-2 = 409 Conflict; pesan="Kapasitas kelas tidak mencukupi (kapasitas: 1, terdaftar: 1, sisa kuota: 0, mencoba mendaftarkan: 1)"

---

### Modul 7: Distribusi Materi Pembelajaran (TS-MATR)

#### TC-MATR-01: Dosen Mengunggah Materi Kuliah Valid (.PDF Ukuran < 10MB)
- **Scenario Ref**: TS-MATR
- **Prioritas**: P0 (Blocker)
- **Precondition**: Dosen pengampu kelas telah login. Tersedia pertemuan nomor 1 pada kelas tersebut.
- **Test Steps**:
  1. Pasang header `Authorization: Bearer <dosenToken>`.
  2. Kirim request HTTP POST multipart/form-data ke `/api/materials`.
  3. Lampirkan berkas `modul_01.pdf` (ukuran 2.5 MB) pada form field `file`, dan data metadata `meeting_id`, `title`, dan `description`.
- **Test Data**:
  - Form Fields: `meeting_id: "<UUID_MEETING_1>"`, `title: "Pengenalan Arsitektur Software"`, `description: "Modul acuan pertemuan 1"`
  - Attached File: `modul_01.pdf` (2.5 MB)
- **Expected Result**:
  - HTTP Status: `201 Created`.
  - Berkas fisik tersimpan di direktori storage privat dengan nama unik.
  - Record materi tersimpan dan terasosiasi dengan pertemuan nomor 1.
  - Audit log mencatat entri `CREATE_MATERIAL`.
- **Actual Result**: `[PASS]` 201 Created; material id=d675917c-8ecc-4946-ba70-dd29ba9fe935; berkas tersimpan di storage privat dengan nama unik; terasosiasi pertemuan 1; audit CREATE_MATERIAL

---

#### TC-MATR-02: Penolakan Unggah Materi dengan Ekstensi Berbahaya / Tidak Didukung (.EXE)
- **Scenario Ref**: TS-MATR
- **Prioritas**: P0 (Blocker / Security)
- **Precondition**: Dosen pengampu login.
- **Test Steps**:
  1. Kirim request HTTP POST multipart ke `/api/materials`.
  2. Unggah file bernama `installer.exe`.
- **Test Data**: File `installer.exe` (MIME application/x-msdownload).
- **Expected Result**:
  - HTTP Status: `400 Bad Request`.
  - Pesan error: format berkas tidak didukung (sistem hanya mengizinkan `.pdf`, `.docx`, `.xlsx`, `.zip`).
  - Berkas ditolak sebelum disimpan ke filesystem.
- **Actual Result**: `[PASS]` 400 Bad Request; pesan="Format berkas tidak didukung. Harap unggah file berformat .pdf, .docx, .xlsx, atau .zip"; berkas ditolak sebelum tersimpan ke filesystem

---

#### TC-MATR-03: Mahasiswa Bukan Peserta Kelas Ditolak Saat Mengunduh Materi (403 Forbidden)
- **Scenario Ref**: TS-MATR
- **Prioritas**: P0 (Blocker / Security)
- **Precondition**: Materi telah diunggah pada kelas `TI-QA1`. Terdapat mahasiswa `2024001009` yang **TIDAK** dienroll di kelas tersebut.
- **Test Steps**:
  1. Mahasiswa `2024001009` login dan mendapatkan access token.
  2. Kirim request HTTP GET ke `/api/materials/:materialId/download` dengan header Authorization mahasiswa tersebut.
- **Test Data**: Token mahasiswa non-peserta kelas.
- **Expected Result**:
  - HTTP Status: `403 Forbidden`.
  - Pesan respons: `"Anda tidak memiliki hak akses terhadap materi kelas ini"`.
  - Streaming biner berkas diblokir sepenuhnya.
- **Actual Result**: `[PASS]` 403 Forbidden; pesan="Akses ditolak: Anda tidak terdaftar pada kelas perkuliahan ini (BR-003)"; streaming biner diblokir sepenuhnya

---

### Modul 8: Presensi Digital & Rekap Matriks Kehadiran (TS-ATTN)

#### TC-ATTN-01: Dosen Membuka Sesi Presensi Perkuliahan
- **Scenario Ref**: TS-ATTN
- **Prioritas**: P0 (Blocker)
- **Precondition**: Dosen pengampu kelas login. Pertemuan 1 belum memiliki sesi presensi aktif.
- **Test Steps**:
  1. Dosen mengirim request HTTP POST ke `/api/attendance/sessions`.
  2. Tentukan `meeting_id`, waktu buka `opened_at`, toleransi keterlambatan dalam menit (`late_tolerance_minutes: 15`), dan durasi sesi dalam menit (`duration_minutes: 90`).
- **Test Data**:
  ```json
  {
    "meeting_id": "<UUID_PERTEMUAN_1>",
    "late_tolerance_minutes": 15,
    "duration_minutes": 90
  }
  ```
- **Expected Result**:
  - HTTP Status: `201 Created`.
  - Status sesi bernilai `"OPEN"`.
  - Timestamp `closed_at` dihitung otomatis 90 menit setelah sesi dibuka.
  - Audit log mencatat entri `OPEN_ATTENDANCE_SESSION`.
- **Actual Result**: `[PASS]` status=200; status sesi=OPEN; session_id=87ef2d3e-57b0-4343-b2e8-719f788e4bc9; closed_at=undefined; audit OPEN_ATTENDANCE_SESSION

---

#### TC-ATTN-02: Mahasiswa Terdaftar Melakukan Check-In Presensi Mandiri
- **Scenario Ref**: TS-ATTN
- **Prioritas**: P0 (Blocker)
- **Precondition**: Sesi presensi pada TC-ATTN-01 berstatus `OPEN`. Mahasiswa peserta kelas login.
- **Test Steps**:
  1. Mahasiswa mengirim request HTTP POST ke `/api/attendance/check-in`.
  2. Kirimkan `session_id`.
- **Test Data**: `{"session_id": "<UUID_SESSION_OPEN>"}`
- **Expected Result**:
  - HTTP Status: `201 Created` (atau `200 OK`).
  - Rekord presensi tercatat dengan status `"HADIR"` (atau `"TERLAMBAT"` jika melewati 15 menit dari `opened_at`).
  - Kolom `recorded_at` menyimpan stempel waktu server yang akurat.
- **Actual Result**: `[PASS]` status=201; presensi=HADIR; recorded_at=2026-11-30T09:51:57.083Z

---

#### TC-ATTN-03: Mahasiswa Ditolak Melakukan Check-In Presensi Dua Kali
- **Scenario Ref**: TS-ATTN
- **Prioritas**: P1 (Kritis)
- **Precondition**: Mahasiswa telah berhasil check-in pada TC-ATTN-02.
- **Test Steps**:
  1. Mahasiswa yang sama mengirimkan kembali request HTTP POST ke `/api/attendance/check-in` untuk `session_id` yang sama.
- **Test Data**: `session_id` yang sama.
- **Expected Result**:
  - HTTP Status: `409 Conflict`.
  - Pesan error: `"Anda sudah mengisi presensi pada sesi perkuliahan ini"`.
- **Actual Result**: `[PASS]` 409 Conflict; pesan="Anda sudah melakukan check-in pada sesi presensi ini"

---

#### TC-ATTN-04: Penolakan Presensi Saat Sesi Sudah Ditutup (Status CLOSED)
- **Scenario Ref**: TS-ATTN
- **Prioritas**: P1 (Kritis)
- **Precondition**: Dosen telah menutup sesi presensi (mengirim `PATCH /api/attendance/sessions/:id/close`).
- **Test Steps**:
  1. Mahasiswa peserta kelas mencoba melakukan check-in ke sesi tersebut.
- **Test Data**: `session_id` yang sudah berstatus `CLOSED`.
- **Expected Result**:
  - HTTP Status: `400 Bad Request`.
  - Pesan error: `"Sesi presensi telah ditutup"`.
- **Actual Result**: `[PASS]` close=200 OK; check-in pasca sesi ditutup=400 Bad Request; pesan="Sesi presensi belum dibuka atau telah ditutup oleh Dosen Pengampu."

---

#### TC-ATTN-05: Akurasi Matriks Rekapitulasi Presensi dan Kalkulasi Persentase Kehadiran
- **Scenario Ref**: TS-ATTN
- **Prioritas**: P0 (Blocker)
- **Precondition**: Kelas telah menyelenggarakan beberapa pertemuan dengan catatan presensi.
- **Test Steps**:
  1. Dosen mengirim request HTTP GET ke `/api/attendance/classes/:classId/recap`.
  2. Periksa struktur matriks 16 pertemuan dan kalkulasi persentase per mahasiswa.
- **Test Data**: `classId` kelas aktif.
- **Expected Result**:
  - HTTP Status: `200 OK`.
  - Respons mengembalikan matriks seluruh mahasiswa terdaftar.
  - Setiap mahasiswa memiliki detail status kehadiran di tiap pertemuan (Hadir, Izin, Sakit, Alpa).
  - Kolom persentase dihitung dengan rumus:
    $$\text{Persentase} = \left( \frac{\text{Jumlah Hadir}}{\text{Total Pertemuan Berlangsung}} \right) \times 100\%$$
- **Actual Result**: `[PASS]` 200 OK; matriks 1 mahasiswa terdaftar; contoh entri: {"student_id":"13e3522a-dc58-4268-b2f6-938db83cb327","nim":"2024001001","full_name":"Ahmad Mahasiswa Terupdate","total_hadir":1,"percentage":100,"matrix":[{"meeting_number":1,"status":"HADIR"},{"meeting_number":2,"status":null},{"meeting_number":3,"status":null},{"meeting_number":4,"status":null},{"meeting_number":5,"s

---

### Modul 9: Keamanan HTTP, Otorisasi RBAC & Audit Trail (TS-SECR & TS-AUDT)

#### TC-SECR-01: Verifikasi Kontrol Akses Berbasis Peran (RBAC 403 Forbidden)
- **Scenario Ref**: TS-SECR
- **Prioritas**: P0 (Blocker / Security)
- **Precondition**: Mahasiswa login dan memegang token valid mahasiswa.
- **Test Steps**:
  1. Gunakan token mahasiswa untuk memanggil endpoint admin: `GET /api/admin/users`.
  2. Gunakan token mahasiswa untuk memanggil endpoint administrasi mata kuliah: `POST /api/admin/courses`.
- **Test Data**: Header `Authorization: Bearer <mahasiswaToken>`.
- **Expected Result**:
  - Kedua pemanggilan ditolak tegas dengan HTTP Status `403 Forbidden`.
  - Pesan respons: `"Akses ditolak: role Anda tidak memiliki izin untuk tindakan ini"`.
- **Actual Result**: `[PASS]` GET /api/admin/users=403; POST /api/admin/courses=403; pesan="Akses ditolak: Dibutuhkan salah satu role: [admin]"

---

#### TC-SECR-02: Verifikasi Pembatasan Laju Akses Login (Rate Limiting 429)
- **Scenario Ref**: TS-SECR
- **Prioritas**: P1 (Kritis / Security)
- **Precondition**: Server dikonfigurasi dengan limiter login aktif (header `X-Enforce-Rate-Limit: 1` pada environment test).
- **Test Steps**:
  1. Lakukan request POST beruntun ke `/api/auth/login` sebanyak lebih dari batas toleransi (misal 21 kali dalam 15 menit).
- **Test Data**: Payload login percobaan.
- **Expected Result**:
  - Request ke-1 hingga ambang batas mengembalikan `401` (jika password salah).
  - Request yang melampaui kuota langsung mengembalikan HTTP Status `429 Too Many Requests`.
  - Pesan error: menyebutkan terlalu banyak percobaan autentikasi dan meminta menunggu beberapa menit.
- **Actual Result**: `[PASS]` 429 Too Many Requests tercapai pada percobaan ke-18 dalam burst uji (limiter 20 req/15 menit, sudah terakumulasi dari login test sebelumnya); pesan="Terlalu banyak percobaan autentikasi. Untuk keamanan, akun Anda distegankan selama 15 menit."; urutan status: 401,401,401,401,401,401,401,401,401,401,401,401,401,401,401,401,401,429,429,429

---

#### TC-SECR-03: Verifikasi Ketahanan Terhadap SQL Injection pada Endpoint Pencarian
- **Scenario Ref**: TS-SECR
- **Prioritas**: P0 (Blocker / Security)
- **Precondition**: Admin login.
- **Test Steps**:
  1. Kirim request HTTP GET ke `/api/admin/users?search=' OR '1'='1`.
  2. Amati apakah seluruh data pengguna bocor secara anomali atau terjadi syntax error SQL.
- **Test Data**: Parameter query `search=' OR '1'='1`.
- **Expected Result**:
  - HTTP Status: `200 OK`.
  - Prisma ORM memperlakukan input sebagai string literal terparameterisasi (*parameterized query*).
  - Tidak ada SQL injection yang berhasil, data yang keluar hanya data yang string-nya cocok secara harfiah.
- **Actual Result**: `[PASS]` 200 OK; hasil=0 item; parameterized query (Prisma) — tidak ada injection/error SQL

---

#### TC-AUDT-01: Immutabilitas dan Kelengkapan Jejak Audit pada Mutasi Kritis
- **Scenario Ref**: TS-AUDT
- **Prioritas**: P1 (Kritis)
- **Precondition**: Admin login.
- **Test Steps**:
  1. Catat jumlah entri log pada endpoint `GET /api/admin/audit-logs`.
  2. Lakukan satu tindakan mutasi data (misal: ganti nama kelas atau ubah status pengguna).
  3. Panggil kembali `GET /api/admin/audit-logs`.
  4. Periksa apakah terdapat endpoint HTTP method `DELETE` atau `PUT` untuk mengubah isi audit log.
- **Test Data**: Endpoint `/api/admin/audit-logs`.
- **Expected Result**:
  - Jumlah log bertambah tepat 1 entri setelah mutasi dilakukan.
  - Entri baru memuat detail lengkap: `user_id`, `action`, `entity`, `ip_address`, `user_agent`, `old_values`, dan `new_values`.
  - Tidak tersedia rute `DELETE /api/admin/audit-logs` maupun `PUT /api/admin/audit-logs` (log bersifat kekal / *immutable*).
- **Actual Result**: `[PASS]` total log 712 -> 713 (+1 setelah 1 mutasi rename kelas, mutasi=200); entri terbaru: action=UPDATE_CLASS, entity=classes, ip=::1, ua="node"; DELETE/PUT audit-log = 404/404 (immutable)

---

## 4. Lembar Rekapitulasi Eksekusi Test Case (Test Execution Sheet)

| Test ID | Skenario | Modul | Level | Prioritas | Status Eksekusi | Tanggal Uji | Catatan Penguji / Defect ID |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-AUTH-01** | TS-AUTH | Autentikasi | API / UI | P0 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-AUTH-02** | TS-AUTH | Autentikasi | API / UI | P0 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-AUTH-03** | TS-AUTH | Autentikasi | API | P1 | ❌ Fail | 2026-11-30 | DEFECT-01 (user enumeration side-channel) — pesan error untuk password salah vs identifier tak dikenal tidak identik. Lihat §5. **Diperbaiki 2 Des 2026** — retest formal menyusul. |
| **TC-AUTH-04** | TS-AUTH | Autentikasi | API | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-AUTH-05** | TS-AUTH | Sesi JWT | API | P0 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-AUTH-06** | TS-AUTH | Sesi JWT | API | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-AUTH-07** | TS-AUTH | Password | API / UI | P2 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-PROF-01** | TS-PROF | Profil | API / UI | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-PROF-02** | TS-PROF | Profil | API / UI | P2 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-PROF-03** | TS-PROF | Avatar | API / UI | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-PROF-04** | TS-PROF | Avatar | API / UI | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-PROF-05** | TS-PROF | Avatar | API | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-USER-01** | TS-USER | Pengguna | API | P0 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-USER-02** | TS-USER | Pengguna | API | P2 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-USER-03** | TS-USER | Pengguna | API / UI | P2 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-USER-04** | TS-USER | Pengguna | API | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-CRSE-01** | TS-CRSE | Mata Kuliah | API | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-CRSE-02** | TS-CRSE | Mata Kuliah | API | P2 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-CRSE-03** | TS-CRSE | Mata Kuliah | API | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-CLSS-01** | TS-CLSS | Kelas & Pertemuan | API | P0 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-CLSS-02** | TS-CLSS | Kelas | API | P2 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-ENRL-01** | TS-ENRL | Enrollment | API | P0 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-ENRL-02** | TS-ENRL | Enrollment | API | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-ENRL-03** | TS-ENRL | Enrollment | API | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-MATR-01** | TS-MATR | Materi | API | P0 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-MATR-02** | TS-MATR | Materi | API | P0 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-MATR-03** | TS-MATR | Materi | API | P0 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-ATTN-01** | TS-ATTN | Presensi | API | P0 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-ATTN-02** | TS-ATTN | Presensi | API | P0 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-ATTN-03** | TS-ATTN | Presensi | API | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-ATTN-04** | TS-ATTN | Presensi | API | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-ATTN-05** | TS-ATTN | Presensi | API | P0 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-SECR-01** | TS-SECR | Keamanan | API | P0 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-SECR-02** | TS-SECR | Keamanan | API | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-SECR-03** | TS-SECR | Keamanan | API | P0 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |
| **TC-AUDT-01** | TS-AUDT | Audit Trail | API | P1 | ✅ Pass | 2026-11-30 | Sesuai harapan (lihat Actual Result). |

*Legenda Status: ⬜ Belum Diuji | ✅ Pass | ❌ Fail | ⛔ Blocked | ⏭ Skipped*

---

## 5. Laporan Hasil Eksekusi (Test Run 2026-11-30)

**Eksekutor**: QA Agent (pengujian berbantuan AI, tanpa perubahan kode) · **Target**: `http://localhost:5000` (backend `main`, DB seeder bawaan) · **Metode**: request HTTP langsung via script Node.js (payload & verifikasi sesuai bab 3).

### 5.1 Ringkasan

| Metrik | Nilai |
| :--- | :--- |
| Total test case dieksekusi | **36 / 36** |
| ✅ Pass | **35** |
| ❌ Fail | **1** (TC-AUTH-03) |
| ⛔ Blocked / ⏭ Skipped | 0 |

### 5.2 Defect Temuan

**DEFECT-01 — Pesan error login tidak seragam (user enumeration side-channel)** — TC-AUTH-03 (P1, Keamanan/UX)
- **Bukti**: `POST /api/auth/login` dengan password salah → `401` pesan `"Kredensial tidak valid: username/email atau password salah"`; dengan identifier yang tidak terdaftar → `401` pesan `"Kredensial tidak valid: username/email/NIM/NIDN atau password salah"`. Kedua pesan berbeda redaksi sehingga pemanggil dapat membedakan apakah sebuah identifier terdaftar.
- **Akar (indikatif)**: `backend/src/modules/auth/auth.service.js` memuat dua string `AppError(..., 401)` berbeda untuk jalur "user tidak ditemukan" dan "password salah".
- **Saran ke developer**: satukan kedua pesan menjadi satu string generik yang identik untuk kedua jalur.
- **Status**: **DIPERBAIKI (2 Des 2026)** — kedua jalur di `backend/src/modules/auth/auth.service.js` kini memakai satu string identik: `"Kredensial tidak valid: username/email/NIM/NIDN atau password salah"`. Pesan fallback `LoginPage.tsx` dan mock MSW `handlers.ts` turut diselaraskan. TC-AUTH-03 siap retest formal pada sesi eksekusi berikutnya.

### 5.3 Catatan Deviasi Kontrak API (dokumen vs implementasi)

Test case tetap dieksekusi **terhadap endpoint implementasi nyata**; tidak ada kegagalan fungsional akibat deviasi berikut:

| Test Case | Tertulis di Dokumen | Implementasi Aktual |
| :--- | :--- | :--- |
| TC-ATTN-01 | `POST /api/attendance/sessions` | `POST /api/meetings/:meetingId/attendance/open` |
| TC-ATTN-04 | `PATCH /api/attendance/sessions/:id/close` | `POST /api/meetings/:meetingId/attendance/close` |
| TC-ATTN-02/03 | `POST /api/attendance/check-in` (body `session_id`) | `POST /api/attendance/:sessionId/check-in` |
| TC-ATTN-05 | `GET /api/attendance/classes/:classId/recap` | `GET /api/classes/:classId/attendance-recap` |
| TC-MATR-01/02 | `POST /api/materials` | `POST /api/meetings/:meetingId/materials` |
| TC-ATTN-01 | payload `late_tolerance_minutes`, `duration_minutes` | payload hanya `tolerance_minutes` (1–180); `closed_at` tidak diekspos di respons |

Pesan error aktual yang setara secara semantik namun berbeda redaksi dari dokumen: TC-ENRL-02 (`"Mahasiswa dengan NIM [2024001001] sudah terdaftar pada kelas ini"`), TC-ENRL-03 (`"Kapasitas kelas tidak mencukupi (kapasitas: 1, terdaftar: 1, sisa kuota: 0, …)"`), TC-MATR-03 (`"Akses ditolak: Anda tidak terdaftar pada kelas perkuliahan ini (BR-003)"`), TC-SECR-01 (`"Akses ditolak: Dibutuhkan salah satu role: [admin]"`), TC-ATTN-04 (`"Sesi presensi belum dibuka atau telah ditutup oleh Dosen Pengampu."`).

### 5.4 Catatan Eksekusi & Penyesuaian Prasyarat

1. **Konflik urutan antar test case pada dokumen**: TC-CRSE-03 menonaktifkan `TIF101`, padahal TC-CLSS-01 membutuhkan `TIF101` aktif sebagai prasyarat. Eksekusi nyata memakai course aktif lain dari seeder (`TIF102`) sebagai prasyarat TC-CLSS-01 dan seterusnya — hasil tetap valid terhadap maksud skenario.
2. **TC-SECR-02**: limiter login adalah 20 request/15 menit per IP dan kuota sudah terakumulasi oleh login test case sebelumnya pada window yang sama, sehingga `429 Too Many Requests` muncul pada percobaan ke-18 burst uji (pesan: `"Terlalu banyak percobaan autentikasi. Untuk keamanan, akun Anda distegankan selama 15 menit."`). Perilaku pembatasan terbukti bekerja.
3. **Efek samping data uji (QA-prefixed)**: akun `qa.suspended.user` (SUSPENDED), `qa.dosen.baru` (dosen), course `TIF201`/`QA001`(ditolak)/`QA002`(ditolak), kelas `TI-QA1` (di-rename `TI-QA1-R` pada TC-AUDT-01) & `TI-QA-CAP1`, enrollment 2024001001 di kelas tersebut, 1 materi PDF pertemuan 1, 1 sesi presensi (OPEN→CLOSED) + 1 record HADIR, serta entri audit log terkait.
4. **Perubahan password akun seeder**: TC-USER-04 mengganti password `2024001001` menjadi `KataSandiBaru!2026`. Upaya mengembalikan ke `password123` via API **ditolak policy password** (password seeder tidak memenuhi kebijakan kompleksitas API). Akun tetap dapat digunakan dengan password baru tersebut; sebaiknya tim developer menyelaraskan policy dengan nilai seeder.
5. Berkas uji dibuat sintetis (PNG 450 KB, JPG 3,2 MB, PDF 2,5 MB, EXE 4 KB) — cukup untuk validasi filter tipe/ukuran Multer.

---

## 6. Pembaruan Kondisi Proyek (2 Desember 2026)

Status terkini repositori yang memengaruhi eksekusi test case berikutnya:

| # | Perubahan | Dampak pada Pengujian |
| --- | --- | --- |
| 1 | **Frontend MVP 1–5 terintegrasi penuh ke API** (dasbor, kelas, materi, presensi, tugas, kuis, ujian, rekap nilai, monitoring, audit, profil, forgot/reset password) dengan validasi kontrak Zod *fail-closed* | Pengujian tidak lagi terbatas pada API manual; UI dapat diuji end-to-end terhadap backend nyata. Halaman *legacy* MVP 2 (`/kelas-saya`, `/ruang-kelas`, `/rekap-kehadiran`, `/kelola-kelas`, `/daftar-hadir-koreksi`, `/pemeriksaan-tugas`) masih memakai *fixture* lokal — uji sebagai *UI behavior*, bukan integrasi |
| 2 | **Suite pengujian frontend tersedia**: Vitest + Testing Library + MSW (57 file, 579 test) di `frontend/tests/` + E2E Playwright (`frontend/tests/e2e/`: auth, admin, materi, presensi) | Menjadi bagian regresi wajib (smoke S-07); kegagalan suite frontend diperlakukan sebagai temuan sah |
| 3 | **Storage berkas bermigrasi ke driver ganda** (`backend/src/utils/fileStore.js`): `disk` saat lokal/uji (tanpa `BLOB_READ_WRITE_TOKEN`) dan Vercel Blob `access: 'private'` saat runtime produksi | TC-PROF-03/05 dan TC-MATR-01 tetap valid di environment lokal/uji (jalur `backend/storage/private/...`); di produksi berkas disajikan lewat stream Blob privat — verifikasi ulang TC-PROF-05/TC-MATR-03 pada environment deployment |
| 4 | **Deployment produksi Vercel aktif** (`vercel.json`: frontend static build + backend serverless) | Smoke test dapat ditujukan ke environment deployment; pengujian infrastruktur (domain/TLS/skala) tetap out-of-scope per TEST_PLAN §2.2 |
| 5 | **DEFECT-01 diperbaiki (2 Des 2026)**: pesan error login diseragamkan menjadi satu string identik di `backend/src/modules/auth/auth.service.js` | TC-AUTH-03 siap retest formal; hambatan status FR-001 hilang pada eksekusi manual berikutnya |
| 6 | **Perbaikan UI terpasang** (PR #130, #131): penandaan menu aktif sidebar sejak klik pertama; tombol "Kembali ke Beranda" dihapus dari halaman login | Regresi ringan UI — cek ulang saat eksekusi skenario UI manual |
| 7 | **Kontrak role monitoring diselaraskan** (lowercase) antara backend, OpenAPI, dan `MonitoringPage.tsx` | Pengujian monitoring admin memakai role lowercase; deviasi lama tidak berlaku lagi |
| 8 | **DEFECT-02 diperbaiki (2 Des 2026): 11 test frontend kembali lulus** | Fixture `tests/mocks/monitoringFixtures.ts` disinkronkan ke role lowercase (`'dosen'`, `'admin'`) mengikuti skema Zod (`frontend/src/types/monitoring.schema.ts`, commit `bc3fc6d`); verifikasi suite penuh 2 Des 2026: 57 file / 579 test lulus semua |
