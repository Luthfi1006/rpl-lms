/**
 * tests/e2e/helpers/api.ts
 *
 * Helper E2E Playwright MVP 2 (Fase 6 — IMPLEMENTATION_PLAN_MVP2_FRONTEND Bab 7).
 * Skenario berjalan PENUH terhadap backend nyata (bukan mock):
 *
 *   cd backend  && npm run db:seed (sekali) && npm run dev   → http://localhost:5000
 *   cd frontend && npm run dev                               → http://localhost:5173
 *   cd frontend && npm run test:e2e
 *
 * Akun memakai data seed (`backend/prisma/seed.js`, sandi `password123`):
 * - Dosen     : NIDN 198501152010121002 (Budi Santoso, pengampu TIF101 TI-A)
 * - Mahasiswa : NIM 2024001001 (Dimas Arya Pratama)
 * - Admin     : admin
 *
 * Persiapan state (enrollment, pemilihan pertemuan, pembersihan materi E2E)
 * dilakukan lewat API publik agar test dapat diulang (idempoten) tanpa
 * menyentuh database secara langsung.
 */
import type { APIRequestContext, Page } from '@playwright/test';

export const DOSEN_IDENTIFIER = '198501152010121002';
export const MAHASISWA_IDENTIFIER = '2024001001';
export const ADMIN_IDENTIFIER = 'admin';
export const DEFAULT_PASSWORD = 'password123';

/** Login via API publik; mengembalikan access token + user. */
export async function apiLogin(
  request: APIRequestContext,
  identifier: string,
  password: string = DEFAULT_PASSWORD,
): Promise<{ accessToken: string; role: string }> {
  const res = await request.post('/api/auth/login', { data: { identifier, password } });
  if (!res.ok()) {
    throw new Error(
      `Login API gagal untuk "${identifier}" (HTTP ${res.status()}). ` +
        'Pastikan backend berjalan di :5000 dan `npm run db:seed` sudah dieksekusi.',
    );
  }
  const body = await res.json();
  return { accessToken: body.data.accessToken as string, role: body.data.user.role as string };
}

async function authedGet(request: APIRequestContext, token: string, url: string): Promise<any> {
  const res = await request.get(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok()) throw new Error(`GET ${url} gagal (HTTP ${res.status()})`);
  const body = await res.json();
  return body.data;
}

/** ID kelas pengampu dosen seed (course TIF101 "Pemrograman Web", kelas TI-A). */
export async function findDosenClassId(
  request: APIRequestContext,
  dosenToken: string,
  courseCode = 'TIF101',
): Promise<string> {
  const items = await authedGet(request, dosenToken, '/api/classes');
  const found = (items as Array<{ id: string; course?: { code?: string } }>).find(
    (item) => item.course?.code === courseCode,
  );
  if (!found) {
    throw new Error(`Kelas ${courseCode} tidak ditemukan pada GET /api/classes. Jalankan npm run db:seed.`);
  }
  return found.id;
}

/** ID pertemuan berdasarkan nomor 1–16. */
export async function getMeetingIdByNumber(
  request: APIRequestContext,
  token: string,
  classId: string,
  meetingNumber: number,
): Promise<string> {
  const meetings = await authedGet(request, token, `/api/classes/${classId}/meetings`);
  const found = (meetings as Array<{ id: string; meeting_number: number }>).find(
    (m) => m.meeting_number === meetingNumber,
  );
  if (!found) throw new Error(`Pertemuan ${meetingNumber} tidak ditemukan pada kelas ${classId}.`);
  return found.id;
}

/**
 * Pastikan mahasiswa seed ter-enroll di kelas (admin API). Idempoten:
 * enrollment ganda dibiarkan (409) tanpa menggagalkan test.
 */
export async function ensureMahasiswaEnrolled(
  request: APIRequestContext,
  classId: string,
  mahasiswaIdentifier = MAHASISWA_IDENTIFIER,
): Promise<void> {
  const mhs = await apiLogin(request, mahasiswaIdentifier);
  const profile = await authedGet(request, mhs.accessToken, '/api/profile');
  const studentId = profile?.mahasiswa?.id as string | undefined;
  if (!studentId) throw new Error('Profil mahasiswa tidak memuat `mahasiswa.id`.');

  const admin = await apiLogin(request, ADMIN_IDENTIFIER);
  const headers = { Authorization: `Bearer ${admin.accessToken}` };
  const enrollments = await authedGet(request, admin.accessToken, `/api/admin/classes/${classId}/enrollments`);
  if (JSON.stringify(enrollments).includes(studentId)) return;

  const res = await request.post('/api/admin/enrollments', {
    headers,
    data: { class_id: classId, student_id: studentId },
  });
  if (!res.ok() && res.status() !== 409) {
    throw new Error(`Enrollment gagal (HTTP ${res.status()}): ${await res.text()}`);
  }
}

/** Hapus materi sisa run sebelumnya yang berawalan `titlePrefix` (idempoten). */
export async function deleteMaterialsTitled(
  request: APIRequestContext,
  dosenToken: string,
  meetingId: string,
  titlePrefix: string,
): Promise<void> {
  const meeting = await authedGet(request, dosenToken, `/api/meetings/${meetingId}`);
  const materials = (meeting?.materials ?? []) as Array<{ id: string; title: string }>;
  for (const material of materials) {
    if (material.title?.startsWith(titlePrefix)) {
      await request.delete(`/api/materials/${material.id}`, {
        headers: { Authorization: `Bearer ${dosenToken}` },
      });
    }
  }
}

/** Tutup sesi presensi yang masih OPEN (idempoten, dosen API). */
export async function closeOpenAttendanceSession(
  request: APIRequestContext,
  dosenToken: string,
  meetingId: string,
): Promise<void> {
  const meeting = await authedGet(request, dosenToken, `/api/meetings/${meetingId}`);
  if (meeting?.attendance_session?.status === 'OPEN') {
    await request.post(`/api/meetings/${meetingId}/attendance/close`, {
      headers: { Authorization: `Bearer ${dosenToken}` },
      data: {},
    });
  }
}

/**
 * Pilih pertemuan "bersih" untuk skenario presensi: belum ada sesi, atau
 * sesi CLOSED tanpa rekaman untuk mahasiswa seed — sehingga alur check-in
 * selalu dapat diuji dari nol meski test dijalankan berulang pada DB yang
 * sama (setiap run "mengonsumsi" satu nomor pertemuan).
 */
export async function findCleanMeetingForAttendance(
  request: APIRequestContext,
  dosenToken: string,
  classId: string,
  mahasiswaNim = MAHASISWA_IDENTIFIER,
): Promise<{ meetingId: string; meetingNumber: number }> {
  const meetings = (await authedGet(request, dosenToken, `/api/classes/${classId}/meetings`)) as Array<{
    id: string;
    meeting_number: number;
    attendance_session?: { id: string; status: string } | null;
  }>;

  for (const meeting of meetings) {
    if (meeting.meeting_number < 3 || meeting.meeting_number > 15) continue; // hindari P-2 (materi) & ujian
    await closeOpenAttendanceSession(request, dosenToken, meeting.id);
    if (!meeting.attendance_session) {
      return { meetingId: meeting.id, meetingNumber: meeting.meeting_number };
    }
    const records = await authedGet(request, dosenToken, `/api/attendance/${meeting.attendance_session.id}/records`);
    const own = (records?.records ?? []).find((r: { nim?: string | null }) => r.nim === mahasiswaNim);
    if (!own?.id) {
      return { meetingId: meeting.id, meetingNumber: meeting.meeting_number };
    }
  }
  throw new Error(
    'Tidak ada pertemuan bersih untuk skenario presensi (P-3..P-15 sudah terpakai). ' +
      'Reset database (npm run db:push --force-reset && npm run db:seed) lalu jalankan ulang.',
  );
}

/** Login melalui UI nyata (halaman /login) dan tunggu dasbor. */
export async function loginViaUi(page: Page, identifier: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Username / Email / NIM / NIDN / NIP').fill(identifier);
  await page.getByRole('textbox', { name: 'Kata Sandi' }).fill(DEFAULT_PASSWORD);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.waitForURL(/\/dashboard/);
}
