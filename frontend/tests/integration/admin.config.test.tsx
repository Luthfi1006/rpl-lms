/**
 * tests/integration/admin.config.test.tsx
 *
 * Integrasi Modul Konfigurasi Sistem & Kebijakan Berkas (Fase 4, FR-049 & FR-050).
 * - Render data konfigurasi dari GET /admin/config.
 * - Toggle ekstensi berkas diizinkan (.pdf, .docx, .xlsx, .zip).
 * - Ubah batas ukuran berkas (5-10 MB) dan ambang batas presensi (0-100%).
 * - Simpan pembaruan via PUT /admin/config.
 * - Validasi batas keamanan hard ceiling.
 * - Reset nilai ke default rekomendasi kampus.
 * - RBAC non-admin (403).
 */

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { AppProviders, queryClient } from '@/providers/AppProviders';
import { AppRoutes } from '@/routes';
import { useAuthStore } from '@/stores/authStore';
import KonfigurasiSistem from '@/features/admin/KonfigurasiSistem';
import { server } from '../mocks/server';
import { mockAdminConfig } from '../mocks/handlers';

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

describe('Konfigurasi Sistem (Fase 4)', () => {
  beforeEach(() => {
    queryClient.clear();
    seedAdminSession();
  });

  it('merender konfigurasi sistem aktif dari GET /admin/config beserta info update terakhir', async () => {
    render(
      <AppProviders>
        <MemoryRouter>
          <KonfigurasiSistem />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText(/Ekstensi Dokumen Diizinkan/i)).toBeInTheDocument();
    expect(screen.getByText(/\.pdf/i)).toBeInTheDocument();
    expect(screen.getByText(/\.docx/i)).toBeInTheDocument();
    expect(screen.getByText(/\.xlsx/i)).toBeInTheDocument();
    expect(screen.getByText(/\.zip/i)).toBeInTheDocument();

    expect(screen.getByDisplayValue('10')).toBeInTheDocument(); // 10 MB
    expect(screen.getByDisplayValue('70')).toBeInTheDocument(); // 70%

    expect(screen.getByText(/Peringatan Dampak Konfigurasi Sistem:/i)).toBeInTheDocument();
    expect(screen.getByText(/oleh @admin/i)).toBeInTheDocument();
  });

  it('sukses memperbarui konfigurasi sistem (PUT /admin/config)', async () => {
    let capturedUpdate: any = null;
    server.use(
      http.put(`${API}/admin/config`, async ({ request }) => {
        capturedUpdate = await request.json();
        return HttpResponse.json({
          success: true,
          message: 'Konfigurasi sistem berhasil diperbarui',
          data: {
            file: {
              allowed_extensions: capturedUpdate.file.allowed_extensions,
              max_size_mb: capturedUpdate.file.max_size_mb,
              max_size_bytes: capturedUpdate.file.max_size_mb * 1024 * 1024,
            },
            attendance: {
              threshold_percentage: capturedUpdate.attendance.threshold_percentage,
            },
            updated_at: new Date().toISOString(),
          },
        });
      })
    );

    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <KonfigurasiSistem />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText(/Ekstensi Dokumen Diizinkan/i);

    // Deselect .zip
    const zipCheckbox = screen.getByLabelText(/\.zip/i);
    await user.click(zipCheckbox);

    // Change max size from 10 to 8 MB
    const maxSizeInput = screen.getByLabelText(/Ukuran Maksimum Berkas/i);
    await user.clear(maxSizeInput);
    await user.type(maxSizeInput, '8');

    // Change attendance threshold from 70 to 75%
    const attendanceInput = screen.getByLabelText(/Ambang Batas Kelayakan Ujian/i);
    await user.clear(attendanceInput);
    await user.type(attendanceInput, '75');

    await user.click(screen.getByRole('button', { name: /Simpan Konfigurasi Sistem/i }));

    await waitFor(() => {
      expect(capturedUpdate).not.toBeNull();
      expect(capturedUpdate.file.max_size_mb).toBe(8);
      expect(capturedUpdate.attendance.threshold_percentage).toBe(75);
      expect(capturedUpdate.file.allowed_extensions).not.toContain('.zip');
    });

    expect(await screen.findByText(/Konfigurasi sistem berhasil diperbarui/i)).toBeInTheDocument();
  });

  it('validasi ukuran berkas di luar rentang 5-10 MB ditolak', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <KonfigurasiSistem />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText(/Ekstensi Dokumen Diizinkan/i);

    const maxSizeInput = screen.getByLabelText(/Ukuran Maksimum Berkas/i);
    await user.clear(maxSizeInput);
    await user.type(maxSizeInput, '25'); // Di luar 5-10 MB

    await user.click(screen.getByRole('button', { name: /Simpan Konfigurasi Sistem/i }));

    expect(await screen.findByText(/Ukuran berkas maksimal 10 MB/i)).toBeInTheDocument();
  });

  it('input ukuran dikosongkan ditolak validasi dan tidak mengirim payload', async () => {
    let called = false;
    server.use(
      http.put(`${API}/admin/config`, async () => {
        called = true;
        return HttpResponse.json(
          { success: false, message: 'Data tidak valid' },
          { status: 400 }
        );
      })
    );

    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <KonfigurasiSistem />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText(/Ekstensi Dokumen Diizinkan/i);

    const maxSizeInput = screen.getByLabelText(/Ukuran Maksimum Berkas/i);
    await user.clear(maxSizeInput); // Number('') = 0 → di luar rentang 5-10 MB

    await user.click(screen.getByRole('button', { name: /Simpan Konfigurasi Sistem/i }));

    expect(await screen.findByText(/Ukuran berkas minimal 5 MB/i)).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it('tombol Reset Default mengembalikan nilai standar rekomendasi kampus', async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <KonfigurasiSistem />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText(/Ekstensi Dokumen Diizinkan/i);

    const maxSizeInput = screen.getByLabelText(/Ukuran Maksimum Berkas/i);
    await user.clear(maxSizeInput);
    await user.type(maxSizeInput, '6');

    await user.click(screen.getByRole('button', { name: /Reset Default/i }));

    expect(screen.getByDisplayValue('10')).toBeInTheDocument();
    expect(screen.getByDisplayValue('70')).toBeInTheDocument();
  });

  it('RBAC: mahasiswa membuka /admin/config diarahkan ke 403', async () => {
    seedMahasiswaSession();

    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/admin/config']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText(/403 — Akses Ditolak/i)).toBeInTheDocument();
  });
});
