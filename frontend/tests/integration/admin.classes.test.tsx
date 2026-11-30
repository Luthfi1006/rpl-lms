/**
 * tests/integration/admin.classes.test.tsx
 *
 * Integrasi Modul Pembukaan Kelas Admin (Fase 4, OpenAPI v1.4.1).
 * - Render daftar kelas dari GET /admin/classes.
 * - Pembukaan kelas baru dengan dropdown MK & Dosen dari API (POST /admin/classes).
 * - Pembaruan kelas (PUT /admin/classes/:id).
 * - Penghapusan kelas (DELETE /admin/classes/:id) dengan dialog konfirmasi.
 * - Penanganan 409 saat menghapus kelas yang masih memiliki mahasiswa terdaftar.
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
import PembukaanKelas from '@/features/admin/PembukaanKelas';
import { server } from '../mocks/server';
import { mockAdminClasses, mockAdminCourses, mockDosenUser } from '../mocks/handlers';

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

describe('Pembukaan Kelas (Fase 4)', () => {
  beforeEach(() => {
    queryClient.clear();
    seedAdminSession();
  });

  it('merender daftar kelas perkuliahan beserta MK, dosen, dan kapasitas enrolled', async () => {
    render(
      <AppProviders>
        <MemoryRouter>
          <PembukaanKelas />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText('TI-A')).toBeInTheDocument();
    expect(screen.getByText('Rekayasa Perangkat Lunak (3 SKS)')).toBeInTheDocument();
    expect(screen.getByText('Dr. Bayu Pratama, M.Kom.')).toBeInTheDocument();
    expect(screen.getByText(/12 \/ 40 Mahasiswa/i)).toBeInTheDocument();
    expect(screen.getByText(/2026\/2027 • ganjil/i)).toBeInTheDocument();
  });

  it('sukses membuka kelas baru (POST /admin/classes) dengan memilih MK dan Dosen dari API', async () => {
    let capturedPayload: any = null;
    server.use(
      http.post(`${API}/admin/classes`, async ({ request }) => {
        capturedPayload = await request.json();
        return HttpResponse.json({
          success: true,
          message: 'Kelas berhasil dibuka',
          data: {
            id: 'cls-new',
            ...capturedPayload,
            course: mockAdminCourses[0],
            lecturer: mockAdminClasses[0].lecturer,
            _count: { enrollments: 0 },
          },
        }, { status: 201 });
      })
    );

    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <PembukaanKelas />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('TI-A');
    await user.click(screen.getByRole('button', { name: /Buka Kelas Baru/i }));

    expect(screen.getByText('Buka Kelas Perkuliahan Baru')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/Mata Kuliah/i), 'course-1');
    await user.selectOptions(screen.getByLabelText(/Dosen Pengampu/i), 'dosen-1');

    const yearInput = screen.getByLabelText(/Tahun Akademik/i);
    await user.clear(yearInput);
    await user.type(yearInput, '2026/2027');

    await user.selectOptions(screen.getByLabelText(/Semester/i), 'ganjil');

    const nameInput = screen.getByLabelText(/Nama \/ Rombel Kelas/i);
    await user.type(nameInput, 'TI-B');

    const capInput = screen.getByLabelText(/Kapasitas Maksimal/i);
    await user.clear(capInput);
    await user.type(capInput, '45');

    await user.click(screen.getByRole('button', { name: /^Buka Kelas$/i }));

    await waitFor(() => {
      expect(capturedPayload).not.toBeNull();
      expect(capturedPayload.name).toBe('TI-B');
      expect(capturedPayload.capacity).toBe(45);
      expect(capturedPayload.academic_year).toBe('2026/2027');
      expect(capturedPayload.semester).toBe('ganjil');
    });
  });

  it('menolak form tidak valid (nama kosong & kapasitas 0) dengan pesan zod tanpa memanggil API (pra-400)', async () => {
    let called = false;
    server.use(
      http.post(`${API}/admin/classes`, async () => {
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
          <PembukaanKelas />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('TI-A');
    await user.click(screen.getByRole('button', { name: /Buka Kelas Baru/i }));

    await user.selectOptions(screen.getByLabelText(/Mata Kuliah/i), 'course-1');
    await user.selectOptions(screen.getByLabelText(/Dosen Pengampu/i), 'dosen-1');

    const capInput = screen.getByLabelText(/Kapasitas Maksimal/i);
    await user.clear(capInput);
    await user.type(capInput, '0');

    // Nama dibiarkan kosong → dua pelanggaran skema sekaligus.
    await user.click(screen.getByRole('button', { name: /^Buka Kelas$/i }));

    expect(await screen.findByText('Nama kelas wajib diisi')).toBeInTheDocument();
    expect(screen.getByText('Kapasitas minimal 1')).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it('memperbarui data kelas perkuliahan (PUT /admin/classes/:id)', async () => {
    let capturedUpdate: any = null;
    server.use(
      http.put(`${API}/admin/classes/:id`, async ({ request }) => {
        capturedUpdate = await request.json();
        return HttpResponse.json({
          success: true,
          message: 'Kelas berhasil diperbarui',
          data: {
            id: 'cls-1',
            ...capturedUpdate,
            course: mockAdminCourses[0],
            lecturer: mockAdminClasses[0].lecturer,
          },
        });
      })
    );

    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <PembukaanKelas />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('TI-A');
    const editButtons = screen.getAllByRole('button', { name: /Sunting/i });
    await user.click(editButtons[0]);

    expect(screen.getByText(/Sunting Kelas: TI-A/i)).toBeInTheDocument();

    const nameInput = screen.getByLabelText(/Nama \/ Rombel Kelas/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'TI-A1');

    await user.click(screen.getByRole('button', { name: /Simpan Perubahan/i }));

    await waitFor(() => {
      expect(capturedUpdate).not.toBeNull();
      expect(capturedUpdate.name).toBe('TI-A1');
    });
  });

  it('menolak penghapusan kelas dengan 409 jika kelas masih memiliki mahasiswa terdaftar', async () => {
    server.use(
      http.delete(`${API}/admin/classes/:id`, () =>
        HttpResponse.json({
          success: false,
          message: 'Kelas yang masih memiliki mahasiswa terdaftar tidak dapat dihapus',
        }, { status: 409 })
      )
    );

    const user = userEvent.setup();
    render(
      <AppProviders>
        <MemoryRouter>
          <PembukaanKelas />
        </MemoryRouter>
      </AppProviders>
    );

    await screen.findByText('TI-A');
    const deleteButtons = screen.getAllByRole('button', { name: /Hapus/i });
    await user.click(deleteButtons[0]);

    expect(screen.getByText('Hapus Kelas Perkuliahan?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Hapus Kelas$/i }));

    expect(await screen.findByText(/Gagal: Kelas yang masih memiliki mahasiswa terdaftar tidak dapat dihapus/i)).toBeInTheDocument();
  });

  it('RBAC: mahasiswa mencoba membuka /admin/classes diarahkan ke 403', async () => {
    seedMahasiswaSession();

    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/admin/classes']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText(/403 — Akses Ditolak/i)).toBeInTheDocument();
  });
});
