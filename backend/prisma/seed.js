import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACADEMIC } from '../src/constants/academic.js';

const prisma = new PrismaClient();

const ACADEMIC_YEAR = '2026/2027';
const SEMESTER = 'ganjil';
const DEFAULT_PASSWORD = 'password123';

// ========= KONFIGURASI DATA REALISTIS =========
// Skala: 20 dosen, 300 mahasiswa, 16 mata kuliah, ~35 kelas, ±1.100 enrollment.
const TOTAL_DOSEN_BARU = 17; // + 3 dosen contoh lama = 20 dosen
const TOTAL_MAHASISWA_BARU = 290; // + 10 mahasiswa contoh lama = 300 mahasiswa

// Distribusi angkatan × prodi (mahasiswa baru ditambahkan ke angkatan 2024
// yang sudah punya 10 contoh). Kuota eksplisit agar NIM deterministik antar-run.
const DISTRIBUSI_ANGKATAN = [
  { angkatan: 2026, prodi: { 'Teknik Informatika': 40, 'Sistem Informasi': 28, 'Teknik Komputer': 22 } }, // semester 1
  { angkatan: 2025, prodi: { 'Teknik Informatika': 36, 'Sistem Informasi': 25, 'Teknik Komputer': 19 } }, // semester 3
  { angkatan: 2024, prodi: { 'Teknik Informatika': 31, 'Sistem Informasi': 22, 'Teknik Komputer': 17 } }, // semester 5 (+10 contoh lama)
  { angkatan: 2023, prodi: { 'Teknik Informatika': 23, 'Sistem Informasi': 15, 'Teknik Komputer': 12 } }, // semester 7
];

// Program studi + kode digit untuk format NIM: <angkatan><kodeProdi><urut 5 digit>
const PRODI_LIST = [
  { nama: 'Teknik Informatika', kode: '1' },
  { nama: 'Sistem Informasi', kode: '2' },
  { nama: 'Teknik Komputer', kode: '3' },
];

// Kurikulum: mata kuliah yang ditawarkan pada semester ganjil 2026/2027,
// dikelompokkan berdasarkan semester kurikulum (tier angkatan).
const KURIKULUM_SEMESTER = {
  1: [
    { code: 'TIF113', name: 'Dasar Pemrograman', credits: 4, description: 'Fondasi pemrograman: tipe data, kontrol alur, fungsi, array, dan pengantar pemecahan masalah komputasional.' },
    { code: 'TIF114', name: 'Matematika Diskrit', credits: 3, description: 'Logika, himpunan, relasi, graf, kombinatorika, dan induksi matematika untuk informatika.' },
    { code: 'TIF115', name: 'Pengantar Teknologi Informasi', credits: 2, description: 'Gambaran umum teknologi informasi: perangkat keras, perangkat lunak, jaringan, dan etika profesi TI.' },
  ],
  3: [
    { code: 'TIF101', name: 'Pemrograman Web', credits: 4, description: 'Fundamental pengembangan aplikasi web: HTML, CSS, JavaScript, dan arsitektur client-server.' },
    { code: 'TIF102', name: 'Basis Data Relasional', credits: 4, description: 'Model relasional, SQL, normalisasi, dan manajemen transaksi basis data.' },
    { code: 'TIF106', name: 'Struktur Data', credits: 3, description: 'Array, linked list, stack, queue, tree, graph, serta analisis kompleksitas algoritma.' },
    { code: 'TIF107', name: 'Sistem Operasi', credits: 3, description: 'Konsep proses, penjadwalan CPU, manajemen memori, file system, dan konkurensi.' },
  ],
  5: [
    { code: 'TIF103', name: 'Rekayasa Perangkat Lunak', credits: 3, description: 'Siklus pengembangan perangkat lunak, metodologi, dan praktik rekayasa perangkat lunak modern.' },
    { code: 'TIF104', name: 'Jaringan Komputer', credits: 3, description: 'Protokol jaringan, model OSI/TCP-IP, dan administrasi jaringan dasar.' },
    { code: 'TIF108', name: 'Kecerdasan Buatan', credits: 3, description: 'Agent cerdas, pencarian heuristic, representasi pengetahuan, dan pengantar machine learning.' },
    { code: 'TIF110', name: 'Pemrograman Mobile', credits: 3, description: 'Pengembangan aplikasi mobile: lifecycle, UI/UX mobile, penyimpanan lokal, dan konsumsi REST API.' },
  ],
  7: [
    { code: 'TIF109', name: 'Keamanan Sistem Informasi', credits: 3, description: 'Kriptografi terapan, manajemen risiko keamanan, OWASP, dan praktik pengamanan aplikasi.' },
    { code: 'TIF111', name: 'Machine Learning', credits: 3, description: 'Regresi, klasifikasi, clustering, evaluasi model, dan etika kecerdasan buatan.' },
    { code: 'TIF112', name: 'Metodologi Penelitian', credits: 2, description: 'Perumusan masalah, tinjauan pustaka, desain penelitian, dan penulisan ilmiah tugas akhir.' },
    { code: 'TIF116', name: 'Interaksi Manusia dan Komputer', credits: 3, description: 'Prinsip desain interaksi, usability, prototyping, dan evaluasi antarmuka pengguna.' },
  ],
};

// Kelas contoh lama (dipertahankan agar seed tetap idempoten)
const KELAS_LAMA = [
  { course_code: 'TIF101', lecturer_nidn: '198501152010121002', name: 'TI-A', capacity: 40 },
  { course_code: 'TIF102', lecturer_nidn: '199003202015042001', name: 'SI-B', capacity: 35 },
];

const GELAR_DEPAN_POOL = ['', '', '', 'Dr.', 'Dr.', 'Dr.', 'Prof. Dr.'];
const GELAR_BELAKANG_POOL = [
  'S.Kom., M.Kom.',
  'S.T., M.T.',
  'S.Kom., M.T.',
  'S.T., M.Eng.',
  'S.Si., M.Si.',
  'M.Sc.',
  'M.Kom.',
  'S.T., M.Sc.',
  'Ph.D.',
  'S.Kom., M.M.',
];

// ========= UTIL =========
/** PRNG deterministik (mulberry32) agar hasil seed konsisten antar-run. */
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20260412);
function pick(arr) {
  return arr[Math.floor(rand() * arr.length)];
}
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Muat dataset nama Indonesia (CSV) dari folder prisma/data. */
function loadIndonesianNames() {
  const csvPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data', 'indonesian-names-dataset.csv');
  const raw = fs.readFileSync(csvPath, 'utf8');
  const lines = raw.split(/\r?\n/).slice(1).filter(Boolean);
  const all = [];
  for (const line of lines) {
    // Format: id, full_name, first_name, last_name, gender, country
    // Parse dari kanan agar nama yang mengandung koma tetap aman.
    const parts = line.split(',');
    const country = parts.pop();
    const gender = parts.pop(); // male / female / unisex — semuanya dipakai
    const lastName = parts.pop();
    const firstName = parts.pop();
    const fullName = parts.slice(1).join(',');
    if (!fullName) continue;
    all.push({ fullName: fullName.trim(), firstName, lastName, gender, country });
  }
  return { all: shuffle(all) };
}

/** Iterator nama acak dari seluruh pool nama. */
function makeNameSampler(names) {
  const pool = [...names.all];
  let idx = 0;
  return () => pool[idx++ % pool.length];
}

/** Slug email dari nama: "Budi Santoso" -> "budi.santoso". */
function toEmailSlug(fullName) {
  const tokens = fullName
    .toLowerCase()
    .replace(/[^a-z\s]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 1) return tokens[0];
  return `${tokens[0]}.${tokens[tokens.length - 1]}`;
}

/** NIDN/NIP format 18 digit, deterministik murni dari `seq` (tanpa PRNG)
 *  agar stabil antar-run: <tglLahir YYYYMMDD><tahunSK><kode 11><urutan>. */
function generateNidnNip(seq) {
  const pad = (n) => String(n).padStart(2, '0');
  const year = 1972 + (seq % 19); // 1972..1990
  const month = ((seq * 5) % 12) + 1;
  const day = ((seq * 7) % 28) + 1;
  const skYear = year + 26 + (seq % 7); // usia pengangkatan ±26-32 tahun
  return `${year}${pad(month)}${pad(day)}${skYear}11${1000 + seq}`;
}

/**
 * Seeder E-Learning Kampus — data akademik realistis skala menengah.
 *
 * Membuat: 1 Admin, 20 Dosen, 300 Mahasiswa, 16 Master Mata Kuliah,
 * ±35 Pembukaan Kelas (dengan 16 pertemuan per kelas), dan ±1.100 Enrollment.
 *
 * Sumber nama: dataset nama Indonesia asli (CC BY 4.0), lihat prisma/data/README.md.
 * Idempoten: menggunakan upsert / findFirst berdasarkan identifier unik.
 */
async function main() {
  console.log('🌱 Memulai seeding database E-Learning Kampus (data realistis)...');

  const defaultPassword = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  const names = loadIndonesianNames();
  const nextName = makeNameSampler(names);
  console.log(`  📚 Dataset nama dimuat: ${names.all.length} nama asli Indonesia`);

  // ========= 1. ADMIN (Role Tunggal) =========
  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      email: 'admin@kampus.ac.id',
      password_hash: defaultPassword,
      role: 'admin',
      status: 'ACTIVE',
      profile: {
        create: {
          full_name: 'Administrator E-Learning Kampus',
        },
      },
    },
  });
  console.log(`  ✅ Admin: ${admin.username} (${admin.email})`);

  // ========= 2. DOSEN (20 orang) =========
  // 3 dosen contoh lama dipertahankan (idempoten), 17 dosen baru dari dataset nama.
  const dosenData = [
    {
      nidn: '198501152010121002',
      nip: '198501152010121002',
      full_name: 'Budi Santoso',
      gelar_depan: 'Dr.',
      gelar_belakang: 'M.Kom.',
      email: 'budi.santoso@kampus.ac.id',
    },
    {
      nidn: '199003202015042001',
      nip: '199003202015042001',
      full_name: 'Siti Aminah',
      gelar_depan: '',
      gelar_belakang: 'S.Kom., M.T.',
      email: 'siti.aminah@kampus.ac.id',
    },
    {
      nidn: '197805102003122001',
      nip: '197805102003122001',
      full_name: 'Hadi Wijaya',
      gelar_depan: 'Prof.',
      gelar_belakang: 'M.Sc.',
      email: 'hadi.wijaya@kampus.ac.id',
    },
  ];

  const usedEmails = new Set(dosenData.map((d) => d.email));
  for (let i = 0; i < TOTAL_DOSEN_BARU; i++) {
    const person = nextName();
    const seq = i + 4; // lanjut setelah 3 dosen lama
    let emailSlug = toEmailSlug(person.fullName);
    let email = `${emailSlug}@kampus.ac.id`;
    let suffix = 2;
    while (usedEmails.has(email)) {
      email = `${emailSlug}${suffix}@kampus.ac.id`;
      suffix += 1;
    }
    usedEmails.add(email);
    const nidn = generateNidnNip(seq);
    dosenData.push({
      nidn,
      nip: nidn,
      full_name: person.fullName,
      gelar_depan: pick(GELAR_DEPAN_POOL),
      gelar_belakang: pick(GELAR_BELAKANG_POOL),
      email,
    });
  }

  const dosen = [];
  for (const d of dosenData) {
    // Buat user dosen (username = NIDN untuk kemudahan login)
    const user = await prisma.user.upsert({
      where: { username: d.nidn },
      update: {},
      create: {
        username: d.nidn,
        email: d.email,
        password_hash: defaultPassword,
        role: 'dosen',
        status: 'ACTIVE',
        profile: {
          create: {
            full_name: d.full_name,
          },
        },
      },
    });

    // Buat record Dosen
    const dosenRecord = await prisma.dosen.upsert({
      where: { user_id: user.id },
      update: {},
      create: {
        user_id: user.id,
        nidn: d.nidn,
        nip: d.nip,
        gelar_depan: d.gelar_depan,
        gelar_belakang: d.gelar_belakang,
      },
    });
    dosen.push(dosenRecord);
  }
  console.log(`  ✅ Dosen: ${dosen.length} akun (NIDN ${dosen[0].nidn} … ${dosen[dosen.length - 1].nidn})`);

  // ========= 3. MAHASISWA (300 orang) =========
  // 10 mahasiswa contoh lama dipertahankan; 290 mahasiswa baru tersebar
  // pada 3 prodi × 4 angkatan dengan NIM <angkatan><kodeProdi><urut 5 digit>.
  const mahasiswa = [];

  // 3.a Mahasiswa contoh lama
  const prodiListLama = ['Teknik Informatika', 'Sistem Informasi'];
  const namaDepan = ['Andi', 'Siti', 'Budi', 'Dewi', 'Eko', 'Fitri', 'Gunawan', 'Hana', 'Irfan', 'Joko'];
  const namaBelakang = ['Pratama', 'Nurhaliza', 'Saputra', 'Lestari', 'Wijaya', 'Anggraini', 'Kusuma', 'Safitri', 'Ramadhan', 'Susilo'];
  for (let i = 0; i < 10; i++) {
    const nim = `20240010${String(i + 1).padStart(2, '0')}`;
    const fullName = `${namaDepan[i]} ${namaBelakang[i]}`;
    const user = await prisma.user.upsert({
      where: { username: nim },
      update: {},
      create: {
        username: nim,
        email: `${nim}@mhs.kampus.ac.id`,
        password_hash: defaultPassword,
        role: 'mahasiswa',
        status: 'ACTIVE',
        profile: {
          create: {
            full_name: fullName,
          },
        },
      },
    });
    const mhs = await prisma.mahasiswa.upsert({
      where: { user_id: user.id },
      update: {},
      create: {
        user_id: user.id,
        nim,
        prodi: prodiListLama[i % 2 === 0 ? 0 : 1],
        angkatan: 2024,
      },
    });
    mahasiswa.push(mhs);
  }

  // 3.b Mahasiswa baru dari dataset nama (kuota prodi eksplisit per angkatan)
  const nimCounter = {}; // key: `${angkatan}-${kodeProdi}`
  for (const { angkatan, prodi: prodiQuota } of DISTRIBUSI_ANGKATAN) {
    for (const prodi of PRODI_LIST) {
      const jumlah = prodiQuota[prodi.nama] || 0;
      for (let i = 0; i < jumlah; i++) {
        const key = `${angkatan}-${prodi.kode}`;
        nimCounter[key] = (nimCounter[key] || 0) + 1;
        const nim = `${angkatan}${prodi.kode}${String(nimCounter[key]).padStart(5, '0')}`;
        const fullName = nextName().fullName;

        const user = await prisma.user.upsert({
          where: { username: nim },
          update: {},
          create: {
            username: nim,
            email: `${nim}@mhs.kampus.ac.id`,
            password_hash: defaultPassword,
            role: 'mahasiswa',
            status: 'ACTIVE',
            profile: {
              create: {
                full_name: fullName,
              },
            },
          },
        });

        const mhs = await prisma.mahasiswa.upsert({
          where: { user_id: user.id },
          update: {},
          create: {
            user_id: user.id,
            nim,
            prodi: prodi.nama,
            angkatan,
          },
        });
        mahasiswa.push(mhs);
      }
    }
  }
  console.log(`  ✅ Mahasiswa: ${mahasiswa.length} akun (${DISTRIBUSI_ANGKATAN.map((a) => a.angkatan).join(', ')})`);

  // ========= 4. MASTER MATA KULIAH (16 kurikulum) =========
  // 5 mata kuliah contoh lama + 11 baru, lengkap dengan pemetaan semester kurikulum.
  const coursesData = [
    // --- contoh lama (dipertahankan) ---
    {
      code: 'TIF101',
      name: 'Pemrograman Web',
      credits: 4,
      description: 'Fundamental pengembangan aplikasi web: HTML, CSS, JavaScript, dan arsitektur client-server.',
    },
    {
      code: 'TIF102',
      name: 'Basis Data Relasional',
      credits: 4,
      description: 'Model relasional, SQL, normalisasi, dan manajemen transaksi basis data.',
    },
    {
      code: 'TIF103',
      name: 'Rekayasa Perangkat Lunak',
      credits: 3,
      description: 'Siklus pengembangan perangkat lunak, metodologi, dan praktik rekayasa perangkat lunak modern.',
    },
    {
      code: 'TIF104',
      name: 'Jaringan Komputer',
      credits: 3,
      description: 'Protokol jaringan, model OSI/TCP-IP, dan administrasi jaringan dasar.',
    },
    {
      code: 'TIF105',
      name: 'Pemrograman Berorientasi Objek',
      credits: 4,
      description: 'Konsep OOP, enkapsulasi, inheritance, polimorfisme, dan desain berbasis objek.',
    },
    // --- tambahan kurikulum ---
    ...Object.values(KURIKULUM_SEMESTER)
      .flat()
      .filter((c) => !['TIF101', 'TIF102', 'TIF103', 'TIF104', 'TIF105'].includes(c.code)),
  ];

  const courses = [];
  for (const c of coursesData) {
    const course = await prisma.course.upsert({
      where: { code: c.code },
      update: {},
      create: {
        code: c.code,
        name: c.name,
        credits: c.credits,
        description: c.description,
      },
    });
    courses.push(course);
  }
  console.log(`  ✅ Mata Kuliah: ${courses.length} master (${courses[0].code}–${courses[courses.length - 1].code})`);

  // ========= 5. PEMBUKAAN KELAS (±35 kelas) =========
  // Tier angkatan -> semester kurikulum pada semester ganjil 2026/2027:
  // 2026 -> sem 1, 2025 -> sem 3, 2024 -> sem 5, 2023 -> sem 7.
  const TIER_ANGKATAN = { 2026: 1, 2025: 3, 2024: 5, 2023: 7 };
  const jumlahPerAngkatan = {};
  for (const m of mahasiswa) {
    jumlahPerAngkatan[m.angkatan] = (jumlahPerAngkatan[m.angkatan] || 0) + 1;
  }

  // Rencana kelas: untuk tiap tier, tiap mata kuliah dibuka sesuai kebutuhan
  // kapasitas 40/kelas. Kelas contoh lama direuse untuk tier semester 3.
  const rencanaKelas = [];
  for (const [angkatanStr, semKurikulum] of Object.entries(TIER_ANGKATAN)) {
    const angkatan = Number(angkatanStr);
    const jumlah = jumlahPerAngkatan[angkatan] || 0;
    if (jumlah === 0) continue;
    for (const c of KURIKULUM_SEMESTER[semKurikulum]) {
      let sisa = jumlah;
      // Kelas contoh lama sudah menampung 40 kursi untuk TIF101/TIF102
      const reused = KELAS_LAMA.filter((k) => k.course_code === c.code);
      let reusedCapacity = 0;
      for (const k of reused) {
        rencanaKelas.push({ course_code: k.course_code, name: k.name, capacity: k.capacity, lecturer_nidn: k.lecturer_nidn });
        reusedCapacity += k.capacity;
      }
      sisa -= reusedCapacity;
      let letterIndex = reused.length;
      while (sisa > 0) {
        const letter = String.fromCharCode(65 + letterIndex);
        rencanaKelas.push({
          course_code: c.code,
          name: `${c.code}-${letter}`,
          capacity: 40,
          lecturer_nidn: null, // ditentukan round-robin di bawah
        });
        sisa -= 40;
        letterIndex += 1;
      }
    }
  }

  // Round-robin dosen untuk kelas baru (kelas lama memakai dosen tetapnya)
  let dosenIdx = 0;

  /** Buka kelas (idempoten): cari yang sudah ada atau buat baru + 16 pertemuan. */
  async function bukaKelas(course, name, capacity, lecturer) {
    // Cari kelas yang sudah ada (unique: course + academic_year + semester + name)
    const existing = await prisma.class.findFirst({
      where: {
        course_id: course.id,
        academic_year: ACADEMIC_YEAR,
        semester: SEMESTER,
        name,
      },
    });

    if (existing) {
      // Kelas sudah ada: pastikan tetap memiliki 16 pertemuan (BR-004).
      const meetingCount = await prisma.meeting.count({ where: { class_id: existing.id } });
      if (meetingCount === 0) {
        await prisma.meeting.createMany({
          data: ACADEMIC.generate16Meetings().map((m) => ({
            class_id: existing.id,
            meeting_number: m.meeting_number,
            title: m.title,
            description: m.description,
            is_exam: m.is_exam,
            exam_type: m.exam_type || 'NONE',
            is_published: m.is_published ?? true,
          })),
        });
      }
      return existing;
    }

    const newClass = await prisma.class.create({
      data: {
        course_id: course.id,
        lecturer_id: lecturer.id,
        academic_year: ACADEMIC_YEAR,
        semester: SEMESTER,
        name,
        capacity,
        meetings: {
          create: ACADEMIC.generate16Meetings().map((m) => ({
            meeting_number: m.meeting_number,
            title: m.title,
            description: m.description,
            is_exam: m.is_exam,
            exam_type: m.exam_type || 'NONE',
            is_published: m.is_published ?? true,
          })),
        },
      },
    });
    return newClass;
  }

  /** Ambil dosen berikutnya (round-robin). */
  function dosenBerikutnya() {
    const d = dosen[dosenIdx % dosen.length];
    dosenIdx += 1;
    return d;
  }

  const classes = [];
  for (const rk of rencanaKelas) {
    const course = courses.find((c) => c.code === rk.course_code);
    const lecturer = rk.lecturer_nidn
      ? dosen.find((d) => d.nidn === rk.lecturer_nidn)
      : dosenBerikutnya();
    const cls = await bukaKelas(course, rk.name, rk.capacity, lecturer);
    classes.push(cls);
  }
  console.log(`  ✅ Kelas: ${classes.length} kelas dibuka — ${ACADEMIC_YEAR} ${SEMESTER}`);

  // ========= 6. ENROLLMENT MAHASISWA KE KELAS =========
  // Mahasiswa di-enroll ke seluruh mata kuliah sesuai tier angkatannya.
  // Idempoten: hanya mahasiswa yang BELUM terdaftar di kursus terkait yang
  // diproses. Kelas diisi berurutan (NIM terurut) menghormati kapasitas;
  // jika kursi tidak cukup, kelas tambahan dibuka otomatis.
  let enrollmentCount = 0;
  for (const [angkatanStr, semKurikulum] of Object.entries(TIER_ANGKATAN)) {
    const angkatan = Number(angkatanStr);
    const cohort = mahasiswa
      .filter((m) => m.angkatan === angkatan)
      .sort((a, b) => a.nim.localeCompare(b.nim));
    if (cohort.length === 0) continue;

    for (const c of KURIKULUM_SEMESTER[semKurikulum]) {
      const course = courses.find((cc) => cc.code === c.code);
      const kelasKursus = classes.filter((cls) => cls.course_id === course.id);

      // Ambil mahasiswa yang belum ter-enroll di kelas manapun untuk kursus ini
      const enrolledIds = new Set(
        (
          await prisma.enrollment.findMany({
            where: { class_id: { in: kelasKursus.map((cls) => cls.id) } },
            select: { student_id: true },
          })
        ).map((e) => e.student_id)
      );
      const pending = cohort.filter((m) => !enrolledIds.has(m.id));

      // Isi sisa kapasitas kelas yang ada dengan mahasiswa pending
      let studentIdx = 0;
      for (const cls of kelasKursus) {
        if (studentIdx >= pending.length) break;
        const terisi = await prisma.enrollment.count({ where: { class_id: cls.id } });
        const sisaKursi = Math.max(0, cls.capacity - terisi);
        const chunk = pending.slice(studentIdx, studentIdx + sisaKursi);
        studentIdx += chunk.length;
        if (chunk.length === 0) continue;
        const result = await prisma.enrollment.createMany({
          data: chunk.map((m) => ({
            class_id: cls.id,
            student_id: m.id,
            enrolled_by: admin.id,
          })),
          skipDuplicates: true,
        });
        enrollmentCount += result.count;
      }

      // Sisa mahasiswa tanpa kursi: buka kelas tambahan secara otomatis
      while (studentIdx < pending.length) {
        const letter = String.fromCharCode(65 + kelasKursus.length);
        const extra = await bukaKelas(course, `${c.code}-${letter}`, 40, dosenBerikutnya());
        kelasKursus.push(extra);
        classes.push(extra);
        const chunk = pending.slice(studentIdx, studentIdx + 40);
        studentIdx += chunk.length;
        const result = await prisma.enrollment.createMany({
          data: chunk.map((m) => ({
            class_id: extra.id,
            student_id: m.id,
            enrolled_by: admin.id,
          })),
          skipDuplicates: true,
        });
        enrollmentCount += result.count;
      }
    }
  }
  console.log(`  ✅ Enrollment: ${enrollmentCount} baris baru (mahasiswa × kelas)`);

  // ========= 7. JADWAL PERTEMUAN (R-04 — FR-011, BR-013) =========
  // Isi `scheduled_at` HANYA untuk pertemuan yang masih kosong agar seed
  // tetap idempoten dan tidak menimpa jadwal yang sudah disunting dosen.
  // Jadwal mingguan dari tanggal mulai semester (dapat dikonfigurasi via
  // env `SEMESTER_START_DATE`, format YYYY-MM-DD). Dijalankan setelah
  // enrollment agar kelas tambahan (bila dibuka) ikut terjadwal.
  const SEMESTER_START_DATE = process.env.SEMESTER_START_DATE || '2026-09-07';
  const semesterStart = new Date(`${SEMESTER_START_DATE}T08:00:00+07:00`);
  const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

  let scheduledCount = 0;
  for (const cls of classes) {
    const unscheduled = await prisma.meeting.findMany({
      where: { class_id: cls.id, scheduled_at: null },
      orderBy: { meeting_number: 'asc' },
    });
    for (const meeting of unscheduled) {
      await prisma.meeting.update({
        where: { id: meeting.id },
        data: {
          scheduled_at: new Date(semesterStart.getTime() + (meeting.meeting_number - 1) * WEEK_MS),
        },
      });
      scheduledCount += 1;
    }
  }
  console.log(
    `  ✅ Jadwal pertemuan: ${scheduledCount} pertemuan diisi scheduled_at ` +
      `(mingguan mulai ${SEMESTER_START_DATE}, hanya yang masih kosong)`
  );

  console.log('');
  console.log('🎉 Seeding selesai!');
  console.log(`   Default password untuk seluruh akun: ${DEFAULT_PASSWORD}`);
  console.log('   Login Admin     : admin / admin@kampus.ac.id');
  console.log('   Login Dosen     : <NIDN> (mis. 198501152010121002)');
  console.log('   Login Mahasiswa : <NIM>  (mis. 2024001001, 2026100001, ...)');

  // ========= 8. KONFIGURASI SISTEM DEFAULT (FR-049, FR-050) =========
  // Idempoten: hanya mengisi baris yang belum ada; nilai yang sudah diubah
  // Admin tidak pernah ditimpa ulang oleh seeder.
  const { CONFIG_DEFAULTS } = await import('../src/constants/config.js');
  let configCount = 0;
  for (const [key, value] of Object.entries(CONFIG_DEFAULTS)) {
    const existing = await prisma.systemConfig.findUnique({ where: { key } });
    if (!existing) {
      await prisma.systemConfig.create({ data: { key, value } });
      configCount += 1;
    }
  }
  console.log(`  ✔ Konfigurasi sistem: ${configCount} default baru (FR-049/FR-050)`);
}

main()
  .catch((e) => {
    console.error('❌ Seeding gagal:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
