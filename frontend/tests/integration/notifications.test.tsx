/**
 * tests/integration/notifications.test.tsx
 *
 * FASE 2 MVP 4 — Notifikasi Internal (Vitest + RTL + MSW).
 *
 * Mencakup (Bab 6 Fase 2 IMPLEMENTATION_PLAN_MVP4_FRONTEND):
 * - Lonceng Header: unread count (badge), dropdown 10 terbaru, item belum
 *   dibaca disorot, tandai satu dibaca, deep-link, fallback link null.
 * - Halaman /notifications: filter is_read/type dikirim sebagai query,
 *   pagination, tandai semua dibaca (read-all), deep-link & fallback.
 * - Tandai dibaca memicu PATCH dan menyegarkan unread count.
 *
 * Catatan: MSW HANYA untuk test; kode produksi tidak memakai mock/fixture.
 */

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { delay, http, HttpResponse } from 'msw';
import { AppProviders, queryClient } from '@/providers/AppProviders';
import { AppRoutes } from '@/routes';
import NotificationsPage from '@/features/notifications/NotificationsPage';
import { useAuthStore } from '@/stores/authStore';
import { server } from '../mocks/server';
import {
  NOTIF_CLASS_ID,
  buildNotifications,
  notificationsResponse,
} from '../mocks/notificationFixtures';

const API = '/api';

// ---------------------------------------------------------------------------
// Helpers (pola yang sama dengan timeline.test.tsx)
// ---------------------------------------------------------------------------

const mahasiswaProfile = {
  id: 'u-1', username: 'dimas.arya', email: 'dimas.arya@kampus.ac.id', status: 'ACTIVE', role: 'mahasiswa',
  profile: { full_name: 'Dimas Arya Pratama', phone: null, bio: null, avatar_file: null },
  mahasiswa: { nim: '22670014', prodi: 'Teknik Informatika', angkatan: 2022 }, dosen: null,
};

function seedSession() {
  window.sessionStorage.setItem('elearning.refresh_token', 'mock-refresh-token');
  useAuthStore.setState({
    user: {
      id: 'u-1',
      username: 'dimas.arya',
      email: 'dimas.arya@kampus.ac.id',
      role: 'mahasiswa',
      name: 'Dimas Arya Pratama',
    },
    accessToken: 'token',
    token: 'token',
    status: 'authenticated',
    isAuthenticated: true,
  });
}

function mockProfile() {
  server.use(
    http.get(`${API}/profile`, () =>
      HttpResponse.json({ success: true, message: 'ok', data: mahasiswaProfile })
    )
  );
}

interface CapturedRequest {
  method: string;
  url: URL;
}

interface NotifMockOptions {
  items?: ReturnType<typeof buildNotifications>;
  /** Jumlah belum dibaca yang dilaporkan endpoint unread-count. */
  unreadCount?: number;
  /** Total baris untuk pagination (default: jumlah item). */
  total?: number;
  captured?: CapturedRequest[];
}

function mockNotificationApi({
  items = buildNotifications(),
  unreadCount = items.filter((item) => !item.is_read).length,
  total,
  captured,
}: NotifMockOptions = {}) {
  // Setelah read-all, unread-count melapor 0 (simulasi efek backend).
  let allRead = false;
  server.use(
    http.get(`${API}/notifications`, ({ request }) => {
      captured?.push({ method: 'GET', url: new URL(request.url) });
      const url = new URL(request.url);
      const page = Number(url.searchParams.get('page') ?? '1');
      const limit = Number(url.searchParams.get('limit') ?? '20');
      const isRead = url.searchParams.get('is_read');
      const type = url.searchParams.get('type');
      const filtered = items.filter(
        (item) =>
          (isRead === null || String(item.is_read) === isRead) &&
          (type === null || item.type === type)
      );
      const start = (page - 1) * limit;
      return HttpResponse.json(
        notificationsResponse(filtered.slice(start, start + limit), {
          page,
          limit,
          total: total ?? filtered.length,
        })
      );
    }),
    http.get(`${API}/notifications/unread-count`, ({ request }) => {
      captured?.push({ method: 'GET', url: new URL(request.url) });
      return HttpResponse.json({
        success: true,
        message: 'ok',
        data: { unread_count: allRead ? 0 : unreadCount },
      });
    }),
    http.patch(`${API}/notifications/:id/read`, ({ request }) => {
      captured?.push({ method: 'PATCH', url: new URL(request.url) });
      return HttpResponse.json({ success: true, message: 'ok', data: { is_read: true } });
    }),
    http.patch(`${API}/notifications/read-all`, ({ request }) => {
      captured?.push({ method: 'PATCH', url: new URL(request.url) });
      allRead = true;
      return HttpResponse.json({ success: true, message: 'ok', data: { updated: 3 } });
    })
  );
}

/** Render halaman /notifications dengan rute probe untuk deep-link. */
function renderNotificationsPage() {
  seedSession();
  mockProfile();
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={['/notifications']}>
        <Routes>
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route
            path="/classes/:classId/assignments/:assignmentId"
            element={<div>PROBE-DETAIL-TUGAS</div>}
          />
          <Route path="/classes/:classId/quizzes/:quizId" element={<div>PROBE-DETAIL-KUIS</div>} />
          <Route path="/classes/:classId" element={<div>PROBE-KELAS</div>} />
          <Route path="*" element={<div>PROBE-404</div>} />
        </Routes>
      </MemoryRouter>
    </AppProviders>
  );
}

beforeEach(() => {
  window.sessionStorage.clear();
  queryClient.clear();
});

// ---------------------------------------------------------------------------
// Lonceng Header (NotificationBell)
// ---------------------------------------------------------------------------

describe('Lonceng notifikasi', () => {
  it('menampilkan badge unread count dari GET /notifications/unread-count', async () => {
    mockNotificationApi({ unreadCount: 3 });
    renderNotificationsPage();

    const badge = await screen.findByTestId('notif-unread-badge');
    expect(badge).toHaveTextContent('3');
    expect(screen.getByRole('button', { name: /notifikasi \(3 belum dibaca\)/i })).toBeInTheDocument();
  });

  it('tanpa notifikasi belum dibaca → badge tidak dirender', async () => {
    mockNotificationApi({ unreadCount: 0 });
    renderNotificationsPage();

    await screen.findByRole('heading', { name: 'Notifikasi' });
    await waitFor(() => expect(screen.queryByTestId('notif-unread-badge')).not.toBeInTheDocument());
  });

  it('dropdown memuat notifikasi terbaru, menyorot yang belum dibaca, dan menandai dibaca saat diklik', async () => {
    const user = userEvent.setup();
    const captured: CapturedRequest[] = [];
    const items = buildNotifications();
    mockNotificationApi({ items, unreadCount: 3, captured });
    renderNotificationsPage();

    await user.click(await screen.findByRole('button', { name: /notifikasi \(3 belum dibaca\)/i }));

    // Dropdown (role menu) menampilkan item terbaru; judul juga ada pada
    // daftar halaman di belakangnya — asersi di-scope ke dalam dropdown.
    const dropdown = await screen.findByRole('menu', { name: 'Notifikasi Terbaru' });
    expect(
      within(dropdown).getAllByText('Pengingat: Tugas 01 jatuh tempo besok').length
    ).toBeGreaterThanOrEqual(1);

    // Request list dropdown memakai limit 10 (Bab 3.6) — bedakan dari
    // request daftar halaman (limit 20) yang juga tercatat.
    const listRequest = captured.find(
      (req) => req.url.pathname === `${API}/notifications` && req.url.searchParams.get('limit') === '10'
    );
    expect(listRequest).toBeTruthy();

    // Item belum dibaca disorot (penanda titik) di dalam dropdown.
    expect(within(dropdown).getAllByTestId('unread-dot').length).toBe(3);

    // Klik notifikasi belum dibaca → PATCH read + navigasi deep-link.
    await user.click(
      within(dropdown).getByRole('button', { name: /pengingat: tugas 01 jatuh tempo besok/i })
    );

    await waitFor(() => {
      const patch = captured.find(
        (req) => req.method === 'PATCH' && req.url.pathname === `${API}/notifications/ntf-1/read`
      );
      expect(patch).toBeTruthy();
    });
    expect(await screen.findByText('PROBE-DETAIL-TUGAS')).toBeInTheDocument();
  });

  it('klik notifikasi dengan link null → fallback halaman /notifications', async () => {
    const user = userEvent.setup();
    const captured: CapturedRequest[] = [];
    mockNotificationApi({ unreadCount: 3, captured });
    renderNotificationsPage();

    await user.click(await screen.findByRole('button', { name: /notifikasi \(3 belum dibaca\)/i }));
    const dropdown = await screen.findByRole('menu', { name: 'Notifikasi Terbaru' });
    // ntf-3 (Presensi dibuka) tidak memiliki link.
    await user.click(within(dropdown).getByRole('button', { name: /presensi dibuka/i }));

    await waitFor(() => {
      const patch = captured.find(
        (req) => req.method === 'PATCH' && req.url.pathname === `${API}/notifications/ntf-3/read`
      );
      expect(patch).toBeTruthy();
    });
    // Dropdown tertutup dan pengguna tetap di halaman notifikasi (fallback).
    await waitFor(() =>
      expect(screen.queryByRole('menu', { name: 'Notifikasi Terbaru' })).not.toBeInTheDocument()
    );
    expect(screen.getByRole('heading', { name: 'Notifikasi' })).toBeInTheDocument();
  });

  it('dropdown menyediakan aksi Tandai Semua Dibaca (PATCH read-all)', async () => {
    const user = userEvent.setup();
    const captured: CapturedRequest[] = [];
    mockNotificationApi({ unreadCount: 3, captured });
    renderNotificationsPage();

    await user.click(await screen.findByRole('button', { name: /notifikasi \(3 belum dibaca\)/i }));
    const dropdown = await screen.findByRole('menu', { name: 'Notifikasi Terbaru' });
    await user.click(within(dropdown).getByRole('menuitem', { name: 'Tandai Semua Dibaca' }));

    await waitFor(() => {
      const patch = captured.find(
        (req) => req.method === 'PATCH' && req.url.pathname === `${API}/notifications/read-all`
      );
      expect(patch).toBeTruthy();
    });
  });
});

// ---------------------------------------------------------------------------
// Halaman /notifications
// ---------------------------------------------------------------------------

describe('Halaman /notifications — render & filter', () => {
  it('menampilkan skeleton berlabel saat daftar notifikasi masih dimuat', async () => {
    server.use(
      http.get(`${API}/notifications`, async () => {
        await delay(80);
        return HttpResponse.json(notificationsResponse(buildNotifications()));
      }),
      http.get(`${API}/notifications/unread-count`, () =>
        HttpResponse.json({ success: true, message: 'ok', data: { unread_count: 3 } })
      )
    );
    renderNotificationsPage();

    expect(screen.getByRole('status', { name: /memuat notifikasi/i })).toBeInTheDocument();
    expect(
      await screen.findByText('Pengingat: Tugas 01 jatuh tempo besok')
    ).toBeInTheDocument();
  });

  it('merender daftar dengan label jenis manusiawi dan waktu relatif', async () => {
    mockNotificationApi();
    renderNotificationsPage();

    expect(await screen.findByText('Pengingat: Tugas 01 jatuh tempo besok')).toBeInTheDocument();
    expect(screen.getByText('Kuis baru diterbitkan')).toBeInTheDocument();
    expect(screen.getAllByText('Pengingat Deadline').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Kuis Diterbitkan').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: 'Tandai Semua Dibaca' })).toBeEnabled();
  });

  it('filter status & jenis dikirim sebagai is_read/type; reset menghapusnya', async () => {
    const user = userEvent.setup();
    const captured: CapturedRequest[] = [];
    mockNotificationApi({ captured });
    renderNotificationsPage();

    await screen.findByText('Pengingat: Tugas 01 jatuh tempo besok');

    // Filter status: Belum Dibaca → is_read=false.
    await user.selectOptions(screen.getByLabelText('Status'), 'unread');
    await waitFor(() => {
      const last = captured
        .filter((req) => req.url.pathname === `${API}/notifications`)
        .at(-1);
      expect(last?.url.searchParams.get('is_read')).toBe('false');
    });

    // Filter jenis: Pengingat Deadline → type=DEADLINE_REMINDER.
    await user.selectOptions(screen.getByLabelText('Jenis'), 'DEADLINE_REMINDER');
    await waitFor(() => {
      const last = captured
        .filter((req) => req.url.pathname === `${API}/notifications`)
        .at(-1);
      expect(last?.url.searchParams.get('type')).toBe('DEADLINE_REMINDER');
      expect(last?.url.searchParams.get('is_read')).toBe('false');
    });

    // Reset filter mengembalikan kondisi awal. Kombinasi parameter kembali
    // sama dengan request awal (cache TanStack — tidak selalu memicu request
    // baru), sehingga diverifikasi lewat nilai kontrol UI.
    await user.click(screen.getByRole('button', { name: 'Reset Filter' }));
    expect(screen.getByLabelText('Status')).toHaveValue('');
    expect(screen.getByLabelText('Jenis')).toHaveValue('');
  });

  it('pagination memakai meta backend (Halaman X dari Y) dan mengirim page', async () => {
    const user = userEvent.setup();
    const captured: CapturedRequest[] = [];
    // 25 total (limit 20) → 2 halaman.
    mockNotificationApi({ total: 25, captured });
    renderNotificationsPage();

    expect(await screen.findByText(/Halaman 1 dari 2/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Halaman berikutnya' }));
    await waitFor(() => {
      const last = captured
        .filter((req) => req.url.pathname === `${API}/notifications`)
        .at(-1);
      expect(last?.url.searchParams.get('page')).toBe('2');
    });
  });

  it('Tandai Semua Dibaca memanggil PATCH read-all dan me-reset badge lonceng', async () => {
    const user = userEvent.setup();
    const captured: CapturedRequest[] = [];
    mockNotificationApi({ unreadCount: 3, captured });
    renderNotificationsPage();

    // Badge lonceng muncul lebih dulu (unread_count=3).
    expect(await screen.findByTestId('notif-unread-badge')).toHaveTextContent('3');

    await user.click(screen.getByRole('button', { name: 'Tandai Semua Dibaca' }));

    await waitFor(() => {
      const patch = captured.find(
        (req) => req.method === 'PATCH' && req.url.pathname === `${API}/notifications/read-all`
      );
      expect(patch).toBeTruthy();
    });

    // Invalidasi cache → unread-count diambil ulang; mock melapor 0 setelah
    // read-all sehingga badge lonceng menghilang.
    await waitFor(() =>
      expect(screen.queryByTestId('notif-unread-badge')).not.toBeInTheDocument()
    );
  });

  it('klik item dengan deep-link → tandai dibaca lalu navigasi', async () => {
    const user = userEvent.setup();
    const captured: CapturedRequest[] = [];
    mockNotificationApi({ captured });
    renderNotificationsPage();

    const row = await screen.findByRole('button', { name: /kuis baru diterbitkan/i });
    await user.click(row);

    await waitFor(() => {
      const patch = captured.find(
        (req) => req.method === 'PATCH' && req.url.pathname === `${API}/notifications/ntf-2/read`
      );
      expect(patch).toBeTruthy();
    });
    expect(await screen.findByText('PROBE-DETAIL-KUIS')).toBeInTheDocument();
  });

  it('klik item dengan link null → tetap dibaca + pemberitahuan "Detail tidak tersedia"', async () => {
    const user = userEvent.setup();
    const captured: CapturedRequest[] = [];
    mockNotificationApi({ captured });
    renderNotificationsPage();

    const row = await screen.findByRole('button', { name: /presensi dibuka/i });
    await user.click(row);

    await waitFor(() => {
      const patch = captured.find(
        (req) => req.method === 'PATCH' && req.url.pathname === `${API}/notifications/ntf-3/read`
      );
      expect(patch).toBeTruthy();
    });
    expect(await screen.findByText('Detail tidak tersedia')).toBeInTheDocument();
    // Tidak menavigasi ke 404.
    expect(screen.queryByText('PROBE-404')).not.toBeInTheDocument();
  });

  it('gagal memuat → pesan error + tombol Coba Lagi yang berhasil', async () => {
    const user = userEvent.setup();
    let shouldFail = true;
    // Handler dasar (lonceng Header butuh unread-count).
    mockNotificationApi({ items: [] });
    // Terakhir didaftarkan → diutamakan MSW (LIFO) untuk list.
    server.use(
      http.get(`${API}/notifications`, () => {
        if (shouldFail) {
          return HttpResponse.json(
            { success: false, message: 'Gagal mengambil notifikasi' },
            { status: 500 }
          );
        }
        return HttpResponse.json(notificationsResponse(buildNotifications()));
      })
    );
    renderNotificationsPage();

    expect(
      await screen.findByText(/notifikasi tidak dapat dimuat/i, {}, { timeout: 6000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/gagal mengambil notifikasi/i)).toBeInTheDocument();

    shouldFail = false;
    await user.click(screen.getByRole('button', { name: /coba lagi/i }));

    expect(await screen.findByText('Pengingat: Tugas 01 jatuh tempo besok')).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Navigasi sidebar
// ---------------------------------------------------------------------------

describe('Navigasi — tautan /notifications tersedia', () => {
  it('sidebar Akademik memuat tautan Notifikasi yang menavigasi ke halaman', async () => {
    const user = userEvent.setup();
    mockNotificationApi();
    seedSession();
    mockProfile();
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AppProviders>
    );

    // Dasbor mahasiswa (payload default handlers) dirender dengan AppShell.
    expect(await screen.findByText(/Selamat Datang/i)).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /notifikasi/i }));
    expect(await screen.findByRole('heading', { name: 'Notifikasi' })).toBeInTheDocument();
  });
});
