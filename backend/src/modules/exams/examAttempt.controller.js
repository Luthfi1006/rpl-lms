import { ExamAttemptService } from './examAttempt.service.js';
import { ExamEligibilityService } from './examEligibility.service.js';
import { apiResponse } from '../../utils/apiResponse.js';

export class ExamAttemptController {
  /** GET /api/classes/:classId/exams/:examId/eligibility */
  static async getEligibility(req, res, next) {
    try {
      const data = await ExamEligibilityService.getExamEligibility({
        user: req.user,
        classId: req.params.classId,
        examId: req.params.examId,
        studentId: req.query.student_id,
      });

      return apiResponse.success(res, {
        statusCode: 200,
        message: 'Status eligibility ujian berhasil diambil',
        data,
      });
    } catch (error) {
      return next(error);
    }
  }

  /** POST /api/exams/:id/attempts — mulai atau lanjutkan percobaan ujian. */
  static async startAttempt(req, res, next) {
    try {
      const { attempt, created } = await ExamAttemptService.startAttempt({
        examId: req.params.id,
        user: req.user,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      const data = ExamAttemptService.serializeAttemptForStudent(attempt);

      return apiResponse.success(res, {
        statusCode: created ? 201 : 200,
        message: created
          ? 'Percobaan ujian dimulai. Waktu berjalan sejak saat ini.'
          : 'Melanjutkan percobaan ujian yang sedang berlangsung.',
        data,
      });
    } catch (error) {
      return next(error);
    }
  }

  /** GET /api/exams/:id/attempts — roster & monitoring ujian. */
  static async getRoster(req, res, next) {
    try {
      const data = await ExamAttemptService.getExamRoster({
        examId: req.params.id,
        user: req.user,
      });

      return apiResponse.success(res, {
        statusCode: 200,
        message: 'Roster hasil ujian berhasil diambil',
        data,
      });
    } catch (error) {
      return next(error);
    }
  }

  /** GET /api/exams/:id/attempts/export — ekspor CSV roster ujian. */
  static async exportRoster(req, res, next) {
    try {
      const { filename, csv } = await ExamAttemptService.exportExamRosterCsv({
        examId: req.params.id,
        user: req.user,
      });

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(Buffer.from(csv, 'utf8'));
    } catch (error) {
      return next(error);
    }
  }

  /** GET /api/exam-attempts/:attemptId */
  static async getAttempt(req, res, next) {
    try {
      const data = await ExamAttemptService.getAttempt({
        attemptId: req.params.attemptId,
        user: req.user,
      });

      return apiResponse.success(res, {
        statusCode: 200,
        message: 'Detail percobaan ujian berhasil diambil',
        data,
      });
    } catch (error) {
      return next(error);
    }
  }

  /** PUT /api/exam-attempts/:attemptId/answers */
  static async saveAnswers(req, res, next) {
    try {
      const data = await ExamAttemptService.saveAnswers({
        attemptId: req.params.attemptId,
        payload: req.body,
        user: req.user,
      });

      return apiResponse.success(res, {
        statusCode: 200,
        message: 'Jawaban ujian tersimpan',
        data,
      });
    } catch (error) {
      return next(error);
    }
  }

  /** POST /api/exam-attempts/:attemptId/submit */
  static async submitAttempt(req, res, next) {
    try {
      const data = await ExamAttemptService.submitAttempt({
        attemptId: req.params.attemptId,
        user: req.user,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      return apiResponse.success(res, {
        statusCode: 200,
        message: 'Ujian berhasil dikumpulkan',
        data,
      });
    } catch (error) {
      return next(error);
    }
  }

  /** PUT /api/exam-attempts/:attemptId/grade */
  static async gradeAttempt(req, res, next) {
    try {
      const result = await ExamAttemptService.gradeAttempt({
        attemptId: req.params.attemptId,
        payload: req.body,
        user: req.user,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      return apiResponse.success(res, {
        statusCode: 200,
        message: result.fully_graded
          ? 'Penilaian ujian selesai. Skor akhir telah dihitung.'
          : 'Penilaian parsial tersimpan. Masih ada esai yang belum dinilai.',
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }
}