import prisma from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { ROLES } from '../../constants/roles.js';
import { ACADEMIC, roundAcademicValue } from '../../constants/academic.js';
import { EXAM_ASSESSMENT_TYPES } from '../../constants/quiz.js';
import { ConfigService } from '../config/config.service.js';
import {
  ensureCanReadClass,
  ensureEnrolledInClass,
} from '../../utils/ownership.js';

/**
 * Hitung kelayakan mengikuti ujian (UTS/UAS) secara murni (FR-026, FR-027, FR-055, BR-012).
 *
 * Rumus resmi MVP 5:
 * - `attendance_percentage = totalSessions > 0 ? round2((attended / totalSessions) * 100) : 0`
 * - `eligible = totalSessions > 0 && attendance_percentage >= threshold_percentage` (batas inklusif)
 * - `sessions_needed = max(0, ceil((threshold_percentage * totalSessions) / 100) - attended)`
 * - `shortfall_percentage = eligible ? 0 : round2(max(0, threshold_percentage - attendance_percentage))`
 * - Hanya presensi berstatus `HADIR` yang menambah `attended`; `SAKIT`, `IZIN`, dan `ALPA` tidak dihitung.
 * - Denominator `totalSessions` adalah sesi presensi yang pernah dibuka pada pertemuan non-ujian
 *   (`is_exam = false`) sebelum pertemuan ujian (`meeting_number < exam.meeting_number`).
 *
 * @param {object} params
 * @param {number} params.attended jumlah kehadiran berstatus HADIR
 * @param {number} params.totalSessions total sesi presensi yang pernah dibuka sebelum ujian
 * @param {number} params.thresholdPercentage ambang minimum kehadiran dalam persen (0-100)
 * @returns {object} detail eligibility
 */
export function computeEligibility({ attended, totalSessions, thresholdPercentage }) {
  const normalizedAttended = Math.max(0, Number(attended) || 0);
  const normalizedTotal = Math.max(0, Number(totalSessions) || 0);
  // Hanya angka atau string numerik yang diterima; boolean, null, objek,
  // dan string kosong dianggap tidak valid sehingga jatuh ke default (fail-closed).
  const isNumericThreshold =
    typeof thresholdPercentage === 'number' ||
    (typeof thresholdPercentage === 'string' && thresholdPercentage.trim() !== '');
  const parsedThreshold = isNumericThreshold ? Number(thresholdPercentage) : NaN;
  const threshold = Number.isFinite(parsedThreshold)
    ? Math.min(100, Math.max(0, parsedThreshold))
    : ACADEMIC.DEFAULT_ATTENDANCE_THRESHOLD;

  const attendancePercentage =
    normalizedTotal > 0
      ? roundAcademicValue((normalizedAttended / normalizedTotal) * 100)
      : 0;

  const eligible = normalizedTotal > 0 && attendancePercentage >= threshold;
  const sessionsNeeded = Math.max(
    0,
    Math.ceil((threshold * normalizedTotal) / 100) - normalizedAttended
  );
  const shortfallPercentage = eligible
    ? 0
    : roundAcademicValue(Math.max(0, threshold - attendancePercentage));

  let reason = null;
  if (!eligible) {
    reason =
      normalizedTotal === 0
        ? 'Belum ada sesi presensi'
        : 'Persentase kehadiran di bawah ambang batas';
  }

  return {
    attended: normalizedAttended,
    total_sessions: normalizedTotal,
    attendance_percentage: attendancePercentage,
    threshold_percentage: threshold,
    eligible,
    reason,
    sessions_needed: sessionsNeeded,
    shortfall_percentage: shortfallPercentage,
  };
}

export class ExamEligibilityService {
  /**
   * Hitung eligibility satu mahasiswa untuk ujian tertentu di dalam kelas.
   * Dipakai bersama oleh endpoint eligibility, start attempt (Fase 2), dan rekap nilai (Fase 3).
   */
  static async getStudentEligibilityForExam({
    classId,
    studentId,
    examMeetingNumber,
    thresholdPercentage,
    dbClient = prisma,
  }) {
    const threshold =
      thresholdPercentage !== undefined
        ? thresholdPercentage
        : await ConfigService.getAttendanceThreshold();

    const sessions = await dbClient.attendanceSession.findMany({
      where: {
        meeting: {
          class_id: classId,
          meeting_number: { lt: examMeetingNumber },
          is_exam: false,
        },
      },
      select: {
        id: true,
        records: {
          where: { student_id: studentId },
          select: { status: true },
        },
      },
    });

    const attended = sessions.reduce(
      (count, session) =>
        count + (session.records.some((record) => record.status === 'HADIR') ? 1 : 0),
      0
    );

    return computeEligibility({
      attended,
      totalSessions: sessions.length,
      thresholdPercentage: threshold,
    });
  }

  /**
   * Evaluasi kelayakan mengikuti ujian UTS/UAS untuk endpoint atau gatekeeping server-side.
   * Untuk mahasiswa, target adalah diri sendiri. Untuk dosen pengampu/admin, `studentId` wajib diisi.
   */
  static async getExamEligibility({ user, classId, examId, studentId, dbClient = prisma }) {
    const exam = await dbClient.quiz.findFirst({
      where: {
        id: examId,
        assessment_type: { in: [...EXAM_ASSESSMENT_TYPES] },
        meeting: {
          class_id: classId,
          is_exam: true,
          exam_type: { in: [...EXAM_ASSESSMENT_TYPES] },
        },
      },
      select: {
        id: true,
        assessment_type: true,
        is_published: true,
        meeting: {
          select: {
            id: true,
            class_id: true,
            meeting_number: true,
            is_published: true,
            class: {
              include: {
                lecturer: { select: { user_id: true } },
              },
            },
          },
        },
      },
    });

    if (!exam) {
      throw new AppError('Ujian tidak ditemukan', 404);
    }

    let targetStudentId = null;
    if (user.role === ROLES.MAHASISWA) {
      const enrollment = await ensureEnrolledInClass({
        userId: user.id,
        classId,
        dbClient,
      });
      if (!exam.is_published || !exam.meeting.is_published) {
        throw new AppError('Ujian tidak ditemukan', 404);
      }
      targetStudentId = enrollment.student_id;
    } else {
      await ensureCanReadClass({
        user,
        classRecord: exam.meeting.class,
        classId,
        dbClient,
      });
      if (!studentId) {
        throw new AppError('Parameter student_id wajib disertakan untuk dosen/admin', 400);
      }
      const enrollment = await dbClient.enrollment.findUnique({
        where: {
          class_id_student_id: {
            class_id: classId,
            student_id: studentId,
          },
        },
        select: { student_id: true },
      });
      if (!enrollment) {
        throw new AppError('Mahasiswa tidak terdaftar pada kelas perkuliahan ini', 404);
      }
      targetStudentId = enrollment.student_id;
    }

    const eligibility = await this.getStudentEligibilityForExam({
      classId,
      studentId: targetStudentId,
      examMeetingNumber: exam.meeting.meeting_number,
      dbClient,
    });

    return {
      exam_id: exam.id,
      assessment_type: exam.assessment_type,
      student_id: targetStudentId,
      ...eligibility,
    };
  }
}
