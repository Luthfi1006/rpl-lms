import prisma from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { AuditLogService } from '../audit-log/audit-log.service.js';
import { AUDIT_ENTITIES, EXAM_AUDIT_ACTIONS } from '../../constants/auditEntities.js';
import { ROLES } from '../../constants/roles.js';
import { ensureCanManageClass, ensureEnrolledInClass } from '../../utils/ownership.js';
import {
  QUIZ_QUESTION_TYPES,
  QUIZ_ATTEMPT_STATUS,
  EXAM_ASSESSMENT_TYPES,
  roundQuizScore,
} from '../../constants/quiz.js';
import { computeEligibility, ExamEligibilityService } from './examEligibility.service.js';
import { ConfigService } from '../config/config.service.js';
import {
  computeMultipleChoicePoints,
  computeAttemptOutcome,
  computeAttemptDeadline,
  resolveSubmissionTimestamp,
} from '../quizzes/attemptRules.js';

/**
 * Mesin pengerjaan ujian UTS/UAS (MVP 5 Fase 2).
 *
 * Endpoint ujian memakai tabel `quizzes`/`quiz_attempts` yang sama dengan
 * kuis MVP 4, tetapi seluruh jalur di sini memverifikasi
 * `assessment_type in (UTS, UAS)` sehingga ID kuis reguler tidak dapat dipakai
 * untuk melewati gatekeeping kehadiran, dan sebaliknya.
 *
 * Gatekeeping adalah keputusan server (fail-closed, Keputusan 3):
 *   - diperiksa SEBELUM attempt dibuat;
 *   - diperiksa ulang SEBELUM melanjutkan attempt `IN_PROGRESS`;
 *   - diperiksa ulang saat autosave agar pencabutan kelayakan langsung berlaku.
 *
 * Ambang kehadiran dibaca ulang dari `system_configs` pada setiap request
 * sehingga perubahan kebijakan Admin langsung berlaku (tanpa cache lintas
 * request, FR-050/BR-012).
 */

const examAttemptInclude = {
  quiz: {
    include: {
      meeting: {
        include: {
          class: {
            include: { lecturer: true },
          },
        },
      },
      questions: {
        orderBy: { order_index: 'asc' },
        include: { options: { orderBy: { order_index: 'asc' } } },
      },
    },
  },
  student: {
    include: {
      user: {
        select: {
          id: true,
          username: true,
          profile: { select: { full_name: true } },
        },
      },
    },
  },
  answers: true,
};

/** Format angka persentase tanpa nol desimal yang tidak perlu (60, 66.67). */
function formatPercentage(value) {
  return String(Number(value));
}

/** Pesan gatekeeping yang dapat ditampilkan apa adanya oleh frontend. */
function buildLockedMessage(eligibility) {
  return (
    'Akses ujian terkunci. Persentase kehadiran Anda ' +
    `(${formatPercentage(eligibility.attendance_percentage)}%) tidak memenuhi ` +
    `ambang batas minimum (${formatPercentage(eligibility.threshold_percentage)}%)`
  );
}

/**
 * Sanitizer soal untuk mahasiswa: kunci jawaban (`answer_key` / `is_correct`)
 * TIDAK PERNAH dikirim ke mahasiswa, termasuk setelah submission
 * (§10.6; temuan review PR #99 P1-2).
 */
function sanitizeQuestion(question) {
  return {
    id: question.id,
    question_text: question.question_text,
    type: question.type,
    points: Number(question.points),
    order_index: question.order_index,
    options: (question.options ?? []).map((option) => ({
      id: option.id,
      option_text: option.option_text,
      order_index: option.order_index,
    })),
  };
}

export class ExamAttemptService {
  static async #getExamOrThrow(examId) {
    const exam = await prisma.quiz.findFirst({
      where: { id: examId, assessment_type: { in: EXAM_ASSESSMENT_TYPES } },
      include: {
        meeting: { include: { class: { include: { lecturer: true } } } },
        questions: { orderBy: { order_index: 'asc' }, include: { options: true } },
      },
    });
    if (!exam) throw new AppError('Ujian tidak ditemukan', 404);
    return exam;
  }

  /**
   * Ambil percobaan ujian beserta relasi lengkap, atau lempar 404.
   * Percobaan kuis reguler selalu 404 pada jalur ujian (isolasi assessment_type).
   */
  static async #getAttemptOrThrow(attemptId) {
    const attempt = await prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: examAttemptInclude,
    });
    if (!attempt || !EXAM_ASSESSMENT_TYPES.includes(attempt.quiz.assessment_type)) {
      throw new AppError('Percobaan ujian tidak ditemukan', 404);
    }
    return attempt;
  }

  static #ensureOwner(attempt, user) {
    if (attempt.student.user.id !== user.id) {
      throw new AppError('Akses ditolak: percobaan ujian ini bukan milik Anda', 403);
    }
  }

  /**
   * Gatekeeping fail-closed. Melempar 403 dengan detail eligibility pada `data`
   * agar frontend tidak perlu menghitung ulang (Bab 3.4).
   */
  static async #assertEligibleForExam({ exam, studentId }) {
    const eligibility = await ExamEligibilityService.getStudentEligibilityForExam({
      classId: exam.meeting.class_id,
      studentId,
      examMeetingNumber: exam.meeting.meeting_number,
    });

    if (!eligibility.eligible) {
      throw new AppError(buildLockedMessage(eligibility), 403, null, null, {
        exam_id: exam.id,
        assessment_type: exam.assessment_type,
        student_id: studentId,
        ...eligibility,
      });
    }

    return eligibility;
  }

  static #computeMultipleChoicePoints(attempt) {
    return computeMultipleChoicePoints({
      questions: attempt.quiz.questions,
      answers: attempt.answers,
    });
  }

  /**
   * Kumpulkan percobaan ujian: nilai otomatis pilihan ganda, tetapkan status,
   * dan kunci dari pengerjaan lanjutan. Skor dihitung dari himpunan SOAL penuh
   * (R-01) sehingga soal kosong tetap masuk penyebut.
   */
  static async #finalizeSubmission(attempt, submittedAt) {
    const { awarded, total } = this.#computeMultipleChoicePoints(attempt);
    const { score, status } = computeAttemptOutcome({
      questions: attempt.quiz.questions,
      awarded,
      total,
    });

    return prisma.$transaction(async (tx) => {
      const transition = await tx.quizAttempt.updateMany({
        where: { id: attempt.id, status: QUIZ_ATTEMPT_STATUS.IN_PROGRESS },
        data: {
          status,
          submitted_at: submittedAt,
          score,
          ...(status === QUIZ_ATTEMPT_STATUS.GRADED ? { graded_at: submittedAt } : {}),
        },
      });

      if (transition.count === 0) {
        const latest = await tx.quizAttempt.findUnique({
          where: { id: attempt.id },
          include: examAttemptInclude,
        });
        return { attempt: latest, transitioned: false };
      }

      for (const question of attempt.quiz.questions) {
        const answer = attempt.answers.find((entry) => entry.question_id === question.id);
        if (!answer) {
          // Soal esai yang tidak dijawab tetap dibuatkan baris (poin null) agar
          // dosen dapat menilai 0 secara eksplisit (R-01).
          if (question.type === QUIZ_QUESTION_TYPES.ESSAY) {
            await tx.quizAnswer.create({
              data: {
                attempt_id: attempt.id,
                question_id: question.id,
                selected_option_id: null,
                answer_text: '',
              },
            });
          }
          continue;
        }

        if (question.type === QUIZ_QUESTION_TYPES.MULTIPLE_CHOICE) {
          const correct = answer.selected_option_id
            ? question.options.find((option) => option.id === answer.selected_option_id)?.is_correct
            : false;
          await tx.quizAnswer.update({
            where: { id: answer.id },
            data: { points_awarded: correct ? Number(question.points) : 0 },
          });
        } else if (!answer.answer_text) {
          await tx.quizAnswer.update({
            where: { id: answer.id },
            data: { answer_text: '' },
          });
        }
      }

      const finalized = await tx.quizAttempt.findUnique({
        where: { id: attempt.id },
        include: examAttemptInclude,
      });
      return { attempt: finalized, transitioned: true };
    });
  }

  /**
   * Auto-submit lazy: bila percobaan masih berjalan tetapi deadline_at sudah
   * lewat, finalisasi dengan submitted_at = deadline_at dan catat audit
   * AUTO_SUBMIT_EXAM_ATTEMPT tepat sekali (idempoten, temuan review P1-3).
   * Dipanggil dari jalur mahasiswa maupun dosen (roster/penilaian, P1-4).
   */
  static async #autoSubmitIfExpired(attempt, { ipAddress = null, userAgent = null } = {}) {
    const now = new Date();
    if (attempt.status !== QUIZ_ATTEMPT_STATUS.IN_PROGRESS) return attempt;
    if (now <= attempt.deadline_at) return attempt;

    const { attempt: finalized, transitioned } = await this.#finalizeSubmission(
      attempt,
      attempt.deadline_at
    );

    if (transitioned) {
      await AuditLogService.record({
        userId: attempt.student.user.id,
        action: EXAM_AUDIT_ACTIONS.AUTO_SUBMIT_EXAM_ATTEMPT,
        entity: AUDIT_ENTITIES.EXAMS,
        entityId: attempt.quiz_id,
        newValues: {
          attempt_id: attempt.id,
          submitted_at: attempt.deadline_at.toISOString(),
          score: finalized.score != null ? Number(finalized.score) : null,
          status: finalized.status,
          trigger: 'lazy_deadline',
        },
        ipAddress,
        userAgent,
      });
    }

    return finalized;
  }

  /**
   * Mulai (atau lanjutkan) percobaan ujian.
   *
   * Gatekeeping diperiksa sebelum attempt dibuat DAN sebelum attempt
   * `IN_PROGRESS` dilanjutkan, sehingga pencabutan kelayakan (mis. ambang
   * dinaikkan Admin) langsung mengunci akses.
   *
   * @returns {Promise<{attempt: object, created: boolean}>}
   */
  static async startAttempt({ examId, user, ipAddress, userAgent }) {
    const exam = await prisma.quiz.findFirst({
      where: { id: examId, assessment_type: { in: EXAM_ASSESSMENT_TYPES } },
      include: {
        meeting: { include: { class: { include: { lecturer: true } } } },
        questions: { orderBy: { order_index: 'asc' }, include: { options: true } },
      },
    });
    if (!exam || !exam.is_published || !exam.meeting.is_published) {
      // Ujian draft tersembunyi dari mahasiswa.
      throw new AppError('Ujian tidak ditemukan', 404);
    }

    const enrollment = await ensureEnrolledInClass({
      userId: user.id,
      classId: exam.meeting.class_id,
    });

    const now = new Date();
    if (now < exam.open_at) {
      throw new AppError('Ujian belum dibuka. Silakan kembali pada jadwal yang ditentukan.', 400);
    }
    if (now > exam.close_at) {
      throw new AppError('Ujian telah ditutup. Pengerjaan tidak dapat dimulai lagi.', 400);
    }

    const currentAttempt = await prisma.quizAttempt.findUnique({
      where: {
        quiz_id_student_id: { quiz_id: examId, student_id: enrollment.student_id },
      },
      include: examAttemptInclude,
    });

    if (currentAttempt) {
      if (currentAttempt.status !== QUIZ_ATTEMPT_STATUS.IN_PROGRESS) {
        throw new AppError('Ujian telah diselesaikan dan tidak dapat dikerjakan ulang', 409);
      }

      // Auto-submit lazy lebih dulu: attempt yang sudah lewat deadline tidak
      // "dilanjutkan", sehingga jawabannya 409 (bukan 403 gatekeeping).
      const refreshed = await this.#autoSubmitIfExpired(currentAttempt, { ipAddress, userAgent });
      if (refreshed.status !== QUIZ_ATTEMPT_STATUS.IN_PROGRESS) {
        throw new AppError('Ujian telah diselesaikan dan tidak dapat dikerjakan ulang', 409);
      }

      // Gatekeeping fail-closed sebelum attempt IN_PROGRESS dilanjutkan:
      // pencabutan kelayakan (mis. ambang dinaikkan Admin) langsung mengunci.
      await this.#assertEligibleForExam({ exam, studentId: enrollment.student_id });
      return { attempt: refreshed, created: false };
    }

    // Gatekeeping fail-closed sebelum attempt baru dibuat.
    await this.#assertEligibleForExam({ exam, studentId: enrollment.student_id });

    const deadline = computeAttemptDeadline({
      now,
      durationMinutes: exam.duration_minutes,
      closeAt: exam.close_at,
    });

    let attempt;
    try {
      attempt = await prisma.quizAttempt.create({
        data: {
          quiz_id: examId,
          student_id: enrollment.student_id,
          deadline_at: deadline,
        },
        include: examAttemptInclude,
      });
    } catch (error) {
      // Dua request start paralel dapat lolos cek `currentAttempt` lalu saling
      // menabrak pada unique (quiz_id, student_id). Bila rival menang,
      // kembalikan attempt miliknya, dan jangan mencatat audit ganda (R-06).
      if (error?.code !== 'P2002') throw error;

      const rival = await prisma.quizAttempt.findUnique({
        where: {
          quiz_id_student_id: { quiz_id: examId, student_id: enrollment.student_id },
        },
        include: examAttemptInclude,
      });
      if (!rival) throw error;

      if (rival.status !== QUIZ_ATTEMPT_STATUS.IN_PROGRESS) {
        throw new AppError('Ujian telah diselesaikan dan tidak dapat dikerjakan ulang', 409);
      }
      const refreshed = await this.#autoSubmitIfExpired(rival, { ipAddress, userAgent });
      if (refreshed.status !== QUIZ_ATTEMPT_STATUS.IN_PROGRESS) {
        throw new AppError('Ujian telah diselesaikan dan tidak dapat dikerjakan ulang', 409);
      }
      return { attempt: refreshed, created: false };
    }

    await AuditLogService.record({
      userId: user.id,
      action: EXAM_AUDIT_ACTIONS.START_EXAM_ATTEMPT,
      entity: AUDIT_ENTITIES.EXAMS,
      entityId: examId,
      newValues: {
        attempt_id: attempt.id,
        student_id: enrollment.student_id,
        deadline_at: deadline.toISOString(),
      },
      ipAddress,
      userAgent,
    });

    return { attempt, created: true };
  }
  /**
   * Detail percobaan ujian. Mahasiswa pemilik mendapat versi tersanitasi;
   * dosen pengampu/Admin mendapat akses penuh untuk monitoring/penilaian.
   */
  static async getAttempt({ attemptId, user }) {
    let attempt = await this.#getAttemptOrThrow(attemptId);

    if (user.role === ROLES.MAHASISWA) {
      this.#ensureOwner(attempt, user);
      attempt = await this.#autoSubmitIfExpired(attempt);
      if (attempt.status === QUIZ_ATTEMPT_STATUS.IN_PROGRESS) {
        await this.#assertEligibleForExam({
          exam: attempt.quiz,
          studentId: attempt.student_id,
        });
      }
      return this.serializeAttemptForStudent(attempt);
    }

    ensureCanManageClass(attempt.quiz.meeting.class, user);
    attempt = await this.#autoSubmitIfExpired(attempt);
    return this.serializeAttemptForGrader(attempt);
  }

  /** Simpan jawaban mahasiswa (parsial/autosave). */
  static async saveAnswers({ attemptId, payload, user }) {
    const attemptBefore = await this.#getAttemptOrThrow(attemptId);
    this.#ensureOwner(attemptBefore, user);

    if (attemptBefore.status !== QUIZ_ATTEMPT_STATUS.IN_PROGRESS) {
      throw new AppError('Ujian telah diselesaikan dan tidak dapat diubah lagi', 409);
    }

    const attempt = await this.#autoSubmitIfExpired(attemptBefore);
    if (attempt.status !== QUIZ_ATTEMPT_STATUS.IN_PROGRESS) {
      throw new AppError(
        'Waktu pengerjaan telah berakhir. Jawaban dikumpulkan otomatis oleh sistem.',
        400
      );
    }

    // Gatekeeping diperiksa ulang saat attempt berjalan (fail-closed).
    await this.#assertEligibleForExam({
      exam: attempt.quiz,
      studentId: attempt.student_id,
    });

    const questionsById = new Map(attempt.quiz.questions.map((question) => [question.id, question]));

    for (const entry of payload.answers) {
      const question = questionsById.get(entry.question_id);
      if (!question) {
        throw new AppError(`Soal ${entry.question_id} bukan bagian dari ujian ini`, 400);
      }

      let data;
      if (question.type === QUIZ_QUESTION_TYPES.MULTIPLE_CHOICE) {
        if (!entry.selected_option_id) {
          throw new AppError(`Soal #${question.order_index} wajib memilih salah satu opsi`, 400);
        }
        const option = question.options.find((item) => item.id === entry.selected_option_id);
        if (!option) {
          throw new AppError(`Opsi tidak valid untuk soal #${question.order_index}`, 400);
        }
        data = { selected_option_id: entry.selected_option_id, answer_text: null };
      } else {
        data = {
          selected_option_id: null,
          answer_text: entry.answer_text ?? '',
        };
      }

      await prisma.quizAnswer.upsert({
        where: { attempt_id_question_id: { attempt_id: attemptId, question_id: question.id } },
        update: data,
        create: { attempt_id: attemptId, question_id: question.id, ...data },
      });
    }

    const refreshed = await this.#getAttemptOrThrow(attemptId);
    return this.serializeAttemptForStudent(refreshed);
  }

  /**
   * Kumpulkan percobaan ujian. Pilihan ganda dinilai otomatis; esai menunggu
   * penilaian dosen (R-01).
   */
  static async submitAttempt({ attemptId, user, ipAddress, userAgent }) {
    const attempt = await this.#getAttemptOrThrow(attemptId);
    this.#ensureOwner(attempt, user);

    if (attempt.status !== QUIZ_ATTEMPT_STATUS.IN_PROGRESS) {
      throw new AppError('Ujian telah diselesaikan dan tidak dapat dikumpulkan ulang', 409);
    }

    const now = new Date();
    const { submittedAt, isLate: wasAutoSubmitted } = resolveSubmissionTimestamp({
      now,
      deadlineAt: attempt.deadline_at,
    });

    const { attempt: finalized, transitioned } = await this.#finalizeSubmission(attempt, submittedAt);
    if (!transitioned) {
      throw new AppError('Ujian telah diselesaikan dan tidak dapat dikumpulkan ulang', 409);
    }

    await AuditLogService.record({
      userId: user.id,
      action: wasAutoSubmitted
        ? EXAM_AUDIT_ACTIONS.AUTO_SUBMIT_EXAM_ATTEMPT
        : EXAM_AUDIT_ACTIONS.SUBMIT_EXAM_ATTEMPT,
      entity: AUDIT_ENTITIES.EXAMS,
      entityId: attempt.quiz_id,
      newValues: {
        attempt_id: attemptId,
        submitted_at: submittedAt.toISOString(),
        score: finalized.score != null ? Number(finalized.score) : null,
        status: finalized.status,
      },
      ipAddress,
      userAgent,
    });

    return this.serializeAttemptForStudent(finalized);
  }
  /**
   * Penilaian manual jawaban esai oleh Dosen pengampu/Admin (FR-041).
   *
   * Skor dihitung ulang penuh dari total poin seluruh soal (R-01) sehingga
   * soal kosong tetap masuk penyebut; esai kosong dinilai 0 secara eksplisit.
   */
  static async gradeAttempt({ attemptId, payload, user, ipAddress, userAgent }) {
    let attempt = await prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: examAttemptInclude,
    });
    if (!attempt || !EXAM_ASSESSMENT_TYPES.includes(attempt.quiz.assessment_type)) {
      throw new AppError('Percobaan ujian tidak ditemukan', 404);
    }

    ensureCanManageClass(attempt.quiz.meeting.class, user);

    attempt = await this.#autoSubmitIfExpired(attempt, { ipAddress, userAgent });
    if (attempt.status === QUIZ_ATTEMPT_STATUS.IN_PROGRESS) {
      throw new AppError('Percobaan ujian masih berlangsung dan belum dapat dinilai', 400);
    }

    const answersById = new Map(attempt.answers.map((answer) => [answer.id, answer]));
    const questionsById = new Map(attempt.quiz.questions.map((question) => [question.id, question]));

    const gradeUpdates = [];
    for (const entry of payload.answers) {
      const answer = answersById.get(entry.answer_id);
      if (!answer) {
        throw new AppError(`Jawaban ${entry.answer_id} tidak ditemukan pada percobaan ini`, 400);
      }
      const question = questionsById.get(answer.question_id);
      if (question.type !== QUIZ_QUESTION_TYPES.ESSAY) {
        throw new AppError(
          'Hanya jawaban soal esai yang dapat dinilai manual; pilihan ganda dinilai otomatis',
          400
        );
      }
      if (entry.points_awarded < 0 || entry.points_awarded > Number(question.points)) {
        throw new AppError(
          `Poin untuk soal #${question.order_index} harus pada rentang 0–${Number(question.points)}`,
          400
        );
      }
      gradeUpdates.push({
        answerId: entry.answer_id,
        points_awarded: entry.points_awarded,
        feedback: entry.feedback ?? null,
      });
    }

    await prisma.$transaction(async (tx) => {
      for (const update of gradeUpdates) {
        await tx.quizAnswer.update({
          where: { id: update.answerId },
          data: {
            points_awarded: update.points_awarded,
            feedback: update.feedback,
          },
        });
      }
    });

    const refreshedAnswers = await prisma.quizAnswer.findMany({
      where: { attempt_id: attemptId },
    });

    const answersByQuestionId = new Map(
      refreshedAnswers.map((answer) => [answer.question_id, answer])
    );
    const totalPoints = attempt.quiz.questions.reduce(
      (sum, question) => sum + Number(question.points),
      0
    );
    const awardedPoints = attempt.quiz.questions.reduce((sum, question) => {
      const answer = answersByQuestionId.get(question.id);
      return sum + (answer?.points_awarded != null ? Number(answer.points_awarded) : 0);
    }, 0);
    const allGraded = attempt.quiz.questions.every((question) => {
      if (question.type !== QUIZ_QUESTION_TYPES.ESSAY) return true;
      const answer = answersByQuestionId.get(question.id);
      return answer?.points_awarded != null;
    });
    const score = totalPoints > 0 ? roundQuizScore((awardedPoints / totalPoints) * 100) : 0;

    const updated = await prisma.quizAttempt.update({
      where: { id: attemptId },
      data: {
        score,
        ...(allGraded
          ? { status: QUIZ_ATTEMPT_STATUS.GRADED, graded_at: new Date(), graded_by: user.id }
          : {}),
      },
    });

    await AuditLogService.record({
      userId: user.id,
      action: EXAM_AUDIT_ACTIONS.GRADE_EXAM_ATTEMPT,
      entity: AUDIT_ENTITIES.EXAMS,
      entityId: attempt.quiz_id,
      oldValues: {
        attempt_id: attemptId,
        score: attempt.score != null ? Number(attempt.score) : null,
      },
      newValues: {
        attempt_id: attemptId,
        score,
        graded_count: gradeUpdates.length,
        status: updated.status,
      },
      ipAddress,
      userAgent,
    });

    return {
      attempt_id: updated.id,
      status: updated.status,
      score: updated.score != null ? Number(updated.score) : null,
      fully_graded: allGraded,
    };
  }

  /**
   * Roster dan monitoring pelaksanaan ujian untuk seluruh mahasiswa ter-enroll.
   * Memuat status `NOT_STARTED`, sisa waktu, dan status `eligible` per mahasiswa.
   */
  static async getExamRoster({ examId, user }) {
    const exam = await this.#getExamOrThrow(examId);
    ensureCanManageClass(exam.meeting.class, user);

    const [attempts, enrollments, threshold, sessions] = await Promise.all([
      prisma.quizAttempt.findMany({
        where: { quiz_id: examId },
        orderBy: { started_at: 'asc' },
        include: examAttemptInclude,
      }),
      prisma.enrollment.findMany({
        where: { class_id: exam.meeting.class_id },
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
      }),
      ConfigService.getAttendanceThreshold(),
      prisma.attendanceSession.findMany({
        where: {
          meeting: {
            class_id: exam.meeting.class_id,
            meeting_number: { lt: exam.meeting.meeting_number },
            is_exam: false,
          },
        },
        select: {
          id: true,
          records: {
            where: { status: 'HADIR' },
            select: { student_id: true },
          },
        },
      }),
    ]);

    const attendedCountByStudentId = new Map();
    for (const session of sessions) {
      const seenInSession = new Set();
      for (const record of session.records) {
        if (seenInSession.has(record.student_id)) continue;
        seenInSession.add(record.student_id);
        attendedCountByStudentId.set(
          record.student_id,
          (attendedCountByStudentId.get(record.student_id) ?? 0) + 1
        );
      }
    }

    const totalSessions = sessions.length;
    const now = new Date();
    const totalPoints = exam.questions.reduce((sum, question) => sum + Number(question.points), 0);

    const eligibilityOf = (studentId) =>
      computeEligibility({
        attended: attendedCountByStudentId.get(studentId) ?? 0,
        totalSessions,
        thresholdPercentage: threshold,
      });

    const serializeAttemptRow = (attempt) => {
      const eligibility = eligibilityOf(attempt.student_id);
      const isInProgress = attempt.status === QUIZ_ATTEMPT_STATUS.IN_PROGRESS;
      return {
        attempt_id: attempt.id,
        student_id: attempt.student_id,
        nim: attempt.student.nim,
        full_name: attempt.student.user.profile?.full_name ?? attempt.student.user.username,
        status: attempt.status,
        score: attempt.score != null ? Number(attempt.score) : null,
        started_at: attempt.started_at.toISOString(),
        deadline_at: attempt.deadline_at.toISOString(),
        submitted_at: attempt.submitted_at ? attempt.submitted_at.toISOString() : null,
        graded_at: attempt.graded_at ? attempt.graded_at.toISOString() : null,
        remaining_seconds:
          isInProgress && attempt.deadline_at > now
            ? Math.max(0, Math.floor((attempt.deadline_at - now) / 1000))
            : 0,
        eligible: eligibility.eligible,
        attendance_percentage: eligibility.attendance_percentage,
      };
    };

    // Auto-submit expired attempts before building roster
    const attemptsUpdated = [];
    for (const attempt of attempts) {
      attemptsUpdated.push(await this.#autoSubmitIfExpired(attempt));
    }
    const attemptsByStudentId = new Map(attemptsUpdated.map((attempt) => [attempt.student_id, attempt]));
    const roster = enrollments.map((enrollment) => {
      const attempt = attemptsByStudentId.get(enrollment.student_id);
      if (!attempt) {
        const eligibility = eligibilityOf(enrollment.student_id);
        return {
          attempt_id: null,
          student_id: enrollment.student_id,
          nim: enrollment.student.nim,
          full_name: enrollment.student.user.profile?.full_name ?? enrollment.student.user.username,
          status: 'NOT_STARTED',
          score: null,
          started_at: null,
          deadline_at: null,
          submitted_at: null,
          graded_at: null,
          remaining_seconds: 0,
          eligible: eligibility.eligible,
          attendance_percentage: eligibility.attendance_percentage,
        };
      }
      return serializeAttemptRow(attempt);
    });

    const enrolledStudentIds = new Set(enrollments.map((enrollment) => enrollment.student_id));
    for (const attempt of attemptsUpdated) {
      if (!enrolledStudentIds.has(attempt.student_id)) {
        roster.push(serializeAttemptRow(attempt));
      }
    }

    return {
      exam: {
        id: exam.id,
        title: exam.title,
        assessment_type: exam.assessment_type,
        total_points: roundQuizScore(totalPoints),
        question_count: exam.questions.length,
        is_published: exam.is_published,
      },
      threshold_percentage: threshold,
      total_enrolled: enrollments.length,
      total_started: attempts.length,
      total_students: enrollments.length,
      server_time: now.toISOString(),
      roster,
    };
  }

  /** Ekspor roster hasil ujian sebagai CSV (RFC 4180). */
  static async exportExamRosterCsv({ examId, user }) {
    const roster = await this.getExamRoster({ examId, user });

    const escapeCsv = (value) => {
      const text = value === null || value === undefined ? '' : String(value);
      if (/[",\r\n;]/.test(text)) {
        return `"${text.replace(/"/g, '""')}"`;
      }
      return text;
    };

    const header = [
      'nim',
      'nama',
      'eligible',
      'kehadiran_persen',
      'status',
      'skor',
      'mulai',
      'dikumpulkan',
      'dinilai',
    ];
    const rows = roster.roster.map((entry) =>
      [
        entry.nim,
        entry.full_name,
        entry.eligible ? 'YA' : 'TIDAK',
        entry.attendance_percentage,
        entry.status,
        entry.score ?? '',
        entry.started_at ?? '',
        entry.submitted_at ?? '',
        entry.graded_at ?? '',
      ]
        .map(escapeCsv)
        .join(',')
    );

    return {
      filename: `hasil-ujian-${roster.exam.id}.csv`,
      csv: '\uFEFF' + [header.join(','), ...rows].join('\n'),
    };
  }

  /** Serialisasi percobaan ujian untuk mahasiswa pemilik. */
  static serializeAttemptForStudent(attempt) {
    const now = new Date();
    const isSubmitted = attempt.status !== QUIZ_ATTEMPT_STATUS.IN_PROGRESS;
    const answersByQuestionId = new Map(
      (attempt.answers ?? []).map((answer) => [answer.question_id, answer])
    );

    return {
      attempt: {
        id: attempt.id,
        exam_id: attempt.quiz_id,
        quiz_id: attempt.quiz_id,
        assessment_type: attempt.quiz.assessment_type,
        status: attempt.status,
        started_at: attempt.started_at.toISOString(),
        deadline_at: attempt.deadline_at.toISOString(),
        submitted_at: attempt.submitted_at ? attempt.submitted_at.toISOString() : null,
        graded_at: attempt.graded_at ? attempt.graded_at.toISOString() : null,
        score: attempt.score != null ? Number(attempt.score) : null,
        remaining_seconds:
          !isSubmitted && attempt.deadline_at > now
            ? Math.max(0, Math.floor((attempt.deadline_at - now) / 1000))
            : 0,
        server_time: now.toISOString(),
      },
      questions: attempt.quiz.questions.map((question) => sanitizeQuestion(question)),
      answers: attempt.quiz.questions.map((question) => {
        const answer = answersByQuestionId.get(question.id);
        return {
          question_id: question.id,
          selected_option_id: answer?.selected_option_id ?? null,
          answer_text: answer?.answer_text ?? null,
          ...(isSubmitted && question.type === QUIZ_QUESTION_TYPES.MULTIPLE_CHOICE
            ? {
                points_awarded:
                  answer?.points_awarded != null ? Number(answer.points_awarded) : null,
              }
            : {}),
          ...(isSubmitted && question.type === QUIZ_QUESTION_TYPES.ESSAY
            ? {
                points_awarded:
                  answer?.points_awarded != null ? Number(answer.points_awarded) : null,
                feedback: answer?.feedback ?? null,
              }
            : {}),
        };
      }),
    };
  }

  /** Serialisasi percobaan ujian untuk dosen pengampu/Admin (memuat kunci jawaban). */
  static serializeAttemptForGrader(attempt) {
    const now = new Date();
    const isSubmitted = attempt.status !== QUIZ_ATTEMPT_STATUS.IN_PROGRESS;
    const answersByQuestionId = new Map(
      (attempt.answers ?? []).map((answer) => [answer.question_id, answer])
    );

    return {
      attempt: {
        id: attempt.id,
        exam_id: attempt.quiz_id,
        quiz_id: attempt.quiz_id,
        assessment_type: attempt.quiz.assessment_type,
        student: {
          id: attempt.student.id,
          nim: attempt.student.nim,
          full_name: attempt.student.user.profile?.full_name ?? attempt.student.user.username,
        },
        status: attempt.status,
        started_at: attempt.started_at.toISOString(),
        deadline_at: attempt.deadline_at.toISOString(),
        submitted_at: attempt.submitted_at ? attempt.submitted_at.toISOString() : null,
        graded_at: attempt.graded_at ? attempt.graded_at.toISOString() : null,
        score: attempt.score != null ? Number(attempt.score) : null,
        remaining_seconds:
          !isSubmitted && attempt.deadline_at > now
            ? Math.max(0, Math.floor((attempt.deadline_at - now) / 1000))
            : 0,
        server_time: now.toISOString(),
      },
      questions: attempt.quiz.questions.map((question) => ({
        id: question.id,
        question_text: question.question_text,
        type: question.type,
        points: Number(question.points),
        answer_key: question.answer_key,
        order_index: question.order_index,
        options: question.options.map((option) => ({
          id: option.id,
          option_text: option.option_text,
          is_correct: option.is_correct,
          order_index: option.order_index,
        })),
      })),
      answers: attempt.quiz.questions.map((question) => {
        const answer = answersByQuestionId.get(question.id);
        return {
          id: answer?.id ?? null,
          question_id: question.id,
          selected_option_id: answer?.selected_option_id ?? null,
          answer_text: answer?.answer_text ?? null,
          points_awarded: answer?.points_awarded != null ? Number(answer.points_awarded) : null,
          feedback: answer?.feedback ?? null,
        };
      }),
    };
  }
}