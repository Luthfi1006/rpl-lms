/**
 * tests/mocks/handlers.ts
 *
 * Handler MSW dasar untuk endpoint auth & sesi — bentuk respons mencerminkan
 * backend (auth.service.js / profile.service.js, OpenAPI v1.4.1).
 * Handler CRUD modul lain ditambahkan per fase.
 */

import { http, HttpResponse } from 'msw';

const API = '/api';

/** User mentah sesuai respons backend (role lowercase enum Prisma). */
export const mockBackendUser = {
  id: 'u-1',
  username: 'dimas.arya',
  email: 'dimas.arya@kampus.ac.id',
  status: 'ACTIVE' as const,
  role: 'mahasiswa' as const,
  profile: { full_name: 'Dimas Arya Pratama', phone: null, bio: null, avatar_file: null },
  mahasiswa: { nim: '22670014', prodi: 'Teknik Informatika', angkatan: 2022 },
  dosen: null,
};

export const mockAdminUser = {
  ...mockBackendUser,
  id: 'u-admin',
  username: 'admin',
  email: 'admin@kampus.ac.id',
  role: 'admin' as const,
  profile: { full_name: 'Admin Sistem', phone: null, bio: null, avatar_file: null },
  mahasiswa: null,
  dosen: null,
};

export const handlers = [
  http.post(`${API}/auth/login`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Login berhasil',
      data: {
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        user: mockBackendUser,
      },
    })
  ),

  http.post(`${API}/auth/refresh`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Access token diperbarui',
      data: { accessToken: 'mock-access-token-refreshed' },
    })
  ),

  http.post(`${API}/auth/logout`, async () =>
    HttpResponse.json({ success: true, message: 'Sesi berhasil diakhiri', data: null })
  ),

  http.post(`${API}/auth/forgot-password`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Jika email terdaftar, tautan pemulihan telah dikirimkan.',
      data: null,
    })
  ),

  http.post(`${API}/auth/reset-password/validate`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Token valid',
      data: { valid: true, expires_at: new Date(Date.now() + 30 * 60_000).toISOString() },
    })
  ),

  http.post(`${API}/auth/reset-password`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Kata sandi berhasil diperbarui',
      data: null,
    })
  ),

  http.get(`${API}/profile`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Profil ditemukan',
      data: mockBackendUser,
    })
  ),

  http.put(`${API}/profile`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({
      success: true,
      message: 'Profil berhasil diperbarui',
      data: {
        ...mockBackendUser,
        profile: { ...mockBackendUser.profile, ...body },
      },
    });
  }),

  http.post(`${API}/profile/avatar`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Foto profil berhasil diperbarui',
      data: {
        ...mockBackendUser,
        profile: {
          ...mockBackendUser.profile,
          avatar_file: {
            id: 'file-avatar-1',
            original_name: 'avatar.png',
            mime_type: 'image/png',
            size_bytes: 1024,
          },
        },
      },
    })
  ),

  http.get(`${API}/profile/avatar`, async () =>
    HttpResponse.arrayBuffer(new TextEncoder().encode('fake-png-bytes').buffer as ArrayBuffer, {
      headers: { 'Content-Type': 'image/png', 'Content-Disposition': 'inline; filename="avatar.png"' },
    })
  ),

  http.put(`${API}/profile/password`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Kata sandi berhasil diperbarui. Silakan masuk kembali.',
      data: null,
    })
  ),

  // Default GET /api/dashboard (role mahasiswa) — bentuk lengkap sesuai
  // backend DashboardService.getStudentDashboard. HANYA untuk test (MSW);
  // kode produksi tidak memakai mock/fixture. Varian per peran ditambah
  // per-test via server.use(...).
  http.get(`${API}/dashboard`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Dasbor dimuat',
      data: {
        role: 'mahasiswa',
        profile: {
          id: 'mhs-1',
          user_id: 'u-1',
          username: mockBackendUser.username,
          email: mockBackendUser.email,
          full_name: mockBackendUser.profile.full_name,
          nim: mockBackendUser.mahasiswa.nim,
          prodi: mockBackendUser.mahasiswa.prodi,
          angkatan: mockBackendUser.mahasiswa.angkatan,
          status: mockBackendUser.status,
          avatar: null,
        },
        summary: { total_enrolled_classes: 0, total_credits: 0 },
        enrolled_classes: [],
        timeline_preview: [],
      },
    })
  ),
  // Default GET /api/notifications & /api/notifications/unread-count —
  // lonceng Header (NotificationBell) memuat unread count pada setiap halaman
  // ber-AppShell; daftar hanya diambil saat dropdown terbuka. Varian berisi
  // data ditimpa per-test via server.use(...).
  http.get(`${API}/notifications/unread-count`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Jumlah notifikasi belum dibaca berhasil diambil',
      data: { unread_count: 0 },
    })
  ),

  http.get(`${API}/notifications`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Daftar notifikasi berhasil diambil',
      data: [],
      meta: { page: 1, limit: 20, total: 0, total_pages: 1 },
    })
  ),

  // Default GET /api/classes (mahasiswa/dosen) & GET /api/admin/classes —
  // daftar kosong; varian berisi data ditimpa per-test via server.use(...).
  http.get(`${API}/classes`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Daftar kelas berhasil diambil',
      data: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
    })
  ),

  http.get(`${API}/admin/classes`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Daftar kelas perkuliahan berhasil diambil',
      data: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
    })
  ),
];

// ---------------------------------------------------------------------------
// Handler varian untuk skenario gagal (dipakai via server.use(...))
// ---------------------------------------------------------------------------

export const loginUnauthorizedHandler = http.post(`${API}/auth/login`, async () =>
  HttpResponse.json(
    { success: false, message: 'Kredensial tidak valid: username/email atau password salah' },
    { status: 401 }
  )
);

export const loginSuspendedHandler = http.post(`${API}/auth/login`, async () =>
  HttpResponse.json(
    {
      success: false,
      message:
        'Akses login ditolak: Akun Anda sedang berstatus ditangguhkan (SUSPENDED). Silakan hubungi administrator.',
    },
    { status: 403 }
  )
);

export const refreshFailureHandler = http.post(`${API}/auth/refresh`, async () =>
  HttpResponse.json(
    { success: false, message: 'Refresh token tidak valid atau telah dicabut' },
    { status: 401 }
  )
);

export const invalidResetTokenHandler = http.post(`${API}/auth/reset-password/validate`, async () =>
  HttpResponse.json(
    { success: false, message: 'Token reset tidak valid, telah digunakan, atau kedaluwarsa' },
    { status: 400 }
  )
);

// ---------------------------------------------------------------------------
// Handler varian profil (dipakai via server.use(...))
// ---------------------------------------------------------------------------

export const wrongOldPasswordHandler = http.put(`${API}/profile/password`, async () =>
  HttpResponse.json(
    { success: false, message: 'Kata sandi lama tidak sesuai' },
    { status: 400 }
  )
);

export const avatarTooLargeHandler = http.post(`${API}/profile/avatar`, async () =>
  HttpResponse.json(
    { success: false, message: 'Ukuran berkas melebihi batas maksimal yang diizinkan (maks. 2MB)' },
    { status: 413 }
  )
);

export const noAvatarHandler = http.get(`${API}/profile/avatar`, async () =>
  HttpResponse.json({ success: false, message: 'Foto profil belum diunggah' }, { status: 404 })
);
