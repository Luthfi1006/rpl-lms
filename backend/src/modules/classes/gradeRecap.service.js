import prisma from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { ROLES } from '../../constants/roles.js';
import {
  ACADEMIC,
  computeFinalGrade,
  computeWeightedAssignmentScore,
  roundAcademicValue,
} from '../../constants/academic.js';
import { EXAM_ASSESSMENT_TYPES, QUIZ_ATTEMPT_STATUS } from '../../constants/quiz.js';
import { ensureCanReadClass, ensureCanManageClass } from '../../utils/ownership.js';
import { ConfigService } from '../config/config.service.js';
import { computeEligibility } from '../exams/examEligibility.service.js';

export const MAX_GRADE_RECAP_EXPORT_ROWS = 10000;

const studentUserSelect = {
  id: true,
  username: true,
  profile: { select: { full_name: true } },
};

export function computePercentage(completed, total) {
  return total > 0 ? roundAcademicValue((completed / total) * 100) : 0;
}

export function resolveStudentDisplayName(student) {
  return student.user.profile?.full_name ?? student.user.username;
}

export function computeAttendanceSummary(studentId, sessions) {
  let attended = 0;
  for (const session of sessions) {
    if (
      session.records.some(
        (record) => record.student_id === studentId && record.status === 'HADIR'
      )
    ) {
      attended += 1;
    }
  }

  const total = sessions.length;
  return {
    attended,
    total,
    percentage: total > 0 ? computePercentage(attended, total) : 0,
  };
}

export async function getClassAcademicContext({ classId, user, academic_year, semester }) {
  const classRecord = await prisma.class.findUnique({
    where: { id: classId },
    include: {
      lecturer: true,
      course: { select: { code: true, name: true } },
      enrollments: {
        orderBy: { student: { nim: 'asc' } },
        include: { student: { include: { user: { select: studentUserSelect } } } },
      },
    },
  });

  if (!classRecord) {
    throw new AppError('Kelas perkuliahan tidak ditemukan', 404);
  }

  if (
    (academic_year && classRecord.academic_year !== academic_year) ||
    (semester && classRecord.semester !== semester)
  ) {
    throw new AppError('Kelas tidak ditemukan pada filter akademik yang diminta', 404);
  }

  await ensureCanReadClass({ user, classRecord, classId });
  return classRecord;
}

export async function loadClassActivities(classId) {
  const [assignments, quizzes, exams, sessions] = await Promise.all([
    prisma.assignment.findMany({
      where: { meeting: { class_id: classId }, is_published: true },
      select: {
        id: true,
        weight_percentage: true,
        submissions: {
          select: { student_id: true, score: true, graded_at: true },
        },
      },
    }),
    prisma.quiz.findMany({
      where: {
        meeting: { class_id: classId },
        is_published: true,
        assessment_type: 'QUIZ',
      },
      select: {
        id: true,
        attempts: {
          select: { student_id: true, score: true, status: true },
        },
      },
    }),
    prisma.quiz.findMany({
      where: {
        meeting: { class_id: classId },
        is_published: true,
        assessment_type: { in: EXAM_ASSESSMENT_TYPES },
      },
      select: {
        id: true,
        assessment_type: true,
        attempts: {
          select: { student_id: true, score: true, status: true },
        },
      },
    }),
    prisma.attendanceSession.findMany({
      where: { meeting: { class_id: classId, is_exam: false } },
      select: {
        id: true,
        meeting: { select: { meeting_number: true } },
        records: {
          select: { student_id: true, status: true },
        },
      },
    }),
  ]);

  return { assignments, quizzes, exams, sessions };
}

export class GradeRecapService {
  /**
   * Hitung komponen tugas:
   * - bila belum ada tugas terbit: null (Keputusan 7)
   * - bila ada tugas terbit tetapi mahasiswa belum dinilai pada submission yang ada: null
   * - bila mahasiswa tidak mengumpulkan tugas terbit: 0 dengan bobot tugas tersebut
   * - bila seluruh tugas memiliki nilai (atau tidak dikumpulkan dihitung 0): rata-rata terbobot
   */
  static #computeAssignmentComponent(studentId, assignments) {
    if (!assignments || assignments.length === 0) {
      return null;
    }

    const items = [];
    for (const assignment of assignments) {
      const submission = assignment.submissions.find((entry) => entry.student_id === studentId);
      if (!submission) {
        items.push({ score: 0, weight_percentage: Number(assignment.weight_percentage) });
      } else if (submission.score === null || submission.score === undefined) {
        return null;
      } else {
        items.push({
          score: Number(submission.score),
          weight_percentage: Number(assignment.weight_percentage),
        });
      }
    }

    return computeWeightedAssignmentScore(items);
  }

  /**
   * Hitung komponen kuis:
   * - bila belum ada kuis terbit: null
   * - bila mahasiswa belum mengerjakan kuis terbit: 0 untuk kuis tersebut
   * - bila attempt masih IN_PROGRESS atau esai belum dinilai: null
   * - rata-rata aritmatika dari skor kuis terbit
   */
  static #computeQuizComponent(studentId, quizzes) {
    if (!quizzes || quizzes.length === 0) {
      return null;
    }

    let sum = 0;
    for (const quiz of quizzes) {
      const attempt = quiz.attempts.find((entry) => entry.student_id === studentId);
      if (!attempt) {
        sum += 0;
      } else if (
        attempt.status !== QUIZ_ATTEMPT_STATUS.GRADED ||
        attempt.score === null ||
        attempt.score === undefined
      ) {
        return null;
      } else {
        sum += Number(attempt.score);
      }
    }

    return roundAcademicValue(sum / quizzes.length);
  }

  static #computeExamComponent(studentId, exams, assessmentType) {
    const exam = exams.find((item) => item.assessment_type === assessmentType);
    if (!exam) return null;

    const attempt = exam.attempts.find((entry) => entry.student_id === studentId);
    if (!attempt) return null;
    if (
      attempt.status !== QUIZ_ATTEMPT_STATUS.GRADED ||
      attempt.score === null ||
      attempt.score === undefined
    ) {
      return null;
    }

    return Number(attempt.score);
  }

  static #computeStudentEligibility(studentId, sessions, examMeetingNumber, thresholdPercentage) {
    const relevantSessions = sessions.filter(
      (session) => session.meeting.meeting_number < examMeetingNumber
    );
    const { attended, total } = computeAttendanceSummary(studentId, relevantSessions);
    return computeEligibility({
      attended,
      totalSessions: total,
      thresholdPercentage,
    });
  }

  static async #buildRecapData(classRecord, user) {
    const [activities, threshold] = await Promise.all([
      loadClassActivities(classRecord.id),
      ConfigService.getAttendanceThreshold(),
    ]);

    const enrollments =
      user.role === ROLES.MAHASISWA
        ? classRecord.enrollments.filter((entry) => entry.student.user_id === user.id)
        : classRecord.enrollments;

    const items = enrollments.map(({ student }) => {
      const assignment = this.#computeAssignmentComponent(student.id, activities.assignments);
      const quiz = this.#computeQuizComponent(student.id, activities.quizzes);
      const attendance =
        activities.sessions.length > 0
          ? computeAttendanceSummary(student.id, activities.sessions).percentage
          : null;
      const uts = this.#computeExamComponent(student.id, activities.exams, 'UTS');
      const uas = this.#computeExamComponent(student.id, activities.exams, 'UAS');

      const components = {
        assignment,
        quiz,
        attendance,
        uts,
        uas,
      };

      const finalGrade = computeFinalGrade(components);

      const utsEligibility = this.#computeStudentEligibility(
        student.id,
        activities.sessions,
        ACADEMIC.EXAM_MEETING_NUMBERS.UTS,
        threshold
      );
      const uasEligibility = this.#computeStudentEligibility(
        student.id,
        activities.sessions,
        ACADEMIC.EXAM_MEETING_NUMBERS.UAS,
        threshold
      );

      return {
        student_id: student.id,
        nim: student.nim,
        full_name: resolveStudentDisplayName(student),
        components,
        final_score: finalGrade.final_score,
        is_complete: finalGrade.is_complete,
        eligibility: {
          uts: utsEligibility,
          uas: uasEligibility,
        },
      };
    });

    const now = new Date().toISOString();
    return {
      class_id: classRecord.id,
      academic_year: classRecord.academic_year,
      semester: classRecord.semester,
      weights: ACADEMIC.GRADE_WEIGHTS,
      items,
      meta: {
        total_students: items.length,
        generated_at: now,
        server_time: now,
      },
    };
  }

  static async getRecap({ classId, user, academic_year, semester }) {
    const classRecord = await getClassAcademicContext({
      classId,
      user,
      academic_year,
      semester,
    });
    return this.#buildRecapData(classRecord, user);
  }

  static formatRecapCsvRows(items, { maxRows = MAX_GRADE_RECAP_EXPORT_ROWS } = {}) {
    if (items.length > maxRows) {
      throw new AppError(
        `Jumlah baris ekspor (${items.length}) melebihi batas maksimal ${maxRows} baris`,
        400
      );
    }

    const escapeCsv = (value) => {
      const text = value === null || value === undefined ? '—' : String(value);
      if (/[",\r\n;]/.test(text)) {
        return `"${text.replace(/"/g, '""')}"`;
      }
      return text;
    };

    const header = [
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
    ];

    const rows = items.map((item) =>
      [
        item.nim,
        item.full_name,
        item.components.assignment,
        item.components.quiz,
        item.components.attendance,
        item.components.uts,
        item.components.uas,
        item.final_score,
        item.eligibility.uts.eligible ? 'YA' : 'TIDAK',
        item.eligibility.uas.eligible ? 'YA' : 'TIDAK',
      ]
        .map(escapeCsv)
        .join(',')
    );

    return '\uFEFF' + [header.join(','), ...rows].join('\n');
  }

  static async exportCsv({ classId, user, academic_year, semester, format = 'csv' }) {
    if (format && format.toLowerCase() === 'xlsx') {
      throw new AppError('Format xlsx belum tersedia', 400);
    }
    if (format && format.toLowerCase() !== 'csv') {
      throw new AppError('Format ekspor tidak didukung. Pilihan: csv, xlsx', 400);
    }

    const classRecord = await getClassAcademicContext({
      classId,
      user,
      academic_year,
      semester,
    });
    ensureCanManageClass(classRecord, user);

    if (classRecord.enrollments.length > MAX_GRADE_RECAP_EXPORT_ROWS) {
      throw new AppError(
        `Jumlah baris ekspor (${classRecord.enrollments.length}) melebihi batas maksimal ${MAX_GRADE_RECAP_EXPORT_ROWS} baris`,
        400
      );
    }

    const recap = await this.#buildRecapData(classRecord, user);
    const csv = this.formatRecapCsvRows(recap.items);

    const safeCode = classRecord.course.code.replace(/[^A-Za-z0-9_-]/g, '_');
    const safeYear = classRecord.academic_year.replace(/[^A-Za-z0-9_-]/g, '_');

    return {
      filename: `rekap-nilai-${safeCode}-${safeYear}-${classRecord.semester}.csv`,
      csv,
    };
  }
}
