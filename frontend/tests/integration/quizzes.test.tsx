/**
 * tests/integration/quizzes.test.tsx
 *
 * FASE 3 MVP 4 — Daftar & Detail Kuis (Vitest + RTL + MSW).
 *
 * Mencakup (Bab 6 Fase 3 IMPLEMENTATION_PLAN_MVP4_FRONTEND):
 * - QuizListPage: kartu kuis (judul, durasi, jendela buka/tutup, jumlah
 *   soal, status jendela dari waktu server), per peran (mahasiswa tanpa
 *   attempt_count & draft; dosen/admin dengan keduanya).
 * - QuizDetailPage mahasiswa: instruksi, durasi, jendela waktu, aturan,
 *   tombol Mulai Kuis sesuai status jendela, POST attempt → navigasi,
 *   dan penanganan 409/404.
 * - QuizDetailPage dosen: metadata, jumlah percobaan, aksi Sunting/Roster/
 *   Hapus (DELETE dengan ConfirmDialog destruktif).
 * - Tautan Daftar Kuis dari MeetingDetailPage & ClassDetailPage.
 *
 * Catatan: MSW HANYA untuk test; kode produksi tidak memakai mock/fixture.
 */

import { describe, expect, it, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { delay, http, HttpResponse } from 'msw';
import { AppProviders, queryClient } from '@/providers/AppProviders';
import { AppRoutes } from '@/routes';
import { useAuthStore } from '@/stores/authStore';
import { resetServerTime } from '@/lib/serverTime';
import type { Role } from '@/types/auth';
import { server } from '../mocks/server';
import { CLASS_ID, classDetailPayload, buildMeetings } from '../mocks/classFixtures';
import {
  QUIZ_ID,
  ATTEMPT_ID,
  attemptDetailPayload,
  mahasiswaQuizRows,
  dosenQuizRows,
  quizDetailPayload,
  startAttemptPayload,
} from '../mocks/quizFixtures';

const API = '/api';
const CLASS_PATH = `/classes/${CLASS_ID}`;
const LIST_PATH = `${CLASS_PATH}/quizzes`;
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Helpers (pola yang sama dengan assignments.test.tsx)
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

function mockProfile(role: Role) {
  server.use(http.get(`${API}/profile`, () => HttpResponse.json({ success: true, message: 'ok', data: profileByRole[role] })));
}

function renderAt(role: Role, path: string) {
  seedSession(role);
  mockProfile(role);
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

function mockList(role: Role) {
  const rows = role === 'mahasiswa' ? mahasiswaQuizRows() : dosenQuizRows();
  server.use(
    http.get(`${API}/classes/${CLASS_ID}/quizzes`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: rows })
    )
  );
}

function mockDetail({
  id = QUIZ_ID,
  title,
  role = 'mahasiswa' as Role,
  status = 200,
  openOffsetMs,
  closeOffsetMs,
  isPublished = true,
} = {}) {
  server.use(
    http.get(`${API}/quizzes/:id`, ({ params }) => {
      if (String(params.id) !== id || status !== 200) {
        return HttpResponse.json(
          { success: false, message: 'Kuis tidak ditemukan' },
          { status: status || 404 }
        );
      }
      return HttpResponse.json({
        success: true,
        message: 'ok',
        data: quizDetailPayload({ id, title, role, openOffsetMs, closeOffsetMs, isPublished }),
      });
    })
  );
}

beforeEach(() => {
  queryClient.clear();
  resetServerTime();
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------------------
// DAFTAR KUIS — MAHASISWA
// ---------------------------------------------------------------------------

describe('QuizListPage — mahasiswa', () => {
  it('menampilkan skeleton berlabel saat daftar kuis masih dimuat', async () => {
    server.use(
      http.get(`${API}/classes/${CLASS_ID}/quizzes`, async () => {
        await delay(80);
        return HttpResponse.json({ success: true, message: 'ok', data: mahasiswaQuizRows() });
      })
    );
    renderAt('mahasiswa', LIST_PATH);

    expect(
      await screen.findByRole('status', { name: /memuat daftar kuis/i })
    ).toBeInTheDocument();
    expect(await screen.findByText('Kuis 1 — Domain Modeling')).toBeInTheDocument();
  });

  it('merender kartu kuis: judul, durasi, jendela buka/tutup, jumlah soal, badge status jendela', async () => {
    mockList('mahasiswa');
    renderAt('mahasiswa', LIST_PATH);

    expect(await screen.findByRole('heading', { name: /daftar kuis/i })).toBeInTheDocument();

    const list = screen.getByRole('list', { name: /daftar kuis/i });
    expect(within(list).getByText('Kuis 1 — Domain Modeling')).toBeInTheDocument();
    expect(within(list).getByText('Kuis 2 — Diagram Kelas')).toBeInTheDocument();
    expect(within(list).getByText('Kuis 3 — Requirement Elicitation')).toBeInTheDocument();

    const card1 = within(list).getByText('Kuis 1 — Domain Modeling').closest('li') as HTMLElement;
    expect(within(card1).getByText('Durasi 1 jam 30 menit')).toBeInTheDocument();
    expect(within(card1).getByText(/buka:/i)).toBeInTheDocument();
    expect(within(card1).getByText(/tutup:/i)).toBeInTheDocument();
    expect(within(card1).getByText('2 soal')).toBeInTheDocument();
    expect(within(card1).getByText('Berlangsung')).toBeInTheDocument();

    const card2 = within(list).getByText('Kuis 2 — Diagram Kelas').closest('li') as HTMLElement;
    expect(within(card2).getByText('Belum dibuka')).toBeInTheDocument();

    const card3 = within(list).getByText('Kuis 3 — Requirement Elicitation').closest('li') as HTMLElement;
    expect(within(card3).getByText('Ditutup')).toBeInTheDocument();
  });

  it('mahasiswa tidak melihat jumlah percobaan maupun draft', async () => {
    mockList('mahasiswa');
    renderAt('mahasiswa', LIST_PATH);

    const list = await screen.findByRole('list', { name: /daftar kuis/i });
    expect(within(list).queryByText(/percobaan/i)).not.toBeInTheDocument();
    expect(within(list).queryByText('Kuis 4 — Draft Arsitektur')).not.toBeInTheDocument();
  });

  it('empty state saat kelas tanpa kuis & error state saat 403', async () => {
    server.use(
      http.get(`${API}/classes/${CLASS_ID}/quizzes`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: [] })
      )
    );
    const { unmount } = renderAt('mahasiswa', LIST_PATH);
    expect(await screen.findByText(/belum ada kuis/i)).toBeInTheDocument();
    unmount();

    // Bersihkan cache agar render berikutnya benar-benar memuat ulang (403).
    queryClient.clear();
    server.use(
      http.get(`${API}/classes/${CLASS_ID}/quizzes`, () =>
        HttpResponse.json(
          { success: false, message: 'Anda tidak terdaftar pada kelas ini' },
          { status: 403 }
        )
      )
    );
    renderAt('mahasiswa', LIST_PATH);
    expect(
      await screen.findByText(/daftar kuis tidak dapat dimuat/i, {}, { timeout: 4000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/tidak terdaftar/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// DAFTAR KUIS — DOSEN & ADMIN
// ---------------------------------------------------------------------------

describe('QuizListPage — dosen & admin', () => {
  it('dosen melihat seluruh kuis termasuk draft, jumlah percobaan, tanpa badge mahasiswa', async () => {
    mockList('dosen');
    renderAt('dosen', LIST_PATH);

    const list = await screen.findByRole('list', { name: /daftar kuis/i });
    expect(within(list).getByText('Kuis 4 — Draft Arsitektur')).toBeInTheDocument();

    const card4 = within(list).getByText('Kuis 4 — Draft Arsitektur').closest('li') as HTMLElement;
    expect(within(card4).getByText('Draf')).toBeInTheDocument();
    expect(within(card4).getByText('0 percobaan')).toBeInTheDocument();

    const card3 = within(list).getByText('Kuis 3 — Requirement Elicitation').closest('li') as HTMLElement;
    expect(within(card3).getByText('12 percobaan')).toBeInTheDocument();
    // Dosen tidak melihat status mahasiswa
    expect(within(card3).queryByText(/belum dikumpulkan/i)).not.toBeInTheDocument();
  });

  it('admin melihat daftar yang sama via endpoint kontekstual', async () => {
    mockList('admin');
    renderAt('admin', LIST_PATH);

    const list = await screen.findByRole('list', { name: /daftar kuis/i });
    expect(within(list).getByText('Kuis 4 — Draft Arsitektur')).toBeInTheDocument();
    expect(within(list).getByText('Kuis 1 — Domain Modeling')).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// DETAIL KUIS — MAHASISWA
// ---------------------------------------------------------------------------

describe('QuizDetailPage — mahasiswa', () => {
  it('menampilkan skeleton berlabel saat detail kuis masih dimuat', async () => {
    server.use(
      http.get(`${API}/quizzes/:id`, async () => {
        await delay(80);
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: quizDetailPayload({ role: 'mahasiswa' }),
        });
      })
    );
    renderAt('mahasiswa', `${CLASS_PATH}/quizzes/${QUIZ_ID}`);

    expect(await screen.findByRole('status', { name: /memuat kuis/i })).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: /kuis 1 — domain modeling/i })
    ).toBeInTheDocument();
  });

  it('merender instruksi, informasi kuis, dan aturan pengerjaan tanpa aksi dosen', async () => {
    mockDetail({ id: QUIZ_ID, role: 'mahasiswa' });
    renderAt('mahasiswa', `${LIST_PATH}/${QUIZ_ID}`);

    expect(
      await screen.findByRole('heading', { name: /kuis 1 — domain modeling/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/kerjakan seluruh soal berdasarkan studi kasus/i)).toBeInTheDocument();
    expect(screen.getByText(/IF301 • Rekayasa Perangkat Lunak • Kelas 3A/)).toBeInTheDocument();

    const info = screen.getByRole('region', { name: /informasi kuis/i });
    expect(within(info).getByText('1 jam 30 menit')).toBeInTheDocument();
    expect(within(info).getByText('2')).toBeInTheDocument();
    expect(within(info).getByText('20')).toBeInTheDocument();
    expect(within(info).queryByText(/jumlah percobaan/i)).not.toBeInTheDocument();

    expect(screen.getByRole('region', { name: /mulai pengerjaan/i })).toBeInTheDocument();
    expect(screen.getByText(/timer ditegakkan server/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /sunting/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /hapus/i })).not.toBeInTheDocument();
  });

  it('tombol Mulai Kuis aktif saat jendela berlangsung', async () => {
    mockDetail({ id: QUIZ_ID, role: 'mahasiswa' });
    renderAt('mahasiswa', `${LIST_PATH}/${QUIZ_ID}`);

    expect(await screen.findByRole('button', { name: /mulai kuis/i })).toBeEnabled();
  });

  it('tombol Mulai Kuis nonaktif sebelum jendela dibuka, dengan alasan', async () => {
    mockDetail({
      id: QUIZ_ID,
      role: 'mahasiswa',
      openOffsetMs: 3 * DAY,
      closeOffsetMs: 5 * DAY,
    });
    renderAt('mahasiswa', `${LIST_PATH}/${QUIZ_ID}`);

    const button = await screen.findByRole('button', { name: /mulai kuis/i });
    expect(button).toBeDisabled();
    expect(screen.getByText(/kuis belum dibuka\./i)).toBeInTheDocument();
  });

  it('tombol Mulai Kuis nonaktif setelah jendela ditutup, dengan alasan', async () => {
    mockDetail({
      id: QUIZ_ID,
      role: 'mahasiswa',
      openOffsetMs: -10 * DAY,
      closeOffsetMs: -7 * DAY,
    });
    renderAt('mahasiswa', `${LIST_PATH}/${QUIZ_ID}`);

    const button = await screen.findByRole('button', { name: /mulai kuis/i });
    expect(button).toBeDisabled();
    expect(screen.getByText(/kuis telah ditutup\./i)).toBeInTheDocument();
  });

  it('klik Mulai Kuis memanggil POST attempts lalu navigasi ke halaman pengerjaan', async () => {
    const user = userEvent.setup();
    let startCalled = false;
    server.use(
      http.post(`${API}/quizzes/${QUIZ_ID}/attempts`, () => {
        startCalled = true;
        return HttpResponse.json({
          success: true,
          message: 'Percobaan kuis dimulai. Perhatikan batas waktu pengerjaan.',
          data: startAttemptPayload({ quizId: QUIZ_ID }),
        });
      }),
      http.get(`${API}/quiz-attempts/${ATTEMPT_ID}`, () =>
        HttpResponse.json({
          success: true,
          message: 'Detail percobaan kuis berhasil diambil',
          data: attemptDetailPayload({ attemptId: ATTEMPT_ID }),
        })
      )
    );
    mockDetail({ id: QUIZ_ID, role: 'mahasiswa' });
    renderAt('mahasiswa', `${LIST_PATH}/${QUIZ_ID}`);

    await user.click(await screen.findByRole('button', { name: /mulai kuis/i }));

    await waitFor(() => expect(startCalled).toBe(true));
    expect(
      await screen.findByText(/ibu kota provinsi jawa barat/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('timer')).toBeInTheDocument();
  });

  it('409: kuis telah diselesaikan ditampilkan sebagai pesan, tetap di halaman', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/quizzes/${QUIZ_ID}/attempts`, () =>
        HttpResponse.json(
          { success: false, message: 'Kuis telah diselesaikan dan tidak dapat dikerjakan ulang' },
          { status: 409 }
        )
      )
    );
    mockDetail({ id: QUIZ_ID, role: 'mahasiswa' });
    renderAt('mahasiswa', `${LIST_PATH}/${QUIZ_ID}`);

    await user.click(await screen.findByRole('button', { name: /mulai kuis/i }));

    expect(
      await screen.findByText(/kuis telah diselesaikan dan tidak dapat dikerjakan ulang/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /kuis 1 — domain modeling/i })
    ).toBeInTheDocument();
  });

  it('404: kuis tidak ditemukan/draft tersembunyi ditangani dengan pesan', async () => {
    mockDetail({ id: 'quiz-x', role: 'mahasiswa', status: 404 });
    renderAt('mahasiswa', `${LIST_PATH}/quiz-x`);

    expect(
      await screen.findByText(/kuis tidak dapat dibuka/i, {}, { timeout: 4000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/kuis tidak ditemukan/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /kembali ke daftar kuis/i })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// DETAIL KUIS — DOSEN/ADMIN
// ---------------------------------------------------------------------------

describe('QuizDetailPage — dosen', () => {
  it('merender metadata lengkap, jumlah percobaan, dan aksi Sunting/Roster/Hapus', async () => {
    mockDetail({ id: QUIZ_ID, role: 'dosen' });
    renderAt('dosen', `${LIST_PATH}/${QUIZ_ID}`);

    expect(
      await screen.findByRole('heading', { name: /kuis 1 — domain modeling/i })
    ).toBeInTheDocument();

    const info = screen.getByRole('region', { name: /informasi kuis/i });
    expect(within(info).getByText(/jumlah percobaan/i)).toBeInTheDocument();
    expect(within(info).getByText('12')).toBeInTheDocument();

    // Dosen tidak melihat panel mulai pengerjaan milik mahasiswa
    expect(screen.queryByRole('region', { name: /mulai pengerjaan/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /mulai kuis/i })).not.toBeInTheDocument();

    expect(screen.getByRole('link', { name: /sunting/i })).toHaveAttribute(
      'href',
      `${LIST_PATH}/${QUIZ_ID}/edit`
    );
    expect(screen.getByRole('link', { name: /roster & penilaian/i })).toHaveAttribute(
      'href',
      `${LIST_PATH}/${QUIZ_ID}/attempts`
    );
    expect(screen.getByRole('button', { name: /hapus/i })).toBeInTheDocument();
  });

  it('draft kuis ditandai Draf untuk dosen', async () => {
    mockDetail({
      id: 'quiz-4',
      title: 'Kuis 4 — Draft Arsitektur',
      role: 'dosen',
      isPublished: false,
      openOffsetMs: DAY,
      closeOffsetMs: 2 * DAY,
    });
    renderAt('dosen', `${LIST_PATH}/quiz-4`);

    expect(await screen.findByRole('heading', { name: /kuis 4 — draft arsitektur/i })).toBeInTheDocument();
    expect(screen.getByText('Draf')).toBeInTheDocument();
  });

  it('hapus kuis: konfirmasi → DELETE dipanggil → kembali ke daftar', async () => {
    const user = userEvent.setup();
    let deleteCalled = false;
    server.use(
      http.delete(`${API}/quizzes/${QUIZ_ID}`, () => {
        deleteCalled = true;
        return HttpResponse.json({ success: true, message: 'Kuis dihapus', data: { id: QUIZ_ID } });
      })
    );
    mockDetail({ id: QUIZ_ID, role: 'dosen' });
    mockList('dosen'); // untuk halaman daftar setelah navigasi kembali
    renderAt('dosen', `${LIST_PATH}/${QUIZ_ID}`);

    await user.click(await screen.findByRole('button', { name: /hapus/i }));
    const dialog = await screen.findByRole('dialog', { name: /hapus kuis\?/i });
    expect(within(dialog).getByText(/dihapus permanen/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /ya, hapus kuis/i }));
    await waitFor(() => expect(deleteCalled).toBe(true));
    // Navigasi kembali ke daftar kuis
    expect(
      await screen.findByRole('heading', { name: /daftar kuis/i })
    ).toBeInTheDocument();
  });

  it('hapus gagal 403: pesan error di dialog, dialog tetap terbuka', async () => {
    const user = userEvent.setup();
    server.use(
      http.delete(`${API}/quizzes/${QUIZ_ID}`, () =>
        HttpResponse.json(
          { success: false, message: 'Hanya dosen pengampu atau Admin yang berwenang' },
          { status: 403 }
        )
      )
    );
    mockDetail({ id: QUIZ_ID, role: 'dosen' });
    renderAt('dosen', `${LIST_PATH}/${QUIZ_ID}`);

    await user.click(await screen.findByRole('button', { name: /hapus/i }));
    const dialog = await screen.findByRole('dialog', { name: /hapus kuis\?/i });
    await user.click(within(dialog).getByRole('button', { name: /ya, hapus kuis/i }));

    expect(
      await within(dialog).findByText(/hanya dosen pengampu atau admin yang berwenang/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /hapus kuis\?/i })).toBeInTheDocument();
  });

  it('404: kuis tidak ditemukan ditangani dengan pesan', async () => {
    mockDetail({ id: 'quiz-x', role: 'dosen', status: 404 });
    renderAt('dosen', `${LIST_PATH}/quiz-x`);

    expect(
      await screen.findByText(/kuis tidak dapat dibuka/i, {}, { timeout: 4000 })
    ).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// TAUTAN DARI DETAIL PERTEMUAN & RUANG KELAS
// ---------------------------------------------------------------------------

describe('Tautan Daftar Kuis', () => {
  /** Handler pendamping untuk request sampingan shell/halaman kelas. */
  function mockSideRequests() {
    server.use(
      http.get(`${API}/admin/config`, () =>
        HttpResponse.json({ success: false, message: 'Hanya Admin' }, { status: 403 })
      ),
      http.get(`${API}/classes/${CLASS_ID}/attendance-recap`, () =>
        HttpResponse.json(
          { success: false, message: 'Hanya dosen pengampu atau Admin' },
          { status: 403 }
        )
      )
    );
  }

  it('MeetingDetailPage menyediakan tautan ke daftar kuis kelas', async () => {
    mockSideRequests();
    server.use(
      http.get(`${API}/classes/${CLASS_ID}/meetings`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: buildMeetings() })
      ),
      http.get(`${API}/meetings/:id`, ({ params }) =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: buildMeetings().find((m) => m.id === params.id),
        })
      )
    );
    const user = userEvent.setup();
    mockList('mahasiswa'); // untuk halaman daftar setelah navigasi
    renderAt('mahasiswa', `${CLASS_PATH}/meetings/mtg-1`);

    await screen.findByRole('heading', { name: /topik pertemuan 1/i });
    await user.click(screen.getByRole('link', { name: /daftar kuis/i }));

    expect(await screen.findByRole('heading', { name: /daftar kuis/i })).toBeInTheDocument();
  });

  it('ClassDetailPage menyediakan tautan ke daftar kuis kelas', async () => {
    mockSideRequests();
    server.use(
      http.get(`${API}/classes/${CLASS_ID}`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: classDetailPayload })
      ),
      http.get(`${API}/classes/${CLASS_ID}/meetings`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: buildMeetings() })
      )
    );
    const user = userEvent.setup();
    mockList('mahasiswa'); // untuk halaman daftar setelah navigasi
    renderAt('mahasiswa', CLASS_PATH);

    await screen.findByRole('heading', { name: /rekayasa perangkat lunak/i });
    await user.click(screen.getByRole('link', { name: /daftar kuis/i }));

    expect(await screen.findByRole('heading', { name: /daftar kuis/i })).toBeInTheDocument();
  });
});
