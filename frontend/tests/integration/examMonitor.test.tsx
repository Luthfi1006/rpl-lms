/**
 * tests/integration/examMonitor.test.tsx
 *
 * FASE 3 MVP 5 — Monitoring & Penilaian Ujian (Vitest + RTL + MSW).
 *
 * Mencakup:
 * - Roster seluruh mahasiswa ter-enroll (termasuk `NOT_STARTED`) dengan
 *   kelayakan & persentase kehadiran dari backend.
 * - Sisa waktu pengerjaan dan status submission.
 * - Penilaian esai memakai panel yang sama dengan kuis (`ExamGradingPanel`)
 *   dan payload `PUT /exam-attempts/:attemptId/grade`.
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
  examGraderAttemptPayload,
  examRosterEntry,
  examRosterPayload,
} from '../mocks/examFixtures';

const API = '/api';
const MONITOR_PATH = `/classes/${EXAM_CLASS_ID}/exams/${EXAM_ID}/monitor`;

const dosenProfile = {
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
};

function seedSession(role: Role = 'dosen') {
  window.sessionStorage.setItem('elearning.refresh_token', 'mock-refresh-token');
  useAuthStore.setState({
    user: {
      id: 'u-2',
      username: 'budi.santoso',
      email: 'budi.santoso@kampus.ac.id',
      role,
      name: 'Budi Santoso',
    },
    accessToken: 'token',
    token: 'token',
    status: 'authenticated',
    isAuthenticated: true,
  });
}

function renderMonitor(role: Role = 'dosen') {
  seedSession(role);
  server.use(
    http.get(`${API}/profile`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: dosenProfile })
    ),
    http.get(`${API}/exams/${EXAM_ID}/attempts`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: examRosterPayload() })
    )
  );
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[MONITOR_PATH]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

beforeEach(() => {
  queryClient.clear();
  resetServerTime();
  window.sessionStorage.clear();
});

describe('ExamMonitorPage — roster', () => {
  it('menampilkan seluruh peserta, kelayakan, sisa waktu, dan status submission', async () => {
    renderMonitor();

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /monitoring/i })).toBeInTheDocument()
    );

    // Empat mahasiswa ter-enroll, termasuk yang belum memulai.
    expect((await screen.findAllByText('Dimas Arya Pratama')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ahmad Fauzi').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Putri Ayu Lestari').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Rizky Pratama').length).toBeGreaterThan(0);

    // Status roster dari backend.
    expect(screen.getAllByText('Dinilai').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Menunggu penilaian').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sedang mengerjakan').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Belum mengerjakan').length).toBeGreaterThan(0);

    // Sisa waktu server untuk peserta yang sedang mengerjakan (1245 detik).
    expect(screen.getAllByText('20:45').length).toBeGreaterThan(0);

    // Eligibility per baris berasal dari backend, bukan hitungan klien.
    expect(screen.getAllByText('Tidak eligible').length).toBeGreaterThan(0);
    expect(screen.getAllByText('69,23%').length).toBeGreaterThan(0);
  });

  it('pencarian menyaring baris roster berdasarkan NIM', async () => {
    const user = userEvent.setup();
    renderMonitor();

    await screen.findAllByText('Ahmad Fauzi');
    await user.type(screen.getByLabelText(/cari mahasiswa/i), '22670016');

    await waitFor(() =>
      expect(screen.queryByText('Ahmad Fauzi')).not.toBeInTheDocument()
    );
    expect(screen.getAllByText('Putri Ayu Lestari').length).toBeGreaterThan(0);
  });

  it('mahasiswa tidak dapat membuka halaman monitoring (guard peran)', async () => {
    seedSession('mahasiswa');
    server.use(
      http.get(`${API}/profile`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: {
            ...dosenProfile,
            role: 'mahasiswa',
            dosen: null,
            mahasiswa: { nim: '22670014', prodi: 'Teknik Informatika', angkatan: 2022 },
          },
        })
      )
    );
    render(
      <AppProviders>
        <MemoryRouter initialEntries={[MONITOR_PATH]}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    expect(
      await screen.findByText(/anda tidak memiliki izin untuk membuka halaman ini/i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/roster peserta ujian/i)).not.toBeInTheDocument();
  });
});

describe('ExamMonitorPage — penilaian esai', () => {
  it('menilai esai mengirim payload grade dan memperbarui roster', async () => {
    const user = userEvent.setup();
    let gradePayload: unknown = null;

    renderMonitor();
    server.use(
      http.get(`${API}/exam-attempts/exam-att-2`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: examGraderAttemptPayload(),
        })
      ),
      http.put(`${API}/exam-attempts/exam-att-2/grade`, async ({ request }) => {
        gradePayload = await request.json();
        return HttpResponse.json({
          success: true,
          message: 'Penilaian disimpan',
          data: { attempt_id: 'exam-att-2', status: 'GRADED', score: 90, fully_graded: true },
        });
      })
    );

    await screen.findAllByText('Ahmad Fauzi');
    const nilaiButtons = screen.getAllByRole('button', { name: /^nilai$/i });
    await user.click(nilaiButtons[0]);

    const dialog = await screen.findByRole('dialog', { name: /nilai jawaban esai/i });
    expect(dialog).toBeInTheDocument();
    expect(
      await screen.findByText(/gatekeeping memastikan hanya mahasiswa/i)
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^poin$/i), '50');
    await user.click(screen.getByRole('button', { name: /simpan penilaian/i }));

    await waitFor(() =>
      expect(gradePayload).toEqual({
        answers: [{ answer_id: 'exam-ans-2', points_awarded: 50, feedback: null }],
      })
    );
    expect(
      await screen.findByText(/penilaian tersimpan\. seluruh esai dinilai/i)
    ).toBeInTheDocument();
  });

  it('validasi klien menolak poin di luar rentang sebelum memanggil server', async () => {
    const user = userEvent.setup();
    let gradeCalls = 0;

    renderMonitor();
    server.use(
      http.get(`${API}/exam-attempts/exam-att-2`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: examGraderAttemptPayload(),
        })
      ),
      http.put(`${API}/exam-attempts/exam-att-2/grade`, async () => {
        gradeCalls += 1;
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: { attempt_id: 'exam-att-2', status: 'GRADED', score: 90, fully_graded: true },
        });
      })
    );

    await screen.findAllByText('Ahmad Fauzi');
    await user.click(screen.getAllByRole('button', { name: /^nilai$/i })[0]);

    await screen.findByRole('dialog', { name: /nilai jawaban esai/i });
    await screen.findByText(/gatekeeping memastikan hanya mahasiswa/i);

    await user.type(screen.getByLabelText(/^poin$/i), '80');
    await user.click(screen.getByRole('button', { name: /simpan penilaian/i }));

    expect(
      await screen.findByText(/poin harus berada pada rentang 0–60/i)
    ).toBeInTheDocument();
    expect(gradeCalls).toBe(0);
  });

  it('roster berisi mahasiswa yang belum mengerjakan tetap ditampilkan dengan status jelas', async () => {
    seedSession('dosen');
    server.use(
      http.get(`${API}/profile`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: dosenProfile })
      ),
      http.get(`${API}/exams/${EXAM_ID}/attempts`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: examRosterPayload({
            roster: [
              examRosterEntry({
                attempt_id: null,
                student_id: 'mhs-x',
                nim: '22679999',
                full_name: 'Belum Ada',
                status: 'NOT_STARTED',
                score: null,
                started_at: null,
                deadline_at: null,
                submitted_at: null,
                remaining_seconds: 0,
                eligible: false,
                attendance_percentage: 0,
              }),
            ],
          }),
        })
      )
    );
    render(
      <AppProviders>
        <MemoryRouter initialEntries={[MONITOR_PATH]}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    // Roster berisi satu mahasiswa (bukan empty), tetapi statusnya jelas.
    expect((await screen.findAllByText(/belum mengerjakan/i)).length).toBeGreaterThan(0);
  });
});
