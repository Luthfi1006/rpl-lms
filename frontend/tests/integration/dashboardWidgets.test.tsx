/**
 * tests/integration/dashboardWidgets.test.tsx
 *
 * FASE 2 MVP 4 — Widget Dasbor dari API (Vitest + RTL + MSW).
 *
 * Mencakup (Bab 6 Fase 2 IMPLEMENTATION_PLAN_MVP4_FRONTEND):
 * - Widget timeline dari `timeline_preview` + tautan "Lihat Semua" → /timeline.
 * - Widget tugas terdekat (tipe ASSIGNMENT) dengan status server.
 * - Widget presensi dari `GET /classes/:classId/attendance-recap`;
 *   fallback `—` ("Belum tersedia") bila data tidak tersedia.
 * - Dasbor tidak lagi menampilkan placeholder statis MVP 4.
 *
 * Catatan: MSW HANYA untuk test; kode produksi tidak memakai mock/fixture.
 */

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { AppProviders, queryClient } from '@/providers/AppProviders';
import MahasiswaDashboard from '@/features/dashboard/MahasiswaDashboard';
import DosenDashboard from '@/features/dashboard/DosenDashboard';
import { useAuthStore } from '@/stores/authStore';
import { server } from '../mocks/server';

const API = '/api';
const CLASS_ID = 'cls-1';

// ---------------------------------------------------------------------------
// Payload dasbor (bentuk backend dashboard.service.js)
// ---------------------------------------------------------------------------

const timelinePreview = [
  {
    id: 'asg-1',
    type: 'ASSIGNMENT',
    title: 'Tugas 01: Dokumen SRS',
    starts_at: '2026-12-01T23:59:00.000Z',
    ends_at: null,
    class_id: CLASS_ID,
    class_name: 'Kelas 3A',
    course_code: 'IF301',
    status: 'OVERDUE',
    link: `/classes/${CLASS_ID}/assignments/asg-1`,
  },
  {
    id: 'mtg-1',
    type: 'MEETING',
    title: 'Pertemuan 5: Arsitektur',
    starts_at: '2026-12-02T09:00:00.000Z',
    ends_at: null,
    class_id: CLASS_ID,
    class_name: 'Kelas 3A',
    course_code: 'IF301',
    status: 'UPCOMING',
    link: `/classes/${CLASS_ID}/meetings`,
  },
  {
    id: 'quiz-1',
    type: 'QUIZ',
    title: 'Kuis CPMK-1',
    starts_at: '2026-12-03T13:00:00.000Z',
    ends_at: '2026-12-03T15:00:00.000Z',
    class_id: CLASS_ID,
    class_name: 'Kelas 3A',
    course_code: 'IF301',
    status: 'UPCOMING',
    link: `/classes/${CLASS_ID}/quizzes/quiz-1`,
  },
];

const mahasiswaPayload = {
  role: 'mahasiswa' as const,
  profile: {
    id: 'mhs-1', user_id: 'u-1', username: 'dimas.arya', email: 'dimas.arya@kampus.ac.id',
    full_name: 'Dimas Arya Pratama', nim: '22670014', prodi: 'Teknik Informatika',
    angkatan: 2022, status: 'ACTIVE', avatar: null,
  },
  summary: { total_enrolled_classes: 1, total_credits: 3 },
  enrolled_classes: [
    {
      enrollment_id: 'enr-1', id: CLASS_ID, class_id: CLASS_ID, name: 'Kelas 3A',
      academic_year: '2026/2027', semester: 'ganjil', enrolled_at: '2026-09-01T00:00:00.000Z',
      total_meetings: 16,
      course: { id: 'crs-1', code: 'IF301', name: 'Rekayasa Perangkat Lunak', credits: 3 },
      lecturer: { id: 'd-1', nidn: null, nip: null, gelar_depan: null, gelar_belakang: null, full_name: 'Budi', formatted_name: 'Budi Santoso' },
    },
  ],
  timeline_preview: timelinePreview,
};

const dosenPayload = {
  role: 'dosen' as const,
  profile: {
    id: 'd-1', user_id: 'u-2', username: 'budi.santoso', email: 'budi.santoso@kampus.ac.id',
    full_name: 'Budi Santoso', nidn: '0612345601', nip: null, gelar_depan: null,
    gelar_belakang: null, formatted_name: 'Budi Santoso, M.Kom.', avatar: null,
  },
  summary: { total_classes: 1, total_students: 30 },
  teaching_classes: [
    {
      id: CLASS_ID, name: 'Kelas 3A', academic_year: '2026/2027', semester: 'ganjil',
      capacity: 40, enrolled_count: 30, total_meetings: 16,
      course: { id: 'crs-1', code: 'IF301', name: 'Rekayasa Perangkat Lunak', credits: 3 },
    },
  ],
  timeline_preview: timelinePreview,
};

function seedSession(role: 'mahasiswa' | 'dosen') {
  window.sessionStorage.setItem('elearning.refresh_token', 'mock-refresh-token');
  useAuthStore.setState({
    user: {
      id: 'u-1',
      username: role === 'dosen' ? 'budi.santoso' : 'dimas.arya',
      email: 'user@kampus.ac.id',
      role,
      name: 'Pengguna Uji',
    },
    accessToken: 'token',
    token: 'token',
    status: 'authenticated',
    isAuthenticated: true,
  });
}

function mockProfile(role: 'mahasiswa' | 'dosen') {
  server.use(
    http.get(`${API}/profile`, () =>
      HttpResponse.json({
        success: true,
        message: 'ok',
        data: {
          id: 'u-1',
          username: role === 'dosen' ? 'budi.santoso' : 'dimas.arya',
          email: 'user@kampus.ac.id',
          status: 'ACTIVE',
          role,
          profile: { full_name: 'Pengguna Uji', phone: null, bio: null, avatar_file: null },
          mahasiswa: role === 'mahasiswa' ? { nim: '22670014', prodi: 'TI', angkatan: 2022 } : null,
          dosen: null,
        },
      })
    )
  );
}

function mockDashboard(role: 'mahasiswa' | 'dosen') {
  server.use(
    http.get(`${API}/dashboard`, () =>
      HttpResponse.json({
        success: true,
        message: 'ok',
        data: role === 'dosen' ? dosenPayload : mahasiswaPayload,
      })
    )
  );
}

function mockRecap({
  ok = true,
  rows = [{ student_id: 'mhs-1', nim: '22670014', full_name: 'Dimas', total_hadir: 12, percentage: 87.5, matrix: [] }],
}: { ok?: boolean; rows?: Array<Record<string, unknown>> } = {}) {
  server.use(
    http.get(`${API}/classes/${CLASS_ID}/attendance-recap`, () => {
      if (!ok) {
        return HttpResponse.json(
          { success: false, message: 'Gagal mengambil rekap' },
          { status: 500 }
        );
      }
      return HttpResponse.json({
        success: true,
        message: 'ok',
        data: { total_sessions: 14, total_meetings: 16, recap: rows },
      });
    })
  );
}

function renderDashboard(path = '/dashboard') {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/dashboard" element={<MahasiswaDashboard />} />
          <Route path="*" element={<div>PROBE-404</div>} />
        </Routes>
      </MemoryRouter>
    </AppProviders>
  );
}

beforeEach(() => {
  window.sessionStorage.clear();
  queryClient.clear();
});

// ---------------------------------------------------------------------------
// Dasbor mahasiswa
// ---------------------------------------------------------------------------

describe('Widget dasbor mahasiswa', () => {
  it('merender widget agenda dari timeline_preview tanpa placeholder statis', async () => {
    seedSession('mahasiswa');
    mockProfile('mahasiswa');
    mockDashboard('mahasiswa');
    mockRecap();
    renderDashboard();

    // Widget timeline: item preview + tautan Lihat Semua → /timeline.
    // (Heading dirender sejak loading; item menunggu data — pakai findBy.
    //  Judul tugas muncul di widget timeline SEKALIGUS widget tugas.)
    expect(await screen.findByRole('heading', { name: 'Agenda Terdekat' })).toBeInTheDocument();
    expect((await screen.findAllByText('Tugas 01: Dokumen SRS')).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Pertemuan 5: Arsitektur')).toBeInTheDocument();

    const seeAll = screen.getAllByRole('link', { name: /lihat semua/i })[0];
    expect(seeAll).toHaveAttribute('href', '/timeline');

    // Placeholder statis MVP 4 tidak lagi dirender.
    expect(screen.queryByText(/Placeholder MVP 4/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/akan aktif di MVP 4/i)).not.toBeInTheDocument();

    // Widget tugas: hanya item ASSIGNMENT + status server (Lewat Tenggat —
    // tampil pada widget timeline dan widget tugas).
    expect(screen.getByRole('heading', { name: 'Tugas Terdekat' })).toBeInTheDocument();
    expect(screen.getAllByText('Lewat Tenggat').length).toBeGreaterThanOrEqual(2);
    // Item non-tugas tidak masuk widget tugas.
    const assignmentsWidget = screen
      .getByRole('heading', { name: 'Tugas Terdekat' })
      .closest('section') as HTMLElement;
    expect(within(assignmentsWidget).queryByText('Kuis CPMK-1')).not.toBeInTheDocument();
  });

  it('widget presensi menampilkan persentase dari attendance-recap', async () => {
    seedSession('mahasiswa');
    mockProfile('mahasiswa');
    mockDashboard('mahasiswa');
    mockRecap(); // 87.5%
    renderDashboard();

    expect(await screen.findByRole('heading', { name: 'Presensi' })).toBeInTheDocument();
    // formatNumber memakai locale id-ID (koma desimal).
    expect(await screen.findByText('87,5%')).toBeInTheDocument();
    expect(screen.getByText(/Riwayat Presensi Saya/i)).toBeInTheDocument();
  });

  it('rekap tidak tersedia → fallback "—" dengan tooltip Belum tersedia', async () => {
    seedSession('mahasiswa');
    mockProfile('mahasiswa');
    mockDashboard('mahasiswa');
    mockRecap({ ok: false });
    renderDashboard();

    expect(await screen.findByRole('heading', { name: 'Presensi' })).toBeInTheDocument();
    const value = await screen.findByText('—', {}, { timeout: 4000 });
    expect(value).toHaveAttribute('title', 'Belum tersedia');
    expect(screen.getByText(/Belum ada sesi presensi/i)).toBeInTheDocument();
  });

  it('timeline_preview kosong → empty state dengan tautan Central Timeline', async () => {
    seedSession('mahasiswa');
    mockProfile('mahasiswa');
    mockDashboard('mahasiswa');
    mockRecap();
    server.use(
      http.get(`${API}/dashboard`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: { ...mahasiswaPayload, timeline_preview: [] },
        })
      )
    );
    renderDashboard();

    expect(await screen.findByText('Belum ada agenda mendatang.')).toBeInTheDocument();
    expect(screen.getByText('Tidak ada tugas mendatang.')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /buka central timeline/i }).length).toBeGreaterThanOrEqual(1);
  });
});

// ---------------------------------------------------------------------------
// Dasbor dosen
// ---------------------------------------------------------------------------

describe('Widget dasbor dosen', () => {
  it('merender widget agenda kelas diampu dengan rekap rata-rata kelas', async () => {
    seedSession('dosen');
    mockProfile('dosen');
    mockDashboard('dosen');
    mockRecap({
      rows: [
        { student_id: 'm1', nim: '1', full_name: 'A', total_hadir: 10, percentage: 80, matrix: [] },
        { student_id: 'm2', nim: '2', full_name: 'B', total_hadir: 14, percentage: 100, matrix: [] },
      ],
    });
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/dashboard" element={<DosenDashboard />} />
            <Route path="*" element={<div>PROBE-404</div>} />
          </Routes>
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByRole('heading', { name: 'Agenda Terdekat' })).toBeInTheDocument();
    expect((await screen.findAllByText('Tugas 01: Dokumen SRS')).length).toBeGreaterThanOrEqual(2);

    // Rata-rata (80 + 100) / 2 = 90% (locale id-ID).
    expect(await screen.findByText('90%')).toBeInTheDocument();
    expect(screen.getByText(/Buka Rekap Kehadiran/i)).toBeInTheDocument();
  });
});
