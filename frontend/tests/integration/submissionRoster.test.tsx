/**
 * tests/integration/submissionRoster.test.tsx
 *
 * FASE 4 MVP 3 — Pemeriksaan & Penilaian (Dosen/Admin) (Vitest + RTL + MSW).
 *
 * Mencakup (Bab 6 Fase 4 IMPLEMENTATION_PLAN_MVP3_FRONTEND):
 * - SubmissionRosterPage: tabel roster (NIM, nama, waktu kumpul, status,
 *   skor, aksi), pencarian, filter status, pagination klien.
 * - Unduh berkas submission per baris (blob terautentikasi) + indikator
 *   "berkas tidak tersedia".
 * - GradeSubmissionDialog: skor 0–100 (2 desimal) + feedback ≤ 2000;
 *   validasi klien menolak input invalid tanpa PUT; error 400 server
 *   dipetakan dan tetap di dalam dialog.
 * - Simpan penilaian → baris + ringkasan diperbarui via invalidasi query.
 * - Navigasi antar submission (sebelumnya/berikutnya) tanpa kehilangan filter.
 * - Guard peran: mahasiswa → /403; roster 403 → error state.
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
  dosenAssignmentDetail,
  dosenAssignmentRows,
  dosenSubmissionRoster,
} from '../mocks/assignmentFixtures';
import type { SubmissionRosterEntry } from '@/types/tugas';

const API = '/api';
const CLASS_PATH = `/classes/${CLASS_ID}`;
const LIST_PATH = `${CLASS_PATH}/assignments`;
const ROSTER_PATH = `${LIST_PATH}/asg-1/submissions`;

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

function renderAt(role: Role, path: string) {
  seedSession(role);
  server.use(
    http.get(`${API}/profile`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: profileByRole[role] })
    ),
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

/** Roster mutable: handler PUT penilaian memutasi data agar refetch terlihat. */
let rosterData: ReturnType<typeof dosenSubmissionRoster>;

function mockDosenContext({ rosterStatus = 200 } = {}) {
  rosterData = dosenSubmissionRoster();
  server.use(
    http.get(`${API}/assignments/asg-1`, () =>
      HttpResponse.json({
        success: true,
        message: 'ok',
        data: dosenAssignmentDetail(),
      })
    ),
    http.get(`${API}/assignments/asg-1/submissions`, () => {
      if (rosterStatus !== 200) {
        return HttpResponse.json(
          { success: false, message: 'Hanya dosen pengampu atau Admin' },
          { status: rosterStatus }
        );
      }
      return HttpResponse.json({ success: true, message: 'ok', data: rosterData });
    }),
    // Invalidasi my-submission setelah penilaian (dosen tidak punya submission).
    http.get(`${API}/assignments/asg-1/submission`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: null })
    ),
    http.get(`${API}/classes/${CLASS_ID}/assignments`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: dosenAssignmentRows() })
    )
  );
}

function gradeTarget(
  index: number,
  overrides: Partial<SubmissionRosterEntry> = {}
): SubmissionRosterEntry {
  return { ...rosterData.roster[index], ...overrides };
}

function submissionPayload(entry: SubmissionRosterEntry) {
  return {
    id: String(entry.submission_id ?? 'sub-x'),
    assignment_id: 'asg-1',
    student_id: String(entry.student_id ?? 'stu-x'),
    status: 'GRADED',
    submitted_at: entry.submitted_at ?? new Date().toISOString(),
    is_late: Boolean(entry.is_late),
    score: 88.5,
    feedback: 'Perbaiki penamaan variabel.',
    graded_at: new Date().toISOString(),
  };
}

beforeEach(() => {
  queryClient.clear();
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------------------
// ROSTER: TABEL, FILTER, PENCARIAN, PAGINATION
// ---------------------------------------------------------------------------

describe('SubmissionRosterPage — roster penilaian', () => {
  it('merender tabel roster: NIM, nama, waktu kumpul, status, skor, dan ringkasan', async () => {
    mockDosenContext();
    renderAt('dosen', ROSTER_PATH);

    const table = await screen.findByRole('table', { name: /roster submission/i }, { timeout: 4000 });
    expect(screen.getByRole('heading', { name: /pemeriksaan tugas/i })).toBeInTheDocument();
    expect(within(table).getByText('22670001')).toBeInTheDocument();
    expect(within(table).getByText('Mahasiswa 1')).toBeInTheDocument();
    // Baris sudah dinilai menampilkan skor locale id-ID.
    expect(within(table).getByText('88,5')).toBeInTheDocument();
    expect(within(table).getAllByText('Dinilai').length).toBeGreaterThan(0);
    expect(within(table).getAllByText('Belum dikumpulkan').length).toBeGreaterThan(0);
    // Ringkasan jumlah dinilai/total (Bab 6 Fase 4).
    expect(screen.getByText(/terdinilai 2 dari 12 mahasiswa/i)).toBeInTheDocument();
  });

  it('tampilan mobile: data roster juga dirender sebagai kartu (responsif Fase 5)', async () => {
    mockDosenContext();
    renderAt('dosen', ROSTER_PATH);

    await screen.findByRole('table', { name: /roster submission/i }, { timeout: 4000 });

    // Kartu mobile dirender berdampingan dengan tabel (disembunyikan via CSS).
    const cards = screen.getByRole('list', { name: /roster submission \(tampilan mobile\)/i });
    expect(within(cards).getByText('Mahasiswa 1')).toBeInTheDocument();
    expect(within(cards).getByText('NIM 22670001')).toBeInTheDocument();
    // Aksi ramah sentuh tersedia pada kartu.
    expect(within(cards).getAllByRole('button', { name: /nilai/i }).length).toBeGreaterThan(0);
    expect(within(cards).getAllByRole('button', { name: /unduh/i }).length).toBeGreaterThan(0);
  });

  it('filter "Belum mengumpulkan" hanya menampilkan baris NOT_SUBMITTED', async () => {
    mockDosenContext();
    const user = userEvent.setup();
    renderAt('dosen', ROSTER_PATH);

    await screen.findByRole('table', { name: /roster submission/i });
    await user.selectOptions(screen.getByLabelText('Filter status'), 'not_submitted');

    const table = screen.getByRole('table', { name: /roster submission/i });
    expect(within(table).getByText('Mahasiswa 7')).toBeInTheDocument();
    expect(within(table).getByText('Mahasiswa 12')).toBeInTheDocument();
    expect(within(table).queryByText('Mahasiswa 1')).not.toBeInTheDocument();
  });

  it('pencarian NIM memfilter baris roster', async () => {
    mockDosenContext();
    const user = userEvent.setup();
    renderAt('dosen', ROSTER_PATH);

    await screen.findByRole('table', { name: /roster submission/i });
    await user.type(screen.getByLabelText('Cari mahasiswa'), '2267000');

    const table = screen.getByRole('table', { name: /roster submission/i });
    // 22670001..22670009 cocok; 22670010..22670012 tidak.
    expect(within(table).getByText('Mahasiswa 1')).toBeInTheDocument();
    expect(within(table).queryByText('Mahasiswa 10')).not.toBeInTheDocument();
  });

  it('pagination klien: 12 baris → 10 per halaman, halaman 2 memuat sisanya', async () => {
    mockDosenContext();
    const user = userEvent.setup();
    renderAt('dosen', ROSTER_PATH);

    let table = await screen.findByRole('table', { name: /roster submission/i });
    expect(within(table).getByText('Mahasiswa 1')).toBeInTheDocument();
    expect(within(table).queryByText('Mahasiswa 11')).not.toBeInTheDocument();
    expect(screen.getByText(/halaman 1 dari 2/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Halaman berikutnya' }));
    table = screen.getByRole('table', { name: /roster submission/i });
    expect(within(table).getByText('Mahasiswa 11')).toBeInTheDocument();
    expect(within(table).queryByText('Mahasiswa 1')).not.toBeInTheDocument();
  });

  it('roster kosong (tanpa mahasiswa) menampilkan empty state', async () => {
    mockDosenContext();
    rosterData = { ...rosterData, roster: [], total_students: 0, submitted: 0, late: 0, graded: 0, not_submitted: 0 };
    renderAt('dosen', ROSTER_PATH);

    expect(await screen.findByText(/belum ada mahasiswa terdaftar/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// UNDUH BERKAS SUBMISSION
// ---------------------------------------------------------------------------

describe('SubmissionRosterPage — unduh berkas submission', () => {
  it('unduh per baris memanggil endpoint blob terautentikasi', async () => {
    mockDosenContext();
    const user = userEvent.setup();

    const originalCreate = URL.createObjectURL as ((obj: Blob) => string) | undefined;
    const originalRevoke = URL.revokeObjectURL as ((url: string) => void) | undefined;
    URL.createObjectURL = vi.fn(() => 'blob:mock');
    URL.revokeObjectURL = vi.fn();
    let downloadCalled = false;
    server.use(
      http.get(`${API}/submissions/sub-r1/download`, () => {
        downloadCalled = true;
        return new HttpResponse(new ArrayBuffer(8), {
          headers: { 'Content-Disposition': 'attachment; filename="jawaban-m1.pdf"' },
        });
      })
    );

    try {
      renderAt('dosen', ROSTER_PATH);
      const table = await screen.findByRole('table', { name: /roster submission/i });
      await user.click(within(table).getAllByRole('button', { name: /unduh/i })[0]);
      await waitFor(() => expect(downloadCalled).toBe(true));
    } finally {
      URL.createObjectURL = originalCreate as unknown as typeof URL.createObjectURL;
      URL.revokeObjectURL = originalRevoke as unknown as typeof URL.revokeObjectURL;
    }
  });

  it('baris tanpa berkas menampilkan indikator "Berkas tidak tersedia"', async () => {
    mockDosenContext();
    renderAt('dosen', ROSTER_PATH);

    const table = await screen.findByRole('table', { name: /roster submission/i });
    expect(within(table).getAllByText('Berkas tidak tersedia').length).toBeGreaterThan(0);
  });

  it('403 saat unduh ditampilkan sebagai pesan yang dapat ditindaklanjuti', async () => {
    mockDosenContext();
    const user = userEvent.setup();
    server.use(
      http.get(`${API}/submissions/sub-r1/download`, () =>
        HttpResponse.json(
          { success: false, message: 'Anda bukan dosen pengampu kelas ini' },
          { status: 403 }
        )
      )
    );

    renderAt('dosen', ROSTER_PATH);
    const table = await screen.findByRole('table', { name: /roster submission/i });
    await user.click(within(table).getAllByRole('button', { name: /unduh/i })[0]);

    // Respons error blob tidak terurai sebagai JSON — judul alert tetap
    // ditampilkan agar dosen tahu unduhan gagal (konsisten unduh soal Fase 1).
    expect(await screen.findByText(/unduhan gagal/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// PENILAIAN: DIALOG, VALIDASI, MUTASI
// ---------------------------------------------------------------------------

describe('GradeSubmissionDialog — penilaian', () => {
  it('nilai valid: PUT terkirim dengan skor & feedback, baris + ringkasan diperbarui', async () => {
    mockDosenContext();
    const user = userEvent.setup();
    let putBody: Record<string, unknown> | null = null;
    server.use(
      http.put(`${API}/submissions/sub-r1/grade`, async ({ request }) => {
        putBody = (await request.json()) as Record<string, unknown>;
        rosterData.roster[0] = gradeTarget(0, {
          status: 'GRADED',
          score: 88.5,
          feedback: 'Perbaiki penamaan variabel.',
          graded_at: new Date().toISOString(),
        });
        rosterData = { ...rosterData, graded: rosterData.graded + 1 };
        return HttpResponse.json({
          success: true,
          message: 'Penilaian tersimpan',
          data: submissionPayload(rosterData.roster[0]),
        });
      })
    );

    renderAt('dosen', ROSTER_PATH);
    const table = await screen.findByRole('table', { name: /roster submission/i });
    await user.click(within(table).getAllByRole('button', { name: /nilai/i })[0]);

    const dialog = await screen.findByRole('dialog', { name: /nilai submission/i });
    expect(within(dialog).getByText(/mahasiswa 1/i)).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/skor \(0–100\)/i), '88.5');
    await user.type(within(dialog).getByLabelText(/feedback/i), 'Perbaiki penamaan variabel.');
    await user.click(within(dialog).getByRole('button', { name: /simpan nilai/i }));

    await waitFor(() => expect(putBody).toEqual({ score: 88.5, feedback: 'Perbaiki penamaan variabel.' }));
    // Dialog tertutup setelah sukses; roster di-refetch → baris & ringkasan baru.
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /nilai submission/i })).not.toBeInTheDocument()
    );
    const refreshed = await screen.findByRole('table', { name: /roster submission/i });
    expect(within(refreshed).getAllByText('Dinilai').length).toBe(3);
    expect(screen.getByText(/terdinilai 3 dari 12 mahasiswa/i)).toBeInTheDocument();
  });

  it('feedback kosong mengirim null eksplisit (semantik backend Bab 3.6)', async () => {
    mockDosenContext();
    const user = userEvent.setup();
    let putBody: Record<string, unknown> | null = null;
    server.use(
      http.put(`${API}/submissions/sub-r5/grade`, async ({ request }) => {
        putBody = (await request.json()) as Record<string, unknown>;
        rosterData.roster[4] = gradeTarget(4, { status: 'GRADED', score: 90 });
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: submissionPayload(rosterData.roster[4]),
        });
      })
    );

    renderAt('dosen', ROSTER_PATH);
    const table = await screen.findByRole('table', { name: /roster submission/i });
    await user.click(within(table).getAllByRole('button', { name: /nilai/i })[4]);

    const dialog = await screen.findByRole('dialog', { name: /nilai submission/i });
    // Prefill feedback lama lalu dikosongkan → null eksplisit.
    expect(within(dialog).getByLabelText(/feedback/i)).toHaveValue('Struktur kode sudah baik.');
    await user.clear(within(dialog).getByLabelText(/feedback/i));
    const scoreInput = within(dialog).getByLabelText(/skor \(0–100\)/i);
    await user.clear(scoreInput);
    await user.type(scoreInput, '90');
    await user.click(within(dialog).getByRole('button', { name: /simpan nilai/i }));

    await waitFor(() => expect(putBody).toEqual({ score: 90, feedback: null }));
  });

  it('validasi klien menolak skor di luar rentang & lebih dari 2 desimal tanpa PUT', async () => {
    mockDosenContext();
    const user = userEvent.setup();
    let putCalled = false;
    server.use(
      http.put(`${API}/submissions/sub-r1/grade`, () => {
        putCalled = true;
        return HttpResponse.json({ success: true, data: null });
      })
    );

    renderAt('dosen', ROSTER_PATH);
    const table = await screen.findByRole('table', { name: /roster submission/i });
    await user.click(within(table).getAllByRole('button', { name: /nilai/i })[0]);

    const dialog = await screen.findByRole('dialog', { name: /nilai submission/i });
    const scoreInput = within(dialog).getByLabelText(/skor \(0–100\)/i);

    await user.type(scoreInput, '150');
    await user.click(within(dialog).getByRole('button', { name: /simpan nilai/i }));
    expect(await within(dialog).findByText(/rentang 0–100/i)).toBeInTheDocument();
    expect(putCalled).toBe(false);

    await user.clear(scoreInput);
    await user.type(scoreInput, '87.512');
    await user.click(within(dialog).getByRole('button', { name: /simpan nilai/i }));
    expect(await within(dialog).findByText(/2 digit desimal/i)).toBeInTheDocument();
    expect(putCalled).toBe(false);
  });

  it('server 400: pesan pemetaan tampil di dalam dialog yang tetap terbuka', async () => {
    mockDosenContext();
    const user = userEvent.setup();
    server.use(
      http.put(`${API}/submissions/sub-r1/grade`, () =>
        HttpResponse.json(
          { success: false, message: 'Skor maksimal 2 digit desimal' },
          { status: 400 }
        )
      )
    );

    renderAt('dosen', ROSTER_PATH);
    const table = await screen.findByRole('table', { name: /roster submission/i });
    await user.click(within(table).getAllByRole('button', { name: /nilai/i })[0]);

    const dialog = await screen.findByRole('dialog', { name: /nilai submission/i });
    await user.type(within(dialog).getByLabelText(/skor \(0–100\)/i), '88.5');
    await user.click(within(dialog).getByRole('button', { name: /simpan nilai/i }));

    expect(await within(dialog).findByText(/penilaian ditolak server/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/skor maksimal 2 digit desimal/i)).toBeInTheDocument();
    // Dialog tetap terbuka agar dosen dapat memperbaiki input.
    expect(screen.getByRole('dialog', { name: /nilai submission/i })).toBeInTheDocument();
  });

  it('navigasi berikutnya di dalam dialog memindahkan submission tanpa kehilangan filter', async () => {
    mockDosenContext();
    const user = userEvent.setup();
    renderAt('dosen', ROSTER_PATH);

    await screen.findByRole('table', { name: /roster submission/i });
    await user.selectOptions(screen.getByLabelText('Filter status'), 'graded');

    const table = screen.getByRole('table', { name: /roster submission/i });
    await user.click(within(table).getAllByRole('button', { name: /nilai/i })[0]);

    const dialog = await screen.findByRole('dialog', { name: /nilai submission/i });
    expect(within(dialog).getByText(/mahasiswa 5/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/1 dari 2/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Submission berikutnya' }));
    expect(within(dialog).getByText(/mahasiswa 6/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/2 dari 2/i)).toBeInTheDocument();
    // Filter masih aktif: tabel hanya memuat baris GRADED.
    const refreshed = screen.getByRole('table', { name: /roster submission/i });
    expect(within(refreshed).queryByText('Mahasiswa 1')).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// GUARD PERAN & ERROR STATE
// ---------------------------------------------------------------------------

describe('SubmissionRosterPage — guard & error', () => {
  it('mahasiswa diarahkan ke /403 oleh guard peran', async () => {
    renderAt('mahasiswa', ROSTER_PATH);
    expect(await screen.findByRole('heading', { name: /403 — akses ditolak/i })).toBeInTheDocument();
  });

  it('roster 403 (bukan pengampu) menampilkan error state dengan pesan server', async () => {
    mockDosenContext({ rosterStatus: 403 });
    renderAt('dosen', ROSTER_PATH);

    expect(
      await screen.findByText(/roster tidak dapat dimuat/i, {}, { timeout: 4000 })
    ).toBeInTheDocument();
    expect(await screen.findByText(/hanya dosen pengampu atau admin/i)).toBeInTheDocument();
  });
});
