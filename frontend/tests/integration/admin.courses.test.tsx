/**
 * tests/integration/admin.courses.test.tsx
 *
 * Integrasi Modul Master Mata Kuliah (Fase 4, OpenAPI v1.4.1).
 * - Render daftar mata kuliah dari GET /admin/courses.
 * - Tambah mata kuliah baru (POST /admin/courses).
 * - Validasi 400 & penanganan konflik 409 kode duplikat.
 * - Sunting mata kuliah (PUT /admin/courses/:id).
 * - Nonaktifkan mata kuliah (DELETE /admin/courses/:id) via dialog konfirmasi.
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
import MasterMataKuliah from '@/features/admin/MasterMataKuliah';
import { server } from '../mocks/server';
import { mockAdminCourses } from '../mocks/handlers';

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

function seedDosenSession() {
  window.sessionStorage.setItem('elearning.refresh_token', 'mock-refresh-token');
  useAuthStore.setState({
    user: {
      id: 'u-dosen-1',
      username: 'bayu.pratama',
      email: 'bayu.pratama@kampus.ac.id',
      role: 'dosen',
      name: 'Bayu Pratama',
    },
    accessToken: 'token',
    token: 'token',
    status: 'authenticated',
    isAuthenticated: true,
  });
}

describe('Master Mata Kuliah (Fase 4)', () => {
  beforeEach(() => {
    queryClient.clear();
    seedAdminSession();
  });

  it('merender daftar mata kuliah dari GET /admin/courses dengan kode dan SKS', async () => {
    render(
      <AppProviders>
        <MemoryRouter>
          <MasterMataKuliah />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('TIF101')).toBeInTheDocument();
    expect(screen.getByText('Rekayasa Perangkat Lunak')).toBeInTheDocument();
    expect(screen.getByText('TIF204')).toBeInTheDocument();
    expect(screen.getByText('Pemrograman Web Lanjut')).toBeInTheDocument();
    expect(screen.getAllByText('3 SKS').length).toBeGreaterThan(0);
  });

  it('sukses menambah mata kuliah baru (POST /admin/courses) dengan kode uppercase', async () => {
    let capturedPayload: any = null;
    server.use(
      http.post(`${API}/admin/courses`, async ({ request }) => {
        capturedPayload = await request.json();
        return HttpResponse.json({
          success: true,
          message: 'Mata kuliah berhasil dibuat',
          data: {
            id: 'course-new',
            ...capturedPayload,
            is_active: true,
          },
        }, { status: 201 });
      })
    );

    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <MasterMataKuliah />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('TIF101');
    await user.click(screen.getByRole('button', { name: /Tambah Mata Kuliah/i }));

    expect(screen.getByText('Tambah Mata Kuliah Baru')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Kode Mata Kuliah/i), 'tif305');
    await user.type(screen.getByLabelText(/Nama Mata Kuliah/i), 'Kecerdasan Buatan');
    await user.selectOptions(screen.getByLabelText(/Beban SKS/i), '4');
    await user.type(screen.getByLabelText(/Deskripsi Mata Kuliah/i), 'Mata kuliah machine learning');

    await user.click(screen.getByRole('button', { name: /^Tambah Mata Kuliah$/i }));

    await waitFor(() => {
      expect(capturedPayload).not.toBeNull();
      expect(capturedPayload.code).toBe('TIF305');
      expect(capturedPayload.name).toBe('Kecerdasan Buatan');
      expect(capturedPayload.credits).toBe(4);
    });
  });

  it('menolak form tidak valid (kode kosong) dengan pesan zod tanpa memanggil API (pra-400)', async () => {
    let called = false;
    server.use(
      http.post(`${API}/admin/courses`, async () => {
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
          <MasterMataKuliah />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('TIF101');
    await user.click(screen.getByRole('button', { name: /Tambah Mata Kuliah/i }));

    // Submit tanpa mengisi apa pun → validasi zod gagal sebelum request terkirim.
    await user.click(screen.getByRole('button', { name: /^Tambah Mata Kuliah$/i }));

    expect(await screen.findByText('Kode mata kuliah wajib diisi')).toBeInTheDocument();
    expect(screen.getByText('Nama mata kuliah minimal 2 karakter')).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it('menangani error 409 jika kode mata kuliah sudah terdaftar', async () => {
    server.use(
      http.post(`${API}/admin/courses`, async () =>
        HttpResponse.json({
          success: false,
          message: 'Kode mata kuliah sudah digunakan',
        }, { status: 409 })
      )
    );

    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <MasterMataKuliah />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('TIF101');
    await user.click(screen.getByRole('button', { name: /Tambah Mata Kuliah/i }));

    await user.type(screen.getByLabelText(/Kode Mata Kuliah/i), 'TIF101');
    await user.type(screen.getByLabelText(/Nama Mata Kuliah/i), 'RPL Lanjut');
    await user.selectOptions(screen.getByLabelText(/Beban SKS/i), '3');

    await user.click(screen.getByRole('button', { name: /^Tambah Mata Kuliah$/i }));

    expect(await screen.findByText('Kode mata kuliah sudah digunakan')).toBeInTheDocument();
  });

  it('menyunting data mata kuliah (PUT /admin/courses/:id)', async () => {
    let capturedUpdate: any = null;
    server.use(
      http.put(`${API}/admin/courses/:id`, async ({ request }) => {
        capturedUpdate = await request.json();
        return HttpResponse.json({
          success: true,
          message: 'Mata kuliah berhasil diperbarui',
          data: {
            id: 'course-1',
            ...capturedUpdate,
            is_active: true,
          },
        });
      })
    );

    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <MasterMataKuliah />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('TIF101');
    const editButtons = screen.getAllByRole('button', { name: /Sunting/i });
    await user.click(editButtons[0]);

    expect(screen.getByText(/Sunting Mata Kuliah:/i)).toBeInTheDocument();

    const nameInput = screen.getByLabelText(/Nama Mata Kuliah/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Rekayasa Perangkat Lunak Modern');

    await user.click(screen.getByRole('button', { name: /Simpan Perubahan/i }));

    await waitFor(() => {
      expect(capturedUpdate).not.toBeNull();
      expect(capturedUpdate.name).toBe('Rekayasa Perangkat Lunak Modern');
    });
  });

  it('menonaktifkan mata kuliah melalui dialog konfirmasi (DELETE /admin/courses/:id)', async () => {
    let deletedId: string | null = null;
    server.use(
      http.delete(`${API}/admin/courses/:id`, ({ params }) => {
        deletedId = String(params.id);
        return HttpResponse.json({
          success: true,
          message: 'Mata kuliah dinonaktifkan',
          data: { id: deletedId, is_active: false },
        });
      })
    );

    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <MasterMataKuliah />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('TIF101');
    const deactivateButtons = screen.getAllByRole('button', { name: /Nonaktifkan/i });
    await user.click(deactivateButtons[0]);

    expect(screen.getByText('Nonaktifkan Mata Kuliah?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Ya, Nonaktifkan/i }));

    await waitFor(() => {
      expect(deletedId).toBe('course-1');
    });
  });

  it('RBAC: dosen mencoba membuka /admin/courses diarahkan ke 403', async () => {
    seedDosenSession();

    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/admin/courses']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText(/403 — Akses Ditolak/i)).toBeInTheDocument();
  });
});
