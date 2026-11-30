import { apiResponse } from '../../utils/apiResponse.js';
import { GradeRecapService } from './gradeRecap.service.js';
import { ProgressService } from './progress.service.js';

export class GradeRecapController {
  static async getRecap(req, res, next) {
    try {
      const { data, meta } = await GradeRecapService.getGradeRecap({
        classId: req.params.classId,
        user: req.user,
        filters: req.query,
      });
      return apiResponse.success(res, {
        message: 'Rekap nilai berhasil diambil',
        data,
        meta,
      });
    } catch (error) {
      return next(error);
    }
  }

  static async exportRecap(req, res, next) {
    try {
      const { filename, csv } = await GradeRecapService.exportGradeRecap({
        classId: req.params.classId,
        user: req.user,
        filters: req.query,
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
      const { data, meta } = await ProgressService.getProgress({
        classId: req.params.classId,
        user: req.user,
        filters: req.query,
      });
      return apiResponse.success(res, {
        message: 'Progres pembelajaran berhasil diambil',
        data,
        meta,
      });
    } catch (error) {
      return next(error);
    }
  }
}
