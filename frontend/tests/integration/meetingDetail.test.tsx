/**
 * FASE 2/3/4 — Detail Pertemuan (GET /api/meetings/:id, PUT edit, materi, presensi).
 */
import { describe, expect, it, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server';
import { queryClient } from '@/providers/AppProviders';
import MeetingDetailPage from '@/features/kelas/MeetingDetailPage';
import { renderWithRoutes } from './kelasHelpers';
import { envelope, makeMeeting, makeMeetings, makeAttendanceSession, mockMaterial, CLASS_ID, MEETING_ID, SESSION_ID } from '../mocks/kelas';

const API = '/api';

function makeMeetingPayload(overrides: Record<string, unknown> = {}) {
  return {
    ...makeMeeting(3),
    id: MEETING_ID,
    class_id: CLASS_ID,
    updated_at: '2026-11-30T01:00:00.000Z',
    class: { id: CLASS_ID, name: 'TI-A', academic_year: '2026/2027', semester: 'ganjil', capacity: 40, lecturer: { id: 'd1', user_id: 'u-dosen', user: { id: 'u-dosen', email: null, profile: { full_name: 'Budi' } } } },
    materials: [],
    ...overrides,
  };
}

function baseHandlers(role: 'mahasiswa' | 'dosen' | 'admin', meetingOverrides: Record<string, unknown> = {}) {
  server.use(
    http.get(`${API}/meetings/:id`, () => HttpResponse.json(envelope(makeMeetingPayload(meetingOverrides)))),
    http.get(`${API}/classes/:id`, () => HttpResponse.json(envelope({ id: CLASS_ID, name: 'TI-A', academic_year: '2026/2027', semester: 'ganjil', capacity: 40, enrolled_count: 1, total_meetings: 16, course: { id: 'c', code: 'TIF103', name: 'RPL', credits: 3 }, lecturer: { id: 'd1', formatted_name: 'Dr. Budi' }, meetings: [] }))),
    http.get(`${API}/classes/:classId/meetings`, () => HttpResponse.json(envelope(makeMeetings(16)))),
    http.get(`${API}/classes/:classId/attendance-recap`, () => HttpResponse.json(envelope({ total_sessions: 0, total_meetings: 16, recap: [] }))),
    http.get(`${API}/admin/config`, () => HttpResponse.json(envelope({ file: { allowed_extensions: ['.pdf', '.docx', '.xlsx', '.zip'], max_size_mb: 10, max_size_bytes: 10485760 } }))),
    http.get(`${API}/attendance/:sessionId/records`, () => HttpResponse.json(envelope({ session: makeAttendanceSession(), summary: { total_students: 1, recorded_count: 1, hadir: 1, sakit: 0, izin: 0, alpa: 0, not_recorded: 0 }, records: [{ id: 'rec-1', student_id: 'stu-1', nim: '2024001001', full_name: 'Dimas', status: 'HADIR', recorded_at: '2026-11-30T02:05:00.000Z', notes: null }] })))
  );
  void role;
}

function renderMeeting(role: 'mahasiswa' | 'dosen' | 'admin' = 'dosen', meetingOverrides: Record<string, unknown> = {}) {
  baseHandlers(role, meetingOverrides);
  return renderWithRoutes(
    [{ path: '/classes/:classId/meetings/:meetingId', element: <MeetingDetailPage /> }],
    `/classes/${CLASS_ID}/meetings/${MEETING_ID}`,
    role
  );
}

beforeEach(() => { queryClient.clear(); });

describe('MeetingDetailPage', () => {
  it('memuat pertemuan + materi + ringkasan', async () => {
    renderMeeting('dosen');
    expect(await screen.findByRole('heading', { name: /^pertemuan 3$/i })).toBeInTheDocument();
    expect(screen.getByText(/deskripsi pertemuan 3/i)).toBeInTheDocument();
    expect(screen.getByText(/belum ada materi untuk pertemuan ini/i)).toBeInTheDocument();
  });

  it('error + retry', async () => {
    server.use(http.get(`${API}/meetings/:id`, () => HttpResponse.json({ success: false }, { status: 500 })));
    renderWithRoutes([{ path: '/classes/:classId/meetings/:meetingId', element: <MeetingDetailPage /> }], `/classes/${CLASS_ID}/meetings/${MEETING_ID}`, 'dosen');
    expect(await screen.findByText(/gagal memuat pertemuan/i, {}, { timeout: 5000 })).toBeInTheDocument();
  });

  it('dosen menyunting judul/deskripsi/publikasi → PUT /api/meetings/:id', async () => {
    const user = userEvent.setup();
    let putBody: unknown = null;
    renderMeeting('dosen');
    server.use(http.put(`${API}/meetings/:id`, async ({ request }) => { putBody = await request.json(); return HttpResponse.json(envelope(makeMeetingPayload())); }));

    await screen.findByRole('heading', { name: /^pertemuan 3$/i });
    await user.click(screen.getByRole('button', { name: /kelola pertemuan/i }));

    const titleInput = await screen.findByLabelText(/judul topik pertemuan/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Analisis Kebutuhan Sistem');
    await user.click(screen.getByRole('button', { name: /simpan perubahan/i }));

    await waitFor(() => expect(putBody).toMatchObject({ title: 'Analisis Kebutuhan Sistem', is_published: true }));
    expect(await screen.findByText(/pertemuan berhasil diperbarui/i)).toBeInTheDocument();
  });

  it('validasi judul kosong menolak tanpa memanggil API', async () => {
    const user = userEvent.setup();
    let called = false;
    renderMeeting('dosen');
    server.use(http.put(`${API}/meetings/:id`, () => { called = true; return HttpResponse.json(envelope(makeMeetingPayload())); }));

    await screen.findByRole('heading', { name: /^pertemuan 3$/i });
    await user.click(screen.getByRole('button', { name: /kelola pertemuan/i }));
    const titleInput = await screen.findByLabelText(/judul topik pertemuan/i);
    await user.clear(titleInput);
    await user.click(screen.getByRole('button', { name: /simpan perubahan/i }));

    expect(await screen.findByText(/judul pertemuan wajib diisi/i)).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it('mahasiswa TIDAK melihat kontrol kelola/unggah (hanya presensi mandiri)', async () => {
    renderMeeting('mahasiswa');
    await screen.findByRole('heading', { name: /^pertemuan 3$/i });
    expect(screen.queryByRole('button', { name: /kelola pertemuan/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /unggah materi/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /buka sesi presensi/i })).not.toBeInTheDocument();
  });

  it('materi hadir → render MaterialList dari GET /api/meetings/:id', async () => {
    renderMeeting('mahasiswa', { materials: [mockMaterial] });
    expect(await screen.findByText('Modul 3 — Analisis Kebutuhan')).toBeInTheDocument();
    expect(screen.getByText(/modul-3\.pdf/i)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /unduh berkas/i }).length).toBeGreaterThan(0);
  });
});
