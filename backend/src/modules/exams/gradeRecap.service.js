import prisma from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { ROLES } from '../../constants/roles.js';
import {
  ACADEMIC,
  computeFinalGrade,
  computeWeightedAssignmentScore,
  roundAcademicValue,
} from '../../constants/academic.js';
import { ASSESSMENT_TYPE, EXAM_ASSESSMENT_TYPES } from '../../constants/quiz.js';
import { ConfigService } from '../config/config.service.js';
import { ensureCanReadClass, getStudentRecordOrThrow } from '../../utils/ownership.js';
import { buildCsv, sanitizeFilenamePart } from '../../utils/csv.js';
import { computeEligibility } from './examEligibility.service.js';
import { assertAcademicFilter } from './academicFilter.js';

/** Batas baris ekspor agar tidak membebani memori/proses. */
export const GRADE_RECAP_EXPORT_ROW_LIMIT = 10000;

/**
 * Rata-rata berbobot komponen tugas.
 *
 * Aturan eksplisit (menutup ambiguitas "null vs 0"):
 *   - tidak ada tugas terbit                     → `null` (belum ada aktivitas);
 *   - ada tugas terbit, tidak ada submission     → `0`    (aktivitas ada, tidak dikumpulkan);
 *   - submission ada tetapi belum ada yang dinilai → `null` (menunggu penilaian);
 *   - sebagian submission sudah dinilai          → rata-rata berbobot dari yang dinilai.
 *
 * @param {object} params
 * @param {Array<{id: string, weight_percentage: number|string}>} params.publishedAssignments
 * @param {Array<{assignment_id: string, score: number|string|null}>} params.submissions
 * @returns {number|null}
 */
export function computeAssignmentComponent({ publishedAssignments, submissions }) {
  if (!Array.isArray(publishedAssignments) || publishedAssignments.length === 0) {
    return null;
  }

  const weightByAssignment = new Map(
    publishedAssignments.map((assignment) => [assignment.id, Number(assignment.weight_percentage)])
  );

  const relevant = (submissions ?? []).filter((submission) => weightByAssignment.has(submission.assignment_id));
  if (relevant.length === 0) {
    return 0;
  }

  return computeWeightedAssignmentScore(
    relevant.map((submission) => ({
      score: submission.score === null || submission.score === undefined ? null : Number(submission.score),
      weight_percentage: weightByAssignment.get(submission.assignment_id),
    }))
  );
}

/**
 * Komponen kuis: rata-rata skor kuis terbit.
 *
 *   - tidak ada kuis terbit            → `null`;
 *   - ada kuis terbit, tanpa attempt   → `0`;
 *   - ada attempt yang belum dinilai   → `null` (menunggu penilaian esai);
 *   - seluruh attempt sudah dinilai    → rata-rata skor.
 *
 * @param {object} params
 * @param {Array<{id: string}>} params.publishedQuizzes
 * @param {Array<{quiz_id: string, score: number|string|null}>} params.attempts
 * @returns {number|null}
 */
export function computeQuizComponent({ publishedQuizzes, attempts }) {
  if (!Array.isArray(publishedQuizzes) || publishedQuizzes.length === 0) {
    return null;
  }

  const quizIds = new Set(publishedQuizzes.map((quiz) => quiz.id));
  const relevant = (attempts ?? []).filter((attempt) => quizIds.has(attempt.quiz_id));

  if (relevant.length === 0) return 0;
  if (relevant.some((attempt) => attempt.score === null || attempt.score === undefined)) return null;

  const total = relevant.reduce((sum, attempt) => sum + Number(attempt.score), 0);
  return roundAcademicValue(total / relevant.length);
}

/**
 * Komponen presensi.
 *
 *   - belum ada sesi presensi yang dibuka → `null` (tidak ada aktivitas);
 *   - ada sesi → persentase HADIR (denominator seluruh sesi kelas, sama dengan
 *     rekap presensi MVP 2).
 *
 * @param {object} params
 * @param {number} params.attended jumlah HADIR
 * @param {number} params.totalSessions jumlah sesi yang pernah dibuka
 * @returns {number|null}
 */
export function computeAttendanceComponent({ attended, totalSessions }) {
  if (!totalSessions || totalSessions <= 0) return null;
  return roundAcademicValue((Number(attended) / Number(totalSessions)) * 100);
}

/**
 * Komponen nilai UTS/UAS dari attempt mahasiswa.
 *
 *   - ujian belum dibuat                          → `null`;
 *   - ujian ada tetapi belum ada attempt          → `null`;
 *   - attempt ada tetapi belum dinilai            → `null`;
 *   - attempt sudah dinilai                       → skor.
 *
 * @param {object} params
 * @param {string|null} params.examId
 * @param {Array<{quiz_id: string, score: number|string|null}>} params.attempts
 * @returns {number|null}
 */
export function computeExamComponent({ examId, attempts }) {
  if (!examId) return null;
  const attempt = (attempts ?? []).find((row) => row.quiz_id === examId);
  if (!attempt || attempt.score === null || attempt.score === undefined) return null;
  return roundAcademicValue(Number(attempt.score));
}

function studentDisplayName(student) {
  return student?.user?.profile?.full_name || student?.user?.username || student?.nim || '';
}

function buildRecordIndex(sessions) {
  const map = new Map();
  for (const session of sessions) {
    for (const record of session.records ?? []) {
      map.set(`${session.id}:${record.student_id}`, record.status);
    }
  }
  return map;
}

function countAttendance(sessions, recordIndex, studentId) {
  let attended = 0;
  for (const session of sessions) {
    if (recordIndex.get(`${session.id}:${studentId}`) === 'HADIR') attended += 1;
  }
  return attended;
}

function countPreExamAttendance(sessions, recordIndex, studentId, examMeetingNumber) {
  let attended = 0;
  let totalSessions = 0;
  for (const session of sessions) {
    if (session.meeting.is_exam) continue;
    if (session.meeting.meeting_number >= examMeetingNumber) continue;
    totalSessions += 1;
    if (recordIndex.get(`${session.id}:${studentId}`) === 'HADIR') attended += 1;
  }
  return { attended, totalSessions };
}

function groupBy(items, keySelector) {
  const map = new Map();
  for (const item of items) {
    const key = keySelector(item);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return map;
}

/**
 * Layanan rekap nilai akhir per kelas (FR-043, MVP 5 Fase 3).
 *
 * Read-only: tidak menulis audit maupun mengubah data. Seluruh perhitungan
 * memakai data yang sudah ada (tugas, submission, kuis, attempt ujian, dan
 * presensi), dengan query yang dibatasi pada satu kelas.
 */
export class GradeRecapService {
  static async #loadClassOrThrow(classId) {
    const classRow = await prisma.class.findUnique({
      where: { id: classId },
      include: {
        lecturer: true,
        course: { select: { id: true, code: true, name: true } },
        enrollments: {
          orderBy: { student: { nim: 'asc' } },
          include: {
            student: {
              include: {
                user: {
                  select: {
                    username: true,
                    profile: { select: { full_name: true } },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!classRow) throw new AppError('Kelas perkuliahan tidak ditemukan', 404);
    return classRow;
  }

  static #scopeEnrollments(classRow, user, studentRecord) {
    if (user.role !== ROLES.MAHASISWA) return classRow.enrollments;
    if (!studentRecord) throw new AppError('Data mahasiswa tidak ditemukan', 404);
    return classRow.enrollments.filter((enrollment) => enrollment.student_id === studentRecord.id);
  }

  /**
   * Ambil rekap nilai lengkap untuk satu kelas.
   *
   * @param {object} params
   * @param {string} params.classId
   * @param {object} params.user pengguna terautentikasi
   * @param {{academic_year?: string, semester?: string}} [params.filters]
   * @returns {Promise<{data: object, meta: object}>}
   */
  static async getGradeRecap({ classId, user, filters = {} }) {
    const classRow = await this.#loadClassOrThrow(classId);
    await ensureCanReadClass({ user, classRecord: classRow, classId });
    assertAcademicFilter(classRow, filters);

    const studentRecord = user.role === ROLES.MAHASISWA ? await getStudentRecordOrThrow(user.id) : null;
    const enrollments = this.#scopeEnrollments(classRow, user, studentRecord);
    const studentIds = enrollments.map((enrollment) => enrollment.student_id);

    const [
      threshold,
      sessions,
      publishedAssignments,
      submissions,
      publishedQuizzes,
      quizAttempts,
      exams,
      examAttempts,
    ] = await Promise.all([
      ConfigService.getAttendanceThreshold(),
      prisma.attendanceSession.findMany({
        where: { meeting: { class_id: classId } },
        select: {
          id: true,
          meeting: { select: { meeting_number: true, is_exam: true } },
          records: {
            where: { student_id: { in: studentIds } },
            select: { student_id: true, status: true },
          },
        },
      }),
      prisma.assignment.findMany({
        where: { meeting: { class_id: classId }, is_published: true },
        select: { id: true, weight_percentage: true },
      }),
      prisma.submission.findMany({
        where: {
          student_id: { in: studentIds },
          assignment: { meeting: { class_id: classId }, is_published: true },
        },
        select: { assignment_id: true, student_id: true, score: true },
      }),
      prisma.quiz.findMany({
        where: {
          meeting: { class_id: classId },
          is_published: true,
          assessment_type: ASSESSMENT_TYPE.QUIZ,
        },
        select: { id: true },
      }),
      prisma.quizAttempt.findMany({
        where: {
          student_id: { in: studentIds },
          quiz: {
            meeting: { class_id: classId },
            is_published: true,
            assessment_type: ASSESSMENT_TYPE.QUIZ,
          },
        },
        select: { quiz_id: true, student_id: true, status: true, score: true },
      }),
      prisma.quiz.findMany({
        where: {
          meeting: { class_id: classId },
          assessment_type: { in: [...EXAM_ASSESSMENT_TYPES] },
        },
        select: {
          id: true,
          assessment_type: true,
          is_published: true,
          meeting: { select: { meeting_number: true } },
        },
        orderBy: { created_at: 'asc' },
      }),
      prisma.quizAttempt.findMany({
        where: {
          student_id: { in: studentIds },
          quiz: {
            meeting: { class_id: classId },
            assessment_type: { in: [...EXAM_ASSESSMENT_TYPES] },
          },
        },
        select: { quiz_id: true, student_id: true, status: true, score: true },
      }),
    ]);

    const recordIndex = buildRecordIndex(sessions);
    const submissionsByStudent = groupBy(submissions, (row) => row.student_id);
    const quizAttemptsByStudent = groupBy(quizAttempts, (row) => row.student_id);
    const examAttemptsByStudent = groupBy(examAttempts, (row) => row.student_id);

    // Satu ujian per jenis; baris pertama dipertahankan bila ada data legacy.
    const examByType = new Map();
    for (const exam of exams) {
      if (!examByType.has(exam.assessment_type)) examByType.set(exam.assessment_type, exam);
    }

    const items = enrollments.map((enrollment) => {
      const student = enrollment.student;
      const studentId = enrollment.student_id;

      const studentSubmissions = submissionsByStudent.get(studentId) ?? [];
      const studentQuizAttempts = quizAttemptsByStudent.get(studentId) ?? [];
      const studentExamAttempts = examAttemptsByStudent.get(studentId) ?? [];

      const examIdByType = {
        uts: examByType.get(ASSESSMENT_TYPE.UTS)?.id ?? null,
        uas: examByType.get(ASSESSMENT_TYPE.UAS)?.id ?? null,
      };

      const components = {
        assignment: computeAssignmentComponent({
          publishedAssignments,
          submissions: studentSubmissions,
        }),
        quiz: computeQuizComponent({
          publishedQuizzes,
          attempts: studentQuizAttempts,
        }),
        attendance: computeAttendanceComponent({
          attended: countAttendance(sessions, recordIndex, studentId),
          totalSessions: sessions.length,
        }),
        uts: computeExamComponent({ examId: examIdByType.uts, attempts: studentExamAttempts }),
        uas: computeExamComponent({ examId: examIdByType.uas, attempts: studentExamAttempts }),
      };

      const { final_score: finalScore, is_complete: isComplete } = computeFinalGrade(components);

      const eligibility = { uts: null, uas: null };
      for (const type of EXAM_ASSESSMENT_TYPES) {
        const exam = examByType.get(type);
        if (!exam) continue;
        // Mahasiswa tidak boleh melihat eligibility ujian yang belum terbit.
        if (user.role === ROLES.MAHASISWA && !exam.is_published) continue;

        const { attended, totalSessions } = countPreExamAttendance(
          sessions,
          recordIndex,
          studentId,
          exam.meeting.meeting_number
        );
        eligibility[type.toLowerCase()] = {
          exam_id: exam.id,
          ...computeEligibility({ attended, totalSessions, thresholdPercentage: threshold }),
        };
      }

      return {
        student_id: studentId,
        nim: student.nim,
        full_name: studentDisplayName(student),
        components,
        final_score: finalScore,
        is_complete: isComplete,
        eligibility,
      };
    });

    const generatedAt = new Date().toISOString();

    return {
      data: {
        class_id: classRow.id,
        class_name: classRow.name,
        course: {
          id: classRow.course.id,
          code: classRow.course.code,
          name: classRow.course.name,
        },
        academic_year: classRow.academic_year,
        semester: classRow.semester,
        weights: { ...ACADEMIC.GRADE_WEIGHTS },
        items,
      },
      meta: {
        total_students: items.length,
        generated_at: generatedAt,
        server_time: generatedAt,
      },
    };
  }

  /**
   * Ekspor rekap nilai sebagai CSV (FR-043).
   *
   * `xlsx` belum tersedia karena dependensi `exceljs` belum disetujui
   * (Keputusan 8) — endpoint mengembalikan `400` yang eksplisit, bukan `500`.
   *
   * @param {object} params
   * @param {string} params.classId
   * @param {object} params.user Dosen pengampu/Admin
   * @param {{format?: 'csv'|'xlsx', academic_year?: string, semester?: string}} [params.filters]
   * @returns {Promise<{filename: string, csv: string}>}
   */
  static async exportGradeRecap({ classId, user, filters = {} }) {
    if (user.role === ROLES.MAHASISWA) {
      throw new AppError('Akses ditolak: ekspor rekap nilai hanya untuk dosen pengampu atau Admin', 403);
    }

    const format = String(filters.format ?? 'csv').toLowerCase();
    if (format === 'xlsx') {
      throw new AppError('Format xlsx belum tersedia. Gunakan format=csv.', 400);
    }
    if (format !== 'csv') {
      throw new AppError("Format ekspor tidak dikenal. Pilihan yang sah: 'csv'.", 400);
    }

    const { data } = await this.getGradeRecap({ classId, user, filters });

    if (data.items.length > GRADE_RECAP_EXPORT_ROW_LIMIT) {
      throw new AppError(
        `Rekap melebihi batas ${GRADE_RECAP_EXPORT_ROW_LIMIT} baris. Persempit filter akademik.`,
        400
      );
    }

    const eligibleLabel = (entry) => {
      if (!entry) return '';
      return entry.eligible ? 'Ya' : 'Tidak';
    };

    const rows = [
      [
        'NIM',
        'Nama',
        'Tugas',
        'Kuis',
        'Presensi',
        'UTS',
        'UAS',
        'Nilai Akhir',
        'Eligible UTS',
        'Eligible UAS',
      ],
      ...data.items.map((item) => [
        item.nim,
        item.full_name,
        item.components.assignment,
        item.components.quiz,
        item.components.attendance,
        item.components.uts,
        item.components.uas,
        item.final_score,
        eligibleLabel(item.eligibility.uts),
        eligibleLabel(item.eligibility.uas),
      ]),
    ];

    const filename = [
      'rekap-nilai',
      sanitizeFilenamePart(data.course.code, 'kelas'),
      sanitizeFilenamePart(data.class_name, 'kelas'),
      sanitizeFilenamePart(data.academic_year, 'tahun'),
      sanitizeFilenamePart(data.semester, 'semester'),
    ].join('-') + '.csv';

    return { filename, csv: buildCsv(rows) };
  }
}
