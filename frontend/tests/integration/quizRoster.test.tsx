/**
 * tests/integration/quizRoster.test.tsx
 *
 * FASE 6 MVP 4 — Roster & Penilaian Esai (Vitest + RTL + MSW).
 *
 * Mencakup (Bab 6 Fase 6 IMPLEMENTATION_PLAN_MVP4_FRONTEND):
 * - Roster percobaan: ringkasan, status (termasuk NOT_STARTED/IN_PROGRESS),
 *   skor, aksi Nilai/Tinjau, pencarian & filter status.
 * - Ekspor CSV via endpoint blob (`GET /quizzes/:id/attempts/export`).
 * - Panel penilaian esai: jawaban mahasiswa + kunci dosen, validasi poin
 *   0..poin soal, payload `PUT /quiz-attempts/:attemptId/grade`, status
 *   roster berubah menjadi Dinilai dan notice tampil.
 * - Error 403 roster dan penilaian tidak valid (tanpa request PUT).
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
import type { QuizGradePayload } from '@/types/quiz';
import { server } from '../mocks/server';
import { CLASS_ID } from '../mocks/classFixtures';
import {
  QUIZ_ID,
  graderAttemptPayload,
  quizRosterPayload,
} from '../mocks/quizFixtures';

const API = '/api';
const ROSTER_PATH = `/classes/${CLASS_ID}/quizzes/${QUIZ_ID}/attempts`;

// ---------------------------------------------------------------------------
// Helpers (pola sama dengan quizAttempt.test.tsx)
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

function renderRoster(role: Role = 'dosen') {
  seedSession(role);
  server.use(
    http.get(`${API}/profile`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: profileByRole[role] })
    )
  );
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[ROSTER_PATH]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

function mockRoster() {
  server.use(
    http.get(`${API}/quizzes/${QUIZ_ID}/attempts`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: quizRosterPayload() })
    )
  );
}

beforeEach(() => {
  queryClient.clear();
  resetServerTime();
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------------------
// ROSTER
// ---------------------------------------------------------------------------

describe('QuizRosterPage — roster', () => {
  it('menampilkan skeleton berlabel saat roster masih dimuat', async () => {
    server.use(
      http.get(`${API}/quizzes/${QUIZ_ID}/attempts`, async () => {
        await delay(800);
        return HttpResponse.json({ success: true, message: 'ok', data: quizRosterPayload() });
      })
    );
    renderRoster();

    await waitFor(() =>
      expect(screen.getByRole('status', { name: /memuat roster kuis/i })).toBeInTheDocument()
    );
    expect((await screen.findAllByText('Dimas Arya Pratama')).length).toBeGreaterThan(0);
  });

  it('merender ringkasan, status, skor, dan aksi per baris', async () => {
    mockRoster();
    renderRoster();

    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/roster & penilaian/i)
    );

    // Ringkasan progres roster.
    const summary = screen.getByRole('region', { name: /ringkasan roster/i });
    expect(within(summary).getByText('4')).toBeInTheDocument(); // enrolled
    expect(summary).toHaveTextContent(/1 dari 4 mahasiswa telah dinilai/i);

    const table = screen.getByRole('table', { name: /roster percobaan kuis/i });
    expect(within(table).getByText('Dimas Arya Pratama')).toBeInTheDocument();
    expect(within(table).getByText('Ahmad Fauzi')).toBeInTheDocument();
    expect(within(table).getByText('Ahmad Fauzi').closest('tr')).toHaveTextContent(
      'Menunggu penilaian'
    );
    expect(within(table).getByText('Rizky Pratama').closest('tr')).toHaveTextContent(
      'Belum mengerjakan'
    );
    expect(within(table).getByText('Putri Ayu Lestari').closest('tr')).toHaveTextContent(
      'Sedang mengerjakan'
    );

    // Aksi: SUBMITTED → Nilai, GRADED → Tinjau, IN_PROGRESS → label status.
    expect(within(table).getByRole('button', { name: /^nilai$/i })).toBeInTheDocument();
    expect(within(table).getByRole('button', { name: /tinjau/i })).toBeInTheDocument();
    expect(within(table).queryByRole('button', { name: /nilai/i })).toBeInTheDocument();
  });

  it('pencarian & filter status menyaring baris roster', async () => {
    const user = userEvent.setup();
    mockRoster();
    renderRoster();

    await screen.findByRole('table', { name: /roster percobaan kuis/i });

    await user.type(screen.getByLabelText(/cari mahasiswa/i), 'putri');
    await waitFor(() =>
      expect(screen.queryByText('Dimas Arya Pratama')).not.toBeInTheDocument()
    );
    expect(screen.getAllByText('Putri Ayu Lestari').length).toBeGreaterThan(0);

    await user.clear(screen.getByLabelText(/cari mahasiswa/i));
    await user.selectOptions(screen.getByLabelText(/filter status/i), 'submitted');
    await waitFor(() =>
      expect(screen.queryByText('Dimas Arya Pratama')).not.toBeInTheDocument()
    );
    expect(screen.getAllByText('Ahmad Fauzi').length).toBeGreaterThan(0);
    expect(screen.queryByText('Rizky Pratama')).not.toBeInTheDocument();
  });

  it('ekspor CSV memanggil endpoint blob tanpa error', async () => {
    const user = userEvent.setup();
    let exportCalled = false;
    mockRoster();
    server.use(
      http.get(`${API}/quizzes/${QUIZ_ID}/attempts/export`, () => {
        exportCalled = true;
        return new HttpResponse('nim,nama\n22670014,Dimas Arya Pratama', {
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="hasil-kuis-quiz-1.csv"',
          },
        });
      })
    );

    renderRoster();
    await screen.findByRole('table', { name: /roster percobaan kuis/i });

    await user.click(screen.getByRole('button', { name: /ekspor csv/i }));

    await waitFor(() => expect(exportCalled).toBe(true));
    expect(screen.queryByText(/ekspor gagal/i)).not.toBeInTheDocument();
  });

  it('403: roster bukan kelas pengampu ditampilkan sebagai error', async () => {
    server.use(
      http.get(`${API}/quizzes/${QUIZ_ID}/attempts`, () =>
        HttpResponse.json(
          { success: false, message: 'Akses ditolak: Anda bukan dosen pengampu kelas ini' },
          { status: 403 }
        )
      )
    );

    renderRoster();

    expect(
      await screen.findByText(/roster tidak dapat dimuat/i, {}, { timeout: 6000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/bukan dosen pengampu/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// PENILAIAN ESAI
// ---------------------------------------------------------------------------

describe('QuizRosterPage — penilaian esai', () => {
  function mockGrading({
    updatedRoster,
    onGrade,
  }: {
    updatedRoster: boolean;
    onGrade?: (body: QuizGradePayload) => void;
  }) {
    let graded = false;
    const rosterResponse = () => {
      const payload = quizRosterPayload();
      if (graded && updatedRoster) {
        payload.roster[1] = {
          ...payload.roster[1],
          status: 'GRADED' as const,
          score: 90,
          graded_at: new Date().toISOString(),
        };
      }
      return payload;
    };

    server.use(
      http.get(`${API}/quizzes/${QUIZ_ID}/attempts`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: rosterResponse() })
      ),
      http.get(`${API}/quiz-attempts/att-2`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: graderAttemptPayload({ status: 'SUBMITTED' }),
        })
      ),
      http.put(`${API}/quiz-attempts/att-2/grade`, async ({ request }) => {
        const body = (await request.json()) as QuizGradePayload;
        graded = true;
        onGrade?.(body);
        return HttpResponse.json({
          success: true,
          message: 'Penilaian kuis selesai',
          data: {
            attempt_id: 'att-2',
            status: 'GRADED',
            score: 90,
            fully_graded: true,
          },
        });
      })
    );

    return { wasGraded: () => graded };
  }

  it('menampilkan jawaban esai + kunci, lalu menyimpan penilaian valid', async () => {
    const user = userEvent.setup();
    let submittedPayload: QuizGradePayload | null = null;
    const { wasGraded } = mockGrading({
      updatedRoster: true,
      onGrade: (body) => {
        submittedPayload = body;
      },
    });

    renderRoster();
    const table = await screen.findByRole('table', { name: /roster percobaan kuis/i });
    const ahmadRow = within(table).getByText('Ahmad Fauzi').closest('tr') as HTMLElement;
    await user.click(within(ahmadRow).getByRole('button', { name: /^nilai$/i }));

    const dialog = await screen.findByRole('dialog', { name: /nilai jawaban esai/i });
    expect(within(dialog).getByText('Ahmad Fauzi')).toBeInTheDocument();
    expect(
      within(dialog).getByText(/validasi memastikan produk yang dibangun benar-benar dibutuhkan/i)
    ).toBeInTheDocument();
    // Kunci/pedoman dosen ikut ditampilkan.
    expect(within(dialog).getByText(/verifikasi membangun produk dengan benar/i)).toBeInTheDocument();

    const pointsInput = within(dialog).getByLabelText(/^poin$/i);
    await user.type(pointsInput, '9');
    await user.click(within(dialog).getByRole('button', { name: /simpan penilaian/i }));

    await waitFor(() =>
      expect(submittedPayload).toEqual({
        answers: [{ answer_id: 'ans-2', points_awarded: 9, feedback: null }],
      })
    );
    expect(wasGraded()).toBe(true);
    expect(
      await screen.findByText(/seluruh esai dinilai dan skor akhir diperbarui/i)
    ).toBeInTheDocument();
    // Roster invalidated → baris mahasiswa kini berstatus Dinilai dengan skor baru.
    await waitFor(() => {
      const refreshedTable = screen.getByRole('table', { name: /roster percobaan kuis/i });
      const row = within(refreshedTable).getByText('Ahmad Fauzi').closest('tr') as HTMLElement;
      expect(row).toHaveTextContent('Dinilai');
      expect(row).toHaveTextContent('90');
    });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /nilai jawaban esai/i })).not.toBeInTheDocument()
    );
  });

  it('poin di luar rentang 0..poin soal diblokir tanpa request PUT', async () => {
    const user = userEvent.setup();
    let putCalls = 0;
    mockGrading({ updatedRoster: false });
    server.use(
      http.put(`${API}/quiz-attempts/att-2/grade`, () => {
        putCalls += 1;
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: { attempt_id: 'att-2', status: 'GRADED', score: 100, fully_graded: true },
        });
      })
    );

    renderRoster();
    const table = await screen.findByRole('table', { name: /roster percobaan kuis/i });
    const ahmadRow = within(table).getByText('Ahmad Fauzi').closest('tr') as HTMLElement;
    await user.click(within(ahmadRow).getByRole('button', { name: /^nilai$/i }));

    const dialog = await screen.findByRole('dialog', { name: /nilai jawaban esai/i });
    await user.type(within(dialog).getByLabelText(/^poin$/i), '11');
    await user.click(within(dialog).getByRole('button', { name: /simpan penilaian/i }));

    expect(await within(dialog).findByText(/rentang 0–10/i)).toBeInTheDocument();
    expect(putCalls).toBe(0);
    expect(within(dialog).getByLabelText(/^poin$/i)).toHaveAttribute('aria-invalid', 'true');
  });

  it('error 400 dari server ditampilkan di panel penilaian', async () => {
    const user = userEvent.setup();
    mockGrading({ updatedRoster: false });
    server.use(
      http.put(`${API}/quiz-attempts/att-2/grade`, () =>
        HttpResponse.json(
          { success: false, message: 'Percobaan kuis masih berlangsung dan belum dapat dinilai' },
          { status: 400 }
        )
      )
    );

    renderRoster();
    const table = await screen.findByRole('table', { name: /roster percobaan kuis/i });
    const ahmadRow = within(table).getByText('Ahmad Fauzi').closest('tr') as HTMLElement;
    await user.click(within(ahmadRow).getByRole('button', { name: /^nilai$/i }));

    const dialog = await screen.findByRole('dialog', { name: /nilai jawaban esai/i });
    await user.type(within(dialog).getByLabelText(/^poin$/i), '8');
    await user.click(within(dialog).getByRole('button', { name: /simpan penilaian/i }));

    expect(
      await within(dialog).findByText(/penilaian ditolak server: percobaan kuis masih berlangsung/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /nilai jawaban esai/i })).toBeInTheDocument();
  });
});
