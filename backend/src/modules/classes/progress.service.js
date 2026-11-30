import { ROLES } from '../../constants/roles.js';
import { roundAcademicValue } from '../../constants/academic.js';
import { QUIZ_ATTEMPT_STATUS } from '../../constants/quiz.js';
import {
  computeAttendanceSummary,
  computePercentage,
  getClassAcademicContext,
  loadClassActivities,
  resolveStudentDisplayName,
} from './gradeRecap.service.js';

/**
 * Service progres aktivitas belajar mahasiswa per kelas (FR-028, BR-003).
 *
 * Catatan desain MVP 5:
 * - "completed" menghitung kehadiran HADIR, submission tugas, serta attempt
 *   kuis/ujian yang telah dikumpulkan (status bukan IN_PROGRESS).
 * - Tidak ada pelacakan "materi dibaca" pada MVP 5; field `progress.materials`
 *   secara eksplisit bernilai `null` dan tidak dimasukkan ke pembagi `overall_percentage`.
 */
export class ProgressService {
  static async getProgress({ classId, user, academic_year, semester }) {
    const classRecord = await getClassAcademicContext({
      classId,
      user,
      academic_year,
      semester,
    });
    const activities = await loadClassActivities(classId);

    const enrollments =
      user.role === ROLES.MAHASISWA
        ? classRecord.enrollments.filter((entry) => entry.student.user_id === user.id)
        : classRecord.enrollments;

    const items = enrollments.map(({ student }) => {
      const attendance = computeAttendanceSummary(student.id, activities.sessions);

      const assignmentCompleted = activities.assignments.filter((assignment) =>
        assignment.submissions.some((sub) => sub.student_id === student.id)
      ).length;

      const quizCompleted = activities.quizzes.filter((quiz) =>
        quiz.attempts.some(
          (attempt) =>
            attempt.student_id === student.id && attempt.status !== QUIZ_ATTEMPT_STATUS.IN_PROGRESS
        )
      ).length;

      const examCompleted = activities.exams.filter((exam) =>
        exam.attempts.some(
          (attempt) =>
            attempt.student_id === student.id && attempt.status !== QUIZ_ATTEMPT_STATUS.IN_PROGRESS
        )
      ).length;

      const progress = {
        attendance: {
          completed: attendance.attended,
          total: attendance.total,
          percentage: attendance.percentage,
        },
        assignments: {
          completed: assignmentCompleted,
          total: activities.assignments.length,
          percentage: computePercentage(assignmentCompleted, activities.assignments.length),
        },
        quizzes: {
          completed: quizCompleted,
          total: activities.quizzes.length,
          percentage: computePercentage(quizCompleted, activities.quizzes.length),
        },
        exams: {
          completed: examCompleted,
          total: activities.exams.length,
          percentage: computePercentage(examCompleted, activities.exams.length),
        },
        materials: null,
      };

      const trackedCategories = Object.values(progress).filter((cat) => cat && cat.total > 0);
      const overall =
        trackedCategories.length > 0
          ? roundAcademicValue(
              trackedCategories.reduce((sum, cat) => sum + cat.percentage, 0) /
                trackedCategories.length
            )
          : null;

      return {
        student_id: student.id,
        nim: student.nim,
        full_name: resolveStudentDisplayName(student),
        progress,
        overall_percentage: overall,
      };
    });

    return {
      class_id: classId,
      items,
      meta: {
        total_students: items.length,
        server_time: new Date().toISOString(),
      },
    };
  }
}
