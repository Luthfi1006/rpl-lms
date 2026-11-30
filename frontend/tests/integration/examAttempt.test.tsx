/**
 * tests/integration/examAttempt.test.tsx
 *
 * FASE 3 MVP 5 — Pengerjaan Ujian (Vitest + RTL + MSW).
 *
 * Memastikan halaman pengerjaan ujian MEMAKAI ULANG mesin attempt kuis MVP 4
 * (`AttemptWorkspace`): countdown server-side, autosave parsial, dialog
 * konfirmasi, dan tinjauan hasil — tanpa duplikasi logika.
 *
 * MSW HANYA untuk test; kode produksi tidak memakai mock/fixture.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';

import { AppProviders, queryClient } from '@/providers/AppProviders';
import { AppRoutes } from '@/routes';
import { useAuthStore } from '@/stores/authStore';
import { resetServerTime } from '@/lib/serverTime';
import type { Role } from '@/types/auth';
import type { SaveQuizAnswersPayload } from '@/types/quiz';
import { server } from '../mocks/server';
import {
  EXAM_ATTEMPT_ID,
  EXAM_CLASS_ID,
  EXAM_ID,
  examAttemptPayload,
  examDetailPayload,
} from '../mocks/examFixtures';

const API = '/api';
const ATTEMPT_PATH = `/exam-attempts/${EXAM_ATTEMPT_ID}`;

const studentProfile = {
  id: 'u-1',
  username: 'dimas.arya',
  email: 'dimas.arya@kampus.ac.id',
  status: 'ACTIVE',
  role: 'mahasiswa',
  profile: { full_name: 'Dimas Arya Pratama', phone: null, bio: null, avatar_file: null },
  mahasiswa: { nim: '22670014', prodi: 'Teknik Informatika', angkatan: 2022 },
  dosen: null,
};

const dosenProfile = {
  ...studentProfile,
  id: 'u-2',
  username: 'budi.santoso',
  email: 'budi.santoso@kampus.ac.id',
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

function seedSession(role: Role = 'mahasiswa') {
  window.sessionStorage.setItem('elearning.refresh_token', 'mock-refresh-token');
  useAuthStore.setState({
    user: {
      id: role === 'dosen' ? 'u-2' : 'u-1',
      username: role === 'dosen' ? 'budi.santoso' : 'dimas.arya',
      email: role === 'dosen' ? 'budi.santoso@kampus.ac.id' : 'dimas.arya@kampus.ac.id',
      role,
      name: role === 'dosen' ? 'Budi Santoso' : 'Dimas Arya Pratama',
    },
    accessToken: 'token',
    token: 'token',
    status: 'authenticated',
    isAuthenticated: true,
  });
}

function renderAttempt(role: Role = 'mahasiswa') {
  seedSession(role);
  server.use(
    http.get(`${API}/profile`, () =>
      HttpResponse.json({
        success: true,
        message: 'ok',
        data: role === 'dosen' ? dosenProfile : studentProfile,
      })
    )
  );
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[ATTEMPT_PATH]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

function mockAttempt(options: Parameters<typeof examAttemptPayload>[0] = {}) {
  const payload = examAttemptPayload(options);
  server.use(
    http.get(`${API}/exam-attempts/${EXAM_ATTEMPT_ID}`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: payload })
    ),
    http.get(`${API}/exams/${EXAM_ID}`, () =>
      HttpResponse.json({
        success: true,
        message: 'ok',
        data: examDetailPayload({ id: EXAM_ID, role: 'mahasiswa' }),
      })
    )
  );
  return payload;
}

beforeEach(() => {
  queryClient.clear();
  resetServerTime();
  window.sessionStorage.clear();
});

describe('ExamAttemptPage — render & resume', () => {
  it('merender soal ujian tersanitasi, countdown server, dan navigator', async () => {
    mockAttempt({
      answers: [{ question_id: 'eq-1', selected_option_id: 'eq-opt-1' }],
    });
    renderAttempt();

    expect(
      await screen.findByRole('heading', { name: /uts — rekayasa perangkat lunak/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('timer')).toBeInTheDocument();
    expect(
      screen.getByText(/dokumen yang mendefinisikan kebutuhan perangkat lunak/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /srs/i })).toBeChecked();
    expect(screen.getByText('1/2 soal terjawab')).toBeInTheDocument();

    // Soal mahasiswa tidak pernah memuat kunci jawaban.
    expect(screen.queryByText(/kunci:/i)).not.toBeInTheDocument();
  });

  it('dosen tidak dapat membuka halaman pengerjaan', async () => {
    mockAttempt();
    renderAttempt('dosen');

    await waitFor(() =>
      expect(screen.getByText(/halaman pengerjaan khusus mahasiswa/i)).toBeInTheDocument()
    );
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });
});

describe('ExamAttemptPage — autosave', () => {
  it('menyimpan pilihan jawaban ujian setelah debounce', async () => {
    const user = userEvent.setup();
    let savedPayload: SaveQuizAnswersPayload | null = null;

    mockAttempt();
    server.use(
      http.put(`${API}/exam-attempts/${EXAM_ATTEMPT_ID}/answers`, async ({ request }) => {
        savedPayload = (await request.json()) as SaveQuizAnswersPayload;
        return HttpResponse.json({
          success: true,
          message: 'Jawaban berhasil disimpan',
          data: examAttemptPayload({ answers: savedPayload.answers }),
        });
      })
    );

    renderAttempt();
    await screen.findByText(/dokumen yang mendefinisikan kebutuhan perangkat lunak/i);

    await user.click(screen.getByRole('radio', { name: /erd/i }));

    await waitFor(
      () =>
        expect(savedPayload).toEqual({
          answers: [{ question_id: 'eq-1', selected_option_id: 'eq-opt-2' }],
        }),
      { timeout: 4000 }
    );
    expect(await screen.findByText(/tersimpan/i, {}, { timeout: 4000 })).toBeInTheDocument();
  });
});

describe('ExamAttemptPage — submit', () => {
  it('dialog memakai label ujian dan submit menampilkan status menunggu penilaian esai', async () => {
    const user = userEvent.setup();
    let submitCalls = 0;

    mockAttempt({
      answers: [
        { question_id: 'eq-1', selected_option_id: 'eq-opt-1' },
        { question_id: 'eq-2', answer_text: 'Gatekeeping menjaga keadilan penilaian.' },
      ],
    });
    server.use(
      http.post(`${API}/exam-attempts/${EXAM_ATTEMPT_ID}/submit`, async () => {
        submitCalls += 1;
        return HttpResponse.json({
          success: true,
          message: 'Ujian berhasil dikumpulkan',
          data: examAttemptPayload({
            status: 'SUBMITTED',
            answers: [
              { question_id: 'eq-1', selected_option_id: 'eq-opt-1' },
              { question_id: 'eq-2', answer_text: 'Gatekeeping menjaga keadilan penilaian.' },
            ],
          }),
        });
      })
    );

    renderAttempt();
    await screen.findByText(/dokumen yang mendefinisikan kebutuhan perangkat lunak/i);

    await user.click(screen.getByRole('button', { name: /kumpulkan ujian/i }));
    const dialog = await screen.findByRole('dialog', { name: /kumpulkan ujian\?/i });
    expect(within(dialog).getByText(/seluruh 2 soal sudah dijawab/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /ya, kumpulkan/i }));

    expect(await screen.findByText(/jawaban anda sudah terkumpul/i)).toBeInTheDocument();
    expect(submitCalls).toBe(1);
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });
});

describe('ExamAttemptPage — timer', () => {
  it('auto-submit tepat sekali saat waktu habis', async () => {
    let submitCalls = 0;

    mockAttempt({
      remainingSeconds: 1,
      answers: [{ question_id: 'eq-1', selected_option_id: 'eq-opt-1' }],
    });
    server.use(
      http.post(`${API}/exam-attempts/${EXAM_ATTEMPT_ID}/submit`, async () => {
        submitCalls += 1;
        return HttpResponse.json({
          success: true,
          message: 'Ujian berhasil dikumpulkan',
          data: examAttemptPayload({ status: 'SUBMITTED', answers: [] }),
        });
      })
    );

    renderAttempt();
    await screen.findByText(/dokumen yang mendefinisikan kebutuhan perangkat lunak/i);

    await waitFor(() => expect(submitCalls).toBeGreaterThan(0), { timeout: 6000 });
    expect(await screen.findByText(/jawaban anda sudah terkumpul/i)).toBeInTheDocument();

    await new Promise((resolve) => setTimeout(resolve, 1_200));
    expect(submitCalls).toBe(1);
  });
});

describe('ExamAttemptPage — navigasi', () => {
  it('tautan kembali mengarah ke detail ujian dan memakai guard saat IN_PROGRESS', async () => {
    const user = userEvent.setup();
    mockAttempt();
    renderAttempt();

    await screen.findByText(/dokumen yang mendefinisikan kebutuhan perangkat lunak/i);
    await user.click(screen.getByRole('link', { name: /detail ujian/i }));

    const dialog = await screen.findByRole('dialog', {
      name: /tinggalkan pengerjaan ujian\?/i,
    });
    await user.click(within(dialog).getByRole('button', { name: /tetap di sini/i }));

    expect(
      screen.getByText(/dokumen yang mendefinisikan kebutuhan perangkat lunak/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /detail ujian/i })).toHaveAttribute(
      'href',
      `/classes/${EXAM_CLASS_ID}/exams/${EXAM_ID}`
    );
  });
});
