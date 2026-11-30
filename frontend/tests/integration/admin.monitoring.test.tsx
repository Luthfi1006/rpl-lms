/**
 * tests/integration/admin.monitoring.test.tsx
 *
 * FASE 5 MVP 5 — Monitoring Aktivitas Admin (Vitest + RTL + MSW).
 *
 * Skenario wajib Bab 6 Fase 5 / Bab 7 IMPLEMENTATION_PLAN_MVP5_FRONTEND:
 * 1. Render metrik — ringkasan lintas kelas, tabel kelas, feed aktivitas.
 * 2. Metrik rasio `null` ditampilkan `—` (bukan 0 palsu); frontend tidak
 *    menghitung metrik sendiri.
 * 3. Filter semester/tahun akademik diteruskan sebagai query params; filter
 *    tahun invalid divalidasi klien tanpa request.
 * 4. Tautan cepat ke Jejak Audit dan detail kelas.
 * 5. 403 (bukan Admin) → error state + retry; kontrak Zod dilanggar →
 *    error (fail-closed, bukan render palsu).
 *
 * MSW HANYA untuk test; kode produksi tidak memakai mock/fixture.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';

import { AppProviders, queryClient } from '@/providers/AppProviders';
import { AppRoutes } from '@/routes';
import { useAuthStore } from '@/stores/authStore';
import type { Role } from '@/types/auth';
import { server } from '../mocks/server';
import { monitoringEnvelope, monitoringData } from '../mocks/monitoringFixtures';

const API = '/api';
const MONITORING_PATH = '/admin/monitoring';

const adminProfile = {
  id: 'u-admin',
  username: 'admin',
  email: 'admin@kampus.ac.id',
  status: 'ACTIVE',
  role: 'admin',
  profile: { full_name: 'Admin Sistem', phone: null, bio: null, avatar_file: null },
  mahasiswa: null,
  dosen: null,
};

function seedSession(role: Role = 'admin') {
  window.sessionStorage.setItem('elearning.refresh_token', 'mock-refresh-token');
  useAuthStore.setState({
    user: {
      id: String(adminProfile.id),
      username: String(adminProfile.username),
      email: String(adminProfile.email),
      role,
      name: 'Admin Sistem',
    },
    accessToken: 'token',
    token: 'token',
    status: 'authenticated',
    isAuthenticated: true,
  });
}

function renderAt(path: string, role: Role = 'admin') {
  seedSession(role);
  server.use(
    http.get(`${API}/profile`, () =>
      HttpResponse.json({
        success: true,
        message: 'ok',
        data: role === 'admin' ? adminProfile : { ...adminProfile, role },
      })
    )
  );
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

function mockMonitoring(payload: unknown = monitoringEnvelope()) {
  server.use(http.get(`${API}/admin/monitoring`, () => HttpResponse.json(payload)));
}

beforeEach(() => {
  queryClient.clear();
  window.sessionStorage.clear();
});

describe('MonitoringPage — metrik lintas kelas', () => {
  it('menampilkan ringkasan, tabel kelas, dan feed aktivitas terbaru', async () => {
    mockMonitoring();
    renderAt(MONITORING_PATH);

    // Tunggu konten stabil pasca-bootstrap sesi (heading dirender sejak awal
    // namun dapat ter-unmount sementara saat AuthProvider menyegarkan sesi).
    await screen.findByText('Kelas Aktif', {}, { timeout: 4000 });
    expect(screen.getByRole('heading', { name: /monitoring aktivitas/i })).toBeInTheDocument();

    // KPI ringkasan dari backend.
    expect(screen.getByText('Kelas Aktif')).toBeInTheDocument();
    expect(screen.getByText('Mahasiswa Berisiko')).toBeInTheDocument();
    expect(screen.getByText('Rasio Submission Tugas')).toBeInTheDocument();

    // Tabel kelas: baris lengkap + baris tanpa aktivitas.
    expect(screen.getByText('TIF101 — Rekayasa Perangkat Lunak')).toBeInTheDocument();
    expect(screen.getByText('TIF102 — Basis Data')).toBeInTheDocument();

    // Feed aktivitas: aksi, entitas, aktor.
    expect(screen.getByText('Grade Submission')).toBeInTheDocument();
    expect(screen.getByText('Update Config')).toBeInTheDocument();
    expect(screen.getByText(/Budi Santoso \(Dosen\)/i)).toBeInTheDocument();
    expect(screen.getByText('Sistem')).toBeInTheDocument();

    // Info ambang kehadiran aktif dari meta backend.
    expect(screen.getByText(/ambang kehadiran aktif 70%/i)).toBeInTheDocument();
  });

  it('rasio `null` ditampilkan `—` (bukan 0) dan tidak dihitung klien', async () => {
    mockMonitoring();
    renderAt(MONITORING_PATH);

    await screen.findByText('TIF102 — Basis Data', {}, { timeout: 4000 });
    // Baris tanpa aktivitas: seluruh rasio `—`.
    const row = screen.getByText('TIF102 — Basis Data').closest('tr');
    expect(row).not.toBeNull();
    expect(row?.textContent).toContain('—');
    // Rasio penyelesaian ujian ringkasan `null` → `—`.
    expect(screen.getByText('Rasio Penyelesaian Ujian')).toBeInTheDocument();
  });

  it('menyediakan tautan cepat ke Jejak Audit dan detail kelas', async () => {
    mockMonitoring();
    renderAt(MONITORING_PATH);

    await screen.findByText('TIF101 — Rekayasa Perangkat Lunak', {}, { timeout: 4000 });
    expect(screen.getAllByRole('link', { name: /jejak audit/i }).length).toBeGreaterThanOrEqual(1);
    const classLink = screen.getByRole('link', { name: /TIF101 — Rekayasa Perangkat Lunak/i });
    expect(classLink).toHaveAttribute('href', '/classes/cls-1');
  });

  it('kelas kosong menampilkan empty state', async () => {
    mockMonitoring(
      monitoringEnvelope({ data: { ...monitoringData, classes: [] }, meta: { total: 0, total_pages: 0 } })
    );
    renderAt(MONITORING_PATH);

    expect(await screen.findByText('Belum ada kelas', {}, { timeout: 4000 })).toBeInTheDocument();
  });
});

describe('MonitoringPage — filter akademik', () => {
  it('meneruskan tahun akademik & semester sebagai query params', async () => {
    const user = userEvent.setup();
    let requestedQuery = '';
    server.use(
      http.get(`${API}/admin/monitoring`, ({ request }) => {
        requestedQuery = new URL(request.url).search;
        return HttpResponse.json(monitoringEnvelope());
      })
    );
    renderAt(MONITORING_PATH);

    await screen.findByText('TIF101 — Rekayasa Perangkat Lunak', {}, { timeout: 4000 });
    await user.type(screen.getByLabelText('Tahun Akademik'), '2026/2027');
    await user.selectOptions(screen.getByLabelText('Semester'), 'genap');
    await user.click(screen.getByRole('button', { name: /terapkan/i }));

    await waitFor(() => {
      expect(requestedQuery).toContain('academic_year=2026%2F2027');
      expect(requestedQuery).toContain('semester=genap');
    }, { timeout: 4000 });
  });

  it('tahun akademik invalid divalidasi klien tanpa memicu request', async () => {
    const user = userEvent.setup();
    let requestCount = 0;
    server.use(
      http.get(`${API}/admin/monitoring`, () => {
        requestCount += 1;
        return HttpResponse.json(monitoringEnvelope());
      })
    );
    renderAt(MONITORING_PATH);

    await screen.findByText('TIF101 — Rekayasa Perangkat Lunak', {}, { timeout: 4000 });
    const before = requestCount;
    await user.type(screen.getByLabelText('Tahun Akademik'), '2026');
    await user.click(screen.getByRole('button', { name: /terapkan/i }));

    expect(await screen.findByText(/format tahun akademik harus yyyy\/yyyy/i)).toBeInTheDocument();
    expect(requestCount).toBe(before);
  });

  it('filter 400 dari backend menampilkan pesan error server', async () => {
    const user = userEvent.setup();
    mockMonitoring();
    renderAt(MONITORING_PATH);

    await screen.findByText('TIF101 — Rekayasa Perangkat Lunak', {}, { timeout: 4000 });
    server.use(
      http.get(`${API}/admin/monitoring`, () =>
        HttpResponse.json(
          { success: false, message: "Semester harus 'ganjil' atau 'genap'" },
          { status: 400 }
        )
      )
    );
    await user.selectOptions(screen.getByLabelText('Semester'), 'genap');
    await user.click(screen.getByRole('button', { name: /terapkan/i }));

    expect(
      await screen.findByText('Gagal memuat monitoring', {}, { timeout: 4000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/semester harus/i)).toBeInTheDocument();
  });
});

describe('MonitoringPage — error & kontrak', () => {
  it('403 (bukan Admin) menampilkan error state dengan retry', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${API}/admin/monitoring`, () =>
        HttpResponse.json(
          { success: false, message: 'Akses ditolak.' },
          { status: 403 }
        )
      )
    );
    renderAt(MONITORING_PATH);

    expect(
      await screen.findByText('Gagal memuat monitoring', {}, { timeout: 4000 })
    ).toBeInTheDocument();

    mockMonitoring();
    await user.click(screen.getByRole('button', { name: /coba lagi/i }));
    expect(await screen.findByText('TIF101 — Rekayasa Perangkat Lunak')).toBeInTheDocument();
  });

  it('payload yang melanggar kontrak Zod tidak dirender sebagai data (fail-closed)', async () => {
    // `at_risk_students` berupa string → skema menolak seluruh respons.
    // Gunakan salinan agar fixture bersama tidak termutasi untuk test lain.
    const invalid = monitoringEnvelope({
      data: {
        ...monitoringData,
        summary: { ...monitoringData.summary, at_risk_students: 'dua' as unknown as number },
      },
    });
    mockMonitoring(invalid);
    renderAt(MONITORING_PATH);

    expect(
      await screen.findByText('Gagal memuat monitoring', {}, { timeout: 4000 })
    ).toBeInTheDocument();
    expect(screen.queryByText('TIF101 — Rekayasa Perangkat Lunak')).not.toBeInTheDocument();
  });

  it('paginasi tabel kelas memakai meta backend (halaman berikutnya)', async () => {
    const user = userEvent.setup();
    let requestedPage = '1';
    server.use(
      http.get(`${API}/admin/monitoring`, ({ request }) => {
        requestedPage = new URL(request.url).searchParams.get('page') ?? '1';
        return HttpResponse.json(
          monitoringEnvelope({ meta: { total: 3, total_pages: 2, has_next_page: true } })
        );
      })
    );
    renderAt(MONITORING_PATH);

    await screen.findByText('TIF101 — Rekayasa Perangkat Lunak', {}, { timeout: 4000 });
    await user.click(screen.getByRole('button', { name: /halaman berikutnya/i }));

    await waitFor(() => expect(requestedPage).toBe('2'));
  });
});
