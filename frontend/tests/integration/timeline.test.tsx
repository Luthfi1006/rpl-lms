/**
 * tests/integration/timeline.test.tsx
 *
 * FASE 1 MVP 4 — Central Timeline Terintegrasi (Vitest + RTL + MSW).
 *
 * Mencakup (Bab 6 Fase 1 IMPLEMENTATION_PLAN_MVP4_FRONTEND):
 * - TimelinePage: item dari GET /timeline terkelompokan per tanggal,
 *   badge status server, penekanan OVERDUE/ONGOING, progres mahasiswa.
 * - Filter preset/jenis/kelas mengirim query `from`/`to`/`types`/`class_id`.
 * - Deep-link `link` backend; `link` null → fallback halaman kelas.
 * - Empty state, error + retry, redirect slug legacy /central-timeline.
 *
 * Catatan: MSW HANYA untuk test; kode produksi tidak memakai mock/fixture.
 */

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { delay, http, HttpResponse } from 'msw';
import { AppProviders, queryClient } from '@/providers/AppProviders';
import { AppRoutes } from '@/routes';
import { useAuthStore } from '@/stores/authStore';
import type { Role } from '@/types/auth';
import TimelinePage from '@/features/timeline/TimelinePage';
import { server } from '../mocks/server';
import {
  TIMELINE_CLASS_ALT_ID,
  TIMELINE_CLASS_ID,
  buildTimelineItems,
  timelineClassRows,
  timelineResponse,
} from '../mocks/timelineFixtures';

const API = '/api';

// ---------------------------------------------------------------------------
// Helpers (pola yang sama dengan assignments.test.tsx)
// ---------------------------------------------------------------------------

const mahasiswaProfile = {
  id: 'u-1', username: 'dimas.arya', email: 'dimas.arya@kampus.ac.id', status: 'ACTIVE', role: 'mahasiswa',
  profile: { full_name: 'Dimas Arya Pratama', phone: null, bio: null, avatar_file: null },
  mahasiswa: { nim: '22670014', prodi: 'Teknik Informatika', angkatan: 2022 }, dosen: null,
};

function seedSession(role: Role = 'mahasiswa') {
  window.sessionStorage.setItem('elearning.refresh_token', 'mock-refresh-token');
  useAuthStore.setState({
    user: {
      id: 'u-1',
      username: 'dimas.arya',
      email: 'dimas.arya@kampus.ac.id',
      role,
      name: 'Dimas Arya Pratama',
    },
    accessToken: 'token',
    token: 'token',
    status: 'authenticated',
    isAuthenticated: true,
  });
}

function mockProfile() {
  server.use(
    http.get(`${API}/profile`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: mahasiswaProfile })
    )
  );
}

function mockClasses() {
  server.use(
    http.get(`${API}/classes`, () =>
      HttpResponse.json({
        success: true,
        message: 'ok',
        data: timelineClassRows,
        meta: { page: 1, limit: 100, total: timelineClassRows.length, totalPages: 1 },
      })
    )
  );
}

interface CapturedRequest {
  url: URL;
}

function mockTimeline(items: ReturnType<typeof buildTimelineItems>, captured?: CapturedRequest[]) {
  server.use(
    http.get(`${API}/timeline`, ({ request }) => {
      captured?.push({ url: new URL(request.url) });
      return HttpResponse.json(timelineResponse(items));
    })
  );
}

/** Render TimelinePage dengan rute probe untuk asersi navigasi deep-link. */
function renderTimelinePage(path = '/timeline') {
  seedSession();
  mockProfile();
  mockClasses();
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/timeline" element={<TimelinePage />} />
          <Route path="/classes/:classId" element={<div>PROBE-KELAS</div>} />
          <Route
            path="/classes/:classId/assignments/:assignmentId"
            element={<div>PROBE-DETAIL-TUGAS</div>}
          />
          <Route path="/classes/:classId/quizzes/:quizId" element={<div>PROBE-DETAIL-KUIS</div>} />
          <Route path="*" element={<div>PROBE-404</div>} />
        </Routes>
      </MemoryRouter>
    </AppProviders>
  );
}

/** Render pohon rute penuh (untuk redirect slug legacy). */
function renderAppAt(path: string) {
  seedSession();
  mockProfile();
  mockClasses();
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

beforeEach(() => {
  window.sessionStorage.clear();
  // Cache queryClient bersifat lintas test dalam satu file — kosongkan agar
  // setiap kasus memfetch ulang (staleTime 30 detik pada useTimeline).
  queryClient.clear();
});

// ---------------------------------------------------------------------------
// Render & pengelompokan
// ---------------------------------------------------------------------------

describe('TimelinePage — render & pengelompokan', () => {
  it('merender item dari API terkelompokan per tanggal dengan badge status server', async () => {
    mockTimeline(buildTimelineItems());
    renderTimelinePage();

    // Kepala grup bucket kronologis. "Minggu Ini" bisa berisi beberapa
    // tanggal (satu grup per tanggal) — pakai getAllByRole.
    expect(await screen.findByRole('heading', { name: 'Hari Ini' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Besok' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Minggu Ini' }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('heading', { name: 'Mendatang' })).toBeInTheDocument();

    // Item dari API (tanpa data statis).
    expect(screen.getByText('Tugas 01: Dokumen SRS')).toBeInTheDocument();
    expect(screen.getByText('Kuis CPMK-1: Sharding')).toBeInTheDocument();
    expect(screen.getByText('Pertemuan 5: Arsitektur Microservices')).toBeInTheDocument();
    expect(screen.getByText('Ujian Tengah Semester')).toBeInTheDocument();

    // Badge status dari server + penekanan OVERDUE/ONGOING.
    expect(screen.getByText('Lewat Tenggat')).toBeInTheDocument();
    expect(screen.getByText('Berlangsung')).toBeInTheDocument();
    expect(screen.getAllByText('Akan Datang').length).toBeGreaterThanOrEqual(3);

    // Progres mahasiswa dari meta.
    expect(screen.getByText('Belum dikumpulkan')).toBeInTheDocument();
    expect(screen.getByText('Skor 87.50')).toBeInTheDocument();
    expect(screen.getByText('Terkumpul')).toBeInTheDocument();
  });

  it('item lampau (PAST) masuk bucket Sudah Lewat', async () => {
    mockTimeline(buildTimelineItems({ includePast: true }));
    renderTimelinePage();

    expect(await screen.findByRole('heading', { name: 'Sudah Lewat' })).toBeInTheDocument();
    expect(screen.getByText('Pertemuan Lama: Sudah Selesai')).toBeInTheDocument();
    expect(screen.getByText('Selesai')).toBeInTheDocument();
  });

  it('tidak ada agenda → empty state dengan reset filter', async () => {
    mockTimeline([]);
    renderTimelinePage();

    expect(
      await screen.findByText(/tidak ada agenda pada rentang ini/i)
    ).toBeInTheDocument();
  });

  it('menampilkan skeleton berlabel saat timeline masih dimuat', async () => {
    server.use(
      http.get(`${API}/timeline`, async () => {
        await delay(80);
        return HttpResponse.json(timelineResponse([]));
      })
    );
    renderTimelinePage();

    expect(screen.getByRole('status', { name: /memuat timeline/i })).toBeInTheDocument();
    expect(
      await screen.findByText(/tidak ada agenda pada rentang ini/i)
    ).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Filter → query API
// ---------------------------------------------------------------------------

describe('TimelinePage — filter mengirim query benar', () => {
  it('preset 7 Hari, jenis Tugas, dan kelas dikirim sebagai from/to/types/class_id', async () => {
    const user = userEvent.setup();
    const captured: CapturedRequest[] = [];
    mockTimeline(buildTimelineItems(), captured);
    renderTimelinePage();

    await screen.findByText('Tugas 01: Dokumen SRS');
    await waitFor(() => expect(captured.length).toBeGreaterThanOrEqual(1));

    // Kondisi awal: preset default 30 hari, tanpa filter jenis/kelas.
    const first = captured[0].url.searchParams;
    expect(first.get('from')).toBeTruthy();
    expect(first.get('to')).toBeTruthy();
    expect(
      Math.round(
        (new Date(first.get('to') as string).getTime() -
          new Date(first.get('from') as string).getTime()) /
          86_400_000
      )
    ).toBe(30);
    expect(first.get('types')).toBeNull();
    expect(first.get('class_id')).toBeNull();

    // Preset 7 Hari.
    await user.click(screen.getByRole('button', { name: '7 Hari' }));
    await waitFor(() => expect(captured.length).toBeGreaterThanOrEqual(2));
    const second = captured[captured.length - 1].url.searchParams;
    expect(
      Math.round(
        (new Date(second.get('to') as string).getTime() -
          new Date(second.get('from') as string).getTime()) /
          86_400_000
      )
    ).toBe(7);

    // Filter jenis Tugas (multi-select → types=ASSIGNMENT).
    await user.click(screen.getByRole('checkbox', { name: /tugas/i }));
    await waitFor(() => expect(captured.length).toBeGreaterThanOrEqual(3));
    expect(captured[captured.length - 1].url.searchParams.get('types')).toBe('ASSIGNMENT');

    // Filter kelas.
    await user.selectOptions(screen.getByLabelText('Kelas'), TIMELINE_CLASS_ALT_ID);
    await waitFor(() => expect(captured.length).toBeGreaterThanOrEqual(4));
    const last = captured[captured.length - 1].url.searchParams;
    expect(last.get('class_id')).toBe(TIMELINE_CLASS_ALT_ID);
    expect(last.get('types')).toBe('ASSIGNMENT');
  });

  it('toggle jenis kedua mengirim daftar dipisah koma', async () => {
    const user = userEvent.setup();
    const captured: CapturedRequest[] = [];
    mockTimeline(buildTimelineItems(), captured);
    renderTimelinePage();

    await screen.findByText('Tugas 01: Dokumen SRS');
    await user.click(screen.getByRole('checkbox', { name: /kuis/i }));
    await user.click(screen.getByRole('checkbox', { name: /ujian/i }));

    await waitFor(() =>
      expect(captured[captured.length - 1].url.searchParams.get('types')).toBe('QUIZ,EXAM')
    );
  });
});

// ---------------------------------------------------------------------------
// Deep-link & fallback
// ---------------------------------------------------------------------------

describe('TimelinePage — deep-link', () => {
  it('klik item menuju `link` backend (detail tugas)', async () => {
    const user = userEvent.setup();
    mockTimeline(buildTimelineItems());
    renderTimelinePage();

    const card = await screen.findByRole('link', { name: /tugas 01: dokumen srs/i });
    await user.click(card);

    expect(await screen.findByText('PROBE-DETAIL-TUGAS')).toBeInTheDocument();
  });

  it('klik kuis menuju detail kuis', async () => {
    const user = userEvent.setup();
    mockTimeline(buildTimelineItems());
    renderTimelinePage();

    const card = await screen.findByRole('link', { name: /kuis cpmk-1: sharding/i });
    await user.click(card);

    expect(await screen.findByText('PROBE-DETAIL-KUIS')).toBeInTheDocument();
  });

  it('link null → fallback halaman kelas item', async () => {
    const user = userEvent.setup();
    const items = buildTimelineItems().map((item) =>
      item.id === 'asg-overdue' ? { ...item, link: null } : item
    );
    mockTimeline(items);
    renderTimelinePage();

    const card = await screen.findByRole('link', { name: /tugas 01: dokumen srs/i });
    await user.click(card);

    expect(await screen.findByText('PROBE-KELAS')).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Error & retry
// ---------------------------------------------------------------------------

describe('TimelinePage — error & retry', () => {
  it('gagal memuat → pesan error + tombol Coba Lagi yang berhasil', async () => {
    const user = userEvent.setup();
    let shouldFail = true;
    server.use(
      http.get(`${API}/timeline`, () => {
        if (shouldFail) {
          return HttpResponse.json(
            { success: false, message: 'Gagal mengambil timeline' },
            { status: 500 }
          );
        }
        return HttpResponse.json(timelineResponse(buildTimelineItems()));
      })
    );
    renderTimelinePage();

    expect(
      await screen.findByText(/timeline tidak dapat dimuat/i, {}, { timeout: 6000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/gagal mengambil timeline/i)).toBeInTheDocument();

    shouldFail = false;
    await user.click(screen.getByRole('button', { name: /coba lagi/i }));

    expect(await screen.findByText('Tugas 01: Dokumen SRS')).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Redirect slug legacy
// ---------------------------------------------------------------------------

describe('Rute — redirect /central-timeline', () => {
  it('slug legacy diarahkan ke /timeline', async () => {
    mockTimeline(buildTimelineItems());
    renderAppAt('/central-timeline');

    expect(
      await screen.findByRole('heading', { name: /central timeline & agenda akademik/i })
    ).toBeInTheDocument();
    expect(await screen.findByText('Tugas 01: Dokumen SRS')).toBeInTheDocument();
  });
});
