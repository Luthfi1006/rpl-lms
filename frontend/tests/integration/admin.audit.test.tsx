/**
 * tests/integration/admin.audit.test.tsx
 *
 * Integrasi Jejak Audit (Fase 5, OpenAPI v1.4.1):
 * - Render daftar log + total server-side.
 * - Filter aksi/entitas/tanggal/pencarian diteruskan sebagai query API.
 * - Detail diff dimuat dari GET /admin/audit-logs/:id.
 * - Data sensitif (password/token) dimasking sebelum ditampilkan.
 * - Pagination server-side.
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
