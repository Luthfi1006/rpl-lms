/**
 * tests/mocks/timelineFixtures.ts
 *
 * Fixture payload `GET /api/timeline` untuk test integrasi Fase 1 MVP 4.
 * Bentuk mencerminkan backend (timeline.service.js — envelope `data` berisi
 * daftar item, `meta` berisi jendela waktu + `server_time`). HANYA untuk
 * test (MSW); kode produksi tidak memakai mock/fixture.
 */
import type { TimelineItem } from '../../src/types/timeline';

export const TIMELINE_CLASS_ID = 'cls-tl-1';
export const TIMELINE_CLASS_ALT_ID = 'cls-tl-2';

interface BuildOptions {
  /** Acuan waktu fixture (default: sekarang, pukul 14.00 lokal). */
  now?: Date;
  /** Sertakan item lampau (di luar rentang default backend). */
  includePast?: boolean;
}

/** Tanggal lokal offset hari + jam tertentu dari `now`, sebagai ISO UTC. */
function at(base: Date, dayOffset: number, hour: number, minute = 0): string {
  const date = new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset, hour, minute);
  return date.toISOString();
}

/**
 * Item timeline relatif terhadap `now` (default pukul 14.00 lokal):
 * - tugas lewat tenggat hari ini (OVERDUE, belum dikumpulkan)
 * - kuis berlangsung hari ini (ONGOING)
 * - pertemuan besok (UPCOMING)
 * - kuis H+3 dengan percobaan GRADED + skor (badge progres)
 * - tugas H+5 (SUBMITTED)
 * - ujian H+10 (EXAM, Mendatang)
 * - opsional pertemuan kemarin (PAST)
 */
export function buildTimelineItems({ now = defaultNow(), includePast = false }: BuildOptions = {}): TimelineItem[] {
  const items: TimelineItem[] = [];

  if (includePast) {
    items.push({
      id: 'mtg-past',
      type: 'MEETING',
      title: 'Pertemuan Lama: Sudah Selesai',
      class_id: TIMELINE_CLASS_ID,
      class_name: 'RPL A',
      course_code: 'TIF308',
      course_name: 'Rekayasa Perangkat Lunak',
      starts_at: at(now, -1, 9),
      ends_at: null,
      status: 'PAST',
      link: `/classes/${TIMELINE_CLASS_ID}/meetings`,
      meeting_number: 2,
      meta: {},
    });
  }

  items.push(
    {
      id: 'asg-overdue',
      type: 'ASSIGNMENT',
      title: 'Tugas 01: Dokumen SRS',
      class_id: TIMELINE_CLASS_ID,
      class_name: 'RPL A',
      course_code: 'TIF308',
      course_name: 'Rekayasa Perangkat Lunak',
      starts_at: at(now, 0, 7),
      ends_at: null,
      status: 'OVERDUE',
      link: `/classes/${TIMELINE_CLASS_ID}/assignments/asg-overdue`,
      meeting_number: 3,
      meta: { submission_status: 'NOT_SUBMITTED' },
    },
    {
      id: 'quiz-ongoing',
      type: 'QUIZ',
      title: 'Kuis CPMK-1: Sharding',
      class_id: TIMELINE_CLASS_ID,
      class_name: 'RPL A',
      course_code: 'TIF308',
      course_name: 'Rekayasa Perangkat Lunak',
      starts_at: at(now, 0, 13),
      ends_at: at(now, 0, 15),
      status: 'ONGOING',
      link: `/classes/${TIMELINE_CLASS_ID}/quizzes/quiz-1`,
      meeting_number: 4,
      meta: { attempt_status: null, score: null },
    },
    {
      id: 'quiz-graded',
      type: 'QUIZ',
      title: 'Kuis CPMK-2: Replikasi',
      class_id: TIMELINE_CLASS_ID,
      class_name: 'RPL A',
      course_code: 'TIF308',
      course_name: 'Rekayasa Perangkat Lunak',
      starts_at: at(now, 3, 9),
      ends_at: at(now, 3, 10),
      status: 'UPCOMING',
      link: `/classes/${TIMELINE_CLASS_ID}/quizzes/quiz-2`,
      meeting_number: 5,
      meta: { attempt_status: 'GRADED', score: 87.5 },
    },
    {
      id: 'mtg-tomorrow',
      type: 'MEETING',
      title: 'Pertemuan 5: Arsitektur Microservices',
      class_id: TIMELINE_CLASS_ID,
      class_name: 'RPL A',
      course_code: 'TIF308',
      course_name: 'Rekayasa Perangkat Lunak',
      starts_at: at(now, 1, 9),
      ends_at: null,
      status: 'UPCOMING',
      link: `/classes/${TIMELINE_CLASS_ID}/meetings`,
      meeting_number: 5,
      meta: {},
    },
    {
      id: 'asg-next-week',
      type: 'ASSIGNMENT',
      title: 'Tugas 02: Desain API Gateway',
      class_id: TIMELINE_CLASS_ALT_ID,
      class_name: 'Web B',
      course_code: 'TIF312',
      course_name: 'Pemrograman Web',
      starts_at: at(now, 5, 23, 59),
      ends_at: null,
      status: 'UPCOMING',
      link: `/classes/${TIMELINE_CLASS_ALT_ID}/assignments/asg-next-week`,
      meeting_number: 6,
      meta: { submission_status: 'SUBMITTED' },
    },
    {
      id: 'exam-far',
      type: 'EXAM',
      title: 'Ujian Tengah Semester',
      class_id: TIMELINE_CLASS_ID,
      class_name: 'RPL A',
      course_code: 'TIF308',
      course_name: 'Rekayasa Perangkat Lunak',
      starts_at: at(now, 10, 8),
      ends_at: null,
      status: 'UPCOMING',
      link: `/classes/${TIMELINE_CLASS_ID}/meetings`,
      meeting_number: 8,
      meta: { exam_type: 'UTS' },
    }
  );

  return items;
}

/** `now` default fixture: hari ini pukul 14.00 waktu lokal. */
export function defaultNow(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 14, 0, 0, 0);
}

/** Envelope `GET /timeline` — daftar pada `data`, jendela waktu pada `meta`. */
export function timelineResponse(items: TimelineItem[], now: Date = new Date()) {
  return {
    success: true,
    message: 'Timeline berhasil diambil',
    data: items,
    meta: {
      from: now.toISOString(),
      to: new Date(now.getTime() + 30 * 86_400_000).toISOString(),
      server_time: now.toISOString(),
    },
  };
}

/** Baris `GET /classes` untuk dropdown filter kelas. */
export const timelineClassRows = [
  {
    id: TIMELINE_CLASS_ID,
    name: 'RPL A',
    academic_year: '2026/2027',
    semester: 'GANJIL',
    capacity: 40,
    enrolled_count: 32,
    total_meetings: 16,
    course: { id: 'crs-1', code: 'TIF308', name: 'Rekayasa Perangkat Lunak', credits: 3 },
    lecturer: { id: 'lct-1', nidn: null, nip: null, full_name: 'Budi Santoso', formatted_name: 'Budi Santoso, M.Kom.' },
  },
  {
    id: TIMELINE_CLASS_ALT_ID,
    name: 'Web B',
    academic_year: '2026/2027',
    semester: 'GANJIL',
    capacity: 40,
    enrolled_count: 28,
    total_meetings: 16,
    course: { id: 'crs-2', code: 'TIF312', name: 'Pemrograman Web', credits: 3 },
    lecturer: { id: 'lct-2', nidn: null, nip: null, full_name: 'Nina Kartika', formatted_name: 'Nina Kartika, M.T.' },
  },
];
