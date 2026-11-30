/**
 * features/shell/fixtures.js
 *
 * Konfigurasi navigasi RBAC untuk App Shell E-Learning Kampus.
 *
 * Seluruh data akademik (metrik dasbor, timeline, daftar mata kuliah) berasal
 * dari REST API sejak MVP 1–4. Fixture statCards/timelineItems/courseList
 * warisan demo shell dihapus pada Fase 7 MVP 4 agar tidak ada data mock yang
 * dapat tersaji ke pengguna.
 */

export const navSections = [
  {
    title: 'Menu Utama',
    role: 'mahasiswa',
    items: [
      { path: 'dasbor-mahasiswa', label: 'Dashboard', icon: 'grid_view' },
      { path: '/classes', label: 'Kelas Saya', icon: 'menu_book' },
      { path: 'ruang-kelas', label: 'Ruang Kelas', icon: 'school' },
      { path: 'panduan-belajar', label: 'Panduan Belajar', icon: 'explore' },
    ],
  },
  {
    title: 'Akademik',
    role: 'shared', // shared between mahasiswa & dosen
    items: [
      { path: '/timeline', label: 'Central Timeline', icon: 'calendar_today' },
      { path: '/notifications', label: 'Notifikasi', icon: 'notifications' },
      { path: 'rekap-nilai-dan-presensi', label: 'Rekap Nilai & Presensi', icon: 'check_circle' },
      { path: 'status-presensi', label: 'Status Presensi', icon: 'how_to_reg' },
    ],
  },
  {
    title: 'Menu Dosen',
    role: 'dosen',
    items: [
      { path: 'dasbor-dosen', label: 'Dashboard Dosen', icon: 'co_present' },
      { path: '/classes', label: 'Kelas Diampu', icon: 'class' },
      { path: 'kelola-kelas', label: 'Kelola Kelas', icon: 'settings_applications' },
      { path: 'daftar-hadir-koreksi', label: 'Daftar Hadir & Koreksi', icon: 'fact_check' },
      { path: 'manajemen-materi', label: 'Manajemen Materi', icon: 'folder_managed' },
      { path: 'unggah-materi', label: 'Unggah Materi', icon: 'cloud_upload' },
      { path: 'rekap-kehadiran', label: 'Rekap Kehadiran', icon: 'analytics' },
      { path: 'pemeriksaan-tugas', label: 'Pemeriksaan Tugas', icon: 'assignment_turned_in' },
    ],
  },
  {
    title: 'Administrasi E-Learning Kampus',
    role: 'admin',
    items: [
      { path: 'dasbor-admin', label: 'Dashboard Admin', icon: 'space_dashboard' },
      { path: 'direct-enrollment', label: 'Direct Enrollment', icon: 'how_to_reg' },
      { path: 'manajemen-pengguna', label: 'Manajemen Pengguna', icon: 'group' },
      { path: 'master-mata-kuliah', label: 'Master Mata Kuliah', icon: 'local_library' },
      { path: 'pembukaan-kelas', label: 'Pembukaan Kelas', icon: 'edit_calendar' },
      { path: 'jejak-audit', label: 'Jejak Audit', icon: 'security' },
      { path: 'monitoring', label: 'Monitoring', icon: 'monitoring' },
      { path: 'konfigurasi-sistem', label: 'Konfigurasi Sistem', icon: 'settings' },
    ],
  },
];
