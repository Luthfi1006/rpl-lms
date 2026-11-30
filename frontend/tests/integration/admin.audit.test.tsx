/**
 * tests/integration/admin.audit.test.tsx
 *
 * Integrasi Jejak Audit (MVP 5 Fase 2, OpenAPI v1.5.0):
 * - Render daftar log + total server-side.
 * - Filter aksi/entitas/tanggal/pencarian diteruskan sebagai query API.
 * - Detail diff dimuat dari GET /admin/audit-logs/:id.
 * - Data sensitif (password/token) dimasking sebelum ditampilkan.
 * - Pagination server-side.
 * - Ekspor CSV via GET /admin/audit-logs/export (FR-058): sukses & 400.
 * - RBAC: non-admin diarahkan ke 403.
 */

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { AppProviders, queryClient } from '@/providers/AppProviders';
import { AppRoutes } from '@/routes';
import { useAuthStore } from '@/stores/authStore';
import JejakAudit from '@/features/admin/JejakAudit';
import { server } from '../mocks/server';
import { mockAuditLogs } from '../mocks/handlers';

const API = '/api';

function seedAdminSession() {
  window.sessionStorage.setItem('elearning.refresh_token', 'mock-refresh-token');
  useAuthStore.setState({
    user: {
      id: 'u-admin',
      username: 'admin',
      email: 'admin@kampus.ac.id',
      role: 'admin',
      name: 'Admin Sistem',
    },
    accessToken: 'token',
    token: 'token',
    status: 'authenticated',
    isAuthenticated: true,
  });
}

function seedMahasiswaSession() {
  window.sessionStorage.setItem('elearning.refresh_token', 'mock-refresh-token');
  useAuthStore.setState({
    user: {
      id: 'u-1',
      username: 'dimas.arya',
      email: 'dimas.arya@kampus.ac.id',
      role: 'mahasiswa',
      name: 'Dimas Arya Pratama',
    },
    accessToken: 'token',
    token: 'token',
    status: 'authenticated',
    isAuthenticated: true,
  });
}

function renderPage() {
  return render(
    <AppProviders>
      <MemoryRouter>
        <JejakAudit />
      </MemoryRouter>
    </AppProviders>
  );
}

describe('Jejak Audit (Fase 5)', () => {
  beforeEach(() => {
    queryClient.clear();
    seedAdminSession();
  });

  it('merender daftar audit beserta aktor, aksi, entitas, dan IP dari API', async () => {
    renderPage();

    expect(await screen.findByText('Enroll Student')).toBeInTheDocument();
    expect(screen.getAllByText('Admin Sistem').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Enrollment').length).toBeGreaterThan(0);
    expect(screen.getAllByText('10.15.2.46').length).toBeGreaterThan(0);
    expect(screen.getByText(/3 entri sesuai filter/i)).toBeInTheDocument();
    // Aksi sistem tanpa user tetap dirender.
    expect(screen.getByText('Sistem')).toBeInTheDocument();
  });

  it('meneruskan filter aksi & entitas sebagai query server-side', async () => {
    let capturedUrl = '';
    server.use(
      http.get(`${API}/admin/audit-logs`, async ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json({
          success: true,
          message: 'Daftar rekaman jejak audit sistem berhasil diambil',
          data: [mockAuditLogs[1]],
          meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
        });
      })
    );

    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Reset Password');
    await user.selectOptions(screen.getByLabelText('Tipe aksi'), 'RESET_PASSWORD');
    await user.selectOptions(screen.getByLabelText('Entitas sistem'), 'users');

    await waitFor(() => {
      expect(capturedUrl).toContain('action=RESET_PASSWORD');
      expect(capturedUrl).toContain('entity=users');
      expect(capturedUrl).toContain('page=1');
    });
    expect(await screen.findByText('Reset Password')).toBeInTheDocument();
  });

  it('mencari log berdasarkan aktor/aksi melalui parameter search', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Enroll Student');
    await user.type(screen.getByLabelText('Aktor / kata kunci'), 'UNENROLL_STUDENT');
    await user.click(screen.getByRole('button', { name: /Terapkan/i }));

    expect(await screen.findByText('Unenroll Student')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText('Enroll Student')).not.toBeInTheDocument();
    });
  });

  it('memuat detail diff dan memasking data sensitif', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Reset Password');
    await user.click(
      screen.getByRole('button', { name: 'Lihat detail audit Reset Password' })
    );

    const dialog = await screen.findByRole('dialog', { name: /Inspeksi Perubahan Data/i });
    expect(dialog).toBeInTheDocument();
    expect(await screen.findByText(/Nilai Lama \(old_values\)/i)).toBeInTheDocument();

    // Field password/token tidak boleh bocor ke layar.
    expect(dialog.textContent).toContain('[disensor]');
    expect(dialog.textContent).not.toContain('hash-baru-rahasia');
    expect(dialog.textContent).not.toContain('refresh-token-rahasia');
    expect(dialog.textContent).toContain('dimas.arya');
  });

  it('meneruskan filter rentang tanggal sebagai query server-side', async () => {
    let capturedUrl = '';
    server.use(
      http.get(`${API}/admin/audit-logs`, async ({ request }) => {
        capturedUrl = request.url;
        return HttpResponse.json({
          success: true,
          message: 'Daftar rekaman jejak audit sistem berhasil diambil',
          data: [mockAuditLogs[0]],
          meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
        });
      })
    );

    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Enroll Student');
    await user.type(screen.getByLabelText('Dari tanggal'), '2026-11-01');
    await user.type(screen.getByLabelText('Sampai tanggal'), '2026-11-30');

    await waitFor(() => {
      expect(capturedUrl).toContain('startDate=2026-11-01');
      expect(capturedUrl).toContain('endDate=2026-11-30');
      expect(capturedUrl).toContain('page=1');
    });
  });

  it('memuat halaman berikutnya melalui pagination server-side', async () => {
    let requestedPage: string | null = null;
    server.use(
      http.get(`${API}/admin/audit-logs`, async ({ request }) => {
        const url = new URL(request.url);
        requestedPage = url.searchParams.get('page');
        return HttpResponse.json({
          success: true,
          message: 'Daftar rekaman jejak audit sistem berhasil diambil',
          data: [mockAuditLogs[0]],
          meta: { page: Number(requestedPage), limit: 10, total: 25, totalPages: 3 },
        });
      })
    );

    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Enroll Student');
    await user.click(screen.getByRole('button', { name: /Berikutnya/i }));

    await waitFor(() => expect(requestedPage).toBe('2'));
  });

  it('ekspor CSV memakai filter aktif dan memanggil endpoint blob', async () => {
    const user = userEvent.setup();
    let exportUrl = '';
    server.use(
      http.get(`${API}/admin/audit-logs/export`, async ({ request }) => {
        exportUrl = request.url;
        return new HttpResponse('\uFEFFid,waktu,aksi\naud-1,2026-11-30,ENROLL_STUDENT', {
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="jejak-audit-semua.csv"',
          },
        });
      })
    );

    renderPage();
    await screen.findByText('Enroll Student');

    await user.selectOptions(screen.getByLabelText('Tipe aksi'), 'ENROLL_STUDENT');
    await waitFor(() => expect(screen.getByRole('button', { name: /ekspor csv/i })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: /ekspor csv/i }));

    await waitFor(() => {
      expect(exportUrl).toContain('/api/admin/audit-logs/export');
      expect(exportUrl).toContain('action=ENROLL_STUDENT');
    });
    expect(screen.queryByText(/ekspor gagal/i)).not.toBeInTheDocument();
  });

  it('ekspor CSV yang gagal (400) menampilkan pesan error', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${API}/admin/audit-logs/export`, () =>
        HttpResponse.json(
          { success: false, message: 'Jumlah baris melebihi batas ekspor' },
          { status: 400 }
        )
      )
    );

    renderPage();
    await screen.findByText('Enroll Student');

    await user.click(screen.getByRole('button', { name: /ekspor csv/i }));

    expect(await screen.findByText(/ekspor gagal/i)).toBeInTheDocument();
    expect(screen.getByText(/melebihi batas ekspor/i)).toBeInTheDocument();
  });

  it('RBAC: pengguna non-admin yang membuka /admin/audit-logs diarahkan ke 403', async () => {
    seedMahasiswaSession();

    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/admin/audit-logs']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText(/Akses Ditolak/i)).toBeInTheDocument();
  });
});
