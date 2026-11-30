import { apiResponse } from '../../utils/apiResponse.js';
import { MonitoringService } from './monitoring.service.js';

export class MonitoringController {
  /**
   * GET /api/admin/monitoring
   * Agregat lintas kelas + tabel kelas terpaginasi + feed aktivitas (Admin).
   */
  static async getMonitoring(req, res, next) {
    try {
      const { data, meta } = await MonitoringService.getMonitoring(req.query);
      return apiResponse.success(res, {
        message: 'Ringkasan monitoring pembelajaran berhasil diambil',
        data,
        meta,
      });
    } catch (error) {
      return next(error);
    }
  }
}
