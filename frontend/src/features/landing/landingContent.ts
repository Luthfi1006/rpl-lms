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
