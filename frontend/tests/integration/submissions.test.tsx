/**
 * tests/integration/submissions.test.tsx
 *
 * FASE 3 MVP 3 — Pengumpulan Tugas (Mahasiswa) (Vitest + RTL + MSW).
 *
 * Mencakup (Bab 6 Fase 3 IMPLEMENTATION_PLAN_MVP3_FRONTEND):
 * - SubmissionUploadCard: dropzone, nama & ukuran berkas, validasi klien
 *   (whitelist ekstensi + ukuran dari kebijakan unggahan), progress.
 * - Aturan: satu submission; unggah ulang → konfirmasi timpa;
 *   `allow_late=false` + deadline lewat → unggah dinonaktifkan.
 * - Setelah unggah: `submitted_at`, status tepat waktu/terlambat, unduh
 *   berkas sendiri (blob terautentikasi).
 * - Error 400/403/409/413 dipetakan menjadi pesan yang dapat ditindaklanjuti.
 * - Skor + feedback tampil setelah dosen menilai; refetch saat fokus jendela.
 *
 * Catatan: MSW HANYA untuk test; kode produksi tidak memakai mock/fixture.
 */

import { describe, expect, it, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { AppProviders, queryClient } from '@/providers/AppProviders';
import { AppRoutes } from '@/routes';
import { useAuthStore } from '@/stores/authStore';
import type { Role } from '@/types/auth';
import { server } from '../mocks/server';
import { CLASS_ID } from '../mocks/classFixtures';
import {
  mahasiswaAssignmentDetail,
} from '../mocks/assignmentFixtures';

const API = '/api';
const CLASS_PATH = `/classes/${CLASS_ID}`;
const LIST_PATH = `${CLASS_PATH}/assignments`;

// ---------------------------------------------------------------------------
// Helpers (pola yang sama dengan assignments.test.tsx)
// ---------------------------------------------------------------------------

const profileMahasiswa = {
  id: 'u-1', username: 'dimas.arya', email: 'dimas.arya@kampus.ac.id', status: 'ACTIVE', role: 'mahasiswa',
  profile: { full_name: 'Dimas Arya Pratama', phone: null, bio: null, avatar_file: null },
  mahasiswa: { nim: '22670014', prodi: 'Teknik Informatika', angkatan: 2022 }, dosen: null,
};

function seedSession() {
  window.sessionStorage.setItem('elearning.refresh_token', 'mock-refresh-token');
  useAuthStore.setState({
    user: {
      id: 'u-1', username: 'dimas.arya', email: 'dimas.arya@kampus.ac.id',
      role: 'mahasiswa', name: 'Dimas Arya Pratama',
    },
    accessToken: 'token',
    token: 'token',
    status: 'authenticated',
    isAuthenticated: true,
  });
}

function renderAt(path: string) {
  seedSession();
  server.use(
    http.get(`${API}/profile`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: profileMahasiswa })
    ),
    // GET /admin/config admin-only → 403 untuk mahasiswa; hook fallback default aman.
    http.get(`${API}/admin/config`, () =>
      HttpResponse.json({ success: false, message: 'Hanya Admin' }, { status: 403 })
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

const DAY = 24 * 60 * 60 * 1000;
function iso(offsetMs: number): string {
  return new Date(Date.now() + offsetMs).toISOString();
}

interface DetailOverrides {
  dueOffsetMs?: number;
  allowLate?: boolean;
  mySubmission?: Record<string, unknown> | null;
}

/** Detail tugas terbuka (published) dengan parameter uji. */
function mockDetail(id: string, overrides: DetailOverrides = {}) {
  const base = mahasiswaAssignmentDetail({ id }) as Record<string, unknown>;
  const payload = {
    ...base,
    due_date: iso(overrides.dueOffsetMs ?? 3 * DAY),
    allow_late: overrides.allowLate ?? true,
    my_submission:
      overrides.mySubmission === undefined
        ? null
        : overrides.mySubmission,
  };
  server.use(
    http.get(`${API}/assignments/:id`, ({ params }) => {
      if (String(params.id) !== id) {
        return HttpResponse.json({ success: false, message: 'Tugas tidak ditemukan' }, { status: 404 });
      }
      return HttpResponse.json({ success: true, message: 'ok', data: payload });
    })
  );
  return payload;
}

function mockMySubmission(assignmentId: string, submission: Record<string, unknown> | null) {
  server.use(
    http.get(`${API}/assignments/${assignmentId}/submission`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: submission })
    )
  );
}

function mockPostSubmission(
  assignmentId: string,
  respond: () => Response,
  capture?: (body: string, contentType: string) => void
) {
  server.use(
    http.post(`${API}/assignments/${assignmentId}/submissions`, async ({ request }) => {
      const body = await request.text();
      capture?.(body, request.headers.get('content-type') ?? '');
      return respond();
    })
  );
}

function submissionFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: 'sub-9',
    assignment_id: 'asg-6',
    student_id: 'u-1',
    status: 'SUBMITTED',
    submitted_at: iso(-5 * 60 * 1000),
    is_late: false,
    score: null,
    feedback: null,
    graded_at: null,
    ...overrides,
  };
}

function pdfFile(name = 'jawaban-tugas.pdf', size = 1024): File {
  const file = new File(['%PDF-1.4 test'], name, { type: 'application/pdf' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

async function pilihBerkas(user: ReturnType<typeof userEvent.setup>, file: File) {
  const input = await screen.findByLabelText('Pilih berkas jawaban');
  await user.upload(input, file);
}

beforeEach(() => {
  queryClient.clear();
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------------------
// UNGGAH PERTAMA
// ---------------------------------------------------------------------------

describe('SubmissionUploadCard — unggah pertama', () => {
  it('unggah sukses: POST multipart terkirim, submitted_at + status tampil', async () => {
    const user = userEvent.setup();
    mockDetail('asg-6', { dueOffsetMs: 3 * DAY, allowLate: true, mySubmission: null });
    let postBody = '';
    let postContentType = '';
    let submitted = false;
    mockPostSubmission('asg-6', () =>
      HttpResponse.json(
        { success: true, message: 'Jawaban dikumpulkan', data: submissionFixture() },
        { status: 201 }
      ),
      (body, contentType) => {
        postBody = body;
        postContentType = contentType;
        submitted = true;
      }
    );
    // Setelah unggah, refetch my-submission mengembalikan submission baru.
    server.use(
      http.get(`${API}/assignments/asg-6/submission`, () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: submitted ? submissionFixture() : null,
        })
      )
    );

    renderAt(`${LIST_PATH}/asg-6`);
    const panel = await screen.findByRole('region', { name: /pengumpulan saya/i });
    expect(
      await within(panel).findByText(/anda belum mengumpulkan jawaban/i)
    ).toBeInTheDocument();

    await pilihBerkas(user, pdfFile('jawaban-tugas.pdf', 2048));
    expect(within(panel).getByText('jawaban-tugas.pdf')).toBeInTheDocument();

    await user.click(within(panel).getByRole('button', { name: /unggah jawaban/i }));
    await waitFor(() => expect(postContentType).toContain('multipart/form-data; boundary='));
    expect(postBody).toContain('filename="jawaban-tugas.pdf"');

    // Setelah sukses: status + waktu kumpul dari refetch, bukan lagi "belum".
    expect(await within(panel).findByText(/jawaban berhasil dikumpulkan/i)).toBeInTheDocument();
    await waitFor(() =>
      expect(within(panel).getByText(/dikumpulkan:/i)).toBeInTheDocument()
    );
    expect(within(panel).getByText('Terkumpul')).toBeInTheDocument();
    expect(within(panel).getByText(/tepat waktu/i)).toBeInTheDocument();
  });

  it('validasi klien menolak ekstensi di luar whitelist sebelum POST', async () => {
    const user = userEvent.setup();
    mockDetail('asg-6', { dueOffsetMs: 3 * DAY, allowLate: true, mySubmission: null });
    mockMySubmission('asg-6', null);
    let postCalled = false;
    mockPostSubmission('asg-6', () => HttpResponse.json({ success: true, data: null }), () => {
      postCalled = true;
    });

    renderAt(`${LIST_PATH}/asg-6`);
    const panel = await screen.findByRole('region', { name: /pengumpulan saya/i });
    await pilihBerkas(user, pdfFile('virus.exe'));

    expect(await within(panel).findByText(/format berkas tidak didukung/i)).toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: /unggah jawaban/i })).not.toBeInTheDocument();
    expect(postCalled).toBe(false);
  });

  it('validasi klien menolak ukuran melebihi batas kebijakan', async () => {
    const user = userEvent.setup();
    mockDetail('asg-6', { dueOffsetMs: 3 * DAY, allowLate: true, mySubmission: null });
    mockMySubmission('asg-6', null);

    renderAt(`${LIST_PATH}/asg-6`);
    const panel = await screen.findByRole('region', { name: /pengumpulan saya/i });
    await pilihBerkas(user, pdfFile('besar.pdf', 11 * 1024 * 1024));

    expect(await within(panel).findByText(/melebihi batas maksimal/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// UNGGAH ULANG (TIMPA)
// ---------------------------------------------------------------------------

describe('SubmissionUploadCard — unggah ulang', () => {
  it('submission sudah ada: konfirmasi timpa tampil sebelum POST', async () => {
    const user = userEvent.setup();
    const existing = submissionFixture({ id: 'sub-1', assignment_id: 'asg-1' });
    mockDetail('asg-1', { dueOffsetMs: 3 * DAY, allowLate: true, mySubmission: existing });
    mockMySubmission('asg-1', existing);
    let postCalled = false;
    mockPostSubmission('asg-1', () =>
      HttpResponse.json({ success: true, message: 'ok', data: submissionFixture({ id: 'sub-1b' }) }),
      () => {
        postCalled = true;
      }
    );

    renderAt(`${LIST_PATH}/asg-1`);
    const panel = await screen.findByRole('region', { name: /pengumpulan saya/i });
    expect(await within(panel).findByText(/dikumpulkan:/i)).toBeInTheDocument();

    await pilihBerkas(user, pdfFile('revisi.pdf'));
    await user.click(within(panel).getByRole('button', { name: /unggah jawaban/i }));

    // Konfirmasi timpa (G3-04) — POST belum terpanggil.
    const dialog = await screen.findByRole('dialog', { name: /timpa jawaban/i });
    expect(within(dialog).getByText(/menimpa/i)).toBeInTheDocument();
    expect(postCalled).toBe(false);

    await user.click(within(dialog).getByRole('button', { name: /ya, timpa jawaban/i }));
    await waitFor(() => expect(postCalled).toBe(true));
  });

  it('submission sudah dinilai: unggah dinonaktifkan dengan penjelasan', async () => {
    const graded = submissionFixture({
      id: 'sub-4',
      assignment_id: 'asg-4',
      status: 'GRADED',
      score: 87.5,
      feedback: 'Kerapian kode perlu ditingkatkan.',
      graded_at: iso(-1 * DAY),
    });
    mockDetail('asg-4', { dueOffsetMs: 7 * DAY, allowLate: false, mySubmission: graded });
    mockMySubmission('asg-4', graded);

    renderAt(`${LIST_PATH}/asg-4`);
    const panel = await screen.findByRole('region', { name: /pengumpulan saya/i });
    expect(await within(panel).findByText('Dinilai')).toBeInTheDocument();
    expect(within(panel).getByText('Skor: 87,5')).toBeInTheDocument();
    expect(within(panel).getByText(/kerapian kode perlu ditingkatkan/i)).toBeInTheDocument();

    // Panel terkunci: tidak ada dropzone / input berkas.
    expect(within(panel).getByText('Sudah dinilai')).toBeInTheDocument();
    expect(
      within(panel).getByText(/tidak dapat diganti lagi/i)
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Pilih berkas jawaban')).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// DEADLINE & KETERLAMBATAN
// ---------------------------------------------------------------------------

describe('SubmissionUploadCard — deadline & keterlambatan', () => {
  it('allow_late=false + deadline lewat: tombol unggah nonaktif dengan penjelasan', async () => {
    mockDetail('asg-6', { dueOffsetMs: -1 * DAY, allowLate: false, mySubmission: null });
    mockMySubmission('asg-6', null);

    renderAt(`${LIST_PATH}/asg-6`);
    const panel = await screen.findByRole('region', { name: /pengumpulan saya/i });
    expect(await within(panel).findByText(/pengumpulan ditutup/i)).toBeInTheDocument();
    expect(
      within(panel).getByText(/pengumpulan terlambat tidak diizinkan/i)
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Pilih berkas jawaban')).not.toBeInTheDocument();
  });

  it('allow_late=true + deadline lewat: unggah tetap terbuka (akan tercatat terlambat)', async () => {
    mockDetail('asg-6', { dueOffsetMs: -1 * DAY, allowLate: true, mySubmission: null });
    mockMySubmission('asg-6', null);
    mockPostSubmission('asg-6', () =>
      HttpResponse.json({
        success: true,
        message: 'ok',
        data: submissionFixture({ status: 'LATE', is_late: true }),
      })
    );

    renderAt(`${LIST_PATH}/asg-6`);
    const panel = await screen.findByRole('region', { name: /pengumpulan saya/i });
    expect(await within(panel).findByText(/belum mengumpulkan jawaban/i)).toBeInTheDocument();
    // Aturan keterlambatan tampil, dropzone aktif.
    expect(within(panel).getByText(/ditandai terlambat/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Pilih berkas jawaban')).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// ERROR SERVER 400 / 403 / 409 / 413
// ---------------------------------------------------------------------------

describe('SubmissionUploadCard — penanganan error server', () => {
  async function renderDanAjukan(status: number, message: string) {
    const user = userEvent.setup();
    mockDetail('asg-6', { dueOffsetMs: 3 * DAY, allowLate: true, mySubmission: null });
    mockMySubmission('asg-6', null);
    mockPostSubmission('asg-6', () =>
      HttpResponse.json({ success: false, message }, { status })
    );
    renderAt(`${LIST_PATH}/asg-6`);
    const panel = await screen.findByRole('region', { name: /pengumpulan saya/i });
    const input = await within(panel).findByLabelText('Pilih berkas jawaban');
    await user.upload(input, pdfFile());
    await user.click(within(panel).getByRole('button', { name: /unggah jawaban/i }));
    return panel;
  }

  it('400: format berkas ditolak dengan pesan jelas', async () => {
    const panel = await renderDanAjukan(400, 'Ekstensi berkas tidak diizinkan');
    expect(await within(panel).findByText(/berkas ditolak server/i)).toBeInTheDocument();
    expect(await within(panel).findByText(/ekstensi berkas tidak diizinkan/i)).toBeInTheDocument();
  });

  it('403: bukan peserta kelas ditangani dengan pesan server', async () => {
    const panel = await renderDanAjukan(403, 'Anda tidak terdaftar pada kelas ini');
    expect(
      await within(panel).findByText(/anda tidak terdaftar pada kelas ini/i)
    ).toBeInTheDocument();
  });

  it('409: submission sudah dinilai tidak dapat diganti', async () => {
    const panel = await renderDanAjukan(409, 'Submission sudah dinilai dan tidak dapat diubah');
    expect(
      await within(panel).findByText(/submission sudah dinilai dan tidak dapat diubah/i)
    ).toBeInTheDocument();
  });

  it('413: ukuran berkas melebihi batas server', async () => {
    const panel = await renderDanAjukan(413, 'Ukuran berkas melebihi 10MB');
    expect(await within(panel).findByText(/berkas terlalu besar/i)).toBeInTheDocument();
    expect(await within(panel).findByText(/melebihi 10mb/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// UNDUH BERKAS SENDIRI & REFETCH SAAT FOKUS
// ---------------------------------------------------------------------------

describe('SubmissionUploadCard — unduh & pembaruan skor', () => {
  it('unduh berkas jawaban sendiri memanggil endpoint blob terautentikasi', async () => {
    const user = userEvent.setup();
    const existing = submissionFixture({ id: 'sub-1', assignment_id: 'asg-1' });
    mockDetail('asg-1', { dueOffsetMs: 3 * DAY, allowLate: true, mySubmission: existing });
    mockMySubmission('asg-1', existing);

    const originalCreate = URL.createObjectURL as ((obj: Blob) => string) | undefined;
    const originalRevoke = URL.revokeObjectURL as ((url: string) => void) | undefined;
    URL.createObjectURL = vi.fn(() => 'blob:mock');
    URL.revokeObjectURL = vi.fn();
    let downloadCalled = false;
    server.use(
      http.get(`${API}/submissions/sub-1/download`, () => {
        downloadCalled = true;
        return new HttpResponse(new ArrayBuffer(8), {
          headers: { 'Content-Disposition': 'attachment; filename="jawaban-tugas.pdf"' },
        });
      })
    );
    try {
      renderAt(`${LIST_PATH}/asg-1`);
      const panel = await screen.findByRole('region', { name: /pengumpulan saya/i });
      await user.click(await within(panel).findByRole('button', { name: /unduh jawaban saya/i }));
      await waitFor(() => expect(downloadCalled).toBe(true));
    } finally {
      URL.createObjectURL = originalCreate as unknown as typeof URL.createObjectURL;
      URL.revokeObjectURL = originalRevoke as unknown as typeof URL.revokeObjectURL;
    }
  });

  it('skor + feedback dosen tampil setelah refetch saat jendela difokuskan', async () => {
    const pending = submissionFixture({ id: 'sub-1', assignment_id: 'asg-1' });
    mockDetail('asg-1', { dueOffsetMs: 3 * DAY, allowLate: true, mySubmission: pending });
    let current = pending;
    mockMySubmission('asg-1', pending);
    server.use(
      http.get(`${API}/assignments/asg-1/submission`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: current })
      )
    );

    renderAt(`${LIST_PATH}/asg-1`);
    const panel = await screen.findByRole('region', { name: /pengumpulan saya/i });
    await waitFor(() => expect(within(panel).getByText(/dikumpulkan:/i)).toBeInTheDocument());
    expect(within(panel).queryByText(/skor:/i)).not.toBeInTheDocument();

    // Dosen menilai di belakang layar; mahasiswa kembali ke tab → focus refetch.
    // TanStack FocusManager lauscht in dieser Version auf window 'visibilitychange'.
    current = submissionFixture({
      id: 'sub-1',
      assignment_id: 'asg-1',
      status: 'GRADED',
      score: 91.25,
      feedback: 'Analisis use case sudah lengkap.',
      graded_at: iso(-60 * 1000),
    });
    window.dispatchEvent(new Event('visibilitychange'));

    expect(await within(panel).findByText('Skor: 91,25', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(within(panel).getByText('Dinilai')).toBeInTheDocument();
    expect(within(panel).getByText(/analisis use case sudah lengkap/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// KONTEKS DETAIL: BERKAS SOAL TETAP ADA DI SAMPING PANEL UNGGAH
// ---------------------------------------------------------------------------

describe('AssignmentDetailPage — konteks mahasiswa dengan panel unggah', () => {
  it('berkas soal dan panel pengumpulan dirender bersama', async () => {
    mockDetail('asg-1', { dueOffsetMs: 3 * DAY, allowLate: true, mySubmission: null });
    mockMySubmission('asg-1', null);

    renderAt(`${LIST_PATH}/asg-1`);
    expect(await screen.findByText('soal-tugas-1.pdf')).toBeInTheDocument();
    const panel = screen.getByRole('region', { name: /pengumpulan saya/i });
    expect(await within(panel).findByText(/satu jawaban per tugas/i)).toBeInTheDocument();
  });
});
