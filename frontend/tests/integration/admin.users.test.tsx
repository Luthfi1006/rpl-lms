/**
 * tests/integration/admin.users.test.tsx
 *
 * Integrasi Modul Manajemen Pengguna (Fase 4, FR-044 s/d FR-048).
 * - Render daftar pengguna dari GET /admin/users.
 * - Filter search, role, status.
 * - Buat pengguna baru dinamis (POST /admin/users).
 * - Tangani error validasi 400 dan konflik 409.
 * - Ubah pengguna (PUT /admin/users/:id).
 * - Ubah status (PATCH /admin/users/:id/status).
 * - Reset sandi pengguna (PUT /admin/users/:id/reset-password).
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
import ManajemenPengguna from '@/features/admin/ManajemenPengguna';
import { server } from '../mocks/server';
import { mockAdminUser, mockBackendUser, mockDosenUser } from '../mocks/handlers';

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

describe('Manajemen Pengguna (Fase 4)', () => {
  beforeEach(() => {
    queryClient.clear();
    seedAdminSession();
  });

  it('merender daftar pengguna dari GET /admin/users tanpa fixture hardcoded', async () => {
    render(
      <AppProviders>
        <MemoryRouter>
          <ManajemenPengguna />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('Admin Sistem')).toBeInTheDocument();
    expect(screen.getByText('Bayu Pratama')).toBeInTheDocument();
    expect(screen.getByText('Dimas Arya Pratama')).toBeInTheDocument();

    expect(screen.getByText('NIDN: 0612345601')).toBeInTheDocument();
    expect(screen.getByText(/22670014/)).toBeInTheDocument();
  });

  it('memfilter daftar pengguna berdasarkan pencarian', async () => {
    let capturedSearch: string | null = null;
    server.use(
      http.get(`${API}/admin/users`, ({ request }) => {
        const url = new URL(request.url);
        capturedSearch = url.searchParams.get('search');
        return HttpResponse.json({
          success: true,
          message: 'Daftar pengguna berhasil diambil',
          data: [mockBackendUser],
          meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
        });
      })
    );

    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <ManajemenPengguna />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('Dimas Arya Pratama');
    const input = screen.getByPlaceholderText(/Cari nama, username/);
    await user.type(input, 'dimas');
    await user.click(screen.getByRole('button', { name: /Cari/i }));

    await waitFor(() => {
      expect(capturedSearch).toBe('dimas');
    });
  });

  it('sukses membuat akun mahasiswa baru dengan field dinamis NIM & Prodi', async () => {
    let capturedPayload: any = null;
    server.use(
      http.post(`${API}/admin/users`, async ({ request }) => {
        capturedPayload = await request.json();
        return HttpResponse.json({
          success: true,
          message: 'Akun baru dibuat',
          data: {
            id: 'u-new',
            username: capturedPayload.username,
            email: capturedPayload.email,
            status: 'ACTIVE',
            role: capturedPayload.role,
            created_at: new Date().toISOString(),
          },
        }, { status: 201 });
      })
    );

    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <ManajemenPengguna />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('Admin Sistem');
    await user.click(screen.getByRole('button', { name: /Tambah Pengguna/i }));

    expect(screen.getByText('Tambah Pengguna Baru')).toBeInTheDocument();
    expect(screen.getByText('Data Khusus Mahasiswa')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Username/i), 'mhs.baru');
    await user.type(screen.getByLabelText(/Email/i), 'mhs.baru@kampus.ac.id');
    await user.type(screen.getByLabelText(/Kata Sandi Awal/i), 'Password123!');
    await user.type(screen.getByLabelText(/Nama Lengkap/i), 'Mahasiswa Baru');
    await user.type(screen.getByLabelText(/NIM/i), '24679999');
    await user.type(screen.getByLabelText(/Program Studi/i), 'Teknik Informatika');

    await user.click(screen.getByRole('button', { name: /Simpan Pengguna/i }));

    await waitFor(() => {
      expect(capturedPayload).not.toBeNull();
      expect(capturedPayload.username).toBe('mhs.baru');
      expect(capturedPayload.role).toBe('mahasiswa');
      expect(capturedPayload.nim).toBe('24679999');
      expect(capturedPayload.prodi).toBe('Teknik Informatika');
    });
  });

  it('menangani konflik 409 jika username atau email telah digunakan', async () => {
    server.use(
      http.post(`${API}/admin/users`, async () =>
        HttpResponse.json({
          success: false,
          message: 'Username sudah digunakan oleh akun lain',
        }, { status: 409 })
      )
    );

    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <ManajemenPengguna />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('Admin Sistem');
    await user.click(screen.getByRole('button', { name: /Tambah Pengguna/i }));

    await user.type(screen.getByLabelText(/Username/i), 'admin');
    await user.type(screen.getByLabelText(/Email/i), 'admin@kampus.ac.id');
    await user.type(screen.getByLabelText(/Kata Sandi Awal/i), 'Password123!');
    await user.type(screen.getByLabelText(/NIM/i), '24679999');
    await user.type(screen.getByLabelText(/Program Studi/i), 'TI');

    await user.click(screen.getByRole('button', { name: /Simpan Pengguna/i }));

    expect(await screen.findByText('Username sudah digunakan oleh akun lain')).toBeInTheDocument();
  });

  it('menolak form tidak valid dengan pesan zod per-field tanpa memanggil API (pra-400)', async () => {
    let called = false;
    server.use(
      http.post(`${API}/admin/users`, async () => {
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
          <ManajemenPengguna />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('Admin Sistem');
    await user.click(screen.getByRole('button', { name: /Tambah Pengguna/i }));

    await user.type(screen.getByLabelText(/Username/i), 'ab'); // < 3 karakter
    await user.type(screen.getByLabelText(/Email/i), 'bukan-email');
    await user.type(screen.getByLabelText(/Kata Sandi Awal/i), 'pendek');
    await user.type(screen.getByLabelText(/NIM/i), '24679999');
    await user.type(screen.getByLabelText(/Program Studi/i), 'TI');

    await user.click(screen.getByRole('button', { name: /Simpan Pengguna/i }));

    expect(await screen.findByText('Username minimal 3 karakter')).toBeInTheDocument();
    expect(screen.getByText('Format email tidak valid')).toBeInTheDocument();
    expect(screen.getByText('Password minimal 8 karakter')).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it('mengubah status akun ke SUSPENDED dan menampilkan konfirmasi', async () => {
    let capturedPatch: any = null;
    server.use(
      http.patch(`${API}/admin/users/:id/status`, async ({ request }) => {
        capturedPatch = await request.json();
        return HttpResponse.json({
          success: true,
          message: 'Status pengguna berhasil diperbarui',
          data: { status: capturedPatch.status },
        });
      })
    );

    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <ManajemenPengguna />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('Dimas Arya Pratama');
    const statusButtons = screen.getAllByRole('button', { name: /Status/i });
    await user.click(statusButtons[0]);

    expect(screen.getByText(/Ubah Status Akun/i)).toBeInTheDocument();
    const select = screen.getByLabelText(/Pilih Status Baru/i);
    await user.selectOptions(select, 'SUSPENDED');

    expect(screen.getByText(/Menonaktifkan atau menangguhkan akun akan seketika mencabut seluruh sesi login/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Perbarui Status/i }));

    await waitFor(() => {
      expect(capturedPatch).not.toBeNull();
      expect(capturedPatch.status).toBe('SUSPENDED');
    });
  });

  it('mereset kata sandi pengguna dengan validasi kompleksitas (PUT /admin/users/:id/reset-password)', async () => {
    let capturedReset: any = null;
    server.use(
      http.put(`${API}/admin/users/:id/reset-password`, async ({ request }) => {
        capturedReset = await request.json();
        return HttpResponse.json({
          success: true,
          message: 'Kata sandi berhasil direset',
          data: null,
        });
      })
    );

    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <ManajemenPengguna />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('Dimas Arya Pratama');
    const resetButtons = screen.getAllByRole('button', { name: /Reset Sandi/i });
    await user.click(resetButtons[0]);

    expect(screen.getByText(/Reset Sandi:/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Kata Sandi Baru/i), 'SandiBaru2026!');
    await user.type(screen.getByLabelText(/Konfirmasi Kata Sandi/i), 'SandiBaru2026!');

    await user.click(screen.getByRole('button', { name: /Reset Sandi Sekarang/i }));

    await waitFor(() => {
      expect(capturedReset).not.toBeNull();
      expect(capturedReset.newPassword).toBe('SandiBaru2026!');
    });
  });

  it('RBAC: pengguna non-admin yang membuka /admin/users diarahkan ke 403', async () => {
    seedMahasiswaSession();

    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/admin/users']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText(/403 — Akses Ditolak/i)).toBeInTheDocument();
  });
});
