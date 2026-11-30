import { GradeRecapService } from './gradeRecap.service.js';
import { ProgressService } from './progress.service.js';
import { apiResponse } from '../../utils/apiResponse.js';

export class GradeRecapController {
  static async getRecap(req, res, next) {
    try {
      const data = await GradeRecapService.getRecap({
        classId: req.params.classId,
        user: req.user,
        academic_year: req.query.academic_year,
        semester: req.query.semester,
      });
      return apiResponse.success(res, {
        statusCode: 200,
        message: 'Rekap nilai berhasil diambil',
        data,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async exportRecap(req, res, next) {
    try {
      const { filename, csv } = await GradeRecapService.exportCsv({
        classId: req.params.classId,
        user: req.user,
        academic_year: req.query.academic_year,
        semester: req.query.semester,
        format: req.query.format,
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.status(200).send(Buffer.from(csv, 'utf8'));
    } catch (error) {
      return next(error);
    }
  }

  static async getProgress(req, res, next) {
    try {
      const data = await ProgressService.getProgress({
        classId: req.params.classId,
        user: req.user,
        academic_year: req.query.academic_year,
        semester: req.query.semester,
      });
      return apiResponse.success(res, {
        statusCode: 200,
        message: 'Progres aktivitas berhasil diambil',
        data,
      });
    } catch (error) {
      return next(error);
    }
  }
}
