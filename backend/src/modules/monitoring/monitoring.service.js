import prisma from '../../config/prisma.js';
import { roundAcademicValue } from '../../constants/academic.js';
import {
  ASSESSMENT_TYPE,
  EXAM_ASSESSMENT_TYPES,
  QUIZ_ATTEMPT_STATUS,
} from '../../constants/quiz.js';
import { formatLecturerName } from '../../utils/format.js';
import { ConfigService } from '../config/config.service.js';

/** Jumlah baris feed aktivitas terbaru pada respons monitoring. */
export const MONITORING_RECENT_ACTIVITY_LIMIT = 20;

/** Status attempt yang dianggap selesai (FR-028). */
const COMPLETED_ATTEMPT_STATUSES = [
  QUIZ_ATTEMPT_STATUS.SUBMITTED,
  QUIZ_ATTEMPT_STATUS.GRADED,
];

/**
 * Persentase aman: `null` bila penyebut tidak ada, bukan `0` palsu.
 *
 * @param {number} completed jumlah selesai
 * @param {number} expected jumlah yang diharapkan
 * @returns {number|null}
 */
function computeRate(completed, expected) {
  if (!expected || expected <= 0) return null;
  return roundAcademicValue((Number(completed) / Number(expected)) * 100);
}

/**
 * Rata-rata persentase kehadiran per mahasiswa dalam satu kelas.
 *
 * Denominator = sesi presensi yang pernah dibuka (konsisten rekap MVP 2).
 * Mahasiswa tanpa catatan dihitung 0% (fail-closed, sejalan gatekeeping).
 * Mengembalikan `null` bila kelas belum memiliki mahasiswa.
 *
 * @param {object} params
 * @param {string[]} params.studentIds mahasiswa terdaftar
 * @param {Map<string, number>} params.attendedByStudent jumlah HADIR per mahasiswa
 * @param {number} params.totalSessions jumlah sesi yang pernah dibuka
 * @returns {{average: number|null, percentages: number[]}}
 */
function summarizeAttendance({ studentIds, attendedByStudent, totalSessions }) {
  if (studentIds.length === 0) {
    return { average: null, percentages: [] };
  }

  const percentages = studentIds.map((studentId) => {
    const attended = attendedByStudent.get(studentId) ?? 0;
    if (!totalSessions || totalSessions <= 0) return 0;
    return roundAcademicValue((attended / totalSessions) * 100);
  });

  const total = percentages.reduce((sum, value) => sum + value, 0);
  return {
    average: roundAcademicValue(total / percentages.length),
    percentages,
  };
}

/**
 * Layanan agregasi monitoring lintas kelas untuk Admin (FR-051).
 *
 * Read-only: tidak menulis audit maupun memutasi data. Seluruh metrik
 * dihitung dari tabel yang sudah ada (kelas, enrollment, tugas, submission,
 * kuis/ujian, attempt, dan presensi) tanpa materialized view (Keputusan 9).
 */
export class MonitoringService {
  /**
   * Ambil ringkasan monitoring, tabel kelas terpaginasi, dan feed aktivitas.
   *
   * @param {object} [filters]
   * @param {string} [filters.academic_year] filter tahun akademik
   * @param {'ganjil'|'genap'} [filters.semester] filter semester
   * @param {number} [filters.page=1]
   * @param {number} [filters.limit=20]
   * @returns {Promise<{data: object, meta: object}>}
   */
  static async getMonitoring({ academic_year, semester, page = 1, limit = 20 } = {}) {
    const currentPage = Math.max(1, Number(page) || 1);
    const take = Math.min(100, Math.max(1, Number(limit) || 20));

    const classWhere = {};
    if (academic_year) classWhere.academic_year = academic_year;
    if (semester) classWhere.semester = semester;

    const [threshold, classes, recentActivity] = await Promise.all([
      ConfigService.getAttendanceThreshold(),
      prisma.class.findMany({
        where: classWhere,
        orderBy: [{ academic_year: 'desc' }, { semester: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          academic_year: true,
          semester: true,
          course: { select: { code: true, name: true } },
          lecturer: {
            select: {
              id: true,
              gelar_depan: true,
              gelar_belakang: true,
              user: {
                select: { profile: { select: { full_name: true } } },
              },
            },
          },
          enrollments: { select: { student_id: true } },
        },
      }),
      prisma.auditLog.findMany({
        take: MONITORING_RECENT_ACTIVITY_LIMIT,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          action: true,
          entity: true,
          entity_id: true,
          created_at: true,
          user: {
            select: {
              username: true,
              role: true,
              profile: { select: { full_name: true } },
            },
          },
        },
      }),
    ]);

    const classIds = classes.map((classRow) => classRow.id);
    const studentIdsByClass = new Map(
      classes.map((classRow) => [
        classRow.id,
        classRow.enrollments.map((enrollment) => enrollment.student_id),
      ])
    );
    const allStudentIds = [...new Set([...studentIdsByClass.values()].flat())];

    const [sessions, assignments, quizzes, submissions, attempts] = classIds.length
      ? await Promise.all([
          prisma.attendanceSession.findMany({
            where: { meeting: { class_id: { in: classIds } } },
            select: {
              id: true,
              meeting: { select: { class_id: true } },
              records: { select: { student_id: true, status: true } },
            },
          }),
          prisma.assignment.findMany({
            where: {
              meeting: { class_id: { in: classIds } },
              is_published: true,
            },
            select: { id: true, meeting: { select: { class_id: true } } },
          }),
          prisma.quiz.findMany({
            where: {
              meeting: { class_id: { in: classIds } },
              is_published: true,
            },
            select: {
              id: true,
              assessment_type: true,
              meeting: { select: { class_id: true } },
            },
          }),
          allStudentIds.length
            ? prisma.submission.findMany({
                where: {
                  student_id: { in: allStudentIds },
                  assignment: {
                    meeting: { class_id: { in: classIds } },
                    is_published: true,
                  },
                },
                select: { assignment_id: true, student_id: true },
              })
            : [],
          allStudentIds.length
            ? prisma.quizAttempt.findMany({
                where: {
                  student_id: { in: allStudentIds },
                  status: { in: COMPLETED_ATTEMPT_STATUSES },
                  quiz: {
                    meeting: { class_id: { in: classIds } },
                    is_published: true,
                  },
                },
                select: { quiz_id: true, student_id: true },
              })
            : [],
        ])
      : [[], [], [], [], []];

    // --- Indeks per kelas -------------------------------------------------
    const sessionCountByClass = new Map();
    const attendedByClass = new Map(); // classId -> Map(studentId -> HADIR)
    for (const session of sessions) {
      const classId = session.meeting.class_id;
      sessionCountByClass.set(classId, (sessionCountByClass.get(classId) ?? 0) + 1);

      if (!attendedByClass.has(classId)) attendedByClass.set(classId, new Map());
      const attendedByStudent = attendedByClass.get(classId);
      for (const record of session.records) {
        if (record.status !== 'HADIR') continue;
        attendedByStudent.set(
          record.student_id,
          (attendedByStudent.get(record.student_id) ?? 0) + 1
        );
      }
    }

    const assignmentClass = new Map(
      assignments.map((assignment) => [assignment.id, assignment.meeting.class_id])
    );
    const quizClass = new Map(
      quizzes.map((quiz) => [quiz.id, quiz.meeting.class_id])
    );
    const quizById = new Map(quizzes.map((quiz) => [quiz.id, quiz]));

    const publishedAssignmentsByClass = new Map();
    for (const assignment of assignments) {
      const classId = assignment.meeting.class_id;
      publishedAssignmentsByClass.set(
        classId,
        (publishedAssignmentsByClass.get(classId) ?? 0) + 1
      );
    }

    const publishedQuizzesByClass = new Map();
    const publishedExamsByClass = new Map();
    for (const quiz of quizzes) {
      const classId = quiz.meeting.class_id;
      const target = EXAM_ASSESSMENT_TYPES.includes(quiz.assessment_type)
        ? publishedExamsByClass
        : publishedQuizzesByClass;
      target.set(classId, (target.get(classId) ?? 0) + 1);
    }

    const submittedByClass = new Map();
    for (const submission of submissions) {
      const classId = assignmentClass.get(submission.assignment_id);
      if (!classId) continue;
      submittedByClass.set(classId, (submittedByClass.get(classId) ?? 0) + 1);
    }

    const completedQuizByClass = new Map();
    const completedExamByClass = new Map();
    for (const attempt of attempts) {
      const classId = quizClass.get(attempt.quiz_id);
      if (!classId) continue;
      const quiz = quizById.get(attempt.quiz_id);
      const target = quiz && EXAM_ASSESSMENT_TYPES.includes(quiz.assessment_type)
        ? completedExamByClass
        : completedQuizByClass;
      target.set(classId, (target.get(classId) ?? 0) + 1);
    }

    // --- Baris kelas ------------------------------------------------------
    let totalEnrollments = 0;
    let totalSubmitted = 0;
    let totalAssignmentSlots = 0;
    let totalQuizSlots = 0;
    let totalCompletedQuizzes = 0;
    let totalExamSlots = 0;
    let totalCompletedExams = 0;
    let totalAtRisk = 0;
    let attendanceSum = 0;
    let attendanceCount = 0;

    const classRows = classes.map((classRow) => {
      const studentIds = studentIdsByClass.get(classRow.id) ?? [];
      const enrolled = studentIds.length;
      totalEnrollments += enrolled;

      const publishedAssignments = publishedAssignmentsByClass.get(classRow.id) ?? 0;
      const submitted = submittedByClass.get(classRow.id) ?? 0;
      const assignmentSlots = publishedAssignments * enrolled;
      totalAssignmentSlots += assignmentSlots;
      totalSubmitted += submitted;

      const publishedQuizzes = publishedQuizzesByClass.get(classRow.id) ?? 0;
      const completedQuizzes = completedQuizByClass.get(classRow.id) ?? 0;
      const quizSlots = publishedQuizzes * enrolled;
      totalQuizSlots += quizSlots;
      totalCompletedQuizzes += completedQuizzes;

      const publishedExams = publishedExamsByClass.get(classRow.id) ?? 0;
      const completedExams = completedExamByClass.get(classRow.id) ?? 0;
      const examSlots = publishedExams * enrolled;
      totalExamSlots += examSlots;
      totalCompletedExams += completedExams;

      const attendance = summarizeAttendance({
        studentIds,
        attendedByStudent: attendedByClass.get(classRow.id) ?? new Map(),
        totalSessions: sessionCountByClass.get(classRow.id) ?? 0,
      });
      const atRisk = attendance.percentages.filter((value) => value < threshold).length;
      totalAtRisk += atRisk;
      attendanceSum += attendance.percentages.reduce((sum, value) => sum + value, 0);
      attendanceCount += attendance.percentages.length;

      return {
        class_id: classRow.id,
        course: classRow.course.code,
        course_name: classRow.course.name,
        class_name: classRow.name,
        academic_year: classRow.academic_year,
        semester: classRow.semester,
        lecturer: formatLecturerName(classRow.lecturer),
        enrolled,
        submission_rate: computeRate(submitted, assignmentSlots),
        quiz_completion_rate: computeRate(completedQuizzes, quizSlots),
        exam_completion_rate: computeRate(completedExams, examSlots),
        average_attendance: attendance.average,
        at_risk: atRisk,
      };
    });

    const totalPages = Math.max(1, Math.ceil(classRows.length / take));
    const start = (currentPage - 1) * take;
    const pagedClasses = classRows.slice(start, start + take);

    const summary = {
      total_classes: classes.length,
      total_students: allStudentIds.length,
      total_lecturers: new Set(classes.map((row) => row.lecturer.id)).size,
      active_assignments: assignments.length,
      published_quizzes: quizzes.filter(
        (quiz) => quiz.assessment_type === ASSESSMENT_TYPE.QUIZ
      ).length,
      published_exams: quizzes.filter((quiz) =>
        EXAM_ASSESSMENT_TYPES.includes(quiz.assessment_type)
      ).length,
      submission_rate: computeRate(totalSubmitted, totalAssignmentSlots),
      quiz_completion_rate: computeRate(totalCompletedQuizzes, totalQuizSlots),
      exam_completion_rate: computeRate(totalCompletedExams, totalExamSlots),
      average_attendance_percentage:
        attendanceCount > 0 ? roundAcademicValue(attendanceSum / attendanceCount) : null,
      at_risk_students: totalAtRisk,
    };

    const serverTime = new Date().toISOString();

    return {
      data: {
        summary,
        classes: pagedClasses,
        recent_activity: recentActivity.map((log) => ({
          id: log.id,
          action: log.action,
          entity: log.entity,
          entity_id: log.entity_id,
          user: log.user
            ? {
                username: log.user.username,
                role: log.user.role,
                full_name: log.user.profile?.full_name ?? null,
              }
            : null,
          created_at: log.created_at,
        })),
      },
      meta: {
        page: currentPage,
        limit: take,
        total: classRows.length,
        total_pages: totalPages,
        has_next_page: currentPage < totalPages,
        has_prev_page: currentPage > 1,
        threshold_percentage: threshold,
        server_time: serverTime,
      },
    };
  }
}
