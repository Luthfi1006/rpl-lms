/**
 * features/landing/landingContent.ts
 *
 * Konten statis landing page publik (Fase 1). Tidak ada JSX dan tidak ada
 * fetch — data murni agar mudah diuji dan aman dirender publik.
 *
 * Sumber copy: landing_page_design.md §5 dan README.md (fitur inti LMS).
 * Metrik hanya memakai fakta produk (16 pertemuan, 0–100, 24/7) — tanpa
 * angka fiktif tanpa sumber data.
 */

export interface LandingNavLink {
  /** Label tampil di navbar (desktop) dan drawer (mobile). */
  label: string;
  /** Anchor section dalam halaman yang sama. */
  href: string;
}

/**
 * Tautan anchor navbar. Target section (#fitur, #alur-16-pertemuan, #peran,
 * #faq) ditambahkan bertahap pada Fase 2–3 sesuai landing_page_design.md §5.
 */
export const LANDING_NAV_LINKS: LandingNavLink[] = [
  { label: 'Fitur Utama', href: '#fitur' },
  { label: 'Alur Belajar', href: '#alur-16-pertemuan' },
  { label: 'Peran', href: '#peran' },
  { label: 'FAQ', href: '#faq' },
];

export interface HeroStat {
  value: string;
  label: string;
}

/** Statistik faktual produk — tidak ada metrik fiktif (tanpa sumber data). */
export const HERO_STATS: HeroStat[] = [
  { value: '16', label: 'Pertemuan terstruktur per kelas' },
  { value: '0–100', label: 'Skala penilaian transparan' },
  { value: '24/7', label: 'Akses materi & timeline' },
];

export interface HeroPillar {
  /** Nama ikon Material Symbols Outlined. */
  icon: string;
  label: string;
  description: string;
}

/**
 * Empat pilar arsitektur LMS di bawah hero
 * (landing_page_design.md §5 Seksi 2; selaras DESIGN_SYSTEM.md §4.1-D).
 */
export const HERO_PILLARS: HeroPillar[] = [
  {
    icon: 'fact_check',
    label: 'Validasi Berkas',
    description: 'PDF, DOCX, XLSX, ZIP maks 10MB',
  },
  {
    icon: 'schedule',
    label: 'Central Timeline',
    description: 'Sinkron waktu server nyata',
  },
  {
    icon: 'how_to_reg',
    label: 'Presensi Digital',
    description: 'Kontrol buka/tutup dosen pengampu',
  },
  {
    icon: 'group_add',
    label: 'Direct Enrollment',
    description: 'Pendaftaran kelas terpusat oleh Admin',
  },
];

export interface ShowcaseCard {
  /** Nama ikon Material Symbols Outlined. */
  icon: string;
  /** Label kecil kategori modul. */
  eyebrow: string;
  title: string;
  description: string;
}

/**
 * Kartu pratinjau arc showcase hero — merepresentasikan modul nyata LMS
 * (landing_page_design.md §5 Seksi 2).
 */
export const SHOWCASE_CARDS: ShowcaseCard[] = [
  {
    icon: 'view_timeline',
    eyebrow: 'Ruang Kelas',
    title: '16 Pertemuan',
    description: 'Silabus terstruktur dengan P-8 UTS dan P-16 UAS.',
  },
  {
    icon: 'how_to_reg',
    eyebrow: 'Presensi',
    title: 'Presensi Digital',
    description: 'Check-in digital dengan rekap kehadiran per kelas.',
  },
  {
    icon: 'assignment',
    eyebrow: 'Tugas',
    title: 'Tugas & Penilaian 0–100',
    description: 'Unggah berkas tervalidasi, dinilai secara transparan.',
  },
  {
    icon: 'timer',
    eyebrow: 'Kuis',
    title: 'Kuis Timer Server',
    description: 'Durasi dihitung server, anti manipulasi waktu perangkat.',
  },
  {
    icon: 'lock',
    eyebrow: 'Ujian',
    title: 'Gatekeeping UTS/UAS',
    description: 'Kehadiran minimal 70% menjadi syarat buka ujian.',
  },
  {
    icon: 'verified_user',
    eyebrow: 'Keandalan',
    title: 'Audit Trail',
    description: 'Aktivitas penting tercatat dan termonitor admin.',
  },
];

// ---------------------------------------------------------------------------
// Fase 2 — Logo strip & bento grid (landing_page_design.md §5 Seksi 3–4)
// ---------------------------------------------------------------------------

export interface LogoStripItem {
  /** Nama ikon Material Symbols Outlined (monokrom/netral). */
  icon: string;
  label: string;
}

/**
 * Identitas mata kuliah & ekosistem pembelajaran, selaras data seeder
 * (landing_page_design.md §5 Seksi 3). Bukan logo mitra eksternal.
 */
export const LOGO_STRIP_ITEMS: LogoStripItem[] = [
  { icon: 'code', label: 'Pemrograman Web' },
  { icon: 'database', label: 'Basis Data' },
  { icon: 'terminal', label: 'Rekayasa Perangkat Lunak' },
  { icon: 'lan', label: 'Jaringan Komputer' },
  { icon: 'category', label: 'Pemrograman Berorientasi Objek' },
  { icon: 'school', label: 'SPADA LMS' },
];

export type BentoTone = 'blue' | 'muted' | 'lime' | 'dark';

export interface BentoCard {
  /** Label badge kecil di atas kartu. */
  badge: string;
  /** Angka metrik besar (faktual produk). */
  stat: string;
  /** Keterangan singkat metrik. */
  statLabel: string;
  title: string;
  description: string;
  /** Daftar kemampuan (opsional) dengan ikon centang. */
  points?: string[];
  tone: BentoTone;
}

/** Dua kartu utama bento (kolom kiri & tengah). */
export const BENTO_MAIN_CARDS: BentoCard[] = [
  {
    tone: 'blue',
    badge: 'Dosen',
    stat: '0–100',
    statLabel: 'Skala penilaian',
    title: 'Pengelolaan Kelas & Penilaian',
    description: 'Dosen pengampu mengelola seluruh siklus pembelajaran kelas.',
    points: [
      'Kelola 16 pertemuan beserta materinya',
      'Unggah materi PDF/DOCX/XLSX/ZIP maks 10MB',
      'Buka/tutup sesi presensi digital',
      'Rekap nilai & ekspor CSV',
    ],
  },
  {
    tone: 'muted',
    badge: 'Mahasiswa',
    stat: '70%',
    statLabel: 'Ambang kehadiran ujian',
    title: 'Progres Belajar & Kelayakan Ujian',
    description: 'Mahasiswa mengikuti kelas hasil direct enrollment oleh Admin.',
    points: [
      'Akses kelas & materi terproteksi',
      'Check-in presensi digital',
      'Kuis & ujian dengan timer server',
      'Pantau kelayakan UTS/UAS + notifikasi',
    ],
  },
];

/** Dua kartu bertumpuk kolom kanan (lime di atas, gelap di bawah). */
export const BENTO_STACK_CARDS: BentoCard[] = [
  {
    tone: 'lime',
    badge: 'Struktur',
    stat: '16',
    statLabel: 'Pertemuan per kelas',
    title: 'Pertemuan Terstruktur',
    description:
      'Pertemuan 1–7, P-8 UTS, Pertemuan 9–15, dan P-16 UAS dengan ambang kehadiran terkonfigurasi.',
  },
  {
    tone: 'dark',
    badge: 'Tata Kelola',
    stat: '3',
    statLabel: 'Peran sistem',
    title: 'Peran & Audit Trail',
    description:
      'Admin, Dosen, dan Mahasiswa dengan validasi kontrak Zod serta keamanan berkas privat.',
  },
];

// ---------------------------------------------------------------------------
// Fase 3 — Alur belajar, FAQ, footer (landing_page_design.md §5 Seksi 5)
// ---------------------------------------------------------------------------

export interface FlowStep {
  /** Nama ikon Material Symbols Outlined. */
  icon: string;
  title: string;
  description: string;
}

/**
 * Alur cepat penggunaan LMS dalam 4 langkah
 * (landing_page_design.md §5 Seksi 5).
 */
export const FLOW_STEPS: FlowStep[] = [
  {
    icon: 'login',
    title: 'Masuk Multi-Kredensial',
    description:
      'Satu kolom identifier menerima username, email, NIM, NIDN, atau NIP — sesi dijaga JWT access + refresh token.',
  },
  {
    icon: 'menu_book',
    title: 'Akses Kelas & Pertemuan 1–16',
    description:
      'Kelas hasil direct enrollment Admin; silabus 16 pertemuan dengan P-8 UTS dan P-16 UAS.',
  },
  {
    icon: 'checklist',
    title: 'Presensi, Tugas, Kuis & Ujian',
    description:
      'Check-in presensi digital, unggah tugas tervalidasi, kuis ber-timer server, dan ujian gatekeeping kehadiran.',
  },
  {
    icon: 'grading',
    title: 'Rekap Nilai & Kehadiran',
    description:
      'Rekap transparan per kelas dengan ekspor CSV untuk dosen dan admin.',
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

/**
 * FAQ ringkas halaman publik. Jawaban hanya memuat fakta produk yang
 * sudah dijamin sistem (multi-kredensial, ambang 70%, whitelist berkas,
 * direct enrollment) — tanpa janji fitur yang belum ada.
 */
export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Kredensial apa yang bisa dipakai untuk masuk?',
    answer:
      'Satu kolom identifier menerima username, email kampus, NIM (mahasiswa), NIDN (dosen), atau NIP (admin), dipadukan dengan kata sandi. Sesi dijaga access token di memori dan refresh token di sessionStorage.',
  },
  {
    question: 'Bagaimana syarat mengikuti UTS/UAS?',
    answer:
      'Kehadiran minimal 70% (ambang default dari konfigurasi sistem) menjadi syarat membuka ujian. Di bawah ambang, akses ujian terkunci dan kebijakan ditegakkan fail-closed oleh backend.',
  },
  {
    question: 'Format berkas apa yang didukung untuk materi dan tugas?',
    answer:
      'PDF, DOCX, XLSX, dan ZIP dengan ukuran maksimal 10MB. Validasi format dan ukuran dijalankan di sisi klien maupun server.',
  },
  {
    question: 'Bagaimana cara mendapatkan akses kelas?',
    answer:
      'Pendaftaran mahasiswa ke kelas dilakukan langsung oleh Admin (direct enrollment). Setelah didaftarkan, kelas langsung muncul di daftar kelas mahasiswa.',
  },
];
