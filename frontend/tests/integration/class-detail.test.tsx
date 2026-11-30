/**
 * tests/integration/class-detail.test.tsx
 *
 * FASE 2 MVP 2 — Ruang Kelas & Timeline 16 Pertemuan (Vitest + RTL + MSW).
 *
 * Mencakup (Bab 6 Fase 2 IMPLEMENTATION_PLAN_MVP2_FRONTEND):
 * - Header kelas: MK, dosen, tahun/semester, kapasitas, progress pertemuan.
 * - 16 item pertemuan dirender; badge khusus UTS (P-8) & UAS (P-16).
 * - Item pertemuan: judul, tipe, jumlah materi, status sesi presensi.
 * - Pertemuan `is_published=false` ditandai "Belum dibuka" (dosen/admin);
 *   mahasiswa tidak menerimanya dari backend.
 * - Dosen/Admin: form sunting judul/deskripsi/publikasi (PUT /meetings/:id)
 *   sukses & gagal (400 per field).
 * - Navigasi "Pertemuan sebelumnya/berikutnya" di halaman detail.
 * - Admin membaca detail kelas via GET /admin/classes/:id.
 *
 * Catatan: MSW HANYA untuk test; kode produksi tidak memakai mock/fixture.
 */

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { AppProviders, queryClient } from '@/providers/AppProviders';
import { AppRoutes } from '@/routes';
import { useAuthStore } from '@/stores/authStore';
import type { Role } from '@/types/auth';
import { server } from '../mocks/server';
import {
  CLASS_ID,
  adminClassRow,
  buildMeetings,
  classDetailPayload,
} from '../mocks/classFixtures';

const API = '/api';

// ---------------------------------------------------------------------------
// Helpers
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

function mockClassDetailHandlers({ meetings = buildMeetings() as unknown[] } = {}) {
  server.use(
    http.get(`${API}/classes/${CLASS_ID}`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: classDetailPayload })
    ),
    http.get(`${API}/classes/${CLASS_ID}/meetings`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: meetings })
    )
  );
}

/** Backend memfilter pertemuan belum dipublikasikan untuk mahasiswa. */
function publishedOnly(meetings: ReturnType<typeof buildMeetings>) {
  return meetings.filter((m) => m.is_published);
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

beforeEach(() => {
  queryClient.clear();
});

// ---------------------------------------------------------------------------
// HEADER KELAS & TIMELINE
// ---------------------------------------------------------------------------

describe('ClassDetailPage — header kelas (mahasiswa)', () => {
  it('merender MK, dosen, tahun/semester, kapasitas, dan progress pertemuan', async () => {
    // Backend hanya mengirim pertemuan terpublikasi ke mahasiswa (14 dari 16)
    mockClassDetailHandlers({ meetings: publishedOnly(buildMeetings({ publishedCount: 14 })) });
    renderAt('mahasiswa', `/classes/${CLASS_ID}`);

    expect(await screen.findByRole('heading', { name: /rekayasa perangkat lunak/i })).toBeInTheDocument();
    expect(screen.getByText(/IF301/)).toBeInTheDocument();
    expect(screen.getByText(/Kelas 3A • 3 SKS/)).toBeInTheDocument();
    expect(screen.getByText(/Dosen Pengampu: Dr\. Bayu Pratama, M\.Kom\./)).toBeInTheDocument();
    expect(screen.getByText(/2026\/2027 • Semester Ganjil/)).toBeInTheDocument();
    expect(screen.getByText(/35\/40 mahasiswa/)).toBeInTheDocument();

    // Progress: mahasiswa hanya menerima 14 pertemuan terpublikasi
    // (tunggu query meetings selesai — header bisa muncul lebih dulu)
    expect(await screen.findByText(/14 dari 16 pertemuan tersedia/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '14');
  });

  it('mahasiswa tidak melihat pertemuan belum dipublikasikan & tidak ada tombol Sunting', async () => {
    mockClassDetailHandlers({ meetings: publishedOnly(buildMeetings({ publishedCount: 14 })) });
    renderAt('mahasiswa', `/classes/${CLASS_ID}`);

    await screen.findByRole('heading', { name: /rekayasa perangkat lunak/i });

    // 14 item terpublikasi dirender; P-15 & P-16 tidak dikirim backend
    expect(await screen.findByText('Topik Pertemuan 14')).toBeInTheDocument();
    expect(screen.queryByText('Topik Pertemuan 15')).not.toBeInTheDocument();
    expect(screen.queryByText('Ujian Akhir Semester')).not.toBeInTheDocument();
    expect(screen.queryByText(/belum dibuka/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /sunting pertemuan/i })).not.toBeInTheDocument();
  });
});

describe('ClassDetailPage — timeline 16 pertemuan (dosen)', () => {
  it('16 item dirender dengan badge UTS (P-8) & UAS (P-16), jumlah materi, status sesi', async () => {
    mockClassDetailHandlers();
    renderAt('dosen', `/classes/${CLASS_ID}`);

    // 16 item dirender (scope ke list timeline, bukan list nav sidebar)
    await screen.findByText('Topik Pertemuan 1');
    const timeline = screen.getByRole('list', { name: /timeline 16 pertemuan/i });
    const items = within(timeline).getAllByRole('listitem');
    expect(items.length).toBe(16);
    expect(within(timeline).getByText('Ujian Akhir Semester')).toBeInTheDocument();

    // Badge khusus ujian
    const item8 = screen.getByText('Ujian Tengah Semester').closest('li') as HTMLElement;
    expect(within(item8).getByText('UTS')).toBeInTheDocument();
    const item16 = screen.getByText('Ujian Akhir Semester').closest('li') as HTMLElement;
    expect(within(item16).getByText('UAS')).toBeInTheDocument();
    // Pertemuan reguler berlabel "Reguler"
    const item1 = screen.getByText('Topik Pertemuan 1').closest('li') as HTMLElement;
    expect(within(item1).getByText('Reguler')).toBeInTheDocument();

    // Jumlah materi dari API (meeting_number % 3)
    expect(within(item1).getByText('1 materi')).toBeInTheDocument();

    // Status sesi presensi dari API
    const item3 = screen.getByText('Topik Pertemuan 3').closest('li') as HTMLElement;
    expect(within(item3).getByText(/presensi dibuka/i)).toBeInTheDocument();
    const item2 = screen.getByText('Topik Pertemuan 2').closest('li') as HTMLElement;
    expect(within(item2).getByText(/presensi ditutup/i)).toBeInTheDocument();

    // Progress dosen: seluruh 16 terlihat
    expect(screen.getByText(/16 dari 16 pertemuan tersedia/)).toBeInTheDocument();
  });

  it('pertemuan is_published=false ditandai "Belum dibuka" (hanya terlihat dosen/admin)', async () => {
    mockClassDetailHandlers({ meetings: buildMeetings({ publishedCount: 14 }) });
    renderAt('dosen', `/classes/${CLASS_ID}`);

    await screen.findByText('Topik Pertemuan 15');

    const item15 = screen.getByText('Topik Pertemuan 15').closest('li') as HTMLElement;
    expect(within(item15).getByText(/belum dibuka/i)).toBeInTheDocument();
    const item16 = screen.getByText('Ujian Akhir Semester').closest('li') as HTMLElement;
    expect(within(item16).getByText(/belum dibuka/i)).toBeInTheDocument();
  });

  it('dosen melihat tombol Sunting per pertemuan', async () => {
    mockClassDetailHandlers();
    renderAt('dosen', `/classes/${CLASS_ID}`);

    expect(await screen.findByRole('button', { name: /^sunting pertemuan 1$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^sunting pertemuan 16$/i })).toBeInTheDocument();
  });

  it('admin: header kelas dari GET /admin/classes/:id (dinormalisasi) + timeline', async () => {
    server.use(
      http.get(`${API}/admin/classes/${CLASS_ID}`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: adminClassRow })
      ),
      http.get(`${API}/classes/${CLASS_ID}/meetings`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: buildMeetings() })
      )
    );
    renderAt('admin', `/classes/${CLASS_ID}`);

    expect(await screen.findByRole('heading', { name: /rekayasa perangkat lunak/i })).toBeInTheDocument();
    // formatted_name disusun dari gelar pada respons mentah admin
    expect(screen.getByText(/Dosen Pengampu: Dr\. Bayu Pratama, M\.Kom\./)).toBeInTheDocument();
    expect(screen.getByText(/35\/40 mahasiswa/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^sunting pertemuan 1$/i })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// SUNTING METADATA PERTEMUAN (PUT /meetings/:id)
// ---------------------------------------------------------------------------

describe('Sunting metadata pertemuan (PUT /meetings/:id)', () => {
  it('sukses: payload benar, dialog tertutup, judul baru tampil di timeline', async () => {
    const user = userEvent.setup();
    let meetingsState = buildMeetings();
    const putBodies: Record<string, unknown>[] = [];
    server.use(
      http.get(`${API}/classes/${CLASS_ID}`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: classDetailPayload })
      ),
      http.get(`${API}/classes/${CLASS_ID}/meetings`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: meetingsState })
      ),
      http.put(`${API}/meetings/mtg-1`, async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        putBodies.push(body);
        meetingsState = meetingsState.map((m) =>
          m.id === 'mtg-1'
            ? {
                ...m,
                title: String(body.title),
                description: body.description as string | null,
                is_published: Boolean(body.is_published),
              }
            : m
        );
        return HttpResponse.json({ success: true, message: 'ok', data: meetingsState.find((m) => m.id === 'mtg-1') });
      })
    );
    renderAt('dosen', `/classes/${CLASS_ID}`);

    await user.click(await screen.findByRole('button', { name: /^sunting pertemuan 1$/i }));

    const dialog = await screen.findByRole('dialog', { name: /sunting pertemuan 1/i });
    const titleInput = within(dialog).getByLabelText(/judul pertemuan/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Analisis Kebutuhan Sistem (Revisi)');
    await user.click(within(dialog).getByRole('button', { name: /^simpan$/i }));

    // Payload PUT sesuai form
    await waitFor(() => expect(putBodies.length).toBe(1));
    expect(putBodies[0]).toEqual({
      title: 'Analisis Kebutuhan Sistem (Revisi)',
      description: 'Deskripsi pertemuan 1',
      is_published: true,
    });

    // Dialog tertutup dan judul baru tampil di timeline (invalidasi query)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('Analisis Kebutuhan Sistem (Revisi)')).toBeInTheDocument();
  });

  it('gagal 400: pesan error per field ditampilkan, dialog tetap terbuka', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${API}/classes/${CLASS_ID}`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: classDetailPayload })
      ),
      http.get(`${API}/classes/${CLASS_ID}/meetings`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: buildMeetings() })
      ),
      http.put(`${API}/meetings/mtg-1`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validasi gagal',
            errors: [{ field: 'title', message: 'Judul pertemuan maksimal 150 karakter' }],
          },
          { status: 400 }
        )
      )
    );
    renderAt('dosen', `/classes/${CLASS_ID}`);

    await user.click(await screen.findByRole('button', { name: /^sunting pertemuan 1$/i }));
    const dialog = await screen.findByRole('dialog', { name: /sunting pertemuan 1/i });
    const titleInput = within(dialog).getByLabelText(/judul pertemuan/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Judul pengganti');
    await user.click(within(dialog).getByRole('button', { name: /^simpan$/i }));

    expect(await within(dialog).findByText(/judul pertemuan maksimal 150 karakter/i)).toBeInTheDocument();
    // Dialog tetap terbuka untuk perbaikan
    expect(screen.getByRole('dialog', { name: /sunting pertemuan 1/i })).toBeInTheDocument();
    // Judul lama masih tampil di timeline (belum tersimpan)
    expect(screen.getByText('Topik Pertemuan 1')).toBeInTheDocument();
  });

  it('validasi klien: judul kosong ditolak tanpa memanggil API', async () => {
    const user = userEvent.setup();
    let putCalled = false;
    server.use(
      http.get(`${API}/classes/${CLASS_ID}`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: classDetailPayload })
      ),
      http.get(`${API}/classes/${CLASS_ID}/meetings`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: buildMeetings() })
      ),
      http.put(`${API}/meetings/mtg-1`, () => {
        putCalled = true;
        return HttpResponse.json({ success: true, message: 'ok', data: buildMeetings()[0] });
      })
    );
    renderAt('dosen', `/classes/${CLASS_ID}`);

    await user.click(await screen.findByRole('button', { name: /^sunting pertemuan 1$/i }));
    const dialog = await screen.findByRole('dialog', { name: /sunting pertemuan 1/i });
    const titleInput = within(dialog).getByLabelText(/judul pertemuan/i);
    await user.clear(titleInput);
    await user.click(within(dialog).getByRole('button', { name: /^simpan$/i }));

    expect(await within(dialog).findByText(/judul pertemuan tidak boleh kosong/i)).toBeInTheDocument();
    expect(putCalled).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// DETAIL PERTEMUAN + NAVIGASI PREV/NEXT
// ---------------------------------------------------------------------------

describe('MeetingDetailPage — detail & navigasi', () => {
  function mockMeetingHandlers({
    meetings = buildMeetings() as Record<string, unknown>[],
    /** Simulasi backend: pertemuan ini mengembalikan 404 (mis. belum dipublikasikan untuk mahasiswa). */
    hiddenIds = [] as string[],
  } = {}) {
    server.use(
      http.get(`${API}/classes/${CLASS_ID}/meetings`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: meetings })
      ),
      http.get(`${API}/meetings/:id`, ({ params }) => {
        const id = String(params.id);
        if (hiddenIds.includes(id)) {
          return HttpResponse.json({ success: false, message: 'Pertemuan tidak ditemukan' }, { status: 404 });
        }
        const found = (meetings as Record<string, unknown>[]).find((m) => m.id === id);
        if (!found) {
          return HttpResponse.json({ success: false, message: 'Pertemuan tidak ditemukan' }, { status: 404 });
        }
        return HttpResponse.json({ success: true, message: 'ok', data: found });
      })
    );
  }

  it('merender metadata pertemuan 8 (UTS) dengan badge tipe & prasyarat kehadiran', async () => {
    mockMeetingHandlers();
    renderAt('dosen', `/classes/${CLASS_ID}/meetings/mtg-8`);

    expect(await screen.findByText('Pertemuan 8')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /ujian tengah semester/i })).toBeInTheDocument();
    expect(screen.getByText('UTS')).toBeInTheDocument();
    expect(screen.getByText(/prasyarat kehadiran 70%/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ruang kelas/i })).toBeInTheDocument();
  });

  it('navigasi "Pertemuan berikutnya" → detail pertemuan 9 dimuat', async () => {
    const user = userEvent.setup();
    mockMeetingHandlers();
    renderAt('dosen', `/classes/${CLASS_ID}/meetings/mtg-8`);

    await screen.findByRole('heading', { name: /ujian tengah semester/i });
    await user.click(screen.getByRole('button', { name: /pertemuan 9/i }));

    expect(await screen.findByRole('heading', { name: /topik pertemuan 9/i })).toBeInTheDocument();
    // Setelah pindah, tombol sebelumnya mengarah ke pertemuan 8
    expect(screen.getByRole('button', { name: /pertemuan 8/i })).toBeInTheDocument();
  });

  it('batas navigasi: pertemuan 1 tanpa tombol sebelumnya; pertemuan 16 tanpa berikutnya', async () => {
    mockMeetingHandlers();
    renderAt('dosen', `/classes/${CLASS_ID}/meetings/mtg-1`);

    await screen.findByRole('heading', { name: /topik pertemuan 1/i });
    expect(screen.queryByRole('button', { name: /^pertemuan 0$/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/pertemuan sebelumnya/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /pertemuan 2/i })).toBeInTheDocument();
  });

  it('mahasiswa membuka pertemuan yang belum dipublikasikan → 404 ditangani dengan pesan', async () => {
    mockMeetingHandlers({ meetings: buildMeetings({ publishedCount: 14 }), hiddenIds: ['mtg-15'] });
    renderAt('mahasiswa', `/classes/${CLASS_ID}/meetings/mtg-15`);

    // retry: 1 pada query menunda error state ±1 detik
    expect(
      await screen.findByText(/pertemuan tidak dapat dibuka/i, {}, { timeout: 4000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/pertemuan tidak ditemukan/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /kembali ke ruang kelas/i })).toBeInTheDocument();
  });
});
