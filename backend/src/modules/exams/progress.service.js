import prisma from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { ROLES } from '../../constants/roles.js';
import { roundAcademicValue } from '../../constants/academic.js';
import { ASSESSMENT_TYPE, EXAM_ASSESSMENT_TYPES, QUIZ_ATTEMPT_STATUS } from '../../constants/quiz.js';
import { ensureCanReadClass, getStudentRecordOrThrow } from '../../utils/ownership.js';
import { assertAcademicFilter } from './academicFilter.js';

/**
 * Status attempt yang dianggap "selesai" untuk indikator progres.
 * Attempt `IN_PROGRESS` belum diselesaikan sehingga tidak dihitung.
 */
const COMPLETED_ATTEMPT_STATUSES = new Set([
  QUIZ_ATTEMPT_STATUS.SUBMITTED,
  QUIZ_ATTEMPT_STATUS.GRADED,
]);

/**
 * Hitung persentase penyelesaian satu kategori aktivitas.
 *
 * @param {number} completed
 * @param {number} total
 * @returns {{completed: number, total: number, percentage: number|null}}
 */
export function buildProgressCategory(completed, total) {
  return {
    completed,
    total,
    percentage: total > 0 ? roundAcademicValue((completed / total) * 100) : null,
  };
}

/**
 * Rata-rata persentase kategori yang memiliki aktivitas.
 *
 * Kategori tanpa aktivitas (`total = 0`, `percentage = null`) tidak
 * diperhitungkan agar tidak menurunkan progres secara artifisial.
 *
 * @param {Array<{percentage: number|null}>} categories
 * @returns {number|null}
 */
export function computeOverallProgress(categories) {
  const values = categories
    .map((category) => category?.percentage)
    .filter((value) => value !== null && value !== undefined);
  if (values.length === 0) return null;
  return roundAcademicValue(values.reduce((sum, value) => sum + Number(value), 0) / values.length);
}

function studentDisplayName(student) {
  return student?.user?.profile?.full_name || student?.user?.username || student?.nim || '';
}

/**
 * Layanan progres pembelajaran per kelas (FR-028, MVP 5 Fase 3).
 *
 * Read-only. "Completed" berarti aktivitas benar-benar diselesaikan:
 * presensi HADIR, submission terkumpul, dan attempt kuis/ujian yang sudah
 * disubmit/dinilai. Aktivitas `IN_PROGRESS` tidak dihitung selesai.
 */
export class ProgressService {
  /**
   * @param {object} params
   * @param {string} params.classId
   * @param {object} params.user pengguna terautentikasi
   * @param {{academic_year?: string, semester?: string}} [params.filters]
   * @returns {Promise<{data: object, meta: object}>}
   */
  static async getProgress({ classId, user, filters = {} }) {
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
    await ensureCanReadClass({ user, classRecord: classRow, classId });
    assertAcademicFilter(classRow, filters);

    let enrollments = classRow.enrollments;
    if (user.role === ROLES.MAHASISWA) {
      const student = await getStudentRecordOrThrow(user.id);
      enrollments = enrollments.filter((enrollment) => enrollment.student_id === student.id);
    }

    const studentIds = enrollments.map((enrollment) => enrollment.student_id);

    const [sessions, publishedAssignments, submissions, publishedQuizzes, quizAttempts, publishedExams, examAttempts] =
      await Promise.all([
        prisma.attendanceSession.findMany({
          where: { meeting: { class_id: classId } },
          select: {
            id: true,
            records: {
              where: { student_id: { in: studentIds } },
              select: { student_id: true, status: true },
            },
          },
        }),
        prisma.assignment.findMany({
          where: { meeting: { class_id: classId }, is_published: true },
          select: { id: true },
        }),
        prisma.submission.findMany({
          where: {
            student_id: { in: studentIds },
            assignment: { meeting: { class_id: classId }, is_published: true },
          },
          select: { assignment_id: true, student_id: true },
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
          select: { quiz_id: true, student_id: true, status: true },
        }),
        prisma.quiz.findMany({
          where: {
            meeting: { class_id: classId },
            is_published: true,
            assessment_type: { in: [...EXAM_ASSESSMENT_TYPES] },
          },
          select: { id: true },
        }),
        prisma.quizAttempt.findMany({
          where: {
            student_id: { in: studentIds },
            quiz: {
              meeting: { class_id: classId },
              is_published: true,
              assessment_type: { in: [...EXAM_ASSESSMENT_TYPES] },
            },
          },
          select: { quiz_id: true, student_id: true, status: true },
        }),
      ]);

    const attendedByStudent = new Map();
    for (const session of sessions) {
      for (const record of session.records ?? []) {
        if (record.status !== 'HADIR') continue;
        attendedByStudent.set(record.student_id, (attendedByStudent.get(record.student_id) ?? 0) + 1);
      }
    }

    const submittedAssignmentIds = new Map();
    for (const submission of submissions) {
      if (!submittedAssignmentIds.has(submission.student_id)) {
        submittedAssignmentIds.set(submission.student_id, new Set());
      }
      submittedAssignmentIds.get(submission.student_id).add(submission.assignment_id);
    }

    const completedQuizCounts = new Map();
    for (const attempt of quizAttempts) {
      if (!COMPLETED_ATTEMPT_STATUSES.has(attempt.status)) continue;
      if (!completedQuizCounts.has(attempt.student_id)) {
        completedQuizCounts.set(attempt.student_id, new Set());
      }
      completedQuizCounts.get(attempt.student_id).add(attempt.quiz_id);
    }

    const completedExamCounts = new Map();
    for (const attempt of examAttempts) {
      if (!COMPLETED_ATTEMPT_STATUSES.has(attempt.status)) continue;
      if (!completedExamCounts.has(attempt.student_id)) {
        completedExamCounts.set(attempt.student_id, new Set());
      }
      completedExamCounts.get(attempt.student_id).add(attempt.quiz_id);
    }

    const items = enrollments.map((enrollment) => {
      const studentId = enrollment.student_id;
      const student = enrollment.student;

      const attendance = buildProgressCategory(
        Math.min(attendedByStudent.get(studentId) ?? 0, sessions.length),
        sessions.length
      );
      const assignments = buildProgressCategory(
        submittedAssignmentIds.get(studentId)?.size ?? 0,
        publishedAssignments.length
      );
      const quizzes = buildProgressCategory(
        completedQuizCounts.get(studentId)?.size ?? 0,
        publishedQuizzes.length
      );
      const exams = buildProgressCategory(
        completedExamCounts.get(studentId)?.size ?? 0,
        publishedExams.length
      );

      return {
        student_id: studentId,
        nim: student.nim,
        full_name: studentDisplayName(student),
        progress: { attendance, assignments, quizzes, exams },
        overall_percentage: computeOverallProgress([attendance, assignments, quizzes, exams]),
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
        items,
      },
      meta: {
        total_students: items.length,
        generated_at: generatedAt,
        server_time: generatedAt,
      },
    };
  }
}
