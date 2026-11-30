import prisma from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { ROLES } from '../../constants/roles.js';
import { AUDIT_ENTITIES, EXAM_AUDIT_ACTIONS } from '../../constants/auditEntities.js';
import {
  EXAM_ASSESSMENT_TYPES,
  QUIZ_OPTION_LIMITS,
  QUIZ_QUESTION_TYPES,
  roundQuizScore,
} from '../../constants/quiz.js';
import { AuditLogService } from '../audit-log/audit-log.service.js';
import { ConfigService } from '../config/config.service.js';
import { NotificationService } from '../notifications/notification.service.js';
import { buildExamPublishedNotification } from '../notifications/notification.templates.js';
import {
  ensureCanManageClass,
  ensureCanReadClass,
  ensureEnrolledInClass,
  getStudentRecordOrThrow,
} from '../../utils/ownership.js';
import { ExamEligibilityService } from './examEligibility.service.js';

const examOwnershipInclude = {
  meeting: {
    include: { class: { include: { lecturer: true, course: true } } },
  },
};

const examDetailInclude = {
  meeting: {
    select: {
      id: true,
      meeting_number: true,
      is_exam: true,
      exam_type: true,
      class: {
        select: { id: true, name: true, course: { select: { id: true, code: true, name: true } }, lecturer: { select: { id: true, user_id: true } } },
      },
    },
  },
  questions: {
    orderBy: { order_index: 'asc' },
    include: { options: { orderBy: { order_index: 'asc' } } },
  },
  _count: { select: { attempts: true } },
};

function sanitizeQuestion(question, forStudent) {
  const base = {
    id: question.id,
    question_text: question.question_text,
    type: question.type,
    points: Number(question.points),
    order_index: question.order_index,
  };
  if (forStudent) {
    return {
      ...base,
      options: (question.options ?? []).map((option) => ({
        id: option.id,
        option_text: option.option_text,
        order_index: option.order_index,
      })),
    };
  }
  return {
    ...base,
    answer_key: question.answer_key,
    options: (question.options ?? []).map((option) => ({
      id: option.id,
      option_text: option.option_text,
      is_correct: option.is_correct,
      order_index: option.order_index,
    })),
  };
}

export class ExamService {
  static async #getExamOrThrow(examId, include = examOwnershipInclude) {
    const exam = await prisma.quiz.findFirst({
      where: { id: examId, assessment_type: { in: EXAM_ASSESSMENT_TYPES } },
      include,
    });
    if (!exam) throw new AppError('Ujian tidak ditemukan', 404);
    return exam;
  }

  static async #assertNoAttempts(examId) {
    const count = await prisma.quizAttempt.count({ where: { quiz_id: examId } });
    if (count > 0) {
      throw new AppError('Ujian tidak dapat dimutasi karena sudah ada mahasiswa yang mengerjakan', 409);
    }
  }

  static async listExams({ classId, user }) {
    const classRow = await prisma.class.findUnique({
      where: { id: classId },
      include: { lecturer: true },
    });
    if (!classRow) throw new AppError('Kelas perkuliahan tidak ditemukan', 404);
    await ensureCanReadClass({ user, classRecord: classRow, classId });

    const exams = await prisma.quiz.findMany({
      where: {
        assessment_type: { in: EXAM_ASSESSMENT_TYPES },
        meeting: { class_id: classId },
        ...(user.role === ROLES.MAHASISWA ? { is_published: true } : {}),
      },
      orderBy: { open_at: 'asc' },
      include: {
        meeting: { select: { meeting_number: true } },
        _count: { select: { questions: true, attempts: true } },
      },
    });

    let eligibilityByExam = {};
    if (user.role === ROLES.MAHASISWA && exams.length > 0) {
      try {
        const [student, threshold] = await Promise.all([
          getStudentRecordOrThrow(user.id),
          ConfigService.getAttendanceThreshold(),
        ]);
        await Promise.all(
          exams.map(async (exam) => {
            try {
              const result = await ExamEligibilityService.getStudentEligibilityForExam({
                classId,
                studentId: student.id,
                examMeetingNumber: exam.meeting.meeting_number,
                thresholdPercentage: threshold,
              });
              eligibilityByExam[exam.id] = {
                exam_id: exam.id,
                assessment_type: exam.assessment_type,
                student_id: student.id,
                ...result,
              };
            } catch (error) {
              console.warn(`[ExamService.listExams] Gagal menghitung eligibility ujian ${exam.id}:`, error.message);
              eligibilityByExam[exam.id] = null;
            }
          })
        );
      } catch (error) {
        console.warn('[ExamService.listExams] Gagal memuat konteks eligibility mahasiswa:', error.message);
      }
    }

    return exams.map((exam) => ({
      id: exam.id,
      meeting_id: exam.meeting_id,
      meeting_number: exam.meeting.meeting_number,
      assessment_type: exam.assessment_type,
      title: exam.title,
      instructions: exam.instructions,
      duration_minutes: exam.duration_minutes,
      open_at: exam.open_at,
      close_at: exam.close_at,
      is_published: exam.is_published,
      question_count: exam._count.questions,
      attempt_count: user.role === ROLES.MAHASISWA ? undefined : exam._count.attempts,
      eligibility: eligibilityByExam[exam.id] ?? undefined,
    }));
  }

  static async createExam({ meetingId, payload, user, ipAddress, userAgent }) {
    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
      include: { class: { include: { lecturer: true } } },
    });
    if (!meeting) throw new AppError('Pertemuan tidak ditemukan', 404);
    ensureCanManageClass(meeting.class, user);
    if (!meeting.is_exam || !EXAM_ASSESSMENT_TYPES.includes(meeting.exam_type)) {
      throw new AppError('Ujian hanya dapat dibuat pada pertemuan UTS atau UAS', 400);
    }

    let exam;
    try {
      exam = await prisma.$transaction(async (tx) => {
        const existing = await tx.quiz.findFirst({
          where: {
            meeting: { class_id: meeting.class_id },
            assessment_type: meeting.exam_type,
          },
          select: { id: true },
        });
        if (existing) throw new AppError('UTS/UAS untuk kelas ini sudah ada', 409);

        return tx.quiz.create({
          data: {
            meeting_id: meetingId,
            title: payload.title,
            instructions: payload.instructions ?? null,
            duration_minutes: payload.duration_minutes,
            open_at: new Date(payload.open_at),
            close_at: new Date(payload.close_at),
            is_published: false,
            assessment_type: meeting.exam_type,
          },
        });
      }, { isolationLevel: 'Serializable', timeout: 10000 });
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (error?.code === 'P2002' || error?.code === 'P2034') {
        throw new AppError('UTS/UAS untuk kelas ini sudah ada', 409);
      }
      throw error;
    }

    await AuditLogService.record({
      userId: user.id,
      action: EXAM_AUDIT_ACTIONS.CREATE_EXAM,
      entity: AUDIT_ENTITIES.EXAMS,
      entityId: exam.id,
      newValues: {
        meeting_id: meetingId,
        assessment_type: exam.assessment_type,
        title: exam.title,
        duration_minutes: exam.duration_minutes,
        open_at: exam.open_at,
        close_at: exam.close_at,
      },
      ipAddress,
      userAgent,
    });
    return exam;
  }

  static async getExamDetail({ examId, user }) {
    const exam = await this.#getExamOrThrow(examId, examDetailInclude);
    if (user.role === ROLES.MAHASISWA) {
      if (!exam.is_published) throw new AppError('Ujian tidak ditemukan', 404);
      await ensureEnrolledInClass({ userId: user.id, classId: exam.meeting.class.id });
    } else {
      await ensureCanReadClass({ user, classRecord: exam.meeting.class, classId: exam.meeting.class.id });
    }
    const forStudent = user.role === ROLES.MAHASISWA;
    const totalPoints = exam.questions.reduce((sum, question) => sum + Number(question.points), 0);
    return {
      id: exam.id,
      meeting_id: exam.meeting.id,
      meeting_number: exam.meeting.meeting_number,
      class_id: exam.meeting.class.id,
      class_name: exam.meeting.class.name,
      course_code: exam.meeting.class.course.code,
      course_name: exam.meeting.class.course.name,
      assessment_type: exam.assessment_type,
      title: exam.title,
      instructions: exam.instructions,
      duration_minutes: exam.duration_minutes,
      open_at: exam.open_at,
      close_at: exam.close_at,
      is_published: exam.is_published,
      total_points: roundQuizScore(totalPoints),
      question_count: exam.questions.length,
      attempt_count: forStudent ? undefined : exam._count.attempts,
      questions: exam.questions.map((question) => sanitizeQuestion(question, forStudent)),
    };
  }

  static async updateExam({ examId, payload, user, ipAddress, userAgent }) {
    const exam = await this.#getExamOrThrow(examId);
    ensureCanManageClass(exam.meeting.class, user);
    await this.#assertNoAttempts(examId);

    const openAt = payload.open_at ? new Date(payload.open_at) : exam.open_at;
    const closeAt = payload.close_at ? new Date(payload.close_at) : exam.close_at;
    if (openAt >= closeAt) throw new AppError('Waktu buka ujian harus lebih awal daripada waktu tutup ujian', 400);

    const updated = await prisma.quiz.update({
      where: { id: examId },
      data: {
        ...(payload.title !== undefined ? { title: payload.title } : {}),
        ...(payload.instructions !== undefined ? { instructions: payload.instructions } : {}),
        ...(payload.duration_minutes !== undefined ? { duration_minutes: payload.duration_minutes } : {}),
        ...(payload.open_at !== undefined ? { open_at: openAt } : {}),
        ...(payload.close_at !== undefined ? { close_at: closeAt } : {}),
      },
    });
    await AuditLogService.record({
      userId: user.id,
      action: EXAM_AUDIT_ACTIONS.UPDATE_EXAM,
      entity: AUDIT_ENTITIES.EXAMS,
      entityId: examId,
      oldValues: { title: exam.title, duration_minutes: exam.duration_minutes, open_at: exam.open_at, close_at: exam.close_at },
      newValues: { title: updated.title, duration_minutes: updated.duration_minutes, open_at: updated.open_at, close_at: updated.close_at },
      ipAddress,
      userAgent,
    });
    return updated;
  }

  static async deleteExam({ examId, user, ipAddress, userAgent }) {
    const exam = await this.#getExamOrThrow(examId);
    ensureCanManageClass(exam.meeting.class, user);
    await this.#assertNoAttempts(examId);
    await prisma.quiz.delete({ where: { id: examId } });
    await AuditLogService.record({
      userId: user.id,
      action: EXAM_AUDIT_ACTIONS.DELETE_EXAM,
      entity: AUDIT_ENTITIES.EXAMS,
      entityId: examId,
      oldValues: { title: exam.title, assessment_type: exam.assessment_type, meeting_id: exam.meeting_id },
      ipAddress,
      userAgent,
    });
    return { id: examId, deleted: true };
  }

  static async publishExam({ examId, payload, user, ipAddress, userAgent }) {
    const exam = await this.#getExamOrThrow(examId, {
      ...examOwnershipInclude,
      questions: { include: { options: true } },
    });
    ensureCanManageClass(exam.meeting.class, user);
    if (!payload.is_published && exam.is_published) {
      await this.#assertNoAttempts(examId);
    }
    if (payload.is_published && !exam.is_published) {
      if (!exam.questions || exam.questions.length === 0) {
        throw new AppError('Ujian minimal harus memiliki satu butir soal sebelum diterbitkan', 400);
      }
      const totalPoints = exam.questions.reduce((sum, question) => sum + Number(question.points), 0);
      if (totalPoints <= 0) throw new AppError('Total poin ujian harus lebih dari nol sebelum diterbitkan', 400);
      for (const question of exam.questions) {
        if (question.type === QUIZ_QUESTION_TYPES.MULTIPLE_CHOICE &&
          question.options.filter((option) => option.is_correct).length !== 1) {
          throw new AppError(`Soal #${question.order_index} (pilihan ganda) wajib memiliki tepat satu kunci jawaban`, 400);
        }
      }
      if (new Date(exam.close_at) <= new Date()) throw new AppError('Ujian tidak dapat diterbitkan karena waktu tutup sudah lewat', 400);
    }
    const updated = await prisma.quiz.update({ where: { id: examId }, data: { is_published: payload.is_published } });
    await AuditLogService.record({
      userId: user.id,
      action: EXAM_AUDIT_ACTIONS.PUBLISH_EXAM,
      entity: AUDIT_ENTITIES.EXAMS,
      entityId: examId,
      oldValues: { is_published: exam.is_published },
      newValues: { is_published: updated.is_published },
      ipAddress,
      userAgent,
    });
    if (!exam.is_published && updated.is_published) {
      const recipientIds = await NotificationService.getEnrolledStudentUserIds(exam.meeting.class_id);
      const template = buildExamPublishedNotification({
        examTitle: updated.title,
        assessmentType: updated.assessment_type,
        closeAt: updated.close_at,
        className: exam.meeting.class.name,
        classId: exam.meeting.class_id,
        examId: updated.id,
      });
      await NotificationService.notifyMany({
        userIds: recipientIds,
        type: template.type,
        title: template.title,
        message: template.message,
        link: template.link,
        dedupeKeyFor: () => `exam:${updated.id}:published`,
      });
    }
    return updated;
  }

  static async #assertQuestionTypeAndAttempts(examId) {
    await this.#assertNoAttempts(examId);
  }

  static async addQuestion({ examId, payload, user, ipAddress, userAgent }) {
    const exam = await this.#getExamOrThrow(examId);
    ensureCanManageClass(exam.meeting.class, user);
    await this.#assertQuestionTypeAndAttempts(examId);
    const last = await prisma.quizQuestion.findFirst({
      where: { quiz_id: examId },
      orderBy: { order_index: 'desc' },
      select: { order_index: true },
    });
    const orderIndex = payload.order_index ?? (last?.order_index ?? 0) + 1;
    let question;
    try {
      question = await prisma.quizQuestion.create({
        data: {
          quiz_id: examId,
          question_text: payload.question_text,
          type: payload.type,
          points: payload.points ?? 1,
          answer_key: payload.type === QUIZ_QUESTION_TYPES.ESSAY ? payload.answer_key ?? null : null,
          order_index: orderIndex,
          ...(payload.type === QUIZ_QUESTION_TYPES.MULTIPLE_CHOICE ? {
            options: { create: payload.options.map((option, index) => ({
              option_text: option.option_text,
              is_correct: option.is_correct,
              order_index: option.order_index ?? index + 1,
            })) },
          } : {}),
        },
        include: { options: { orderBy: { order_index: 'asc' } } },
      });
    } catch (error) {
      if (error?.code === 'P2002') throw new AppError('Nomor urut soal sudah dipakai pada ujian ini', 409);
      throw error;
    }
    await AuditLogService.record({
      userId: user.id,
      action: EXAM_AUDIT_ACTIONS.CREATE_EXAM_QUESTION,
      entity: AUDIT_ENTITIES.EXAMS,
      entityId: examId,
      newValues: { question_id: question.id, type: question.type, points: Number(question.points), order_index: question.order_index },
      ipAddress,
      userAgent,
    });
    return sanitizeQuestion(question, false);
  }

  static async updateQuestion({ examId, questionId, payload, user, ipAddress, userAgent }) {
    const exam = await this.#getExamOrThrow(examId);
    ensureCanManageClass(exam.meeting.class, user);
    await this.#assertNoAttempts(examId);
    const question = await prisma.quizQuestion.findUnique({
      where: { id: questionId },
      include: { options: { orderBy: { order_index: 'asc' } } },
    });
    if (!question || question.quiz_id !== examId) throw new AppError('Butir soal tidak ditemukan', 404);
    if (payload.options !== undefined) {
      if (question.type === QUIZ_QUESTION_TYPES.ESSAY && payload.options.length > 0) {
        throw new AppError('Soal esai tidak boleh memiliki opsi jawaban', 400);
      }
      if (question.type === QUIZ_QUESTION_TYPES.MULTIPLE_CHOICE) {
        const correctCount = payload.options.filter((option) => option.is_correct).length;
        if (payload.options.length < QUIZ_OPTION_LIMITS.MIN || payload.options.length > QUIZ_OPTION_LIMITS.MAX || correctCount !== 1) {
          throw new AppError(`Soal pilihan ganda wajib memiliki ${QUIZ_OPTION_LIMITS.MIN}–${QUIZ_OPTION_LIMITS.MAX} opsi dengan tepat satu kunci jawaban`, 400);
        }
      }
    }
    let updated;
    try {
      updated = await prisma.quizQuestion.update({
        where: { id: questionId },
        data: {
          ...(payload.question_text !== undefined ? { question_text: payload.question_text } : {}),
          ...(payload.points !== undefined ? { points: payload.points } : {}),
          ...(payload.answer_key !== undefined ? { answer_key: payload.answer_key } : {}),
          ...(payload.order_index !== undefined ? { order_index: payload.order_index } : {}),
          ...(payload.options !== undefined ? {
            options: {
              deleteMany: {},
              create: payload.options.map((option, index) => ({
                option_text: option.option_text,
                is_correct: option.is_correct,
                order_index: option.order_index ?? index + 1,
              })),
            },
          } : {}),
        },
        include: { options: { orderBy: { order_index: 'asc' } } },
      });
    } catch (error) {
      if (error?.code === 'P2002') throw new AppError('Nomor urut soal sudah dipakai pada ujian ini', 409);
      throw error;
    }
    await AuditLogService.record({
      userId: user.id,
      action: EXAM_AUDIT_ACTIONS.UPDATE_EXAM_QUESTION,
      entity: AUDIT_ENTITIES.EXAMS,
      entityId: examId,
      oldValues: { question_id: questionId },
      newValues: { question_id: questionId, updated_fields: Object.keys(payload) },
      ipAddress,
      userAgent,
    });
    return sanitizeQuestion(updated, false);
  }

  static async deleteQuestion({ examId, questionId, user, ipAddress, userAgent }) {
    const exam = await this.#getExamOrThrow(examId);
    ensureCanManageClass(exam.meeting.class, user);
    await this.#assertNoAttempts(examId);
    const question = await prisma.quizQuestion.findUnique({ where: { id: questionId } });
    if (!question || question.quiz_id !== examId) throw new AppError('Butir soal tidak ditemukan', 404);
    await prisma.quizQuestion.delete({ where: { id: questionId } });
    await AuditLogService.record({
      userId: user.id,
      action: EXAM_AUDIT_ACTIONS.DELETE_EXAM_QUESTION,
      entity: AUDIT_ENTITIES.EXAMS,
      entityId: examId,
      oldValues: { question_id: questionId },
      ipAddress,
      userAgent,
    });
    return { id: questionId, deleted: true };
  }
}
