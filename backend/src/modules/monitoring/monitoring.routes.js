import { Router } from 'express';
import { authenticateToken } from '../../middlewares/auth.middleware.js';
import { requireRole } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { ROLES } from '../../constants/roles.js';
import { MonitoringController } from './monitoring.controller.js';
import { monitoringQuerySchema } from './monitoring.dto.js';

const router = Router();

// Monitoring lintas kelas bersifat khusus Admin (FR-051); read-only.
router.use(authenticateToken);
router.use(requireRole(ROLES.ADMIN));

/**
 * GET /api/admin/monitoring
 * Ringkasan metrik pembelajaran lintas kelas + tabel kelas + feed aktivitas.
 */
router.get(
  '/',
  validate(monitoringQuerySchema),
  MonitoringController.getMonitoring
);

export default router;
