/**
 * tests/integration/gradeRecap.test.tsx
 *
 * FASE 4 MVP 5 — Rekap Nilai & Kehadiran + Ekspor (Vitest + RTL + MSW).
 *
 * Skenario wajib Bab 6 Fase 4 / Bab 7 IMPLEMENTATION_PLAN_MVP5_FRONTEND:
 * 1. Render per peran — dosen melihat seluruh kelas; mahasiswa hanya
 *    barisnya sendiri (BR-003, backend menegakkan).
 * 2. Nilai `null` ditampilkan `—` (bukan 0) dan nilai akhir hanya dari
 *    backend (frontend tidak menghitung).
 * 3. Filter pencarian mahasiswa/NIM.
 * 4. Ekspor CSV sukses via blob; ekspor XLSX 400 menampilkan pesan backend.
 * 5. Data tidak lengkap → KPI "Menunggu Komponen" & badge kelayakan.
 * 6. Error state + retry; kontrak Zod dilanggar → error (bukan render palsu).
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
import {
  GRADE_RECAP_CLASS_ID,
  gradeRecapCsvBody,
  gradeRecapEnvelope,
  gradeRecapStudentPayload,
} from '../mocks/gradeRecapFixtures';

const API = '/api';
const RECAP_PATH = `/classes/${GRADE_RECAP_CLASS_ID}/grade-recap`;

const profileByRole: Record<Role, Record<string, unknown>> = {
  mahasiswa: {
    id: 'u-1',
    username: 'dimas.arya',
    email: 'dimas.arya@kampus.ac.id',
    status: 'ACTIVE',
    role: 'mahasiswa',
    profile: { full_name: 'Dimas Arya Pratama', phone: null, bio: null, avatar_file: null },
    mahasiswa: { nim: '22670014', prodi: 'Teknik Informatika', angkatan: 2022 },
    dosen: null,
  },
  dosen: {
    id: 'u-2',
    username: 'budi.santoso',
    email: 'budi.santoso@kampus.ac.id',
    status: 'ACTIVE',
    role: 'dosen',
    profile: { full_name: 'Budi Santoso', phone: null, bio: null, avatar_file: null },
    mahasiswa: null,
    dosen: {
      nidn: '198501152010121002',
      nip: null,
      gelar_depan: 'Dr.',
      gelar_belakang: 'M.Kom.',
    },
  },
  admin: {
    id: 'u-admin',
    username: 'admin',
    email: 'admin@kampus.ac.id',
    status: 'ACTIVE',
    role: 'admin',
    profile: { full_name: 'Admin Sistem', phone: null, bio: null, avatar_file: null },
    mahasiswa: null,
    dosen: null,
  },
};

function seedSession(role: Role) {
  window.sessionStorage.setItem('elearning.refresh_token', 'mock-refresh-token');
  const profile = profileByRole[role];
  useAuthStore.setState({
    user: {
      id: String(profile.id),
      username: String(profile.username),
      email: String(profile.email),
      role,
      name: String((profile.profile as { full_name?: string }).full_name ?? profile.username),
    },
    accessToken: 'token',
    token: 'token',
    status: 'authenticated',
    isAuthenticated: true,
  });
}

function renderAt(path: string, role: Role = 'dosen') {
  seedSession(role);
  server.use(
    http.get(`${API}/profile`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: profileByRole[role] })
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

function mockRecap(payload: unknown = gradeRecapEnvelope()) {
  server.use(
    http.get(`${API}/classes/${GRADE_RECAP_CLASS_ID}/grade-recap`, () =>
      HttpResponse.json(payload)
    )
  );
}

beforeEach(() => {
  queryClient.clear();
  window.sessionStorage.clear();
});

describe('GradeRecapPage — dosen/Admin', () => {
  it('menampilkan tabel seluruh mahasiswa dengan komponen, nilai akhir, dan badge kelayakan', async () => {
    mockRecap();
    renderAt(RECAP_PATH, 'dosen');

    expect(await screen.findByRole('heading', { name: /rekapitulasi nilai & kehadiran/i })).toBeInTheDocument();

    // Seluruh baris kelas tampil.
    expect(screen.getByText('Dimas Arya Pratama')).toBeInTheDocument();
    expect(screen.getByText('Sari Melati')).toBeInTheDocument();
    expect(screen.getByText('Raka Pratama')).toBeInTheDocument();

    // Nilai akhir hanya dari backend: baris lengkap terisi, lainnya `—`.
    expect(screen.getByText('85,2')).toBeInTheDocument();
    const dashCells = screen.getAllByText('—');
    expect(dashCells.length).toBeGreaterThan(0);

    // Badge kelayakan dari backend.
    expect(screen.getAllByText('Lolos').length).toBe(3);
    expect(screen.getByText('Terkunci')).toBeInTheDocument();
    expect(screen.getAllByText('Belum ada ujian').length).toBe(2);

    // Bobot dari backend (tidak ditebak frontend).
    expect(screen.getByText(/bobot:/i)).toBeInTheDocument();
  });

  it('KPI menampilkan jumlah nilai lengkap vs menunggu komponen (data tidak lengkap)', async () => {
    mockRecap();
    renderAt(RECAP_PATH, 'dosen');

    expect(await screen.findByText('Menunggu Komponen')).toBeInTheDocument();
    expect(screen.getByText('Nilai Akhir Lengkap')).toBeInTheDocument();
    // 1 lengkap, 2 menunggu (3 baris fixture).
    const kpiValues = screen.getAllByText(/^1$|^2$|^3$/);
    expect(kpiValues.length).toBeGreaterThanOrEqual(2);
  });

  it('pencarian memfilter baris mahasiswa/NIM', async () => {
    const user = userEvent.setup();
    mockRecap();
    renderAt(RECAP_PATH, 'dosen');

    await screen.findByText('Dimas Arya Pratama');
    await user.type(screen.getByLabelText('Cari mahasiswa'), 'sari');

    expect(screen.queryByText('Dimas Arya Pratama')).not.toBeInTheDocument();
    expect(screen.getByText('Sari Melati')).toBeInTheDocument();
  });

  it('ekspor CSV memanggil endpoint export dengan format=csv tanpa error', async () => {
    const user = userEvent.setup();
    let exportFormat: string | null = null;
    mockRecap();
    server.use(
      http.get(`${API}/classes/${GRADE_RECAP_CLASS_ID}/grade-recap/export`, ({ request }) => {
        exportFormat = new URL(request.url).searchParams.get('format');
        return new HttpResponse(gradeRecapCsvBody, {
          status: 200,
          headers: {
            'Content-Disposition': 'attachment; filename="rekap-nilai.csv"',
            'Content-Type': 'text/csv; charset=utf-8',
          },
        });
      })
    );
    renderAt(RECAP_PATH, 'dosen');

    await screen.findByText('Dimas Arya Pratama');
    await user.click(screen.getByRole('button', { name: /ekspor csv/i }));

    await waitFor(() => expect(exportFormat).toBe('csv'));
    expect(screen.queryByText(/ekspor gagal/i)).not.toBeInTheDocument();
  });

  it('ekspor XLSX yang ditolak backend (400) menampilkan pesan error dari server', async () => {
    const user = userEvent.setup();
    mockRecap();
    server.use(
      http.get(`${API}/classes/${GRADE_RECAP_CLASS_ID}/grade-recap/export`, () =>
        HttpResponse.json(
          { success: false, message: 'Format xlsx belum tersedia.' },
          { status: 400 }
        )
      )
    );
    renderAt(RECAP_PATH, 'dosen');

    await screen.findByText('Dimas Arya Pratama');
    await user.click(screen.getByRole('button', { name: /ekspor xlsx/i }));

    expect(await screen.findByText('Ekspor gagal')).toBeInTheDocument();
    expect(screen.getByText(/format xlsx belum tersedia/i)).toBeInTheDocument();
  });

  it('mahasiswa tidak melihat tombol ekspor (403 backend dicegah di UI)', async () => {
    mockRecap(gradeRecapEnvelope());
    renderAt(RECAP_PATH, 'mahasiswa');

    await screen.findByText('Nilai Saya');
    expect(screen.queryByRole('button', { name: /ekspor csv/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /ekspor xlsx/i })).not.toBeInTheDocument();
  });
});

describe('GradeRecapPage — mahasiswa (BR-003)', () => {
  it('hanya menampilkan barisnya sendiri sebagai kartu nilai pribadi', async () => {
    mockRecap({
      success: true,
      message: 'ok',
      data: gradeRecapStudentPayload,
      meta: { total_students: 1, generated_at: '2026-12-01T10:00:00.000Z', server_time: '2026-12-01T10:00:00.000Z' },
    });
    renderAt(RECAP_PATH, 'mahasiswa');

    expect(await screen.findByText('Nilai Saya')).toBeInTheDocument();
    // Tabel kelas TIDAK dirender untuk mahasiswa.
    expect(screen.queryByText('Sari Melati')).not.toBeInTheDocument();
    expect(screen.queryByText('Raka Pratama')).not.toBeInTheDocument();

    // Kelayakan UTS lolos; UAS belum ada ujian.
    expect(screen.getByText(/UTS — Memenuhi syarat/i)).toBeInTheDocument();
    expect(screen.getByText(/ujian belum dibuat/i)).toBeInTheDocument();
  });

  it('status kelayakan memuat persentase, ambang, dan sesi dari backend', async () => {
    mockRecap({
      success: true,
      message: 'ok',
      data: gradeRecapStudentPayload,
      meta: { total_students: 1, generated_at: '2026-12-01T10:00:00.000Z', server_time: '2026-12-01T10:00:00.000Z' },
    });
    renderAt(RECAP_PATH, 'mahasiswa');

    await screen.findByText('Nilai Saya');
    expect(screen.getByText(/kehadiran 71,43%/i)).toBeInTheDocument();
    expect(screen.getByText(/ambang 70%/i)).toBeInTheDocument();
    expect(screen.getByText(/hadir 5 dari 7 sesi/i)).toBeInTheDocument();
  });
});

describe('GradeRecapPage — error & empty state', () => {
  it('403 (bukan peserta/pengampu) menampilkan error state dengan retry', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${API}/classes/${GRADE_RECAP_CLASS_ID}/grade-recap`, () =>
        HttpResponse.json(
          { success: false, message: 'Anda tidak terdaftar di kelas ini.' },
          { status: 403 }
        )
      )
    );
    renderAt(RECAP_PATH, 'dosen');

    expect(
      await screen.findByText('Gagal memuat rekap nilai', {}, { timeout: 4000 })
    ).toBeInTheDocument();

    server.use(
      http.get(`${API}/classes/${GRADE_RECAP_CLASS_ID}/grade-recap`, () =>
        HttpResponse.json(gradeRecapEnvelope())
      )
    );
    await user.click(screen.getByRole('button', { name: /coba lagi/i }));
    expect(await screen.findByText('Dimas Arya Pratama')).toBeInTheDocument();
  });

  it('kelas tanpa mahasiswa menampilkan empty state', async () => {
    mockRecap(gradeRecapEnvelope([]));
    renderAt(RECAP_PATH, 'dosen');

    expect(await screen.findByText('Belum ada data rekap')).toBeInTheDocument();
  });

  it('payload yang melanggar kontrak Zod tidak dirender sebagai data (fail-closed)', async () => {
    // `semester` di luar enum kontrak → skema menolak seluruh respons.
    const invalid = gradeRecapEnvelope();
    (invalid.data as { semester: string }).semester = 'antara';
    mockRecap(invalid);
    renderAt(RECAP_PATH, 'dosen');

    expect(
      await screen.findByText('Gagal memuat rekap nilai', {}, { timeout: 4000 })
    ).toBeInTheDocument();
    expect(screen.queryByText('Sari Melati')).not.toBeInTheDocument();
  });
});
