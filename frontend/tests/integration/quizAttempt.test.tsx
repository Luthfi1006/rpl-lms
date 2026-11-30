/**
 * tests/integration/quizAttempt.test.tsx
 *
 * FASE 5 MVP 4 — Pengerjaan Kuis (Vitest + RTL + MSW).
 *
 * Mencakup (Bab 6 Fase 5 IMPLEMENTATION_PLAN_MVP4_FRONTEND):
 * - Resume percobaan: soal & jawaban tersimpan dirender, countdown server.
 * - Autosave bertahap (debounce) PG & esai, indikator tersimpan/gagal + retry.
 * - Dialog konfirmasi submit berisi jumlah soal belum dijawab.
 * - Submit → status menunggu penilaian esai; skor tampil bila GRADED.
 * - Auto-submit saat countdown habis (hanya sekali).
 * - Error 403/404 dan guard navigasi keluar saat IN_PROGRESS.
 *
 * Catatan: MSW HANYA untuk test; kode produksi tidak memakai mock/fixture.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { delay, http, HttpResponse } from 'msw';
import { AppProviders, queryClient } from '@/providers/AppProviders';
import { AppRoutes } from '@/routes';
import { useAuthStore } from '@/stores/authStore';
import { resetServerTime } from '@/lib/serverTime';
import type { Role } from '@/types/auth';
import type { SaveQuizAnswersPayload } from '@/types/quiz';
import { server } from '../mocks/server';
import { QUIZ_ID, ATTEMPT_ID, attemptDetailPayload, quizDetailPayload } from '../mocks/quizFixtures';

const API = '/api';
const ATTEMPT_PATH = `/quiz-attempts/${ATTEMPT_ID}`;

// ---------------------------------------------------------------------------
// Helpers (pola sama dengan quizzes.test.tsx)
// ---------------------------------------------------------------------------

const profileByRole: Record<Role, Record<string, unknown>> = {
  mahasiswa: {
    id: 'u-1', username: 'dimas.arya', email: 'dimas.arya@kampus.ac.id', status: 'ACTIVE', role: 'mahasiswa',
    profile: { full_name: 'Dimas Arya Pratama', phone: null, bio: null, avatar_file: null },
    mahasiswa: { nim: '22670014', prodi: 'Teknik Informatika', angkatan: 2022 }, dosen: null,
  },
  dosen: {
    id: 'u-2', username: 'budi.santoso', email: 'budi.santoso@kampus.ac.id', status: 'ACTIVE', role: 'dosen',
    profile: { full_name: 'Budi Santoso', phone: null, bio: null, avatar_file: null },
    mahasiswa: null, dosen: { nidn: '198501152010121002', nip: null, gelar_depan: 'Dr.', gelar_belakang: 'M.Kom.' },
  },
  admin: {
    id: 'u-admin', username: 'admin', email: 'admin@kampus.ac.id', status: 'ACTIVE', role: 'admin',
    profile: { full_name: 'Admin Sistem', phone: null, bio: null, avatar_file: null }, mahasiswa: null, dosen: null,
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

function renderAttempt(role: Role = 'mahasiswa') {
  seedSession(role);
  server.use(
    http.get(`${API}/profile`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: profileByRole[role] })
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

/** Detail percobaan + detail kuis (judul header halaman). */
function mockAttempt(options: Parameters<typeof attemptDetailPayload>[0] = {}) {
  const payload = attemptDetailPayload(options);
  server.use(
    http.get(`${API}/quiz-attempts/${ATTEMPT_ID}`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: payload })
    ),
    http.get(`${API}/quizzes/:id`, () =>
      HttpResponse.json({
        success: true,
        message: 'ok',
        data: quizDetailPayload({ id: QUIZ_ID, role: 'mahasiswa' }),
      })
    )
  );
  return payload;
}

beforeEach(() => {
  queryClient.clear();
  resetServerTime();
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------------------
// RENDER & RESUME
// ---------------------------------------------------------------------------

describe('QuizAttemptPage — render & resume', () => {
  it('merender soal, jawaban tersimpan, countdown server, dan navigator', async () => {
    mockAttempt({
      answers: [
        { question_id: 'q-1', selected_option_id: 'opt-1' },
        { question_id: 'q-2', answer_text: 'Jawaban esai tersimpan.' },
      ],
    });

    renderAttempt();

    expect(
      await screen.findByRole('heading', { name: /kuis 1 — domain modeling/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('timer')).toBeInTheDocument();
    expect(screen.getByText(/ibu kota provinsi jawa barat/i)).toBeInTheDocument();

    // Aksesibilitas: timer mengumumkan sisa waktu secara sopan (Bab 7).
    expect(screen.getByRole('timer')).toHaveAttribute('aria-live', 'polite');
    // Radio group punya nama dari <legend> soal.
    expect(screen.getByRole('group', { name: /soal 1 · pilihan ganda/i })).toBeInTheDocument();

    // Pilihan tersimpan terpilih kembali (resume).
    expect(screen.getByRole('radio', { name: /bandung/i })).toBeChecked();

    // Navigator menandai kedua soal terjawab.
    expect(screen.getByRole('button', { name: /soal 1, terjawab/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /soal 2, terjawab/i })).toBeInTheDocument();
    expect(screen.getByText('2/2 soal terjawab')).toBeInTheDocument();
  });

  it('menampilkan skeleton berlabel saat percobaan masih dimuat', async () => {
    server.use(
      http.get(`${API}/quiz-attempts/${ATTEMPT_ID}`, async () => {
        await delay(300);
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: attemptDetailPayload(),
        });
      }),
      http.get(`${API}/quizzes/:id`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: quizDetailPayload({ id: QUIZ_ID, role: 'mahasiswa' }),
        })
      )
    );
    renderAttempt();

    expect(
      await screen.findByRole('status', { name: /memuat percobaan kuis/i })
    ).toBeInTheDocument();
    expect(await screen.findByText(/ibu kota provinsi jawa barat/i)).toBeInTheDocument();
  });

  it('refresh di tengah percobaan memuat ulang jawaban tersimpan dari server', async () => {
    mockAttempt({
      answers: [{ question_id: 'q-1', selected_option_id: 'opt-1' }],
    });
    const first = renderAttempt();

    await screen.findByText(/ibu kota provinsi jawa barat/i);
    expect(screen.getByRole('radio', { name: /bandung/i })).toBeChecked();

    // Simulasi refresh browser: halaman dibongkar, cache memori hilang.
    first.unmount();
    queryClient.clear();

    // Server kini menyimpan pilihan lain (mis. hasil autosave terakhir).
    mockAttempt({
      answers: [{ question_id: 'q-1', selected_option_id: 'opt-2' }],
    });
    renderAttempt();

    await screen.findByText(/ibu kota provinsi jawa barat/i);
    expect(screen.getByRole('radio', { name: /semarang/i })).toBeChecked();
  });

  it('tab kembali aktif → sisa waktu disinkronkan ulang dari server', async () => {
    let attemptCalls = 0;
    server.use(
      http.get(`${API}/quiz-attempts/${ATTEMPT_ID}`, () => {
        attemptCalls += 1;
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: attemptDetailPayload(),
        });
      }),
      http.get(`${API}/quizzes/:id`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: quizDetailPayload({ id: QUIZ_ID, role: 'mahasiswa' }),
        })
      )
    );
    renderAttempt();

    await screen.findByText(/ibu kota provinsi jawa barat/i);
    await waitFor(() => expect(attemptCalls).toBeGreaterThanOrEqual(1));

    const before = attemptCalls;
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
    document.dispatchEvent(new Event('visibilitychange'));

    await waitFor(() => expect(attemptCalls).toBeGreaterThan(before));
  });

  it('menampilkan panel pengerjaan hanya untuk mahasiswa', async () => {
    mockAttempt();
    renderAttempt('dosen');

    await waitFor(() =>
      expect(
        screen.getByText(/halaman pengerjaan khusus mahasiswa/i)
      ).toBeInTheDocument()
    );
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });

  it('403: percobaan bukan milik pengguna ditampilkan sebagai error', async () => {
    server.use(
      http.get(`${API}/quiz-attempts/${ATTEMPT_ID}`, () =>
        HttpResponse.json(
          { success: false, message: 'Akses ditolak: percobaan kuis ini bukan milik Anda' },
          { status: 403 }
        )
      )
    );

    renderAttempt();

    expect(
      await screen.findByText(/percobaan kuis tidak dapat dibuka/i, {}, { timeout: 6000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/bukan milik anda/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// AUTOSAVE
// ---------------------------------------------------------------------------

describe('QuizAttemptPage — autosave', () => {
  it('menyimpan pilihan ganda setelah debounce dan menampilkan status tersimpan', async () => {
    const user = userEvent.setup();
    let savedPayload: SaveQuizAnswersPayload | null = null;

    mockAttempt();
    server.use(
      http.put(`${API}/quiz-attempts/${ATTEMPT_ID}/answers`, async ({ request }) => {
        savedPayload = (await request.json()) as SaveQuizAnswersPayload;
        return HttpResponse.json({
          success: true,
          message: 'Jawaban berhasil disimpan',
          data: attemptDetailPayload({
            answers: [{ question_id: 'q-1', selected_option_id: 'opt-2' }],
          }),
        });
      })
    );

    renderAttempt();
    await screen.findByText(/ibu kota provinsi jawa barat/i);

    await user.click(screen.getByRole('radio', { name: /semarang/i }));

    await waitFor(
      () =>
        expect(savedPayload).toEqual({
          answers: [{ question_id: 'q-1', selected_option_id: 'opt-2' }],
        }),
      { timeout: 4000 }
    );
    expect(await screen.findByText(/tersimpan/i, {}, { timeout: 4000 })).toBeInTheDocument();
  });

  it('menyimpan esai (termasuk teks kosong) dan menandai soal terjawab', async () => {
    const user = userEvent.setup();
    let savedPayload: SaveQuizAnswersPayload | null = null;

    mockAttempt();
    server.use(
      http.put(`${API}/quiz-attempts/${ATTEMPT_ID}/answers`, async ({ request }) => {
        savedPayload = (await request.json()) as SaveQuizAnswersPayload;
        return HttpResponse.json({
          success: true,
          message: 'Jawaban berhasil disimpan',
          data: attemptDetailPayload({ answers: savedPayload.answers }),
        });
      })
    );

    renderAttempt();
    await screen.findByText(/ibu kota provinsi jawa barat/i);

    // Pindah ke soal esai lewat navigator.
    await user.click(screen.getByRole('button', { name: /soal 2, belum dijawab/i }));
    await user.type(screen.getByLabelText(/jawaban anda/i), 'Verifikasi dan validasi berbeda.');

    await waitFor(
      () =>
        expect(savedPayload).toEqual({
          answers: [{ question_id: 'q-2', answer_text: 'Verifikasi dan validasi berbeda.' }],
        }),
      { timeout: 4000 }
    );
    expect(
      await screen.findByRole('button', { name: /soal 2, terjawab/i })
    ).toBeInTheDocument();
  });

  it('gagal menyimpan menampilkan pesan + tombol coba lagi yang berhasil', async () => {
    const user = userEvent.setup();
    let failSave = true;

    mockAttempt();
    server.use(
      http.put(`${API}/quiz-attempts/${ATTEMPT_ID}/answers`, async ({ request }) => {
        if (failSave) {
          return HttpResponse.json(
            { success: false, message: 'Koneksi terputus' },
            { status: 500 }
          );
        }
        const body = (await request.json()) as SaveQuizAnswersPayload;
        return HttpResponse.json({
          success: true,
          message: 'Jawaban berhasil disimpan',
          data: attemptDetailPayload({ answers: body.answers }),
        });
      })
    );

    renderAttempt();
    await screen.findByText(/ibu kota provinsi jawa barat/i);

    await user.click(screen.getByRole('radio', { name: /semarang/i }));

    expect(
      await screen.findByText(/gagal menyimpan — coba lagi/i, {}, { timeout: 4000 })
    ).toBeInTheDocument();

    failSave = false;
    await user.click(screen.getByRole('button', { name: /coba lagi/i }));

    expect(await screen.findByText(/tersimpan/i, {}, { timeout: 4000 })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// SUBMIT
// ---------------------------------------------------------------------------

describe('QuizAttemptPage — submit', () => {
  it('dialog konfirmasi menampilkan jumlah soal belum dijawab', async () => {
    const user = userEvent.setup();
    mockAttempt();
    renderAttempt();

    await screen.findByText(/ibu kota provinsi jawa barat/i);
    await user.click(screen.getByRole('button', { name: /kumpulkan kuis/i }));

    const dialog = await screen.findByRole('dialog', { name: /kumpulkan kuis\?/i });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(within(dialog).getByText(/2 dari 2 soal belum dijawab/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /batal/i }));
    expect(screen.queryByRole('dialog', { name: /kumpulkan kuis\?/i })).not.toBeInTheDocument();
    expect(screen.getByText(/ibu kota provinsi jawa barat/i)).toBeInTheDocument();
  });

  it('submit memanggil POST sekali lalu menampilkan menunggu penilaian esai', async () => {
    const user = userEvent.setup();
    let submitCalls = 0;

    mockAttempt({
      answers: [
        { question_id: 'q-1', selected_option_id: 'opt-1' },
        { question_id: 'q-2', answer_text: 'Jawaban esai.' },
      ],
    });
    server.use(
      http.post(`${API}/quiz-attempts/${ATTEMPT_ID}/submit`, async () => {
        submitCalls += 1;
        return HttpResponse.json({
          success: true,
          message: 'Kuis berhasil dikumpulkan',
          data: attemptDetailPayload({
            status: 'SUBMITTED',
            score: 95,
            answers: [
              { question_id: 'q-1', selected_option_id: 'opt-1' },
              { question_id: 'q-2', answer_text: 'Jawaban esai.' },
            ],
          }),
        });
      })
    );

    renderAttempt();
    await screen.findByText(/ibu kota provinsi jawa barat/i);

    await user.click(screen.getByRole('button', { name: /kumpulkan kuis/i }));
    const dialog = await screen.findByRole('dialog', { name: /kumpulkan kuis\?/i });
    expect(within(dialog).getByText(/seluruh 2 soal sudah dijawab/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /ya, kumpulkan/i }));

    expect(await screen.findByText(/jawaban anda sudah terkumpul/i)).toBeInTheDocument();
    expect(submitCalls).toBe(1);
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });

  it('menampilkan skor akhir saat percobaan sudah GRADED', async () => {
    mockAttempt({
      status: 'GRADED',
      score: 90,
      answers: [
        { question_id: 'q-1', selected_option_id: 'opt-1', points_awarded: 10 },
        { question_id: 'q-2', answer_text: 'Jawaban esai.', points_awarded: 8, feedback: 'Baik.' },
      ],
    });
    renderAttempt();

    expect(await screen.findByRole('heading', { name: /kuis selesai/i })).toBeInTheDocument();
    expect(screen.getByText(/skor akhir anda/i)).toBeInTheDocument();
    expect(screen.getByText('90')).toBeInTheDocument();
    expect(screen.getByText(/umpan balik dosen/i)).toBeInTheDocument();
    expect(screen.getByText(/jawaban benar/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// TIMER & AUTO-SUBMIT
// ---------------------------------------------------------------------------

describe('QuizAttemptPage — timer', () => {
  it('auto-submit tepat sekali saat waktu habis', async () => {
    let submitCalls = 0;

    mockAttempt({
      remainingSeconds: 1,
      answers: [{ question_id: 'q-1', selected_option_id: 'opt-1' }],
    });
    server.use(
      http.post(`${API}/quiz-attempts/${ATTEMPT_ID}/submit`, async () => {
        submitCalls += 1;
        return HttpResponse.json({
          success: true,
          message: 'Kuis berhasil dikumpulkan',
          data: attemptDetailPayload({ status: 'SUBMITTED', answers: [] }),
        });
      })
    );

    renderAttempt();
    await screen.findByText(/ibu kota provinsi jawa barat/i);

    await waitFor(() => expect(submitCalls).toBeGreaterThan(0), { timeout: 6000 });
    expect(await screen.findByText(/jawaban anda sudah terkumpul/i)).toBeInTheDocument();

    // Beri waktu tick berikutnya: tetap hanya satu submit.
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    expect(submitCalls).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// GUARD NAVIGASI
// ---------------------------------------------------------------------------

describe('QuizAttemptPage — guard navigasi', () => {
  it('tautan keluar saat IN_PROGRESS memunculkan konfirmasi; batal tetap di halaman', async () => {
    const user = userEvent.setup();
    mockAttempt();
    renderAttempt();

    await screen.findByText(/ibu kota provinsi jawa barat/i);

    await user.click(screen.getByRole('link', { name: /detail kuis/i }));
    const dialog = await screen.findByRole('dialog', { name: /tinggalkan pengerjaan kuis\?/i });
    await user.click(within(dialog).getByRole('button', { name: /tetap di sini/i }));

    expect(screen.queryByRole('dialog', { name: /tinggalkan pengerjaan kuis\?/i })).not.toBeInTheDocument();
    expect(screen.getByText(/ibu kota provinsi jawa barat/i)).toBeInTheDocument();
  });
});
