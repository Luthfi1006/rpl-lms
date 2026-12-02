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

export const mockDosenUser = {
  id: 'u-dosen-1',
  username: 'bayu.pratama',
  email: 'bayu.pratama@kampus.ac.id',
  status: 'ACTIVE' as const,
  role: 'dosen' as const,
  profile: { full_name: 'Bayu Pratama', phone: null, bio: null, avatar_file: null },
  mahasiswa: null,
  dosen: {
    id: 'dosen-1',
    nidn: '0612345601',
    nip: '198001012005011001',
    gelar_depan: 'Dr.',
    gelar_belakang: 'M.Kom.',
  },
};

export const mockAdminCourses = [
  {
    id: 'course-1',
    code: 'TIF101',
    name: 'Rekayasa Perangkat Lunak',
    credits: 3,
    description: 'Prinsip rekayasa perangkat lunak dan SDLC.',
    is_active: true,
  },
  {
    id: 'course-2',
    code: 'TIF204',
    name: 'Pemrograman Web Lanjut',
    credits: 3,
    description: 'Pengembangan aplikasi web MVC.',
    is_active: true,
  },
];

export const mockAdminClasses = [
  {
    id: 'cls-1',
    name: 'TI-A',
    academic_year: '2026/2027',
    semester: 'ganjil' as const,
    capacity: 40,
    course_id: 'course-1',
    lecturer_id: 'dosen-1',
    course: mockAdminCourses[0],
    lecturer: {
      id: 'dosen-1',
      nidn: '0612345601',
      nip: '198001012005011001',
      gelar_depan: 'Dr.',
      gelar_belakang: 'M.Kom.',
      user: {
        id: 'u-dosen-1',
        username: 'bayu.pratama',
        email: 'bayu.pratama@kampus.ac.id',
        profile: { full_name: 'Bayu Pratama' },
      },
    },
    _count: { enrollments: 12 },
  },
];

export const mockAdminConfig = {
  file: {
    allowed_extensions: ['.pdf', '.docx', '.xlsx', '.zip'],
    max_size_mb: 10,
    max_size_bytes: 10485760,
  },
  attendance: {
    threshold_percentage: 70,
  },
  updated_at: '2026-11-20T10:00:00.000Z',
  updated_by: {
    id: 'u-admin',
    username: 'admin',
  },
};

// ---------------------------------------------------------------------------
// Fase 5: Direct Enrollment & Jejak Audit
// ---------------------------------------------------------------------------

function makeStudent(
  suffix: string,
  nim: string,
  fullName: string,
  angkatan: number,
  prodi = 'S1 Teknik Informatika'
) {
  return {
    id: `mhs-${suffix}`,
    nim,
    prodi,
    angkatan,
    user: {
      id: `u-mhs-${suffix}`,
      username: fullName.toLowerCase().replace(/\s+/g, '.'),
      email: `${fullName.toLowerCase().replace(/\s+/g, '.')}@kampus.ac.id`,
      status: 'ACTIVE' as const,
      profile: { full_name: fullName, avatar_file_id: null },
    },
  };
}

export const mockEnrolledStudents = [
  makeStudent('001', '24670001', 'Dimas Arya Pratama', 2024),
  makeStudent('002', '24670002', 'Ahmad Fauzi', 2024),
];

export const mockAvailableStudents = [
  makeStudent('031', '24670031', 'Putri Ayu Lestari', 2024),
  makeStudent('032', '24670032', 'Rizky Pratama', 2024),
  makeStudent('035', '24670035', 'Anisa Rahmawati', 2023),
  makeStudent('040', '24670040', 'Dwi Cahyo Nugroho', 2023, 'S1 Sistem Informasi'),
];

export const mockEnrollments = mockEnrolledStudents.map((student, index) => ({
  id: `enr-${index + 1}`,
  class_id: 'cls-1',
  student_id: student.id,
  enrolled_by: 'u-admin',
  enrolled_at: '2026-11-20T08:00:00.000Z',
  student,
}));

export const mockAuditLogs = [
  {
    id: 'aud-1',
    user_id: 'u-admin',
    action: 'ENROLL_STUDENT',
    entity: 'enrollments',
    entity_id: 'enr-1',
    old_values: null,
    new_values: {
      student_id: 'mhs-001',
      class_id: 'cls-1',
      student_nim: '24670001',
      student_name: 'Dimas Arya Pratama',
    },
    ip_address: '10.15.2.46',
    user_agent: 'Chrome 132 • Windows 11',
    created_at: '2026-11-30T08:24:12.000Z',
    user: {
      id: 'u-admin',
      username: 'admin',
      email: 'admin@kampus.ac.id',
      status: 'ACTIVE',
      role: 'admin',
      profile: { full_name: 'Admin Sistem' },
    },
  },
  {
    id: 'aud-2',
    user_id: 'u-admin',
    action: 'RESET_PASSWORD',
    entity: 'users',
    entity_id: 'u-1',
    old_values: { password: 'hash-lama-rahasia', token: 'jwt-lama' },
    new_values: {
      reset_by_admin: true,
      target_username: 'dimas.arya',
      password: 'hash-baru-rahasia',
      refresh_token: 'refresh-token-rahasia',
    },
    ip_address: '10.15.2.46',
    user_agent: 'Chrome 132 • Windows 11',
    created_at: '2026-11-29T14:10:00.000Z',
    user: {
      id: 'u-admin',
      username: 'admin',
      email: 'admin@kampus.ac.id',
      status: 'ACTIVE',
      role: 'admin',
      profile: { full_name: 'Admin Sistem' },
    },
  },
  {
    id: 'aud-3',
    user_id: null,
    action: 'UNENROLL_STUDENT',
    entity: 'enrollments',
    entity_id: 'enr-9',
    old_values: { student_nim: '24670099', class_name: 'TI-A' },
    new_values: null,
    ip_address: null,
    user_agent: null,
    created_at: '2026-11-28T09:00:00.000Z',
    user: null,
  },
];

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

  // Default GET /api/dashboard (role mahasiswa)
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
  // Default GET /api/notifications & /api/notifications/unread-count -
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

  // Default GET /api/classes (mahasiswa/dosen) & GET /api/admin/classes -
  // daftar kosong; varian berisi data ditimpa per-test via server.use(...).
  http.get(`${API}/classes`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Daftar kelas berhasil diambil',
      data: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
    })
  ),

  // ---------------------------------------------------------------------------
  // Fase 4: Master Data Admin & Konfigurasi Sistem
  // ---------------------------------------------------------------------------

  // Admin Users
  // Bentuk respons GET /admin/users meniru backend nyata: nama lengkap ada di
  // `full_name` TOP-LEVEL (bukan `profile.full_name`) dan `dosen` menyertakan
  // record `id` (dipakai sebagai `lecturer_id` oleh Pembukaan Kelas).
  http.get(`${API}/admin/users`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Daftar pengguna berhasil diambil',
      data: [mockAdminUser, mockDosenUser, mockBackendUser].map((u) => ({
        id: u.id,
        username: u.username,
        email: u.email,
        status: u.status,
        role: u.role,
        created_at: '2026-11-01T00:00:00.000Z',
        full_name: u.profile?.full_name ?? null,
        mahasiswa: u.mahasiswa,
        dosen: u.dosen,
      })),
      meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
    })
  ),

  http.post(`${API}/admin/users`, async ({ request }) => {
    const body = (await request.json()) as any;
    const createdUser = {
      id: `u-${Date.now()}`,
      username: body.username,
      email: body.email,
      status: body.status || 'ACTIVE',
      role: body.role,
      created_at: new Date().toISOString(),
      profile: { full_name: body.full_name || null },
      mahasiswa: body.role === 'mahasiswa' ? { nim: body.nim, prodi: body.prodi, angkatan: body.angkatan } : null,
      dosen: body.role === 'dosen' ? { id: `dosen-${Date.now()}`, nidn: body.nidn, nip: body.nip, gelar_depan: body.gelar_depan, gelar_belakang: body.gelar_belakang } : null,
    };
    return HttpResponse.json({
      success: true,
      message: 'Akun pengguna baru berhasil dibuat',
      data: createdUser,
    }, { status: 201 });
  }),

  http.put(`${API}/admin/users/:id`, async ({ params, request }) => {
    const body = (await request.json()) as any;
    return HttpResponse.json({
      success: true,
      message: 'Data pengguna berhasil diperbarui',
      data: {
        id: params.id,
        username: 'user.updated',
        email: body.email || 'updated@kampus.ac.id',
        role: body.role || 'mahasiswa',
        status: 'ACTIVE',
      },
    });
  }),

  http.patch(`${API}/admin/users/:id/status`, async ({ params, request }) => {
    const body = (await request.json()) as any;
    return HttpResponse.json({
      success: true,
      message: 'Status pengguna berhasil diperbarui',
      data: {
        id: params.id,
        status: body.status,
      },
    });
  }),

  http.put(`${API}/admin/users/:id/reset-password`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Kata sandi berhasil direset',
      data: null,
    })
  ),

  // Admin Courses
  http.get(`${API}/admin/courses`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Daftar mata kuliah berhasil diambil',
      data: mockAdminCourses,
      meta: { page: 1, limit: 10, total: mockAdminCourses.length, totalPages: 1 },
    })
  ),

  http.post(`${API}/admin/courses`, async ({ request }) => {
    const body = (await request.json()) as any;
    const newCourse = {
      id: `course-${Date.now()}`,
      code: body.code,
      name: body.name,
      credits: body.credits,
      description: body.description || null,
      is_active: true,
    };
    return HttpResponse.json({
      success: true,
      message: 'Mata kuliah berhasil dibuat',
      data: newCourse,
    }, { status: 201 });
  }),

  http.put(`${API}/admin/courses/:id`, async ({ params, request }) => {
    const body = (await request.json()) as any;
    return HttpResponse.json({
      success: true,
      message: 'Mata kuliah berhasil diperbarui',
      data: {
        id: params.id,
        code: body.code || 'TIF101',
        name: body.name || 'Mata Kuliah Diperbarui',
        credits: body.credits || 3,
        description: body.description || null,
        is_active: true,
      },
    });
  }),

  http.delete(`${API}/admin/courses/:id`, async ({ params }) =>
    HttpResponse.json({
      success: true,
      message: 'Mata kuliah dinonaktifkan',
      data: {
        id: params.id,
        is_active: false,
      },
    })
  ),

  // Admin Classes
  http.get(`${API}/admin/classes`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Daftar kelas perkuliahan berhasil diambil',
      data: mockAdminClasses,
      meta: { page: 1, limit: 10, total: mockAdminClasses.length, totalPages: 1 },
    })
  ),

  http.post(`${API}/admin/classes`, async ({ request }) => {
    const body = (await request.json()) as any;
    const newClass = {
      id: `cls-${Date.now()}`,
      name: body.name,
      academic_year: body.academic_year,
      semester: body.semester,
      capacity: body.capacity,
      course_id: body.course_id,
      lecturer_id: body.lecturer_id,
      course: mockAdminCourses[0],
      lecturer: mockAdminClasses[0].lecturer,
      _count: { enrollments: 0 },
    };
    return HttpResponse.json({
      success: true,
      message: 'Kelas berhasil dibuka',
      data: newClass,
    }, { status: 201 });
  }),

  http.put(`${API}/admin/classes/:id`, async ({ params, request }) => {
    const body = (await request.json()) as any;
    return HttpResponse.json({
      success: true,
      message: 'Kelas berhasil diperbarui',
      data: {
        id: params.id,
        name: body.name || 'TI-A',
        academic_year: body.academic_year || '2026/2027',
        semester: body.semester || 'ganjil',
        capacity: body.capacity || 40,
        course_id: body.course_id || 'course-1',
        lecturer_id: body.lecturer_id || 'dosen-1',
        course: mockAdminCourses[0],
        lecturer: mockAdminClasses[0].lecturer,
        _count: { enrollments: 0 },
      },
    });
  }),

  http.delete(`${API}/admin/classes/:id`, async ({ params }) =>
    HttpResponse.json({
      success: true,
      message: 'Kelas berhasil dihapus',
      data: { id: params.id },
    })
  ),

  // Admin Config
  http.get(`${API}/admin/config`, async () =>
    HttpResponse.json({
      success: true,
      message: 'Konfigurasi sistem berhasil diambil',
      data: mockAdminConfig,
    })
  ),

  http.put(`${API}/admin/config`, async ({ request }) => {
    const body = (await request.json()) as any;
    const updated = {
      ...mockAdminConfig,
      file: {
        ...mockAdminConfig.file,
        ...(body.file || {}),
      },
      attendance: {
        ...mockAdminConfig.attendance,
        ...(body.attendance || {}),
      },
      updated_at: new Date().toISOString(),
    };
    return HttpResponse.json({
      success: true,
      message: 'Konfigurasi sistem berhasil diperbarui',
      data: updated,
    });
  }),

  // ---------------------------------------------------------------------------
  // Fase 5: Direct Enrollment (BR-002)
  // ---------------------------------------------------------------------------

  http.get(`${API}/admin/classes/:classId/enrollments`, async ({ params, request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get('page') || 1);
    const limit = Number(url.searchParams.get('limit') || 20);
    const search = (url.searchParams.get('search') || '').toLowerCase();

    const filtered = mockEnrollments.filter((enrollment) => {
      if (!search) return true;
      const student = enrollment.student;
      return (
        student.nim.includes(search) ||
        (student.user.profile?.full_name || '').toLowerCase().includes(search) ||
        student.user.email.toLowerCase().includes(search)
      );
    });
    const start = (page - 1) * limit;

    return HttpResponse.json({
      success: true,
      message: 'Daftar mahasiswa terdaftar berhasil diambil',
      data: filtered.slice(start, start + limit),
      meta: {
        class: { id: params.classId, name: 'TI-A', capacity: 40 },
        page,
        limit,
        total: filtered.length,
        totalPages: Math.ceil(filtered.length / limit),
      },
    });
  }),

  http.get(`${API}/admin/classes/:classId/available-students`, async ({ params, request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get('page') || 1);
    const limit = Number(url.searchParams.get('limit') || 20);
    const search = (url.searchParams.get('search') || '').toLowerCase();

    const filtered = mockAvailableStudents.filter((student) => {
      if (!search) return true;
      return (
        student.nim.includes(search) ||
        (student.user.profile?.full_name || '').toLowerCase().includes(search) ||
        student.user.email.toLowerCase().includes(search) ||
        (student.prodi || '').toLowerCase().includes(search)
      );
    });
    const start = (page - 1) * limit;

    return HttpResponse.json({
      success: true,
      message: 'Daftar mahasiswa tersedia berhasil diambil',
      data: filtered.slice(start, start + limit),
      meta: {
        class: { id: params.classId, name: 'TI-A', capacity: 40 },
        page,
        limit,
        total: filtered.length,
        totalPages: Math.ceil(filtered.length / limit),
      },
    });
  }),

  http.post(`${API}/admin/enrollments`, async ({ request }) => {
    const body = (await request.json()) as { class_id: string; student_ids: string[] };
    const selected = mockAvailableStudents.filter((student) =>
      body.student_ids.includes(student.id)
    );
    const created = selected.map((student, index) => ({
      id: `enr-new-${index + 1}`,
      class_id: body.class_id,
      student_id: student.id,
      enrolled_by: 'u-admin',
      enrolled_at: new Date().toISOString(),
      student,
    }));
    return HttpResponse.json(
      {
        success: true,
        message: `Berhasil mendaftarkan ${created.length} mahasiswa ke dalam kelas (BR-002)`,
        data: created,
      },
      { status: 201 }
    );
  }),

  http.delete(`${API}/admin/enrollments/:id`, async ({ params }) =>
    HttpResponse.json({
      success: true,
      message: 'Kepesertaan mahasiswa berhasil dicabut dari kelas',
      data: { id: params.id, student_id: 'mhs-001', class_id: 'cls-1' },
    })
  ),

  // ---------------------------------------------------------------------------
  // Fase 5: Jejak Audit
  // ---------------------------------------------------------------------------

  http.get(`${API}/admin/audit-logs`, async ({ request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get('page') || 1);
    const limit = Number(url.searchParams.get('limit') || 20);
    const action = (url.searchParams.get('action') || '').toUpperCase();
    const entity = (url.searchParams.get('entity') || '').toLowerCase();
    const search = (url.searchParams.get('search') || '').toLowerCase();
    const startDate = url.searchParams.get('startDate');
    const endDate = url.searchParams.get('endDate');

    const filtered = mockAuditLogs.filter((log) => {
      if (action && log.action.toUpperCase() !== action) return false;
      if (entity && !log.entity.toLowerCase().includes(entity)) return false;
      if (startDate && log.created_at.slice(0, 10) < startDate) return false;
      if (endDate && log.created_at.slice(0, 10) > endDate) return false;
      if (search) {
        const haystack = [
          log.action,
          log.entity,
          log.entity_id || '',
          log.user?.username || '',
          log.user?.email || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });
    const start = (page - 1) * limit;

    return HttpResponse.json({
      success: true,
      message: 'Daftar rekaman jejak audit sistem berhasil diambil',
      data: filtered.slice(start, start + limit),
      meta: {
        page,
        limit,
        total: filtered.length,
        totalPages: Math.ceil(filtered.length / limit),
        hasNextPage: page < Math.ceil(filtered.length / limit),
        hasPrevPage: page > 1,
      },
    });
  }),

  // Ekspor CSV jejak audit (FR-058). Wajib sebelum handler `:id` agar
  // "export" tidak ditangkap sebagai UUID detail.
  http.get(`${API}/admin/audit-logs/export`, async ({ request }) => {
    const url = new URL(request.url);
    const csv = [
      'id,waktu,aksi,entitas,entitas_id,aktor,ip',
      'aud-1,2026-11-30T08:24:12.000Z,ENROLL_STUDENT,enrollments,enr-1,admin,10.15.2.46',
      'aud-2,2026-11-29T14:10:00.000Z,RESET_PASSWORD,users,u-1,admin,10.15.2.46',
      'aud-3,2026-11-28T09:00:00.000Z,UNENROLL_STUDENT,enrollments,enr-9,sistem,-',
    ].join('\n');
    return new HttpResponse(`\uFEFF${csv}`, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="jejak-audit-${url.searchParams.get('action') || 'semua'}.csv"`,
      },
    });
  }),

  http.get(`${API}/admin/audit-logs/:id`, async ({ params }) => {
    const found = mockAuditLogs.find((log) => log.id === params.id);
    if (!found) {
      return HttpResponse.json(
        { success: false, message: 'Catatan jejak audit tidak ditemukan' },
        { status: 404 }
      );
    }
    return HttpResponse.json({
      success: true,
      message: 'Detail rekaman jejak audit berdasarkan ID berhasil diambil',
      data: found,
    });
  }),
];

// ---------------------------------------------------------------------------
// Handler varian untuk skenario gagal (dipakai via server.use(...))
// ---------------------------------------------------------------------------

export const loginUnauthorizedHandler = http.post(`${API}/auth/login`, async () =>
  HttpResponse.json(
    { success: false, message: 'Kredensial tidak valid: username/email/NIM/NIDN atau password salah' },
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
