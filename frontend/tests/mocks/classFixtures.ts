/**
 * tests/mocks/classFixtures.ts
 *
 * Fixture payload endpoint kelas & pertemuan untuk test integrasi Fase 1–2.
 * Bentuk mencerminkan backend (user-classes.service.js, meeting.service.js —
 * baris Prisma dengan `_count.materials`). HANYA untuk test (MSW); kode
 * produksi tidak memakai mock/fixture.
 */

export const CLASS_ID = 'cls-1';

/** Baris pertemuan mentah `GET /classes/:classId/meetings` & `GET /meetings/:id`. */
export function buildMeetings({ classId = CLASS_ID, publishedCount = 16 } = {}) {
  return Array.from({ length: 16 }, (_, index) => {
    const number = index + 1;
    const isExam = number === 8 || number === 16;
    return {
      id: `mtg-${number}`,
      class_id: classId,
      meeting_number: number,
      title:
        number === 8
          ? 'Ujian Tengah Semester'
          : number === 16
            ? 'Ujian Akhir Semester'
            : `Topik Pertemuan ${number}`,
      description: `Deskripsi pertemuan ${number}`,
      is_exam: isExam,
      exam_type: (number === 8 ? 'UTS' : number === 16 ? 'UAS' : 'NONE') as 'UTS' | 'UAS' | 'NONE',
      is_published: number <= publishedCount,
      scheduled_at: null,
      created_at: '2026-09-01T00:00:00.000Z',
      updated_at: '2026-09-01T00:00:00.000Z',
      _count: { materials: number % 3 },
      attendance_session:
        number === 3
          ? {
              id: 'ses-3',
              status: 'OPEN' as const,
              opened_at: '2026-09-21T08:00:00.000Z',
              closed_at: null,
              tolerance_minutes: 15,
            }
          : number === 2
            ? {
                id: 'ses-2',
                status: 'CLOSED' as const,
                opened_at: '2026-09-14T08:00:00.000Z',
                closed_at: '2026-09-14T09:15:00.000Z',
                tolerance_minutes: 15,
              }
            : null,
      attendance_required_percentage: isExam ? 70 : null,
    };
  });
}

/** Respons `GET /classes/:id` (mahasiswa/dosen, user-classes.service.js). */
export const classDetailPayload = {
  id: CLASS_ID,
  name: 'Kelas 3A',
  academic_year: '2026/2027',
  semester: 'ganjil',
  capacity: 40,
  enrolled_count: 35,
  total_meetings: 16,
  course: {
    id: 'course-1',
    code: 'IF301',
    name: 'Rekayasa Perangkat Lunak',
    credits: 3,
    description: 'Mata kuliah rekayasa perangkat lunak.',
  },
  lecturer: {
    id: 'd-1',
    nidn: '0612345601',
    nip: null,
    gelar_depan: 'Dr.',
    gelar_belakang: 'M.Kom.',
    full_name: 'Bayu Pratama',
    formatted_name: 'Dr. Bayu Pratama, M.Kom.',
    email: 'bayu.pratama@kampus.ac.id',
  },
  meetings: [],
};

/** Respons mentah `GET /admin/classes/:id` (baris Prisma, classes.service.js). */
export const adminClassRow = {
  id: CLASS_ID,
  name: 'Kelas 3A',
  academic_year: '2026/2027',
  semester: 'ganjil',
  capacity: 40,
  course: {
    id: 'course-1',
    code: 'IF301',
    name: 'Rekayasa Perangkat Lunak',
    credits: 3,
    is_active: true,
  },
  lecturer: {
    id: 'd-1',
    nidn: '0612345601',
    nip: null,
    gelar_depan: 'Dr.',
    gelar_belakang: 'M.Kom.',
    user: {
      id: 'u-2',
      username: 'bayu',
      email: 'bayu.pratama@kampus.ac.id',
      profile: { full_name: 'Bayu Pratama' },
    },
  },
  _count: { enrollments: 35 },
};
