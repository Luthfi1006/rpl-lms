/**
 * tests/integration/admin.attendanceThreshold.test.tsx
 *
 * MVP 5 Fase 1 — Konfigurasi ambang kehadiran (FR-050, BR-003):
 * - Nilai efektif dibaca dari GET /admin/config (bukan asumsi default 70).
 * - Perubahan valid memerlukan konfirmasi sebelum/sesudah lalu dikirim
 *   sebagai PUT parsial `attendance.threshold_percentage`.
 * - Validasi klien menolak nilai di luar 0–100 sebelum request.
 * - Error 403 dipetakan menjadi pesan RBAC yang jelas.
 * - Cache konfigurasi diinvalidasi sehingga nilai efektif ikut diperbarui.
 */

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { AppProviders, queryClient } from '@/providers/AppProviders';
import { useAuthStore } from '@/stores/authStore';
import AttendanceThresholdCard from '@/features/admin/config/AttendanceThresholdCard';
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

function renderCard() {
  return render(
    <AppProviders>
      <MemoryRouter>
        <AttendanceThresholdCard />
      </MemoryRouter>
    </AppProviders>
  );
}

/** Handler GET/PUT config yang menyimpan ambang secara in-memory. */
function useConfigHandlers(initialThreshold: number) {
  const state = { threshold: initialThreshold, putPayloads: [] as any[] };

  server.use(
    http.get(`${API}/admin/config`, async () =>
      HttpResponse.json({
        success: true,
        message: 'Konfigurasi sistem berhasil diambil',
        data: {
          ...mockAdminConfig,
          attendance: { threshold_percentage: state.threshold },
        },
      })
    ),
    http.put(`${API}/admin/config`, async ({ request }) => {
      const body = (await request.json()) as any;
      state.putPayloads.push(body);
      if (typeof body.attendance?.threshold_percentage === 'number') {
        state.threshold = body.attendance.threshold_percentage;
      }
      return HttpResponse.json({
        success: true,
        message: 'Konfigurasi sistem berhasil diperbarui',
        data: {
          ...mockAdminConfig,
          attendance: { threshold_percentage: state.threshold },
          updated_at: new Date().toISOString(),
        },
      });
    })
  );

  return state;
}

describe('Ambang Kehadiran UTS/UAS (MVP 5 Fase 1)', () => {
  beforeEach(() => {
    queryClient.clear();
    seedAdminSession();
  });

  it('menampilkan nilai efektif dari GET /admin/config, bukan default 70%', async () => {
    useConfigHandlers(65);
    renderCard();

    await waitFor(() => {
      expect(screen.getByTestId('attendance-threshold-effective')).toHaveTextContent('65%');
    });
    expect(screen.getByLabelText(/Ambang Batas Kelayakan Ujian/i)).toHaveValue(65);
    expect(screen.getByText(/Diperlukan|dibutuhkan sekitar/i)).toBeInTheDocument();
  });

  it('menyimpan perubahan valid setelah konfirmasi sebelum/sesudah', async () => {
    const state = useConfigHandlers(70);
    const user = userEvent.setup();
    renderCard();

    const input = await screen.findByLabelText(/Ambang Batas Kelayakan Ujian/i);
    await user.clear(input);
    await user.type(input, '80');
    await user.click(screen.getByRole('button', { name: /Tinjau & Simpan Ambang/i }));

    const dialog = await screen.findByRole('dialog', {
      name: /Konfirmasi Perubahan Ambang Kehadiran/i,
    });
    expect(within(dialog).getByText('70%')).toBeInTheDocument();
    expect(within(dialog).getByText('80%')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /Simpan Ambang/i }));

    await waitFor(() => {
      expect(state.putPayloads).toHaveLength(1);
    });
    expect(state.putPayloads[0]).toEqual({ attendance: { threshold_percentage: 80 } });
    expect(state.putPayloads[0].file).toBeUndefined();

    expect(await screen.findByText(/langsung berlaku untuk pengecekan kelayakan/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('attendance-threshold-effective')).toHaveTextContent('80%');
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('menolak nilai di luar rentang 0–100 tanpa mengirim request', async () => {
    const state = useConfigHandlers(70);
    const user = userEvent.setup();
    renderCard();

    const input = await screen.findByLabelText(/Ambang Batas Kelayakan Ujian/i);
    await user.clear(input);
    await user.type(input, '150');
    await user.click(screen.getByRole('button', { name: /Tinjau & Simpan Ambang/i }));

    expect(await screen.findByText(/Ambang kehadiran maksimal 100%/i)).toBeInTheDocument();
    expect(state.putPayloads).toHaveLength(0);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('menolak input kosong dan nilai yang belum berubah', async () => {
    const state = useConfigHandlers(70);
    const user = userEvent.setup();
    renderCard();

    const input = await screen.findByLabelText(/Ambang Batas Kelayakan Ujian/i);
    await user.clear(input);
    await user.click(screen.getByRole('button', { name: /Tinjau & Simpan Ambang/i }));
    expect(await screen.findByText(/Ambang kehadiran wajib diisi/i)).toBeInTheDocument();

    await user.type(input, '70');
    await user.click(screen.getByRole('button', { name: /Tinjau & Simpan Ambang/i }));
    expect(await screen.findByText(/Nilai ambang belum berubah/i)).toBeInTheDocument();

    expect(state.putPayloads).toHaveLength(0);
  });

  it('memetakan error 403 menjadi pesan akses ditolak', async () => {
    server.use(
      http.put(`${API}/admin/config`, async () =>
        HttpResponse.json(
          { success: false, message: 'Forbidden: hanya admin' },
          { status: 403 }
        )
      )
    );

    const user = userEvent.setup();
    renderCard();

    const input = await screen.findByLabelText(/Ambang Batas Kelayakan Ujian/i);
    await user.clear(input);
    await user.type(input, '75');
    await user.click(screen.getByRole('button', { name: /Tinjau & Simpan Ambang/i }));

    const dialog = await screen.findByRole('dialog', {
      name: /Konfirmasi Perubahan Ambang Kehadiran/i,
    });
    await user.click(within(dialog).getByRole('button', { name: /Simpan Ambang/i }));

    expect(await screen.findByText(/Akses ditolak: hanya admin/i)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('memetakan error validasi 400 dari server', async () => {
    server.use(
      http.put(`${API}/admin/config`, async () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Data tidak valid',
            errors: [{ field: 'attendance.threshold_percentage', message: 'Nilai ambang ditolak server' }],
          },
          { status: 400 }
        )
      )
    );

    const user = userEvent.setup();
    renderCard();

    const input = await screen.findByLabelText(/Ambang Batas Kelayakan Ujian/i);
    await user.clear(input);
    await user.type(input, '75');
    await user.click(screen.getByRole('button', { name: /Tinjau & Simpan Ambang/i }));

    const dialog = await screen.findByRole('dialog', {
      name: /Konfirmasi Perubahan Ambang Kehadiran/i,
    });
    await user.click(within(dialog).getByRole('button', { name: /Simpan Ambang/i }));

    expect(
      await screen.findByText(/Permintaan ditolak server: Nilai ambang ditolak server/i)
    ).toBeInTheDocument();
  });

  it('menampilkan skeleton lalu error state dengan retry saat GET /admin/config gagal', async () => {
    server.use(
      http.get(`${API}/admin/config`, async () =>
        HttpResponse.json({ success: false, message: 'Konfigurasi tidak tersedia' }, { status: 500 })
      )
    );

    renderCard();

    expect(
      await screen.findByText(/Konfigurasi tidak tersedia/i, {}, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Coba Lagi/i })).toBeInTheDocument();
  });
});
