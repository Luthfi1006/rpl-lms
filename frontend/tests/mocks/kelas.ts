/**
 * tests/mocks/kelas.ts
 *
 * Payload pabrik MVP 2 mencerminkan kontrak backend aktual (OpenAPI 1.4.1 +
 * backend/src/modules). HANYA untuk test; produksi tidak memakai mock.
 */

export const CLASS_ID = '11111111-1111-4111-8111-111111111111';
export const MEETING_ID = '22222222-2222-4222-8222-222222222222';
export const SESSION_ID = '33333333-3333-4333-8333-333333333333';
export const STUDENT_ID = '44444444-4444-4444-8444-444444444444';
export const RECORD_ID = '55555555-5555-4555-8555-555555555555';
export const MATERIAL_ID = '66666666-6666-4666-8666-666666666666';

export const mockCourse = { id: 'course-1', code: 'TIF103', name: 'Rekayasa Perangkat Lunak', credits: 3 };

export const mockLecturer = {
  id: 'dosen-1',
  nidn: '198501152010121002',
  nip: null,
  gelar_depan: 'Dr.',
  gelar_belakang: 'M.Kom.',
  full_name: 'Budi Santoso',
  formatted_name: 'Dr. Budi Santoso, M.Kom.',
  email: 'budi.santoso@kampus.ac.id',
};

export function makeClass(overrides: Record<string, unknown> = {}) {
  return {
    id: CLASS_ID,
    name: 'TI-A',
    academic_year: '2026/2027',
    semester: 'ganjil',
    capacity: 40,
    enrolled_count: 12,
    total_meetings: 16,
    course: mockCourse,
    lecturer: mockLecturer,
    ...overrides,
  };
}

export function makeMeeting(number: number, overrides: Record<string, unknown> = {}) {
  const isExam = number === 8 || number === 16;
  return {
    id: number === 3 ? MEETING_ID : `meeting-${number}`,
    class_id: CLASS_ID,
    meeting_number: number,
    title: `Pertemuan ${number}`,
    description: `Deskripsi pertemuan ${number}`,
    type: number === 8 ? 'UTS' : number === 16 ? 'UAS' : 'REGULAR',
    is_exam: isExam,
    exam_type: number === 8 ? 'UTS' : number === 16 ? 'UAS' : 'NONE',
    is_published: true,
    scheduled_at: null,
    material_count: 0,
    _count: { materials: 0 },
    has_attendance_session: false,
    attendance_session: null,
    ...overrides,
  };
}

export function makeMeetings(count = 16, overrides: Record<string, unknown> = {}) {
  return Array.from({ length: count }, (_, i) => makeMeeting(i + 1, overrides));
}

export function makeAttendanceSession(overrides: Record<string, unknown> = {}) {
  return {
    id: SESSION_ID,
    meeting_id: MEETING_ID,
    status: 'OPEN',
    opened_at: '2026-11-30T02:00:00.000Z',
    closed_at: null,
    tolerance_minutes: 15,
    ...overrides,
  };
}

export function makeAttendanceRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: RECORD_ID,
    student_id: STUDENT_ID,
    nim: '2024001001',
    full_name: 'Dimas Arya Pratama',
    status: 'HADIR',
    recorded_at: '2026-11-30T02:05:00.000Z',
    notes: null,
    ...overrides,
  };
}

export function makeRecap(overrides: Record<string, unknown> = {}) {
  return {
    total_sessions: 4,
    total_meetings: 16,
    recap: [
      {
        student_id: STUDENT_ID,
        nim: '2024001001',
        full_name: 'Dimas Arya Pratama',
        total_hadir: 3,
        percentage: 75,
        matrix: Array.from({ length: 16 }, (_, i) => ({ meeting_number: i + 1, status: i < 3 ? 'HADIR' : null })),
      },
    ],
    ...overrides,
  };
}

export const mockMaterial = {
  id: MATERIAL_ID,
  meeting_id: MEETING_ID,
  title: 'Modul 3 — Analisis Kebutuhan',
  description: 'Bab 3',
  created_at: '2026-11-30T01:00:00.000Z',
  file: { id: 'file-1', original_name: 'modul-3.pdf', mime_type: 'application/pdf', size_bytes: 1_200_000, created_at: '2026-11-30T01:00:00.000Z' },
};

export const envelope = <T>(data: T) => ({ success: true, message: 'ok', data });
