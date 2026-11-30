/**
 * tests/integration/examGatekeeping.test.tsx
 *
 * FASE 3 MVP 5 — Gatekeeping Ujian UTS/UAS (Vitest + RTL + MSW).
 *
 * Skenario wajib Bab 7:
 * 1. Kehadiran 69% / ambang 70% → tombol terkunci + alasan dari backend.
 * 2. Kehadiran 70% (batas inklusif) → tombol aktif.
 * 3. Error eligibility → tombol terkunci (fail-closed).
 * 4. Admin menurunkan ambang → setelah refetch kelayakan berubah tanpa cache lama.
 * 5. POST attempts 403 membawa eligibility di `error.data`; 400 jendela; 409 selesai.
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
import { resetServerTime } from '@/lib/serverTime';
import type { Role } from '@/types/auth';
import { server } from '../mocks/server';
import {
  EXAM_CLASS_ID,
  EXAM_ID,
  eligibilityPayload,
  examDetailPayload,
  examListPayload,
} from '../mocks/examFixtures';

const API = '/api';
const DETAIL_PATH = `/classes/${EXAM_CLASS_ID}/exams/${EXAM_ID}`;
const LIST_PATH = `/classes/${EXAM_CLASS_ID}/exams`;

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

function renderAt(path: string, role: Role = 'mahasiswa') {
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

/** Detail ujian + kelayakan (mahasiswa). */
function mockDetail(
  eligibility: ReturnType<typeof eligibilityPayload> | null = eligibilityPayload(),
  detailOptions: Parameters<typeof examDetailPayload>[0] = {}
) {
  server.use(
    http.get(`${API}/exams/${EXAM_ID}`, () =>
      HttpResponse.json({
        success: true,
        message: 'ok',
        data: examDetailPayload({ id: EXAM_ID, role: 'mahasiswa', ...detailOptions }),
      })
    ),
    http.get(`${API}/classes/${EXAM_CLASS_ID}/exams/${EXAM_ID}/eligibility`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: eligibility })
    )
  );
}

function startButton() {
  return screen.getByRole('button', { name: /mulai ujian/i });
}

beforeEach(() => {
  queryClient.clear();
  resetServerTime();
  window.sessionStorage.clear();
});

describe('ExamListPage — kartu UTS/UAS & status jendela', () => {
  it('menampilkan kartu UTS P-8 dan UAS P-16 beserta status jendela dan badge eligibility', async () => {
    renderAt(LIST_PATH);
    server.use(
      http.get(`${API}/classes/${EXAM_CLASS_ID}/exams`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: examListPayload() })
      )
    );

    expect(await screen.findByRole('heading', { name: /uts — rekayasa perangkat lunak/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /uas — rekayasa perangkat lunak/i })).toBeInTheDocument();
    expect(screen.getByText('Pertemuan 8')).toBeInTheDocument();
    expect(screen.getByText('Pertemuan 16')).toBeInTheDocument();
    expect(screen.getAllByText('Berlangsung').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Belum memenuhi').length).toBe(2);
  });

  it('menampilkan fail-closed pada kartu bila backend tidak mengirim eligibility', async () => {
    renderAt(LIST_PATH);
    server.use(
      http.get(`${API}/classes/${EXAM_CLASS_ID}/exams`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: examListPayload({ eligibility: null }),
        })
      )
    );

    expect(
      (await screen.findAllByText(/kelayakan belum diverifikasi/i)).length
    ).toBeGreaterThan(0);
  });
});

describe('ExamDetailPage — gatekeeping mahasiswa', () => {
  it('kehadiran 69% dengan ambang 70% mengunci tombol dan menampilkan alasan backend', async () => {
    mockDetail(
      eligibilityPayload({
        attended: 9,
        totalSessions: 13,
        attendancePercentage: 69.23,
        thresholdPercentage: 70,
        eligible: false,
      })
    );
    renderAt(DETAIL_PATH);

    expect(
      await screen.findByRole('heading', { name: /kelayakan ujian/i })
    ).toBeInTheDocument();
    expect(
      (await screen.findAllByText(/kehadiran anda 69,23% belum memenuhi ambang minimal 70%/i)).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/belum memenuhi syarat/i).length
    ).toBeGreaterThan(0);
    expect(startButton()).toBeDisabled();
    expect(screen.getByText(/anda belum memenuhi syarat kehadiran/i)).toBeInTheDocument();  });

  it('kehadiran tepat 70% (batas inklusif) mengaktifkan tombol mulai', async () => {
    mockDetail(
      eligibilityPayload({
        attended: 7,
        totalSessions: 10,
        attendancePercentage: 70,
        thresholdPercentage: 70,
        eligible: true,
      })
    );
    renderAt(DETAIL_PATH);

    expect(
      await screen.findByText(/kehadiran anda 70% memenuhi ambang minimal 70%/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/memenuhi syarat/i)).toBeInTheDocument();
    expect(startButton()).toBeEnabled();
  });

  it('error eligibility menonaktifkan tombol (fail-closed), bukan membuka ujian', async () => {
    server.use(
      http.get(`${API}/exams/${EXAM_ID}`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: examDetailPayload({ id: EXAM_ID, role: 'mahasiswa' }),
        })
      ),
      http.get(`${API}/classes/${EXAM_CLASS_ID}/exams/${EXAM_ID}/eligibility`, () =>
        HttpResponse.json(
          { success: false, message: 'Layanan presensi tidak tersedia' },
          { status: 500 }
        )
      )
    );
    renderAt(DETAIL_PATH);

    expect(
      await screen.findByText(/kelayakan belum dapat diverifikasi/i)
    ).toBeInTheDocument();
    expect(startButton()).toBeDisabled();
    expect(screen.getByText(/layanan presensi tidak tersedia/i)).toBeInTheDocument();
  });

  it('ambang diturunkan Admin → refetch kelayakan membuka tombol sesuai backend', async () => {
    mockDetail(
      eligibilityPayload({
        attended: 69,
        totalSessions: 100,
        attendancePercentage: 69,
        thresholdPercentage: 70,
        eligible: false,
      })
    );
    renderAt(DETAIL_PATH);

    expect(
      await screen.findByText(/kehadiran anda 69% belum memenuhi ambang minimal 70%/i)
    ).toBeInTheDocument();
    expect(startButton()).toBeDisabled();

    // Admin menurunkan ambang efektif menjadi 65%; UI tidak boleh memakai cache lama.
    server.use(
      http.get(`${API}/classes/${EXAM_CLASS_ID}/exams/${EXAM_ID}/eligibility`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: eligibilityPayload({
            attended: 69,
            totalSessions: 100,
            attendancePercentage: 69,
            thresholdPercentage: 65,
            eligible: true,
          }),
        })
      )
    );
    await queryClient.refetchQueries({ queryKey: ['exam-eligibility'] });

    expect(
      await screen.findByText(/kehadiran anda 69% memenuhi ambang minimal 65%/i)
    ).toBeInTheDocument();
    await waitFor(() => expect(startButton()).toBeEnabled());
  });

  it('403 gatekeeping menampilkan eligibility dari error.data + cara memenuhi syarat', async () => {
    const user = userEvent.setup();
    mockDetail(
      eligibilityPayload({
        attendancePercentage: 72,
        thresholdPercentage: 70,
        eligible: true,
      })
    );
    server.use(
      http.post(`${API}/exams/${EXAM_ID}/attempts`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Anda belum memenuhi syarat kehadiran untuk mengikuti ujian ini',
            data: eligibilityPayload({
              attended: 9,
              totalSessions: 13,
              attendancePercentage: 69.23,
              thresholdPercentage: 70,
              eligible: false,
              reason: 'Persentase kehadiran belum memenuhi ambang minimum.',
            }),
          },
          { status: 403 }
        )
      )
    );

    renderAt(DETAIL_PATH);
    await screen.findByRole('heading', { name: /kelayakan ujian/i });
    await waitFor(() => expect(startButton()).toBeEnabled());

    await user.click(startButton());

    expect(await screen.findByText(/ujian terkunci/i)).toBeInTheDocument();
    expect(
      (await screen.findAllByText(/kehadiran anda 69,23% belum memenuhi ambang minimal 70%/i)).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/hadir 9 dari 13 sesi presensi/i).length
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: /memuat percobaan ujian/i })).not.toBeInTheDocument();
  });

  it('400 di luar jendela menampilkan pesan server tanpa membuka percobaan', async () => {
    const user = userEvent.setup();
    mockDetail(
      eligibilityPayload({
        attendancePercentage: 80,
        thresholdPercentage: 70,
        eligible: true,
      })
    );
    server.use(
      http.post(`${API}/exams/${EXAM_ID}/attempts`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Ujian sedang tidak dibuka',
            data: null,
          },
          { status: 400 }
        )
      )
    );

    renderAt(DETAIL_PATH);
    await waitFor(() => expect(startButton()).toBeEnabled());
    await user.click(startButton());

    expect(await screen.findByText(/ujian belum dapat dimulai/i)).toBeInTheDocument();
    expect(screen.getByText(/ujian sedang tidak dibuka/i)).toBeInTheDocument();
  });

  it('409 ketika ujian sudah selesai ditampilkan sebagai error yang jelas', async () => {
    const user = userEvent.setup();
    mockDetail(
      eligibilityPayload({
        attendancePercentage: 80,
        thresholdPercentage: 70,
        eligible: true,
      })
    );
    server.use(
      http.post(`${API}/exams/${EXAM_ID}/attempts`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Anda sudah menyelesaikan ujian ini',
            data: null,
          },
          { status: 409 }
        )
      )
    );

    renderAt(DETAIL_PATH);
    await waitFor(() => expect(startButton()).toBeEnabled());
    await user.click(startButton());

    expect(await screen.findByText(/ujian telah selesai/i)).toBeInTheDocument();
    expect(screen.getByText(/sudah menyelesaikan ujian ini/i)).toBeInTheDocument();
  });

  it('jendela ditutup menonaktifkan tombol mulai walau eligible', async () => {
    mockDetail(
      eligibilityPayload({
        attendancePercentage: 90,
        thresholdPercentage: 70,
        eligible: true,
      }),
      {
        openOffsetMs: -3 * 60 * 60 * 1000,
        closeOffsetMs: -2 * 60 * 60 * 1000,
      }
    );
    renderAt(DETAIL_PATH);

    expect((await screen.findAllByText(/ditutup/i)).length).toBeGreaterThan(0);
    expect(startButton()).toBeDisabled();
    expect(screen.getByText(/ujian telah ditutup/i)).toBeInTheDocument();
  });

  it('dosen melihat tautan kelola & monitoring, bukan tombol mulai', async () => {
    server.use(
      http.get(`${API}/exams/${EXAM_ID}`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: examDetailPayload({ id: EXAM_ID, role: 'dosen', isPublished: false }),
        })
      )
    );
    renderAt(DETAIL_PATH, 'dosen');

    expect(await screen.findByRole('link', { name: /kelola ujian/i })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /monitoring & penilaian/i })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /mulai ujian/i })).not.toBeInTheDocument();
  });
});
