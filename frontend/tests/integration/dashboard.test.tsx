/**
 * tests/integration/dashboard.test.tsx
 *
 * FASE 3 — Dasbor Kontekstual 3 Peran (Vitest + RTL + MSW).
 *
 * Mencakup:
 * - Dashboard Mahasiswa / Dosen / Admin merender DATA BERBEDA dari GET /api/dashboard.
 * - Loading skeleton, empty state, error state + retry (tombol Coba Lagi).
 * - Perbedaan akses berdasarkan role (DashboardRouter /dashboard).
 * - Widget agenda dari timeline_preview (Fase 2 MVP 4). *
 * Catatan: MSW HANYA untuk test; kode produksi tidak memakai mock/fixture.
 */

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { AppProviders, queryClient } from '@/providers/AppProviders';
import { AppRoutes } from '@/routes';
import { useAuthStore } from '@/stores/authStore';
import type { Role } from '@/types/auth';
import MahasiswaDashboard from '@/features/dashboard/MahasiswaDashboard';
import DosenDashboard from '@/features/dashboard/DosenDashboard';
import AdminDashboard from '@/features/dashboard/AdminDashboard';
import { server } from '../mocks/server';

const API = '/api';

// ---------------------------------------------------------------------------
// Payload API nyata (mencerminkan backend dashboard.service.js; bukan produksi)
// ---------------------------------------------------------------------------

const mahasiswaPayload = {
  role: 'mahasiswa' as const,
  profile: {
    id: 'mhs-1',
    user_id: 'u-1',
    username: 'dimas.arya',
    email: 'dimas.arya@kampus.ac.id',
    full_name: 'Dimas Arya Pratama',
    nim: '22670014',
    prodi: 'Teknik Informatika',
    angkatan: 2022,
    status: 'ACTIVE',
    avatar: null,
  },
  summary: { total_enrolled_classes: 2, total_credits: 6 },
  enrolled_classes: [
    {
      enrollment_id: 'enr-1',
      id: 'cls-1',
      class_id: 'cls-1',
      name: 'Kelas 3A',
      academic_year: '2026/2027',
      semester: 'ganjil',
      enrolled_at: '2026-09-01T00:00:00.000Z',
      total_meetings: 16,
      course: { id: 'course-1', code: 'IF301', name: 'Rekayasa Perangkat Lunak', credits: 3 },
      lecturer: { id: 'd-1', nidn: '0612345601', nip: null, gelar_depan: 'Dr.', gelar_belakang: 'M.Kom.', full_name: 'Bayu Pratama', formatted_name: 'Dr. Bayu Pratama, M.Kom.' },
    },
    {
      enrollment_id: 'enr-2',
      id: 'cls-2',
      class_id: 'cls-2',
      name: 'Kelas 3B',
      academic_year: '2026/2027',
      semester: 'ganjil',
      enrolled_at: '2026-09-02T00:00:00.000Z',
      total_meetings: 16,
      course: { id: 'course-2', code: 'IF302', name: 'Pemrograman Web', credits: 3 },
      lecturer: { id: 'd-2', nidn: null, nip: '198501152010121002', gelar_depan: null, gelar_belakang: null, full_name: 'Nina Kartika', formatted_name: 'Nina Kartika' },
    },
  ],
  timeline_preview: [
    { id: 't-1', type: 'ASSIGNMENT', title: 'Tugas 1', starts_at: '2026-12-01T00:00:00.000Z', ends_at: null, class_id: 'cls-1', class_name: 'Kelas 3A' },
  ],
};

const dosenPayload = {
  role: 'dosen' as const,
  profile: {
    id: 'd-1',
    user_id: 'u-2',
    username: 'budi.santoso',
    email: 'budi.santoso@kampus.ac.id',
    full_name: 'Budi Santoso',
    nidn: '198501152010121002',
    nip: null,
    gelar_depan: 'Dr.',
    gelar_belakang: 'M.Kom.',
    formatted_name: 'Dr. Budi Santoso, M.Kom.',
    avatar: null,
  },
  summary: { total_classes: 1, total_students: 42 },
  teaching_classes: [
    {
      id: 'cls-1',
      name: 'Kelas 3A',
      academic_year: '2026/2027',
      semester: 'ganjil',
      capacity: 40,
      enrolled_count: 42,
      total_meetings: 16,
      course: { id: 'course-1', code: 'IF301', name: 'Rekayasa Perangkat Lunak', credits: 3 },
    },
  ],
  timeline_preview: [],
};

const adminPayload = {
  role: 'admin' as const,
  metrics: { total_students: 100, total_lecturers: 10, total_courses: 5, total_classes: 8, total_enrollments: 200 },
  system_summary: { active_users: 95 },
  shortcuts: [
    { title: 'Manajemen Pengguna', path: '/admin/users' },
    { title: 'Master Mata Kuliah', path: '/admin/courses' },
  ],
  recent_audit_logs: [
    {
      id: 'log-1',
      user_id: 'u-admin',
      action: 'ENROLL_STUDENT',
      entity: 'enrollments',
      entity_id: 'enr-1',
      created_at: '2026-11-01T08:00:00.000Z',
      user: { username: 'admin', role: 'admin', profile: { full_name: 'Admin Sistem' } },
    },
  ],
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const profileByRole: Record<Role, Record<string, unknown>> = {
  mahasiswa: {
    id: 'u-1', username: 'dimas.arya', email: 'dimas.arya@kampus.ac.id', status: 'ACTIVE', role: 'mahasiswa',
    profile: { full_name: 'Dimas Arya Pratama', phone: null, bio: null, avatar_file: null },
    mahasiswa: { nim: '22670014', prodi: 'Teknik Informatika', angkatan: 2022 }, dosen: null,
  },
  dosen: {
    id: 'u-2', username: 'budi.santoso', email: 'budi.santoso@kampus.ac.id', status: 'ACTIVE', role: 'dosen',
    profile: { full_name: 'Budi Santoso', phone: null, bio: null, avatar_file: null },
    mahasiswa: null, dosen: { nidn: '198501152010121002', nip: null, gelar_depan: 'Dr.', gelar_belakang: 'M.Kom.' },
  },
  admin: {
    id: 'u-admin', username: 'admin', email: 'admin@kampus.ac.id', status: 'ACTIVE', role: 'admin',
    profile: { full_name: 'Admin Sistem', phone: null, bio: null, avatar_file: null }, mahasiswa: null, dosen: null,
  },
};

function seedSession(role: Role) {
  window.sessionStorage.setItem('elearning.refresh_token', 'mock-refresh-token');
  const profile = profileByRole[role];
  useAuthStore.setState({
    user: {
      id: String(profile.id),
      username: String(profile.username),
      email: String(profile.email),
      role,
      name: String((profile.profile as { full_name?: string }).full_name ?? profile.username),
    },
    accessToken: 'token',
    token: 'token',
    status: 'authenticated',
    isAuthenticated: true,
  });
}

function mockProfile(role: Role) {
  server.use(http.get(`${API}/profile`, () => HttpResponse.json({ success: true, message: 'ok', data: profileByRole[role] })));
}

function mockDashboard(data: Record<string, unknown>) {
  server.use(http.get(`${API}/dashboard`, () => HttpResponse.json({ success: true, message: 'ok', data })));
}

function renderComponent(ui: React.ReactElement) {
  return render(<AppProviders><MemoryRouter>{ui}</MemoryRouter></AppProviders>);
}

function renderDashboardRoute(role: Role) {
  seedSession(role);
  mockProfile(role);
  return render(<AppProviders><MemoryRouter initialEntries={['/dashboard']}><AppRoutes /></MemoryRouter></AppProviders>);
}

beforeEach(() => {
  queryClient.clear();
});

// ---------------------------------------------------------------------------
// DASHBOARD MAHASISWA
// ---------------------------------------------------------------------------

describe('Dashboard Mahasiswa (GET /api/dashboard, role mahasiswa)', () => {
  it('merender profil, NIM+nama, total SKS, kelas enrolled, dosen, semester+tahun, status, widget agenda', async () => {
    seedSession('mahasiswa');
    mockProfile('mahasiswa');
    mockDashboard(mahasiswaPayload);
    renderComponent(<MahasiswaDashboard />);

    // Profil + NIM + nama
    expect(await screen.findByRole('heading', { name: /dimas arya pratama/i })).toBeInTheDocument();
    expect(screen.getByText(/nim:\s*22670014/i)).toBeInTheDocument();
    expect(screen.getByText(/teknik informatika/i)).toBeInTheDocument();

    // Total SKS + total kelas enrolled
    expect(screen.getByText(/total sks/i)).toBeInTheDocument();
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText(/total kelas enrolled/i)).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();

    // Kode + nama mata kuliah
    expect(screen.getByText(/IF301/)).toBeInTheDocument();
    expect(screen.getByText('Rekayasa Perangkat Lunak')).toBeInTheDocument();
    expect(screen.getByText(/IF302/)).toBeInTheDocument();
    expect(screen.getByText('Pemrograman Web')).toBeInTheDocument();

    // Nama dosen pengampu
    expect(screen.getByText(/Dr\. Bayu Pratama, M\.Kom\./)).toBeInTheDocument();

    // Semester + tahun akademik
    expect(screen.getAllByText(/semester ganjil/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2026\/2027/).length).toBeGreaterThan(0);

    // Status kelas (keanggotaan enrollment dari API; backend tidak mengirim status kelas terpisah)
    expect(screen.getAllByText(/terdaftar/i).length).toBeGreaterThan(0);

    // Tautan ruang kelas
    expect(screen.getAllByRole('button', { name: /buka ruang kelas/i }).length).toBe(2);

    // Widget agenda Fase 2 MVP 4: timeline_preview dirender sebagai widget
    // (bukan lagi placeholder statis).
    expect(screen.getByRole('heading', { name: 'Agenda Terdekat' })).toBeInTheDocument();
    expect(screen.getAllByText(/central timeline/i).length).toBeGreaterThan(0);
  });

  it('EMPTY STATE: enrolled_classes kosong → pesan belum ada kelas, tidak crash', async () => {
    seedSession('mahasiswa');
    mockProfile('mahasiswa');
    mockDashboard({ ...mahasiswaPayload, summary: { total_enrolled_classes: 0, total_credits: 0 }, enrolled_classes: [], timeline_preview: [] });
    renderComponent(<MahasiswaDashboard />);

    expect(await screen.findByText(/belum ada kelas enrolled/i)).toBeInTheDocument();
    // tidak ada kartu kelas
    expect(screen.queryByRole('button', { name: /buka ruang kelas/i })).not.toBeInTheDocument();
  });

  it('LOADING STATE: skeleton tampil selama memuat, bukan data kosong/error', async () => {
    seedSession('mahasiswa');
    mockProfile('mahasiswa');
    server.use(http.get(`${API}/dashboard`, () => new Promise(() => { /* pending */ })));
    const { container } = renderComponent(<MahasiswaDashboard />);

    await waitFor(() => expect(container.querySelector('.skeleton-shimmer')).toBeInTheDocument());
    expect(screen.queryByText(/gagal memuat dasbor/i)).not.toBeInTheDocument();
  });

  it('ERROR STATE + RETRY: 500 → pesan error + tombol Coba Lagi; retry memuat data', async () => {
    const user = userEvent.setup();
    seedSession('mahasiswa');
    mockProfile('mahasiswa');
    server.use(http.get(`${API}/dashboard`, () => HttpResponse.json({ success: false, message: 'Server error' }, { status: 500 })));
    renderComponent(<MahasiswaDashboard />);

    expect(await screen.findByText(/gagal memuat dasbor/i, {}, { timeout: 5000 })).toBeInTheDocument();
    const retry = screen.getByRole('button', { name: /coba lagi/i });
    expect(retry).toBeInTheDocument();

    // retry setelah API pulih
    mockDashboard(mahasiswaPayload);
    await user.click(retry);

    expect(await screen.findByRole('heading', { name: /dimas arya pratama/i })).toBeInTheDocument();
    expect(screen.getByText(/IF301/)).toBeInTheDocument();
  });

  it('STATUS AKUN dari API (profile.status), bukan hardcoded "Aktif"', async () => {
    seedSession('mahasiswa');
    mockProfile('mahasiswa');
    // Backend mengirim status akun riil; pemetaan label di frontend.
    mockDashboard({ ...mahasiswaPayload, profile: { ...mahasiswaPayload.profile, status: 'ACTIVE' } });
    renderComponent(<MahasiswaDashboard />);

    expect(await screen.findByRole('heading', { name: /dimas arya pratama/i })).toBeInTheDocument();
    expect(screen.getByText(/^aktif$/i)).toBeInTheDocument();
    // tidak ada kelas status palsu seperti "Ditutup" yang dibuat sendiri
    expect(screen.queryByText(/^ditutup$/i)).not.toBeInTheDocument();
  });

  it('STATUS KELAS tidak dari API tidak diarang; hanya badge keanggotaan "Terdaftar"', async () => {
    seedSession('mahasiswa');
    mockProfile('mahasiswa');
    mockDashboard(mahasiswaPayload); // payload kelas TANPA field status kelas
    renderComponent(<MahasiswaDashboard />);

    expect(await screen.findByRole('heading', { name: /dimas arya pratama/i })).toBeInTheDocument();
    // keanggotaan enrollment dari API
    expect(screen.getAllByText(/terdaftar/i).length).toBeGreaterThan(0);
    // catatan kontrak ("tidak dari API") tidak bocor ke UI pengguna
    expect(screen.queryByText(/status kelas tidak dari api/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/status kelas: aktif/i)).not.toBeInTheDocument();
  });

  it('nama dosen pengampu null (formatted_name null dari API) → "—", tidak crash', async () => {
    seedSession('mahasiswa');
    mockProfile('mahasiswa');
    const withNullLecturer = {
      ...mahasiswaPayload,
      enrolled_classes: mahasiswaPayload.enrolled_classes.map((c, i) =>
        i === 0 ? { ...c, lecturer: { ...c.lecturer, full_name: null, formatted_name: null } } : c),
    };
    mockDashboard(withNullLecturer);
    renderComponent(<MahasiswaDashboard />);

    expect(await screen.findByRole('heading', { name: /dimas arya pratama/i })).toBeInTheDocument();
    expect(screen.getByText(/Dosen Pengampu: —/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// DASHBOARD DOSEN
// ---------------------------------------------------------------------------

describe('Dashboard Dosen (GET /api/dashboard, role dosen)', () => {
  it('merender profil bergelar, NIDN/NIP, total kelas, total mahasiswa, kelas diampu + kapasitas', async () => {
    seedSession('dosen');
    mockProfile('dosen');
    mockDashboard(dosenPayload);
    renderComponent(<DosenDashboard />);

    expect(await screen.findByRole('heading', { name: /dr\. budi santoso, m\.kom\./i })).toBeInTheDocument();
    expect(screen.getByText(/nidn:\s*198501152010121002/i)).toBeInTheDocument();
    expect(screen.getByText(/total kelas diampu/i)).toBeInTheDocument();

    // badge dari data API (total kelas diampu); tidak ada status dosen palsu
    expect(screen.getByText(/mengampu 1 kelas/i)).toBeInTheDocument();
    expect(screen.queryByText(/mengampu aktif/i)).not.toBeInTheDocument();
    expect(screen.getByText(/total mahasiswa/i)).toBeInTheDocument();

    // kelas diampu + kode + nama + kapasitas
    expect(screen.getByText(/IF301/)).toBeInTheDocument();
    expect(screen.getByText('Rekayasa Perangkat Lunak')).toBeInTheDocument();
    expect(screen.getByText(/kapasitas kelas/i)).toBeInTheDocument();
    expect(screen.getByText(/42 \/ 40/)).toBeInTheDocument(); // enrolled / capacity

    // semester + tahun akademik
    expect(screen.getAllByText(/semester ganjil/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2026\/2027/).length).toBeGreaterThan(0);

    // tautan kelola kelas
    expect(screen.getByRole('button', { name: /kelola kelas/i })).toBeInTheDocument();

    // Widget agenda Fase 2 MVP 4 (bukan lagi placeholder statis).
    expect(screen.getByRole('heading', { name: 'Agenda Terdekat' })).toBeInTheDocument();
  });

  it('tidak memanggil /api/dosen/* (endpoint tidak ada); hanya GET /api/dashboard', async () => {
    const seen: string[] = [];
    server.use(
      http.get(`${API}/dashboard`, () => { seen.push('dashboard'); return HttpResponse.json({ success: true, message: 'ok', data: dosenPayload }); }),
    );
    server.use(http.get(`${API}/dosen/*`, () => { seen.push('dosen'); return HttpResponse.json({ success: false }, { status: 404 }); }));
    seedSession('dosen');
    mockProfile('dosen');
    renderComponent(<DosenDashboard />);

    await screen.findByRole('heading', { name: /dr\. budi santoso, m\.kom\./i });
    expect(seen).toContain('dashboard');
    expect(seen).not.toContain('dosen');
  });

  it('EMPTY STATE: teaching_classes kosong → pesan belum ada kelas, tidak crash', async () => {
    seedSession('dosen');
    mockProfile('dosen');
    mockDashboard({ ...dosenPayload, summary: { total_classes: 0, total_students: 0 }, teaching_classes: [] });
    renderComponent(<DosenDashboard />);

    expect(await screen.findByText(/belum ada kelas yang diampu/i)).toBeInTheDocument();
  });

  it('ERROR STATE + RETRY: 500 → error + Coba Lagi; retry memuat data', async () => {
    const user = userEvent.setup();
    seedSession('dosen');
    mockProfile('dosen');
    server.use(http.get(`${API}/dashboard`, () => HttpResponse.json({ success: false, message: 'Server error' }, { status: 500 })));
    renderComponent(<DosenDashboard />);

    expect(await screen.findByText(/gagal memuat dasbor/i, {}, { timeout: 5000 })).toBeInTheDocument();
    mockDashboard(dosenPayload);
    await user.click(screen.getByRole('button', { name: /coba lagi/i }));

    expect(await screen.findByRole('heading', { name: /dr\. budi santoso, m\.kom\./i })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// DASHBOARD ADMIN
// ---------------------------------------------------------------------------

describe('Dashboard Admin (GET /api/dashboard, role admin)', () => {
  it('merender 5 metrik, info sistem, pintasan, jejak audit terkini', async () => {
    seedSession('admin');
    mockProfile('admin');
    mockDashboard(adminPayload);
    renderComponent(<AdminDashboard />);

    expect(await screen.findByText(/ringkasan metrik sistem/i)).toBeInTheDocument();
    // metrik
    expect(await screen.findByText(/total mahasiswa/i)).toBeInTheDocument();
    expect(screen.getByText(/total dosen/i)).toBeInTheDocument();
    expect(screen.getByText(/total mata kuliah/i)).toBeInTheDocument();
    expect(screen.getByText(/total kelas/i)).toBeInTheDocument();
    expect(screen.getByText(/total enrollment/i)).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(screen.getByText('10')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('8')).toBeInTheDocument();
    expect(screen.getByText('200')).toBeInTheDocument();

    // info sistem
    expect(screen.getByText(/pengguna aktif/i)).toBeInTheDocument();
    expect(screen.getByText('95')).toBeInTheDocument();

    // pintasan
    expect(screen.getByRole('button', { name: /manajemen pengguna/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /master mata kuliah/i })).toBeInTheDocument();

    // jejak audit
    expect(screen.getByText('ENROLL_STUDENT')).toBeInTheDocument();
    expect(screen.getAllByText(/admin sistem/i).length).toBeGreaterThan(0);
  });

  it('EMPTY STATE: metrik 0 + shortcuts kosong + audit kosong → tidak crash', async () => {
    seedSession('admin');
    mockProfile('admin');
    mockDashboard({
      role: 'admin',
      metrics: { total_students: 0, total_lecturers: 0, total_courses: 0, total_classes: 0, total_enrollments: 0 },
      system_summary: { active_users: 0 },
      shortcuts: [],
      recent_audit_logs: [],
    });
    renderComponent(<AdminDashboard />);

    expect(await screen.findByText(/ringkasan metrik sistem/i)).toBeInTheDocument();
    expect(await screen.findByText(/belum ada pintasan/i)).toBeInTheDocument();
    expect(await screen.findByText(/belum ada jejak audit/i)).toBeInTheDocument();
  });

  it('ERROR STATE + RETRY: 500 → error + Coba Lagi; retry memuat metrik', async () => {
    const user = userEvent.setup();
    seedSession('admin');
    mockProfile('admin');
    server.use(http.get(`${API}/dashboard`, () => HttpResponse.json({ success: false, message: 'Server error' }, { status: 500 })));
    renderComponent(<AdminDashboard />);

    expect(await screen.findByText(/gagal memuat dasbor/i, {}, { timeout: 5000 })).toBeInTheDocument();
    mockDashboard(adminPayload);
    await user.click(screen.getByRole('button', { name: /coba lagi/i }));

    expect(await screen.findByText(/total mahasiswa/i)).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
  });

  it('LOADING STATE: skeleton metrik selama memuat', async () => {
    seedSession('admin');
    mockProfile('admin');
    server.use(http.get(`${API}/dashboard`, () => new Promise(() => { /* pending */ })));
    const { container } = renderComponent(<AdminDashboard />);

    await waitFor(() => expect(container.querySelector('.skeleton-shimmer')).toBeInTheDocument());
    expect(screen.queryByText(/gagal memuat dasbor/i)).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// PERBEDAAN AKSES BERDASARKAN ROLE (DashboardRouter /dashboard)
// ---------------------------------------------------------------------------

describe('Perbedaan akses berdasarkan role pada /dashboard', () => {
  it('role mahasiswa → Dashboard Mahasiswa (NIM, bukan metrik admin)', async () => {
    mockDashboard(mahasiswaPayload);
    renderDashboardRoute('mahasiswa');

    expect(await screen.findByRole('heading', { name: /dimas arya pratama/i })).toBeInTheDocument();
    expect(screen.getByText(/nim:\s*22670014/i)).toBeInTheDocument();
    expect(screen.queryByText(/total enrollment/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/total kelas diampu/i)).not.toBeInTheDocument();
  });

  it('role dosen → Dashboard Dosen (NIDN, kelas diampu, bukan metrik admin)', async () => {
    mockDashboard(dosenPayload);
    renderDashboardRoute('dosen');

    expect(await screen.findByRole('heading', { name: /dr\. budi santoso, m\.kom\./i })).toBeInTheDocument();
    expect(screen.getByText(/nidn/i)).toBeInTheDocument();
    expect(screen.getByText(/total kelas diampu/i)).toBeInTheDocument();
    expect(screen.queryByText(/total enrollment/i)).not.toBeInTheDocument();
  });

  it('role admin → Dashboard Admin (metrik, bukan kelas enrolled)', async () => {
    mockDashboard(adminPayload);
    renderDashboardRoute('admin');

    expect(await screen.findByText(/total enrollment/i)).toBeInTheDocument();
    expect(screen.queryByText(/nim:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/kelas enrolled/i)).not.toBeInTheDocument();
  });
});



