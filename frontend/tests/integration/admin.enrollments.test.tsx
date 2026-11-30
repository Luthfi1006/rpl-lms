/**
 * tests/integration/admin.enrollments.test.tsx
 *
 * Integrasi Direct Enrollment (Fase 5, BR-002, OpenAPI v1.4.1):
 * - Render panel terdaftar & tersedia dari API.
 * - Batch enroll mengirim `{ class_id, student_ids }` dan menyegarkan panel.
 * - Kegagalan 409 (kapasitas penuh) ditampilkan & pilihan dipertahankan.
 * - Unenroll melalui dialog konfirmasi destruktif.
 * - Pencarian panel tersedia memakai query server-side.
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
import DirectEnrollment from '@/features/admin/DirectEnrollment';
import { server } from '../mocks/server';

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
        <DirectEnrollment />
      </MemoryRouter>
    </AppProviders>
  );
}

describe('Direct Enrollment (Fase 5)', () => {
  beforeEach(() => {
    queryClient.clear();
    seedAdminSession();
  });

  it('merender mahasiswa terdaftar & tersedia beserta kapasitas kelas dari API', async () => {
    renderPage();

    expect(await screen.findByText('Dimas Arya Pratama')).toBeInTheDocument();
    expect(screen.getByText('24670001')).toBeInTheDocument();
    expect(await screen.findByText('Putri Ayu Lestari')).toBeInTheDocument();
    expect(screen.getByText('24670031')).toBeInTheDocument();
    // Angka kapasitas dirender terpisah (2 + "/ 40 mahasiswa").
    const capacityBlock = screen.getByText('Kapasitas Rombel').parentElement;
    expect(capacityBlock?.textContent).toContain('2 / 40 mahasiswa');
    expect(screen.getByText(/Sisa 38 kursi/i)).toBeInTheDocument();
  });

  it('mendaftarkan mahasiswa terpilih secara batch (POST /admin/enrollments)', async () => {
    let capturedPayload: any = null;
    server.use(
      http.post(`${API}/admin/enrollments`, async ({ request }) => {
        capturedPayload = await request.json();
        return HttpResponse.json(
          {
            success: true,
            message: 'Berhasil mendaftarkan 2 mahasiswa ke dalam kelas (BR-002)',
            data: capturedPayload.student_ids.map((id: string, index: number) => ({
              id: `enr-new-${index}`,
              class_id: capturedPayload.class_id,
              student_id: id,
            })),
          },
          { status: 201 }
        );
      })
    );

    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Putri Ayu Lestari');
    await user.click(screen.getByLabelText('Pilih Putri Ayu Lestari'));
    await user.click(screen.getByLabelText('Pilih Rizky Pratama'));

    await user.click(screen.getByRole('button', { name: /Daftarkan Terpilih \(2\)/i }));

    await waitFor(() => {
      expect(capturedPayload).not.toBeNull();
      expect(capturedPayload.class_id).toBe('cls-1');
      expect(capturedPayload.student_ids).toEqual(['mhs-031', 'mhs-032']);
    });
    expect(await screen.findByText(/2 mahasiswa berhasil didaftarkan/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Daftarkan Terpilih \(0\)/i })).toBeDisabled();
  });

  it('menampilkan pesan 409 kapasitas penuh dan mempertahankan pilihan', async () => {
    server.use(
      http.post(`${API}/admin/enrollments`, async () =>
        HttpResponse.json(
          {
            success: false,
            message:
              'Kapasitas kelas tidak mencukupi (kapasitas: 40, terdaftar: 40, sisa kuota: 0, mencoba mendaftarkan: 1)',
            code: 'CLASS_CAPACITY_FULL',
          },
          { status: 409 }
        )
      )
    );

    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Putri Ayu Lestari');
    await user.click(screen.getByLabelText('Pilih Putri Ayu Lestari'));
    await user.click(screen.getByRole('button', { name: /Daftarkan Terpilih \(1\)/i }));

    expect(
      await screen.findByText(/Kapasitas kelas tidak mencukupi/i)
    ).toBeInTheDocument();
    // Pilihan tidak dibersihkan agar admin dapat menyesuaikan.
    expect(screen.getByRole('button', { name: /Daftarkan Terpilih \(1\)/i })).toBeInTheDocument();
  });

  it('mencabut kepesertaan melalui dialog konfirmasi (DELETE /admin/enrollments/:id)', async () => {
    let deletedId: string | null = null;
    server.use(
      http.delete(`${API}/admin/enrollments/:id`, async ({ params }) => {
        deletedId = String(params.id);
        return HttpResponse.json({
          success: true,
          message: 'Kepesertaan mahasiswa berhasil dicabut dari kelas',
          data: { id: params.id, student_id: 'mhs-001', class_id: 'cls-1' },
        });
      })
    );

    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Dimas Arya Pratama');
    await user.click(screen.getByRole('button', { name: /Cabut kepesertaan Dimas Arya Pratama/i }));
    expect(screen.getByRole('dialog', { name: /Cabut Kepesertaan Mahasiswa/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Ya, cabut kepesertaan/i }));

    await waitFor(() => expect(deletedId).toBe('enr-1'));
    expect(
      await screen.findByText(/Kepesertaan Dimas Arya Pratama \(24670001\) berhasil dicabut/i)
    ).toBeInTheDocument();
  });

  it('mencari mahasiswa tersedia dengan query server-side', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByText('Putri Ayu Lestari');
    const searchInput = screen.getByLabelText('Cari mahasiswa tersedia');
    await user.type(searchInput, 'Anisa{Enter}');

    expect(await screen.findByText('Anisa Rahmawati')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText('Putri Ayu Lestari')).not.toBeInTheDocument();
    });
  });

  it('RBAC: pengguna non-admin yang membuka /admin/enrollments diarahkan ke 403', async () => {
    seedMahasiswaSession();

    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/admin/enrollments']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(await screen.findByText(/Akses Ditolak/i)).toBeInTheDocument();
  });
});
