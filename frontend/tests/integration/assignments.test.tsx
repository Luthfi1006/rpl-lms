/**
 * tests/integration/assignments.test.tsx
 *
 * FASE 1 MVP 3 — Daftar & Detail Tugas (Vitest + RTL + MSW).
 *
 * Mencakup (Bab 6 Fase 1 IMPLEMENTATION_PLAN_MVP3_FRONTEND):
 * - AssignmentListPage: kartu tugas (judul, bobot, deadline, status, skor),
 *   filter status, urutan deadline, per peran.
 * - Badge status mahasiswa: Belum dikumpulkan / Terkumpul / Terkumpul
 *   (terlambat) / Dinilai / Terlambat / Tidak dikumpulkan.
 * - AssignmentDetailPage: instruksi, bobot, deadline + countdown, berkas soal
 *   (unduh via blob), aturan keterlambatan, status submission + skor/feedback.
 * - Dosen/Admin: ringkasan roster, tombol Sunting/Lihat Submission/Hapus
 *   (DELETE dengan ConfirmDialog), penanda draft "Belum dibuka".
 * - 404 bila tugas tidak ditemukan/tidak berhak.
 *
 * Catatan: MSW HANYA untuk test; kode produksi tidak memakai mock/fixture.
 */

import { describe, expect, it, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { AppProviders, queryClient } from '@/providers/AppProviders';
import { AppRoutes } from '@/routes';
import { useAuthStore } from '@/stores/authStore';
import type { Role } from '@/types/auth';
import type { AssignmentDetail } from '@/types/tugas';
import { server } from '../mocks/server';
import { CLASS_ID } from '../mocks/classFixtures';
import {
  mahasiswaAssignmentDetail,
  mahasiswaAssignmentRows,
  dosenAssignmentDetail,
  dosenAssignmentRows,
  soalTugas1,
} from '../mocks/assignmentFixtures';

const API = '/api';
const CLASS_PATH = `/classes/${CLASS_ID}`;
const LIST_PATH = `${CLASS_PATH}/assignments`;

// ---------------------------------------------------------------------------
// Helpers (pola yang sama dengan class-detail.test.tsx)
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

function renderAssignmentFormAt(role: Role, path: string) {
  seedSession(role);
  useAuthStore.setState({
    user: { id: '', username: '', email: '', role: 'mahasiswa', name: '' },
    status: 'authenticated',
    isAuthenticated: true,
  });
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
  const rows = role === 'mahasiswa' ? mahasiswaAssignmentRows() : dosenAssignmentRows();
  server.use(
    http.get(`${API}/classes/${CLASS_ID}/assignments`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: rows })
    )
  );
}

function mockDetail({
  id = 'asg-1',
  role = 'mahasiswa' as Role,
  status = 200,
  overrides = {},
}: {
  id?: string;
  role?: Role;
  status?: number;
  overrides?: Partial<AssignmentDetail>;
} = {}) {
  const payload = {
    ...(role === 'mahasiswa' ? mahasiswaAssignmentDetail({ id }) : dosenAssignmentDetail()),
    ...overrides,
  };
  server.use(
    http.get(`${API}/assignments/:id`, ({ params }) => {
      if (String(params.id) !== id || status !== 200) {
        return HttpResponse.json(
          { success: false, message: 'Tugas tidak ditemukan' },
          { status: status || 404 }
        );
      }
      return HttpResponse.json({ success: true, message: 'ok', data: payload });
    }),
    // Panel pengumpulan mahasiswa (Fase 3) menarik submission via endpoint terpisah.
    http.get(`${API}/assignments/${id}/submission`, () =>
      HttpResponse.json({
        success: true,
        message: 'ok',
        data: role === 'mahasiswa' ? ((payload as { my_submission?: unknown }).my_submission ?? null) : null,
      })
    ),
    // Kebijakan unggahan (fallback default aman untuk non-admin).
    http.get(`${API}/admin/config`, () =>
      HttpResponse.json({ success: false, message: 'Hanya Admin' }, { status: 403 })
    )
  );
}

beforeEach(() => {
  queryClient.clear();
  vi.unstubAllGlobals();
  server.use(
    http.get(`${API}/admin/config`, () =>
      HttpResponse.json({
        success: true,
        message: 'ok',
        data: {
          file: {
            allowed_extensions: ['.pdf', '.docx', '.xlsx', '.zip'],
            max_size_mb: 10,
            max_size_bytes: 10 * 1024 * 1024,
          },
        },
      })
    )
  );
});

// ---------------------------------------------------------------------------
// DAFTAR TUGAS — MAHASISWA
// ---------------------------------------------------------------------------

describe('AssignmentListPage — mahasiswa', () => {
  it('merender kartu tugas: judul, bobot, deadline, badge status, dan skor', async () => {
    mockList('mahasiswa');
    renderAt('mahasiswa', LIST_PATH);

    expect(await screen.findByRole('heading', { name: /daftar tugas/i })).toBeInTheDocument();

    const list = screen.getByRole('list', { name: /daftar tugas/i });
    expect(within(list).getByText('Tugas 1 — Use Case Diagram')).toBeInTheDocument();
    expect(within(list).getByText('Tugas 2 — Diagram ERD')).toBeInTheDocument();

    const card1 = within(list).getByText('Tugas 1 — Use Case Diagram').closest('li') as HTMLElement;
    expect(within(card1).getByText('Belum dikumpulkan')).toBeInTheDocument();
    expect(within(card1).getByText('Bobot 20%')).toBeInTheDocument();
    expect(within(card1).getByText(/deadline:/i)).toBeInTheDocument();
    // Countdown berbasis waktu server (due +3 hari)
    expect(within(card1).getByText(/Sisa \d+ hari/)).toBeInTheDocument();

    const card2 = within(list).getByText('Tugas 2 — Diagram ERD').closest('li') as HTMLElement;
    expect(within(card2).getByText('Terkumpul')).toBeInTheDocument();

    const card3 = within(list).getByText('Tugas 3 — Sprint 1').closest('li') as HTMLElement;
    expect(within(card3).getByText('Terkumpul (terlambat)')).toBeInTheDocument();

    const card4 = within(list).getByText('Tugas 4 — Refactoring').closest('li') as HTMLElement;
    expect(within(card4).getByText('Dinilai')).toBeInTheDocument();
    expect(within(card4).getByText('Skor: 87,5')).toBeInTheDocument();

    const card6 = within(list).getByText('Tugas 6 — Laporan Pengujian').closest('li') as HTMLElement;
    expect(within(card6).getByText('Terlambat / Tidak dikumpulkan')).toBeInTheDocument();
    expect(within(card6).getByText(/deadline berakhir/i)).toBeInTheDocument();
  });

  it('urutan default terdekat deadline; toggle desc membalik urutan', async () => {
    const user = userEvent.setup();
    mockList('mahasiswa');
    renderAt('mahasiswa', LIST_PATH);

    const list = await screen.findByRole('list', { name: /daftar tugas/i });
    const titles = () =>
      within(list)
        .getAllByRole('heading')
        .map((heading) => heading.textContent);

    // asc: deadline terlampau lebih dulu (asg-3 -5d, asg-6 -1d, asg-2 -2d? tidak — -5 < -2 < -1)
    await waitFor(() => expect(titles()[0]).toBe('Tugas 3 — Sprint 1'));
    expect(titles()[1]).toBe('Tugas 2 — Diagram ERD');
    expect(titles()[2]).toBe('Tugas 6 — Laporan Pengujian');
    expect(titles()[3]).toBe('Tugas 1 — Use Case Diagram');
    expect(titles()[4]).toBe('Tugas 4 — Refactoring');

    await user.selectOptions(screen.getByLabelText(/urutkan/i), 'desc');
    await waitFor(() => expect(titles()[0]).toBe('Tugas 4 — Refactoring'));
    expect(titles()[4]).toBe('Tugas 3 — Sprint 1');
  });

  it('filter status hanya menampilkan kelompok terkait', async () => {
    const user = userEvent.setup();
    mockList('mahasiswa');
    renderAt('mahasiswa', LIST_PATH);

    await screen.findByText('Tugas 1 — Use Case Diagram');

    await user.click(screen.getByRole('button', { name: 'Dinilai' }));
    expect(screen.getByText('Tugas 4 — Refactoring')).toBeInTheDocument();
    expect(screen.queryByText('Tugas 1 — Use Case Diagram')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Belum dikumpulkan' }));
    expect(screen.getByText('Tugas 1 — Use Case Diagram')).toBeInTheDocument();
    expect(screen.getByText('Tugas 6 — Laporan Pengujian')).toBeInTheDocument();
    expect(screen.queryByText('Tugas 4 — Refactoring')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Semua' }));
    expect(screen.getByText('Tugas 2 — Diagram ERD')).toBeInTheDocument();
  });

  it('empty state saat kelas tanpa tugas & error state saat 403', async () => {
    server.use(
      http.get(`${API}/classes/${CLASS_ID}/assignments`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: [] })
      )
    );
    const { unmount } = renderAt('mahasiswa', LIST_PATH);
    expect(
      await screen.findByText(/belum ada tugas/i)
    ).toBeInTheDocument();
    unmount();

    // Bersihkan cache agar render berikutnya benar-benar memuat ulang (403).
    queryClient.clear();
    server.use(
      http.get(`${API}/classes/${CLASS_ID}/assignments`, () =>
        HttpResponse.json({ success: false, message: 'Anda tidak terdaftar pada kelas ini' }, { status: 403 })
      )
    );
    renderAt('mahasiswa', LIST_PATH);
    expect(
      await screen.findByText(/daftar tugas tidak dapat dimuat/i, {}, { timeout: 4000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/tidak terdaftar/i)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// DAFTAR TUGAS — DOSEN & ADMIN
// ---------------------------------------------------------------------------

describe('AssignmentListPage — dosen & admin', () => {
  it('dosen melihat seluruh tugas termasuk draft, jumlah submission, tanpa badge mahasiswa', async () => {
    mockList('dosen');
    renderAt('dosen', LIST_PATH);

    const list = await screen.findByRole('list', { name: /daftar tugas/i });
    expect(within(list).getByText('Tugas 5 — Draft UTS')).toBeInTheDocument();

    const card5 = within(list).getByText('Tugas 5 — Draft UTS').closest('li') as HTMLElement;
    expect(within(card5).getByText(/belum dibuka/i)).toBeInTheDocument();
    expect(within(card5).getByText('0 submission')).toBeInTheDocument();

    const card1 = within(list).getByText('Tugas 1 — Use Case Diagram').closest('li') as HTMLElement;
    expect(within(card1).getByText('0 submission')).toBeInTheDocument();
    expect(within(card1).queryByText(/belum dikumpulkan/i)).not.toBeInTheDocument();
    expect(within(card1).queryByText(/terkumpul/i)).not.toBeInTheDocument();
  });

  it('admin melihat daftar yang sama via endpoint kontekstual', async () => {
    mockList('admin');
    renderAt('admin', LIST_PATH);

    const list = await screen.findByRole('list', { name: /daftar tugas/i });
    expect(within(list).getByText('Tugas 5 — Draft UTS')).toBeInTheDocument();
    expect(within(list).getByText('Tugas 1 — Use Case Diagram')).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// DETAIL TUGAS — MAHASISWA
// ---------------------------------------------------------------------------

describe('AssignmentDetailPage — mahasiswa', () => {
  it('merender instruksi, bobot, deadline, countdown, aturan keterlambatan, dan berkas soal', async () => {
    mockDetail({ id: 'asg-1', role: 'mahasiswa' });
    renderAt('mahasiswa', `${LIST_PATH}/asg-1`);

    expect(
      await screen.findByRole('heading', { name: /tugas 1 — use case diagram/i })
    ).toBeInTheDocument();
    expect(screen.getByText('Bobot 20%')).toBeInTheDocument();
    expect(screen.getByText(/deadline:/i)).toBeInTheDocument();
    expect(screen.getByText(/pengumpulan terlambat diizinkan/i)).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent(/Sisa \d+ hari/);
    expect(screen.getByText(/buat diagram use case/i)).toBeInTheDocument();

    // Berkas soal dari API
    expect(screen.getByText('soal-tugas-1.pdf')).toBeInTheDocument();
    expect(screen.getByText(/200 KB/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /unduh soal/i })).toBeInTheDocument();
  });

  it('status submission pribadi: terkumpul dengan waktu kumpul', async () => {
    mockDetail({ id: 'asg-1', role: 'mahasiswa' });
    renderAt('mahasiswa', `${LIST_PATH}/asg-1`);

    const section = await screen.findByRole('region', { name: /pengumpulan saya/i });
    expect(await within(section).findByText('Terkumpul')).toBeInTheDocument();
    expect(within(section).getByText(/dikumpulkan:/i)).toBeInTheDocument();
    expect(within(section).queryByText(/skor:/i)).not.toBeInTheDocument();
  });

  it('tugas dinilai: badge Dinilai, skor, dan feedback dosen', async () => {
    mockDetail({ id: 'asg-4', role: 'mahasiswa' });
    renderAt('mahasiswa', `${LIST_PATH}/asg-4`);

    const section = await screen.findByRole('region', { name: /pengumpulan saya/i });
    expect(await within(section).findByText('Dinilai')).toBeInTheDocument();
    expect(within(section).getByText('Skor: 87,5')).toBeInTheDocument();
    expect(
      within(section).getByText(/refactoring sudah rapi, perhatikan penamaan variabel/i)
    ).toBeInTheDocument();
  });

  it('belum mengumpulkan: pesan + aturan satu submission & keterlambatan', async () => {
    mockDetail({ id: 'asg-6', role: 'mahasiswa' });
    renderAt('mahasiswa', `${LIST_PATH}/asg-6`);

    const section = await screen.findByRole('region', { name: /pengumpulan saya/i });
    expect(
      await within(section).findByText(/anda belum mengumpulkan jawaban/i)
    ).toBeInTheDocument();
    expect(within(section).getByText(/satu jawaban per tugas/i)).toBeInTheDocument();
    expect(within(section).getByText(/pengumpulan setelah deadline diperbolehkan/i)).toBeInTheDocument();
  });

  it('unduh berkas soal memanggil endpoint download (blob terautentikasi)', async () => {
    const user = userEvent.setup();
    // jsdom tidak menyediakan createObjectURL — stub sementara lalu pulihkan.
    const originalCreate = URL.createObjectURL as ((obj: Blob) => string) | undefined;
    const originalRevoke = URL.revokeObjectURL as ((url: string) => void) | undefined;
    URL.createObjectURL = vi.fn(() => 'blob:mock');
    URL.revokeObjectURL = vi.fn();
    let downloadCalled = false;
    server.use(
      http.get(`${API}/assignments/asg-1/download`, () => {
        downloadCalled = true;
        return new HttpResponse(new ArrayBuffer(8), {
          headers: { 'Content-Disposition': 'attachment; filename="soal-tugas-1.pdf"' },
        });
      })
    );
    mockDetail({ id: 'asg-1', role: 'mahasiswa' });
    try {
      renderAt('mahasiswa', `${LIST_PATH}/asg-1`);
      await user.click(await screen.findByRole('button', { name: /unduh soal/i }));
      await waitFor(() => expect(downloadCalled).toBe(true));
    } finally {
      URL.createObjectURL = originalCreate as unknown as typeof URL.createObjectURL;
      URL.revokeObjectURL = originalRevoke as unknown as typeof URL.revokeObjectURL;
    }
  });

  it('404: tugas tidak ditemukan/tidak berhak ditangani dengan pesan', async () => {
    mockDetail({ id: 'asg-x', role: 'mahasiswa', status: 404 });
    renderAt('mahasiswa', `${LIST_PATH}/asg-x`);

    expect(
      await screen.findByText(/tugas tidak dapat dibuka/i, {}, { timeout: 4000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/tugas tidak ditemukan/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /kembali ke daftar tugas/i })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// DETAIL TUGAS — DOSEN/ADMIN
// ---------------------------------------------------------------------------

describe('AssignmentDetailPage — dosen', () => {
  it('merender ringkasan roster dan tombol Sunting/Lihat Submission/Hapus', async () => {
    mockDetail({ id: 'asg-1', role: 'dosen' });
    renderAt('dosen', `${LIST_PATH}/asg-1`);

    const section = await screen.findByRole('region', { name: /ringkasan pengumpulan/i });
    expect(within(section).getByText('35')).toBeInTheDocument();
    expect(within(section).getByText('20')).toBeInTheDocument();
    expect(within(section).getByText('3')).toBeInTheDocument();
    expect(within(section).getByText('10')).toBeInTheDocument();
    expect(within(section).getByText('15')).toBeInTheDocument();

    expect(screen.getByRole('link', { name: /sunting/i })).toHaveAttribute(
      'href',
      `${LIST_PATH}/asg-1/edit`
    );
    expect(screen.getByRole('link', { name: /lihat submission/i })).toHaveAttribute(
      'href',
      `${LIST_PATH}/asg-1/submissions`
    );
    expect(screen.getByRole('button', { name: /hapus/i })).toBeInTheDocument();
    // Dosen tidak melihat panel pengumpulan milik mahasiswa
    expect(screen.queryByRole('region', { name: /pengumpulan saya/i })).not.toBeInTheDocument();
  });

  it('hapus tugas: konfirmasi → DELETE dipanggil → kembali ke daftar', async () => {
    const user = userEvent.setup();
    let deleteCalled = false;
    server.use(
      http.delete(`${API}/assignments/asg-1`, () => {
        deleteCalled = true;
        return HttpResponse.json({ success: true, message: 'Tugas dihapus', data: { id: 'asg-1' } });
      })
    );
    mockDetail({ id: 'asg-1', role: 'dosen' });
    mockList('dosen'); // untuk halaman daftar setelah navigasi kembali
    renderAt('dosen', `${LIST_PATH}/asg-1`);

    await user.click(await screen.findByRole('button', { name: /hapus/i }));
    const dialog = await screen.findByRole('dialog', { name: /hapus tugas\?/i });
    expect(within(dialog).getByText(/dihapus permanen/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /ya, hapus tugas/i }));
    await waitFor(() => expect(deleteCalled).toBe(true));
    // Navigasi kembali ke daftar tugas
    expect(
      await screen.findByRole('heading', { name: /daftar tugas/i })
    ).toBeInTheDocument();
    expect(await screen.findByText('Tugas berhasil dihapus.')).toBeInTheDocument();
  });

  it('tidak menampilkan jumlah submission nol pada konfirmasi hapus', async () => {
    const user = userEvent.setup();
    mockDetail({
      id: 'asg-1',
      role: 'dosen',
      overrides: {
        roster_summary: { total_students: 35, submitted: 0, late: 0, graded: 0, not_submitted: 35 },
      },
    });
    renderAt('dosen', `${LIST_PATH}/asg-1`);

    await user.click(await screen.findByRole('button', { name: /hapus/i }));
    const dialog = await screen.findByRole('dialog', { name: /hapus tugas\?/i });
    expect(within(dialog).getByText(/dihapus permanen/i)).toBeInTheDocument();
    expect(within(dialog).queryByText(/0 submission/i)).not.toBeInTheDocument();
  });

  it('hapus gagal 403: pesan error di dialog, dialog tetap terbuka', async () => {
    const user = userEvent.setup();
    server.use(
      http.delete(`${API}/assignments/asg-1`, () =>
        HttpResponse.json(
          { success: false, message: 'Hanya dosen pengampu atau Admin yang berwenang' },
          { status: 403 }
        )
      )
    );
    mockDetail({ id: 'asg-1', role: 'dosen' });
    renderAt('dosen', `${LIST_PATH}/asg-1`);

    await user.click(await screen.findByRole('button', { name: /hapus/i }));
    const dialog = await screen.findByRole('dialog', { name: /hapus tugas\?/i });
    await user.click(within(dialog).getByRole('button', { name: /ya, hapus tugas/i }));

    expect(
      await within(dialog).findByText(/hanya dosen pengampu atau admin yang berwenang/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /hapus tugas\?/i })).toBeInTheDocument();
  });

  it('404: tugas tidak ditemukan ditangani dengan pesan', async () => {
    mockDetail({ id: 'asg-x', role: 'dosen', status: 404 });
    renderAt('dosen', `${LIST_PATH}/asg-x`);

    expect(
      await screen.findByText(/tugas tidak dapat dibuka/i, {}, { timeout: 4000 })
    ).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// TAUTAN DARI DETAIL PERTEMUAN
// ---------------------------------------------------------------------------

describe('MeetingDetailPage — tautan Daftar Tugas', () => {
  it('detail pertemuan menyediakan tautan ke daftar tugas kelas', async () => {
    const { buildMeetings } = await import('../mocks/classFixtures');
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
    await user.click(screen.getByRole('link', { name: /daftar tugas/i }));

    expect(await screen.findByRole('heading', { name: /daftar tugas/i })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// FORM TUGAS — DOSEN (FASE 2)
// ---------------------------------------------------------------------------

describe('AssignmentFormPage — dosen', () => {
  it('validasi bobot dan deadline inline sebelum mutasi', async () => {
    const user = userEvent.setup();
    renderAssignmentFormAt('dosen', `${CLASS_PATH}/meetings/mtg-1/assignments/new`);

    expect(await screen.findByText('Buat Tugas Baru')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/judul tugas/i), 'Tugas Integrasi');
    fireEvent.change(screen.getByLabelText(/bobot tugas/i), { target: { value: '101' } });
    fireEvent.change(screen.getByLabelText(/deadline/i), { target: { value: '2030-12-31T10:00' } });
    await user.click(screen.getByRole('button', { name: /simpan sebagai draft/i }));

    expect(await screen.findByText(/bobot tugas harus antara 0 hingga 100/i)).toBeInTheDocument();
  });

  it('simpan sebagai draft mengirim is_published=false dan membuka detail', async () => {
    const user = userEvent.setup();
    let submittedBody = '';
    let postCalled = false;
    server.use(
      http.post(`${API}/meetings/mtg-1/assignments`, async ({ request }) => {
        postCalled = true;
        submittedBody = await request.text();
        return HttpResponse.json({
          success: true,
          message: 'Draft tugas dibuat',
          data: { ...dosenAssignmentDetail(), id: 'asg-new' },
        });
      })
    );
    mockDetail({ id: 'asg-new', role: 'dosen' });
    renderAssignmentFormAt('dosen', `${CLASS_PATH}/meetings/mtg-1/assignments/new`);

    const titleInput = await screen.findByLabelText(/judul tugas/i);
    await user.type(titleInput, 'Tugas Draft');
    fireEvent.change(screen.getByLabelText(/bobot tugas/i), { target: { value: '25' } });
    fireEvent.change(screen.getByLabelText(/deadline/i), { target: { value: '2030-12-31T10:00' } });
    await user.click(screen.getByRole('button', { name: /simpan sebagai draft/i }));

    await waitFor(() => expect(postCalled).toBe(true));
    expect(submittedBody).toContain('name="title"');
    expect(submittedBody).toContain('Tugas Draft');
    expect(submittedBody).toContain('name="is_published"');
    expect(submittedBody).toContain('false');
    expect(await screen.findByRole('heading', { name: /tugas 1/i })).toBeInTheDocument();
    expect(await screen.findByText('Tugas berhasil disimpan sebagai draft.')).toBeInTheDocument();
  });

  it('terbitkan tugas baru mengirim is_published=true', async () => {
    const user = userEvent.setup();
    let submittedBody = '';
    server.use(
      http.post(`${API}/meetings/mtg-1/assignments`, async ({ request }) => {
        submittedBody = await request.text();
        return HttpResponse.json({
          success: true,
          message: 'Tugas diterbitkan',
          data: { ...dosenAssignmentDetail(), id: 'asg-published' },
        });
      })
    );
    mockDetail({ id: 'asg-published', role: 'dosen' });
    renderAssignmentFormAt('dosen', `${CLASS_PATH}/meetings/mtg-1/assignments/new`);

    await user.type(await screen.findByLabelText(/judul tugas/i), 'Tugas Terbit');
    fireEvent.change(screen.getByLabelText(/bobot tugas/i), { target: { value: '20' } });
    fireEvent.change(screen.getByLabelText(/deadline/i), { target: { value: '2030-12-31T10:00' } });
    await user.click(screen.getByRole('button', { name: /terbitkan tugas/i }));

    await waitFor(() => expect(submittedBody).toContain('name="is_published"'));
    expect(submittedBody).toContain('true');
  });

  it('mengedit draft ber-deadline lampau tanpa menerbitkan atau mengirim deadline yang tidak berubah', async () => {
    const user = userEvent.setup();
    let submittedBody = '';
    server.use(
      http.put(`${API}/assignments/asg-1`, async ({ request }) => {
        submittedBody = await request.text();
        return HttpResponse.json({ success: true, message: 'ok', data: dosenAssignmentDetail() });
      })
    );
    mockDetail({
      id: 'asg-1',
      role: 'dosen',
      overrides: {
        is_published: false,
        due_date: '2020-01-01T10:00:00.000Z',
        roster_summary: { total_students: 35, submitted: 0, late: 0, graded: 0, not_submitted: 35 },
      },
    });
    renderAssignmentFormAt('dosen', `${LIST_PATH}/asg-1/edit`);

    expect(await screen.findByText('Draft')).toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent(/deadline yang dipilih sudah lewat/i);
    await user.clear(screen.getByLabelText(/judul tugas/i));
    await user.type(screen.getByLabelText(/judul tugas/i), 'Judul Diperbaiki');
    await user.click(screen.getByRole('button', { name: /simpan draft/i }));

    await waitFor(() => expect(submittedBody).toContain('Judul Diperbaiki'));
    expect(submittedBody).toContain('name="is_published"');
    expect(submittedBody).toContain('false');
    expect(submittedBody).not.toContain('name="due_date"');
    expect(await screen.findByText('Tugas berhasil disimpan sebagai draft.')).toBeInTheDocument();
  });

  it('meminta konfirmasi saat menerbitkan draft dengan submission lalu mengirim publish=true', async () => {
    const user = userEvent.setup();
    let submittedBody = '';
    server.use(
      http.put(`${API}/assignments/asg-1`, async ({ request }) => {
        submittedBody = await request.text();
        return HttpResponse.json({ success: true, message: 'ok', data: dosenAssignmentDetail() });
      })
    );
    mockDetail({
      id: 'asg-1',
      role: 'dosen',
      overrides: { is_published: false, due_date: '2020-01-01T10:00:00.000Z' },
    });
    renderAssignmentFormAt('dosen', `${LIST_PATH}/asg-1/edit`);

    await user.click(await screen.findByRole('button', { name: /^terbitkan$/i }));
    const dialog = await screen.findByRole('dialog', { name: /ubah tugas/i });
    expect(within(dialog).getByText(/mahasiswa akan menerima notifikasi/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /ya, terbitkan tugas/i }));

    await waitFor(() => expect(submittedBody).toContain('name="is_published"'));
    expect(submittedBody).toContain('true');
    expect(await screen.findByText('Tugas berhasil diterbitkan.')).toBeInTheDocument();
  });

  it('memetakan error 400 field title ke input terkait', async () => {
    const user = userEvent.setup();
    server.use(
      http.post(`${API}/meetings/mtg-1/assignments`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validasi gagal',
            errors: [{ field: 'title', message: 'Judul ditolak server' }],
          },
          { status: 400 }
        )
      )
    );
    renderAssignmentFormAt('dosen', `${CLASS_PATH}/meetings/mtg-1/assignments/new`);

    await user.type(await screen.findByLabelText(/judul tugas/i), 'Tugas API');
    fireEvent.change(screen.getByLabelText(/bobot tugas/i), { target: { value: '20' } });
    fireEvent.change(screen.getByLabelText(/deadline/i), { target: { value: '2030-12-31T10:00' } });
    await user.click(screen.getByRole('button', { name: /terbitkan tugas/i }));

    expect(await screen.findByText('Judul ditolak server')).toBeInTheDocument();
  });

  it('menolak ekstensi yang tidak didukung dan menampilkan pesan 413 saat API menolak ukuran', async () => {
    const user = userEvent.setup();
    const invalidFile = new File(['invalid'], 'jawaban.exe', { type: 'application/octet-stream' });
    const { container } = renderAssignmentFormAt('dosen', `${CLASS_PATH}/meetings/mtg-1/assignments/new`);
    await screen.findByText('Buat Tugas Baru');
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;

    fireEvent.change(fileInput, { target: { files: [invalidFile] } });
    expect(await screen.findByText(/format berkas tidak didukung/i)).toBeInTheDocument();

    server.use(
      http.post(`${API}/meetings/mtg-1/assignments`, () =>
        HttpResponse.json(
          { success: false, message: 'Ukuran berkas melebihi batas maksimal' },
          { status: 413 }
        )
      )
    );
    const validFile = new File(['pdf'], 'soal.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [validFile] } });
    await user.type(await screen.findByLabelText(/judul tugas/i), 'Tugas Besar');
    fireEvent.change(screen.getByLabelText(/bobot tugas/i), { target: { value: '20' } });
    fireEvent.change(screen.getByLabelText(/deadline/i), { target: { value: '2030-12-31T10:00' } });
    await user.click(screen.getByRole('button', { name: /terbitkan tugas/i }));

    expect(await screen.findByText(/ukuran berkas melebihi batas maksimal yang diizinkan/i)).toBeInTheDocument();
  });

  it('menolak mahasiswa membuka rute form secara langsung', async () => {
    renderAssignmentFormAt('mahasiswa', `${CLASS_PATH}/meetings/mtg-1/assignments/new`);
    expect(await screen.findByRole('heading', { name: /403 — akses ditolak/i })).toBeInTheDocument();
  });
});
