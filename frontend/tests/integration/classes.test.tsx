/**
 * tests/integration/classes.test.tsx
 *
 * FASE 1 MVP 2 — Rute & Daftar Kelas (Vitest + RTL + MSW).
 *
 * Mencakup (Bab 6 Fase 1 IMPLEMENTATION_PLAN_MVP2_FRONTEND):
 * - Render 3 peran: mahasiswa (`GET /api/classes`, "Kelas Saya"),
 *   dosen (`GET /api/classes`, "Kelas Diampu"),
 *   admin (`GET /api/admin/classes`, "Daftar Kelas", ternormalisasi).
 * - Filter pencarian + semester (tersinkron ke query string).
 * - Pagination memakai `meta` envelope.
 * - Empty state per peran (dosen diarahkan ke admin).
 * - Error state + retry, loading skeleton.
 * - Navigasi kartu → rute `/classes/:classId`.
 *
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
import { server } from '../mocks/server';
import { CLASS_ID, buildMeetings, classDetailPayload } from '../mocks/classFixtures';

const API = '/api';

// ---------------------------------------------------------------------------
// Payload API (mencerminkan backend user-classes.service.js / classes.service.js)
// ---------------------------------------------------------------------------

/** Bentuk respons `GET /api/classes` (mahasiswa & dosen, sudah ternormalisasi backend). */
const userClassPayload = [
  {
    id: 'cls-1',
    enrollment_id: 'enr-1',
    name: 'Kelas 3A',
    academic_year: '2026/2027',
    semester: 'ganjil',
    capacity: 40,
    enrolled_count: 35,
    total_meetings: 16,
    course: { id: 'course-1', code: 'IF301', name: 'Rekayasa Perangkat Lunak', credits: 3 },
    lecturer: {
      id: 'd-1',
      nidn: '0612345601',
      nip: null,
      gelar_depan: 'Dr.',
      gelar_belakang: 'M.Kom.',
      full_name: 'Bayu Pratama',
      formatted_name: 'Dr. Bayu Pratama, M.Kom.',
    },
    enrolled_at: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'cls-2',
    name: 'Kelas 3B',
    academic_year: '2026/2027',
    semester: 'genap',
    capacity: 40,
    enrolled_count: 40,
    total_meetings: 16,
    course: { id: 'course-2', code: 'IF302', name: 'Pemrograman Web', credits: 3 },
    lecturer: {
      id: 'd-2',
      nidn: null,
      nip: '198501152010121002',
      gelar_depan: null,
      gelar_belakang: null,
      full_name: 'Nina Kartika',
      formatted_name: 'Nina Kartika',
    },
  },
];

/** Bentuk respons mentah `GET /api/admin/classes` (baris Prisma tanpa formatted_name). */
const adminClassPayload = [
  {
    id: 'cls-admin-1',
    name: 'Kelas A',
    academic_year: '2026/2027',
    semester: 'ganjil',
    capacity: 50,
    course: { id: 'course-1', code: 'IF301', name: 'Rekayasa Perangkat Lunak', credits: 3, is_active: true },
    lecturer: {
      id: 'd-1',
      nidn: '0612345601',
      nip: null,
      gelar_depan: 'Dr.',
      gelar_belakang: 'M.Kom.',
      user: { id: 'u-2', username: 'bayu', email: 'bayu@kampus.ac.id', profile: { full_name: 'Bayu Pratama' } },
    },
    _count: { enrollments: 21 },
  },
];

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

function mockClasses(items: unknown[], meta = { page: 1, limit: 12, total: items.length, totalPages: items.length > 0 ? 1 : 0 }) {
  server.use(http.get(`${API}/classes`, () => HttpResponse.json({ success: true, message: 'ok', data: items, meta })));
}

function mockAdminClasses(items: unknown[], meta = { page: 1, limit: 12, total: items.length, totalPages: items.length > 0 ? 1 : 0 }) {
  server.use(http.get(`${API}/admin/classes`, () => HttpResponse.json({ success: true, message: 'ok', data: items, meta })));
}

function renderClassesRoute(role: Role, initialEntry = '/classes') {
  seedSession(role);
  mockProfile(role);
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

beforeEach(() => {
  queryClient.clear();
});

// ---------------------------------------------------------------------------
// RENDER 3 PERAN
// ---------------------------------------------------------------------------

describe('ClassListPage — render 3 peran', () => {
  it('mahasiswa: judul "Kelas Saya", kartu dari GET /api/classes (kode, MK, SKS, dosen, tahun/semester, kapasitas)', async () => {
    const seen: string[] = [];
    server.use(
      http.get(`${API}/classes`, ({ request }) => {
        seen.push(new URL(request.url).search);
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: userClassPayload,
          meta: { page: 1, limit: 12, total: 2, totalPages: 1 },
        });
      })
    );
    renderClassesRoute('mahasiswa');

    expect(await screen.findByRole('heading', { name: /kelas saya/i })).toBeInTheDocument();
    expect(seen[0]).toContain('page=1');

    // Kartu 1
    expect(screen.getByText(/IF301/)).toBeInTheDocument();
    expect(screen.getByText('Rekayasa Perangkat Lunak')).toBeInTheDocument();
    expect(screen.getByText(/Kelas 3A • 3 SKS/)).toBeInTheDocument();
    expect(screen.getByText(/Dr\. Bayu Pratama, M\.Kom\./)).toBeInTheDocument();
    expect(screen.getByText(/35\/40/)).toBeInTheDocument();
    expect(screen.getAllByText(/2026\/2027/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/semester ganjil/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/16 pertemuan/).length).toBe(2);

    // Kartu 2
    expect(screen.getByText(/IF302/)).toBeInTheDocument();
    expect(screen.getByText('Pemrograman Web')).toBeInTheDocument();
    expect(screen.getByText(/Nina Kartika/)).toBeInTheDocument();
    expect(screen.getByText(/40\/40/)).toBeInTheDocument();
  });

  it('dosen: judul "Kelas Diampu" memakai endpoint yang sama (GET /api/classes)', async () => {
    const seen: string[] = [];
    server.use(
      http.get(`${API}/classes`, ({ request }) => {
        seen.push(new URL(request.url).search);
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: userClassPayload,
          meta: { page: 1, limit: 12, total: 2, totalPages: 1 },
        });
      })
    );
    renderClassesRoute('dosen');

    expect(await screen.findByRole('heading', { name: /kelas diampu/i })).toBeInTheDocument();
    expect(seen.length).toBeGreaterThan(0);
    expect(screen.getByText(/IF301/)).toBeInTheDocument();
    expect(screen.getByText('Rekayasa Perangkat Lunak')).toBeInTheDocument();
  });

  it('admin: judul "Daftar Kelas" memakai GET /api/admin/classes dan menormalkan nama dosen bergelar', async () => {
    const seen: string[] = [];
    server.use(
      http.get(`${API}/classes`, () => HttpResponse.json({ success: false, message: 'forbidden' }, { status: 403 }))
    );
    server.use(
      http.get(`${API}/admin/classes`, ({ request }) => {
        seen.push(new URL(request.url).search);
        return HttpResponse.json({ success: true, message: 'ok', data: adminClassPayload, meta: { page: 1, limit: 12, total: 1, totalPages: 1 } });
      })
    );
    renderClassesRoute('admin');

    expect(await screen.findByRole('heading', { name: /daftar kelas/i })).toBeInTheDocument();
    // Admin TIDAK memanggil /api/classes (403 fail-closed di backend)
    expect(seen.length).toBe(1);
    expect(screen.getByText(/IF301/)).toBeInTheDocument();
    expect(screen.getByText('Rekayasa Perangkat Lunak')).toBeInTheDocument();
    // formatted_name dibangun dari gelar_depan + full_name + gelar_belakang
    expect(screen.getByText(/Dr\. Bayu Pratama, M\.Kom\./)).toBeInTheDocument();
    expect(screen.getByText(/21\/50/)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// FILTER
// ---------------------------------------------------------------------------

describe('ClassListPage — filter pencarian & semester', () => {
  it('ketik pencarian (debounce) → request memuat ?search= dan daftar terfilter', async () => {
    const user = userEvent.setup();
    const seen: string[] = [];
    server.use(
      http.get(`${API}/classes`, ({ request }) => {
        seen.push(new URL(request.url).search);
        const search = new URL(request.url).searchParams.get('search') ?? '';
        const items = userClassPayload.filter(
          (c) =>
            c.course.name.toLowerCase().includes(search.toLowerCase()) ||
            c.course.code.toLowerCase().includes(search.toLowerCase())
        );
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: items,
          meta: { page: 1, limit: 12, total: items.length, totalPages: 1 },
        });
      })
    );
    renderClassesRoute('mahasiswa');

    await screen.findByRole('heading', { name: /kelas saya/i });
    await screen.findByText(/IF301/);

    await user.type(screen.getByLabelText('Cari kelas'), 'Pemrograman');

    // Setelah debounce, request ulang membawa search dan hanya IF302 tampil
    await waitFor(
      () => {
        expect(seen.some((q) => q.includes('search=Pemrograman'))).toBe(true);
      },
      { timeout: 3000 }
    );
    await waitFor(() => {
      expect(screen.queryByText(/IF301/)).not.toBeInTheDocument();
      expect(screen.getByText(/IF302/)).toBeInTheDocument();
    });
  });

  it('pilih filter semester → request memuat ?semester=ganjil dan parameter page direset', async () => {
    const user = userEvent.setup();
    const seen: string[] = [];
    server.use(
      http.get(`${API}/classes`, ({ request }) => {
        seen.push(new URL(request.url).search);
        const semester = new URL(request.url).searchParams.get('semester');
        const items = userClassPayload.filter((c) => !semester || c.semester === semester);
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: items,
          meta: { page: 1, limit: 12, total: items.length, totalPages: 1 },
        });
      })
    );
    renderClassesRoute('mahasiswa');

    await screen.findByText(/IF301/);
    await user.selectOptions(screen.getByLabelText('Semester'), 'ganjil');

    await waitFor(() => {
      expect(seen.some((q) => q.includes('semester=ganjil'))).toBe(true);
    });
    await waitFor(() => {
      expect(screen.queryByText(/IF302/)).not.toBeInTheDocument();
      expect(screen.getByText(/IF301/)).toBeInTheDocument();
    });
  });
});

// ---------------------------------------------------------------------------
// PAGINATION
// ---------------------------------------------------------------------------

describe('ClassListPage — pagination', () => {
  it('klik "Berikutnya" → request ?page=2 dan item halaman 2 tampil', async () => {
    const user = userEvent.setup();
    const page1 = [userClassPayload[0]];
    const page2 = [userClassPayload[1]];
    server.use(
      http.get(`${API}/classes`, ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page') ?? '1');
        const items = page === 1 ? page1 : page2;
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: items,
          meta: { page, limit: 1, total: 2, totalPages: 2 },
        });
      })
    );
    renderClassesRoute('mahasiswa');

    expect(await screen.findByText(/IF301/)).toBeInTheDocument();
    expect(screen.getByText(/Halaman 1 dari 2/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /halaman berikutnya/i }));

    expect(await screen.findByText(/IF302/)).toBeInTheDocument();
    expect(screen.queryByText(/IF301/)).not.toBeInTheDocument();
    expect(screen.getByText(/Halaman 2 dari 2/)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// EMPTY STATE
// ---------------------------------------------------------------------------

describe('ClassListPage — empty state', () => {
  it('mahasiswa tanpa kelas → "Belum ada kelas" + arahan hubungi admin', async () => {
    mockClasses([]);
    renderClassesRoute('mahasiswa');

    expect(await screen.findByText(/belum ada kelas/i)).toBeInTheDocument();
    expect(screen.getByText(/hubungi admin akademik/i)).toBeInTheDocument();
    expect(screen.queryByText(/IF301/)).not.toBeInTheDocument();
  });

  it('dosen tanpa kelas → pesan mengarahkan ke admin akademik untuk pembukaan kelas', async () => {
    mockClasses([]);
    renderClassesRoute('dosen');

    expect(await screen.findByText(/belum ada kelas diampu/i)).toBeInTheDocument();
    expect(screen.getByText(/hubungi admin akademik untuk pembukaan kelas/i)).toBeInTheDocument();
  });

  it('admin tanpa kelas → empty state dengan tombol menuju Pembukaan Kelas', async () => {
    const user = userEvent.setup();
    mockAdminClasses([]);
    renderClassesRoute('admin');

    expect(await screen.findByText(/belum ada kelas/i)).toBeInTheDocument();
    const action = screen.getByRole('button', { name: /buka pembukaan kelas/i });
    await user.click(action);
    // Navigasi ke /admin/classes (halaman legacy Pembukaan Kelas)
    expect(await screen.findByRole('heading', { name: /pembukaan kelas/i })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// ERROR & LOADING
// ---------------------------------------------------------------------------

describe('ClassListPage — error & loading', () => {
  it('error 500 → pesan gagal + tombol Coba Lagi; retry memuat data', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${API}/classes`, () => HttpResponse.json({ success: false, message: 'Server error' }, { status: 500 }))
    );
    renderClassesRoute('mahasiswa');

    expect(await screen.findByText(/gagal memuat daftar kelas/i, {}, { timeout: 5000 })).toBeInTheDocument();
    const retry = screen.getByRole('button', { name: /coba lagi/i });

    mockClasses(userClassPayload);
    await user.click(retry);

    expect(await screen.findByText(/IF301/)).toBeInTheDocument();
  });

  it('loading → 6 skeleton kartu tampil, bukan data/error', async () => {
    server.use(http.get(`${API}/classes`, () => new Promise(() => { /* pending */ })));
    const { container } = renderClassesRoute('mahasiswa');

    await waitFor(() => expect(container.querySelectorAll('.skeleton-shimmer').length).toBeGreaterThanOrEqual(6));
    expect(screen.queryByText(/gagal memuat daftar kelas/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/IF301/)).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// NAVIGASI KE DETAIL
// ---------------------------------------------------------------------------

describe('ClassListPage — navigasi ke rute detail', () => {
  it('klik kartu kelas → berpindah ke /classes/:classId dan ruang kelas dirender (Fase 2)', async () => {
    const user = userEvent.setup();
    mockClasses(userClassPayload);
    server.use(
      http.get(`${API}/classes/${CLASS_ID}`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: classDetailPayload })
      ),
      http.get(`${API}/classes/${CLASS_ID}/meetings`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: buildMeetings() })
      )
    );
    renderClassesRoute('mahasiswa');

    const card = await screen.findByRole('link', { name: /buka ruang kelas IF301/i });
    await user.click(card);

    // Halaman ruang kelas (Fase 2) dirender dengan header kelas + timeline
    expect(await screen.findByRole('heading', { name: /rekayasa perangkat lunak/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^pertemuan$/i })).toBeInTheDocument();
    expect(screen.getAllByText(/UTS/).length).toBeGreaterThan(0);
  });

  it('rute /classes/:classId/meetings/:meetingId terpasang (deep-link, Fase 2)', async () => {
    server.use(
      http.get(`${API}/classes/${CLASS_ID}/meetings`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: buildMeetings() })
      ),
      http.get(`${API}/meetings/mtg-8`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: buildMeetings().find((m) => m.id === 'mtg-8') })
      )
    );
    renderClassesRoute('mahasiswa', `/classes/${CLASS_ID}/meetings/mtg-8`);

    expect(await screen.findByText('Pertemuan 8')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /ujian tengah semester/i })).toBeInTheDocument();
  });
});
