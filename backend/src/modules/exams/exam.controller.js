import { ExamService } from './exam.service.js';
import { apiResponse } from '../../utils/apiResponse.js';

export class ExamController {
  static async list(req, res, next) {
    try {
      const data = await ExamService.listExams({ classId: req.params.classId, user: req.user });
      return apiResponse.success(res, { message: 'Daftar ujian berhasil diambil', data });
    } catch (error) { return next(error); }
  }
  static async create(req, res, next) {
    try {
      const data = await ExamService.createExam({ meetingId: req.params.meetingId, payload: req.body, user: req.user, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
      return apiResponse.success(res, { statusCode: 201, message: 'Ujian berhasil dibuat. Tambahkan soal sebelum diterbitkan.', data });
    } catch (error) { return next(error); }
  }
  static async detail(req, res, next) {
    try {
      const data = await ExamService.getExamDetail({ examId: req.params.id, user: req.user });
      return apiResponse.success(res, { message: 'Detail ujian berhasil diambil', data });
    } catch (error) { return next(error); }
  }
  static async update(req, res, next) {
    try {
      const data = await ExamService.updateExam({ examId: req.params.id, payload: req.body, user: req.user, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
      return apiResponse.success(res, { message: 'Ujian berhasil diperbarui', data });
    } catch (error) { return next(error); }
  }
  static async delete(req, res, next) {
    try {
      const data = await ExamService.deleteExam({ examId: req.params.id, user: req.user, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
      return apiResponse.success(res, { message: 'Ujian berhasil dihapus', data });
    } catch (error) { return next(error); }
  }
  static async publish(req, res, next) {
    try {
      const data = await ExamService.publishExam({ examId: req.params.id, payload: req.body, user: req.user, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
      return apiResponse.success(res, { message: data.is_published ? 'Ujian berhasil diterbitkan' : 'Publikasi ujian ditarik', data });
    } catch (error) { return next(error); }
  }
  static async addQuestion(req, res, next) {
    try {
      const data = await ExamService.addQuestion({ examId: req.params.id, payload: req.body, user: req.user, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
      return apiResponse.success(res, { statusCode: 201, message: 'Butir soal ujian berhasil ditambahkan', data });
    } catch (error) { return next(error); }
  }
  static async updateQuestion(req, res, next) {
    try {
      const data = await ExamService.updateQuestion({ examId: req.params.id, questionId: req.params.questionId, payload: req.body, user: req.user, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
      return apiResponse.success(res, { message: 'Butir soal ujian berhasil diperbarui', data });
    } catch (error) { return next(error); }
  }
  static async deleteQuestion(req, res, next) {
    try {
      const data = await ExamService.deleteQuestion({ examId: req.params.id, questionId: req.params.questionId, user: req.user, ipAddress: req.ip, userAgent: req.headers['user-agent'] });
      return apiResponse.success(res, { message: 'Butir soal ujian berhasil dihapus', data });
    } catch (error) { return next(error); }
  }
}
