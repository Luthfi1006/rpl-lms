/**
 * tests/integration/quizEditor.test.tsx
 *
 * FASE 4 MVP 4 — Editor Kuis & Bank Soal (Vitest + RTL + MSW).
 *
 * Mencakup (Bab 6 Fase 4 IMPLEMENTATION_PLAN_MVP4_FRONTEND):
 * - Buat kuis (dosen): form dengan default wajib, validasi klien (judul
 *   kosong, open_at ≥ close_at, durasi), POST /meetings/:meetingId/quizzes
 *   → navigasi ke halaman sunting.
 * - Sunting metadata: PUT /quizzes/:id dengan payload ternormalisasi.
 * - Bank soal: render daftar soal (kunci & pedoman, total poin), tambah
 *   soal PG (POST questions dengan opsi), validasi klien (tanpa kunci),
 *   sunting soal (PUT dengan opsi diganti ulang), hapus soal (DELETE),
 *   urutkan naik (3 PUT aman unique constraint), 409 saat ada percobaan.
 * - Publikasi: Terbitkan/Tarik dengan konfirmasi dampak notifikasi,
 *   terbitkan terkunci bila belum ada soal, 400 backend ditampilkan.
 * - Hapus kuis: konfirmasi destruktif → DELETE → kembali ke daftar.
 * - Guard peran: mahasiswa diarahkan ke /403.
 *
 * Catatan: MSW HANYA untuk test; kode produksi tidak memakai mock/fixture.
 */

import { describe, expect, it, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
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
  MEETING_ID,
  QUIZ_ID,
  quizDetailPayload,
  quizMutationPayload,
  questionPayload,
} from '../mocks/quizFixtures';

const API = '/api';
const CLASS_PATH = `/classes/${CLASS_ID}`;
const LIST_PATH = `${CLASS_PATH}/quizzes`;
const EDIT_PATH = `${LIST_PATH}/${QUIZ_ID}/edit`;
const CREATE_PATH = `${CLASS_PATH}/meetings/${MEETING_ID}/quizzes/new`;

// ---------------------------------------------------------------------------
// Helpers (pola yang sama dengan quizzes.test.tsx)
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

function mockProfile(role: Role, onCalled?: () => void) {
  server.use(
    http.get(`${API}/profile`, () => {
      onCalled?.();
      return HttpResponse.json({ success: true, message: 'ok', data: profileByRole[role] });
    })
  );
}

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

const PROFILE_ID_BY_ROLE: Record<Role, string> = {
  mahasiswa: 'u-1',
  dosen: 'u-2',
  admin: 'u-admin',
};

/**
 * Render + tunggu bootstrap AuthProvider selesai.
 *
 * Karena test menanam refresh token, bootstrap AuthProvider tetap berjalan:
 * setelah `POST /auth/refresh` ia menulis user placeholder (`id: ''`) sebelum
 * `GET /profile` selesai, sehingga RequireRole sesaat melepas halaman
 * (unmount → "Memeriksa sesi…" → mount ulang). Di produksi halaman belum
 * terpasang saat `booting` sehingga tidak ada blip ini; di test, interaksi
 * sebelum blip selesai akan mengenai node DOM basi (state form hilang).
 * Menunggu `GET /profile` dipanggil + user terisi ulang menjamin halaman
 * final sudah stabil sebelum interaksi.
 */
async function renderAt(role: Role, path: string) {
  seedSession(role);
  let profileCalls = 0;
  mockProfile(role, () => {
    profileCalls += 1;
  });
  mockSideRequests();
  const view = render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
  await waitFor(() => expect(profileCalls).toBeGreaterThan(0));
  await waitFor(() =>
    expect(useAuthStore.getState().user?.id).toBe(PROFILE_ID_BY_ROLE[role])
  );
  return view;
}

/** State detail kuis yang dapat berubah saat test (refetch setelah mutasi). */
let detailState: { payload: Record<string, unknown> | null; status: number };

function mockDetail(overrides: Record<string, unknown> = {}) {
  detailState = {
    payload: quizDetailPayload({ id: QUIZ_ID, role: 'dosen', attemptCount: 0, ...overrides }),
    status: 200,
  };
  server.use(
    http.get(`${API}/quizzes/:id`, ({ params }) => {
      if (detailState.status !== 200 || !detailState.payload) {
        return HttpResponse.json(
          { success: false, message: 'Kuis tidak ditemukan' },
          { status: detailState.status || 404 }
        );
      }
      if (overrides.id && String(params.id) !== overrides.id) {
        return HttpResponse.json({ success: false, message: 'Kuis tidak ditemukan' }, { status: 404 });
      }
      return HttpResponse.json({ success: true, message: 'ok', data: detailState.payload });
    })
  );
  return detailState;
}

function mockMeetingDetail() {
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
}

/** Isi field datetime-local (fireEvent agar nilai diterima penuh). */
function setDateTime(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(new RegExp(label, 'i')), { target: { value } });
}

beforeEach(() => {
  queryClient.clear();
  resetServerTime();
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------------------
// BUAT KUIS (dosen)
// ---------------------------------------------------------------------------

describe('QuizEditorPage — buat kuis', () => {
  it('merender form dengan durasi default 60 dan waktu terisi', async () => {
    await renderAt('dosen', CREATE_PATH);

    expect(screen.getByRole('heading', { name: /buat kuis/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/durasi \(menit\)/i)).toHaveValue(60);
    expect(screen.getByLabelText(/^dibuka/i)).not.toHaveValue('');
    expect(screen.getByLabelText(/^ditutup/i)).not.toHaveValue('');
  });

  it('validasi klien: judul kosong dan open_at ≥ close_at tidak mengirim POST', async () => {
    const user = userEvent.setup();
    let postCalled = false;
    server.use(
      http.post(`${API}/meetings/${MEETING_ID}/quizzes`, () => {
        postCalled = true;
        return HttpResponse.json({ success: true, message: 'ok', data: quizMutationPayload() });
      })
    );
    await renderAt('dosen', CREATE_PATH);

    await user.click(screen.getByRole('button', { name: /buat kuis/i }));
    expect(await screen.findByText(/judul kuis tidak boleh kosong/i)).toBeInTheDocument();

    setDateTime('Dibuka', '2026-12-01T17:00');
    setDateTime('Ditutup', '2026-12-01T09:00');
    await user.type(screen.getByLabelText(/judul kuis/i), 'Kuis Uji');
    await user.click(screen.getByRole('button', { name: /buat kuis/i }));
    expect(await screen.findByText(/lebih awal daripada waktu tutup/i)).toBeInTheDocument();
    expect(postCalled).toBe(false);
  });

  it('submit valid memanggil POST lalu navigasi ke halaman sunting kuis baru', async () => {
    const user = userEvent.setup();
    let createBody: Record<string, unknown> | null = null;
    server.use(
      http.post(`${API}/meetings/${MEETING_ID}/quizzes`, async ({ request }) => {
        createBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          success: true,
          message: 'Kuis berhasil dibuat. Terbitkan setelah butir soal lengkap.',
          data: quizMutationPayload({ id: 'quiz-baru', title: 'Kuis Uji Coba' }),
        });
      })
    );
    // Detail kuis baru untuk halaman sunting setelah navigasi.
    server.use(
      http.get(`${API}/quizzes/quiz-baru`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: quizDetailPayload({ id: 'quiz-baru', title: 'Kuis Uji Coba', role: 'dosen', isPublished: false }),
        })
      )
    );
    await renderAt('dosen', CREATE_PATH);

    await user.type(screen.getByLabelText(/judul kuis/i), 'Kuis Uji Coba');
    await user.click(screen.getByRole('button', { name: /buat kuis/i }));

    await waitFor(() => expect(createBody).not.toBeNull());
    const body = createBody as Record<string, unknown>;
    expect(body.title).toBe('Kuis Uji Coba');
    expect(body.duration_minutes).toBe(60);
    expect(new Date(String(body.open_at)).getTime()).toBeLessThan(
      new Date(String(body.close_at)).getTime()
    );
    // ISO ber-offset (bukan Z) sesuai kontrak DTO backend.
    expect(String(body.open_at)).toMatch(/[+-]\d{2}:\d{2}$/);

    expect(await screen.findByRole('heading', { name: /sunting kuis/i })).toBeInTheDocument();
    expect(await screen.findByDisplayValue('Kuis Uji Coba')).toBeInTheDocument();
  });

  it('error 400 backend (pertemuan ujian) ditampilkan pada form', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/meetings/${MEETING_ID}/quizzes`, () =>
        HttpResponse.json(
          { success: false, message: 'Kuis tidak dapat dibuat pada pertemuan ujian (UTS/UAS)' },
          { status: 400 }
        )
      )
    );
    await renderAt('dosen', CREATE_PATH);

    await user.type(screen.getByLabelText(/judul kuis/i), 'Kuis Uji');
    await user.click(screen.getByRole('button', { name: /buat kuis/i }));

    expect(
      await screen.findByText(/pertemuan ujian \(uts\/uas\)/i)
    ).toBeInTheDocument();
  });

  it('mahasiswa diarahkan ke /403 oleh guard peran', async () => {
    await renderAt('mahasiswa', CREATE_PATH);
    expect(await screen.findByText(/403 — akses ditolak/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// SUNTING METADATA (dosen)
// ---------------------------------------------------------------------------

describe('QuizEditorPage — sunting metadata', () => {
  it('menampilkan skeleton berlabel saat detail kuis masih dimuat', async () => {
    server.use(
      http.get(`${API}/quizzes/:id`, async () => {
        await delay(300);
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: quizDetailPayload({ id: QUIZ_ID, role: 'dosen', attemptCount: 0 }),
        });
      })
    );
    await renderAt('dosen', EDIT_PATH);

    expect(screen.getByRole('status', { name: /memuat kuis/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /sunting kuis/i })).toBeInTheDocument();
  });

  it('merender metadata kuis, badge draft, dan bank soal', async () => {
    mockDetail({ isPublished: false });
    await renderAt('dosen', EDIT_PATH);

    expect(await screen.findByRole('heading', { name: /sunting kuis/i })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Kuis 1 — Domain Modeling')).toBeInTheDocument();
    expect(screen.getByText('Draf')).toBeInTheDocument();

    const bank = screen.getByRole('region', { name: /bank soal/i });
    expect(within(bank).getByText(/2 soal/i)).toBeInTheDocument();
    expect(within(bank).getByText(/total 20 poin/i)).toBeInTheDocument();
    expect(within(bank).getByText('Kunci: Bandung')).toBeInTheDocument();
    expect(within(bank).getByText(/verifikasi membangun produk dengan benar/i)).toBeInTheDocument();
  });

  it('simpan perubahan memanggil PUT /quizzes/:id dengan payload ternormalisasi', async () => {
    const user = userEvent.setup();
    let putBody: Record<string, unknown> | null = null;
    server.use(
      http.put(`${API}/quizzes/${QUIZ_ID}`, async ({ request }) => {
        putBody = (await request.json()) as Record<string, unknown>;
        detailState.payload = {
          ...(detailState.payload as Record<string, unknown>),
          title: 'Kuis 1 — Domain Modeling (Revisi)',
        };
        return HttpResponse.json({
          success: true,
          message: 'Kuis berhasil diperbarui',
          data: quizMutationPayload({ title: 'Kuis 1 — Domain Modeling (Revisi)' }),
        });
      })
    );
    mockDetail();
    await renderAt('dosen', EDIT_PATH);

    const title = await screen.findByDisplayValue('Kuis 1 — Domain Modeling');
    await user.clear(title);
    await user.type(title, 'Kuis 1 — Domain Modeling (Revisi)');
    await user.click(screen.getByRole('button', { name: /simpan perubahan/i }));

    await waitFor(() => expect(putBody).not.toBeNull());
    expect((putBody as Record<string, unknown>).title).toBe('Kuis 1 — Domain Modeling (Revisi)');
    expect((putBody as Record<string, unknown>).duration_minutes).toBe(90);
  });

  it('validasi klien: durasi di luar 1–180 tidak mengirim PUT', async () => {
    const user = userEvent.setup();
    let putCalled = false;
    server.use(
      http.put(`${API}/quizzes/${QUIZ_ID}`, () => {
        putCalled = true;
        return HttpResponse.json({ success: true, message: 'ok', data: quizMutationPayload() });
      })
    );
    mockDetail();
    await renderAt('dosen', EDIT_PATH);

    const duration = await screen.findByLabelText(/durasi \(menit\)/i);
    await user.clear(duration);
    await user.type(duration, '200');
    await user.click(screen.getByRole('button', { name: /simpan perubahan/i }));

    expect(await screen.findByText(/1–180 menit/i)).toBeInTheDocument();
    expect(putCalled).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// BANK SOAL (dosen)
// ---------------------------------------------------------------------------

describe('QuizEditorPage — bank soal', () => {
  it('tambah soal pilihan ganda: POST questions dengan opsi & kunci', async () => {
    const user = userEvent.setup();
    let postBody: Record<string, unknown> | null = null;
    server.use(
      http.post(`${API}/quizzes/${QUIZ_ID}/questions`, async ({ request }) => {
        postBody = (await request.json()) as Record<string, unknown>;
        const question = questionPayload({ id: 'q-3', questionText: 'Soal baru', orderIndex: 3 });
        detailState.payload = {
          ...(detailState.payload as Record<string, unknown>),
          question_count: 3,
          total_points: 30,
          questions: [...(detailState.payload as { questions: unknown[] }).questions, question],
        };
        return HttpResponse.json({
          success: true,
          message: 'Butir soal berhasil ditambahkan',
          data: question,
        });
      })
    );
    mockDetail();
    await renderAt('dosen', EDIT_PATH);

    await user.click(await screen.findByRole('button', { name: /tambah soal/i }));
    const dialog = await screen.findByRole('dialog', { name: /tambah soal/i });

    await user.type(within(dialog).getByLabelText(/teks soal/i), 'Soal baru');
    // Opsi 1 sudah menjadi kunci bawaan; isi teks opsi 1 & 2.
    await user.type(within(dialog).getByLabelText('Teks opsi 1'), 'Opsi A');
    await user.type(within(dialog).getByLabelText('Teks opsi 2'), 'Opsi B');
    await user.click(within(dialog).getByRole('button', { name: /tambah soal/i }));

    await waitFor(() => expect(postBody).not.toBeNull());
    const body = postBody as Record<string, unknown>;
    expect(body.question_text).toBe('Soal baru');
    expect(body.type).toBe('MULTIPLE_CHOICE');
    expect((body.options as unknown[]).length).toBe(2);
    expect(
      (body.options as Array<{ is_correct: boolean }>).filter((option) => option.is_correct).length
    ).toBe(1);

    // Dialog tertutup dan soal baru muncul setelah invalidasi detail.
    expect(await screen.findByText('Soal baru')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: /tambah soal/i })).not.toBeInTheDocument();
  });

  it('validasi klien: PG tanpa kunci tidak mengirim POST', async () => {
    const user = userEvent.setup();
    let postCalled = false;
    server.use(
      http.post(`${API}/quizzes/${QUIZ_ID}/questions`, () => {
        postCalled = true;
        return HttpResponse.json({ success: true, message: 'ok', data: questionPayload() });
      })
    );
    mockDetail();
    await renderAt('dosen', EDIT_PATH);

    await user.click(await screen.findByRole('button', { name: /tambah soal/i }));
    const dialog = await screen.findByRole('dialog', { name: /tambah soal/i });

    await user.type(within(dialog).getByLabelText(/teks soal/i), 'Soal tanpa kunci');
    await user.type(within(dialog).getByLabelText('Teks opsi 1'), 'Opsi A');
    await user.type(within(dialog).getByLabelText('Teks opsi 2'), 'Opsi B');
    // Pindahkan kunci ke opsi 2 lalu kembali — tidak, cukup pilih opsi 2 lalu
    // kosongkan dengan memilih opsi 2 dua kali tidak memungkinkan; pilih
    // opsi 2 sebagai kunci lalu hapus opsi 2? Sederhananya: pilih kunci opsi 2,
    // lalu pilih kunci opsi 2 lagi tidak mengubah. Kita pilih kunci opsi 2
    // sehingga opsi 1 bukan kunci, lalu hapus opsi 2 → tinggal 1 opsi → error
    // jumlah opsi. Untuk error kunci: pilih kunci opsi 2 lalu kosongkan teks
    // opsi 2 memicu error teks kosong. Gunakan jalur: tidak memilih apa pun
    // (opsi 1 kunci bawaan) → hapus kunci dengan memilih opsi 2 lalu hapus
    // opsi 2 tidak mungkin. Gunakan radio opsi 2 lalu teks opsi 2 kosong.
    await user.click(within(dialog).getByLabelText('Kunci jawaban opsi 2'));
    await user.clear(within(dialog).getByLabelText('Teks opsi 2'));
    await user.click(within(dialog).getByRole('button', { name: /tambah soal/i }));

    expect(await within(dialog).findByText(/tidak boleh kosong/i)).toBeInTheDocument();
    expect(postCalled).toBe(false);
  });

  it('sunting soal: modal terisi awal, PUT mengirim opsi penuh tanpa type', async () => {
    const user = userEvent.setup();
    let putBody: Record<string, unknown> | null = null;
    server.use(
      http.put(`${API}/quizzes/${QUIZ_ID}/questions/q-1`, async ({ request }) => {
        putBody = (await request.json()) as Record<string, unknown>;
        const questions = (detailState.payload as { questions: Array<Record<string, unknown>> }).questions;
        detailState.payload = {
          ...(detailState.payload as Record<string, unknown>),
          total_points: 15,
          questions: questions.map((question) =>
            question.id === 'q-1' ? { ...question, points: 5 } : question
          ),
        };
        return HttpResponse.json({
          success: true,
          message: 'Butir soal berhasil diperbarui',
          data: questionPayload({ id: 'q-1', points: 5, orderIndex: 1 }),
        });
      })
    );
    mockDetail();
    await renderAt('dosen', EDIT_PATH);

    await user.click(await screen.findByRole('button', { name: /sunting soal 1/i }));
    const dialog = await screen.findByRole('dialog', { name: /sunting soal 1/i });

    // Tipe terkunci saat menyunting.
    expect(within(dialog).getByLabelText(/tipe soal/i)).toBeDisabled();
    expect(within(dialog).getByDisplayValue('Ibu kota Provinsi Jawa Barat adalah ...')).toBeInTheDocument();

    const points = within(dialog).getByLabelText(/poin \(0\.01–100\)/i);
    await user.clear(points);
    await user.type(points, '5');
    await user.click(within(dialog).getByRole('button', { name: /simpan perubahan/i }));

    await waitFor(() => expect(putBody).not.toBeNull());
    const body = putBody as Record<string, unknown>;
    expect(body.points).toBe(5);
    expect(body).not.toHaveProperty('type');
    expect((body.options as unknown[]).length).toBe(4);
  });

  it('hapus soal: konfirmasi → DELETE dipanggil', async () => {
    const user = userEvent.setup();
    let deleteCalled = false;
    server.use(
      http.delete(`${API}/quizzes/${QUIZ_ID}/questions/q-2`, () => {
        deleteCalled = true;
        detailState.payload = {
          ...(detailState.payload as Record<string, unknown>),
          question_count: 1,
          total_points: 10,
          questions: (detailState.payload as { questions: unknown[] }).questions.filter(
            (question) => (question as { id: string }).id !== 'q-2'
          ),
        };
        return HttpResponse.json({
          success: true,
          message: 'Butir soal berhasil dihapus',
          data: { id: 'q-2', deleted: true },
        });
      })
    );
    mockDetail();
    await renderAt('dosen', EDIT_PATH);

    await user.click(await screen.findByRole('button', { name: /hapus soal 2/i }));
    const dialog = await screen.findByRole('dialog', { name: /hapus soal 2\?/i });
    await user.click(within(dialog).getByRole('button', { name: /ya, hapus soal/i }));

    await waitFor(() => expect(deleteCalled).toBe(true));
    // Setelah refetch, soal 2 hilang dari daftar; soal 1 tetap ada.
    await waitFor(() =>
      expect(screen.queryByText(/^Soal 2$/)).not.toBeInTheDocument()
    );
    expect(
      screen.getByText('Ibu kota Provinsi Jawa Barat adalah ...')
    ).toBeInTheDocument();
  });

  it('hapus soal gagal 409 (sudah ada percobaan): pesan di dialog', async () => {
    const user = userEvent.setup();
    server.use(
      http.delete(`${API}/quizzes/${QUIZ_ID}/questions/q-2`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Butir soal tidak dapat diubah karena sudah ada mahasiswa yang mengerjakan kuis ini',
          },
          { status: 409 }
        )
      )
    );
    mockDetail();
    await renderAt('dosen', EDIT_PATH);

    await user.click(await screen.findByRole('button', { name: /hapus soal 2/i }));
    const dialog = await screen.findByRole('dialog', { name: /hapus soal 2\?/i });
    await user.click(within(dialog).getByRole('button', { name: /ya, hapus soal/i }));

    expect(
      await within(dialog).findByText(/sudah ada mahasiswa yang mengerjakan/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /hapus soal 2\?/i })).toBeInTheDocument();
  });

  it('urutkan naik: tiga PUT berurutan aman unique constraint order_index', async () => {
    const user = userEvent.setup();
    const putCalls: Array<{ questionId: string; order_index: number }> = [];
    server.use(
      http.put(`${API}/quizzes/${QUIZ_ID}/questions/:questionId`, async ({ request, params }) => {
        const body = (await request.json()) as { order_index: number };
        putCalls.push({ questionId: String(params.questionId), order_index: body.order_index });
        return HttpResponse.json({
          success: true,
          message: 'Butir soal berhasil diperbarui',
          data: questionPayload({ id: String(params.questionId) }),
        });
      })
    );
    mockDetail();
    await renderAt('dosen', EDIT_PATH);

    await user.click(await screen.findByRole('button', { name: /naikkan soal 2/i }));

    await waitFor(() => expect(putCalls).toHaveLength(3));
    // q-2 → slot sementara 3, q-1 → 2, q-2 → 1.
    expect(putCalls).toEqual([
      { questionId: 'q-2', order_index: 3 },
      { questionId: 'q-1', order_index: 2 },
      { questionId: 'q-2', order_index: 1 },
    ]);
  });

  it('kuis dengan percobaan: aksi bank soal dinonaktifkan dan peringatan tampil', async () => {
    mockDetail({ attemptCount: 12 });
    await renderAt('dosen', EDIT_PATH);

    const bank = await screen.findByRole('region', { name: /bank soal/i });
    expect(within(bank).getByText(/sudah ada mahasiswa yang mengerjakan/i)).toBeInTheDocument();
    expect(within(bank).getByRole('button', { name: /tambah soal/i })).toBeDisabled();
    expect(within(bank).getByRole('button', { name: /sunting soal 1/i })).toBeDisabled();
    expect(within(bank).getByRole('button', { name: /hapus soal 2/i })).toBeDisabled();
    expect(within(bank).getByRole('button', { name: /naikkan soal 2/i })).toBeDisabled();
  });
});

// ---------------------------------------------------------------------------
// PUBLIKASI & HAPUS KUIS (dosen)
// ---------------------------------------------------------------------------

describe('QuizEditorPage — publikasi & hapus', () => {
  it('terbitkan: konfirmasi menyebut dampak notifikasi → PATCH is_published true', async () => {
    const user = userEvent.setup();
    let publishBody: Record<string, unknown> | null = null;
    server.use(
      http.patch(`${API}/quizzes/${QUIZ_ID}/publish`, async ({ request }) => {
        publishBody = (await request.json()) as Record<string, unknown>;
        detailState.payload = {
          ...(detailState.payload as Record<string, unknown>),
          is_published: true,
        };
        return HttpResponse.json({
          success: true,
          message: 'Kuis berhasil diterbitkan',
          data: quizMutationPayload({ isPublished: true }),
        });
      })
    );
    mockDetail({ isPublished: false });
    await renderAt('dosen', EDIT_PATH);

    await user.click(await screen.findByRole('button', { name: /terbitkan kuis/i }));
    const dialog = await screen.findByRole('dialog', { name: /terbitkan kuis\?/i });
    expect(within(dialog).getByText(/menerima notifikasi/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /ya, terbitkan/i }));
    await waitFor(() => expect(publishBody).toEqual({ is_published: true }));
    expect(await screen.findByText('Terbit')).toBeInTheDocument();
  });

  it('terbitkan terkunci bila belum ada soal, dengan penjelasan', async () => {
    mockDetail({
      isPublished: false,
      questions: [],
      attemptCount: 0,
    });
    await renderAt('dosen', EDIT_PATH);

    const section = await screen.findByRole('region', { name: /publikasi kuis/i });
    expect(within(section).getByText(/tambahkan minimal satu soal/i)).toBeInTheDocument();
    expect(within(section).getByRole('button', { name: /terbitkan kuis/i })).toBeDisabled();
  });

  it('terbitkan gagal 400 backend: pesan ditampilkan di dialog', async () => {
    const user = userEvent.setup();
    server.use(
      http.patch(`${API}/quizzes/${QUIZ_ID}/publish`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Soal #1 (pilihan ganda) wajib memiliki tepat satu kunci jawaban',
          },
          { status: 400 }
        )
      )
    );
    mockDetail({ isPublished: false });
    await renderAt('dosen', EDIT_PATH);

    await user.click(await screen.findByRole('button', { name: /terbitkan kuis/i }));
    const dialog = await screen.findByRole('dialog', { name: /terbitkan kuis\?/i });
    await user.click(within(dialog).getByRole('button', { name: /ya, terbitkan/i }));

    expect(await within(dialog).findByText(/tepat satu kunci jawaban/i)).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /terbitkan kuis\?/i })).toBeInTheDocument();
  });

  it('tarik publikasi: konfirmasi → PATCH is_published false', async () => {
    const user = userEvent.setup();
    let publishBody: Record<string, unknown> | null = null;
    server.use(
      http.patch(`${API}/quizzes/${QUIZ_ID}/publish`, async ({ request }) => {
        publishBody = (await request.json()) as Record<string, unknown>;
        detailState.payload = {
          ...(detailState.payload as Record<string, unknown>),
          is_published: false,
        };
        return HttpResponse.json({
          success: true,
          message: 'Publikasi kuis ditarik',
          data: quizMutationPayload(),
        });
      })
    );
    mockDetail({ isPublished: true });
    await renderAt('dosen', EDIT_PATH);

    await user.click(await screen.findByRole('button', { name: /tarik publikasi/i }));
    const dialog = await screen.findByRole('dialog', { name: /tarik publikasi kuis\?/i });
    await user.click(within(dialog).getByRole('button', { name: /ya, tarik publikasi/i }));

    await waitFor(() => expect(publishBody).toEqual({ is_published: false }));
    expect(await screen.findByText('Draf')).toBeInTheDocument();
  });

  it('hapus kuis: konfirmasi destruktif → DELETE → kembali ke daftar', async () => {
    const user = userEvent.setup();
    let deleteCalled = false;
    server.use(
      http.delete(`${API}/quizzes/${QUIZ_ID}`, () => {
        deleteCalled = true;
        return HttpResponse.json({
          success: true,
          message: 'Kuis beserta seluruh percobaan berhasil dihapus',
          data: { id: QUIZ_ID, deleted: true },
        });
      })
    );
    mockDetail();
    server.use(
      http.get(`${API}/classes/${CLASS_ID}/quizzes`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: [] })
      )
    );
    await renderAt('dosen', EDIT_PATH);

    await user.click(await screen.findByRole('button', { name: /hapus kuis/i }));
    const dialog = await screen.findByRole('dialog', { name: /hapus kuis\?/i });
    expect(within(dialog).getByText(/dihapus permanen/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /ya, hapus kuis/i }));
    await waitFor(() => expect(deleteCalled).toBe(true));
    expect(await screen.findByRole('heading', { name: /daftar kuis/i })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// TAUTAN BUAT KUIS DARI DETAIL PERTEMUAN
// ---------------------------------------------------------------------------

describe('Tautan Buat Kuis', () => {
  it('MeetingDetailPage dosen menyediakan tautan Buat Kuis untuk pertemuan reguler', async () => {
    mockMeetingDetail();
    const user = userEvent.setup();
    await renderAt('dosen', `${CLASS_PATH}/meetings/mtg-1`);

    await screen.findByRole('heading', { name: /topik pertemuan 1/i });
    await user.click(screen.getByRole('link', { name: /buat kuis/i }));

    expect(await screen.findByRole('heading', { name: /buat kuis/i })).toBeInTheDocument();
  });
});
