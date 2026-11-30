import { Router } from 'express';
import { authenticateToken } from '../../middlewares/auth.middleware.js';
import { requireRole } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { ROLES } from '../../constants/roles.js';
import { GradeRecapController } from './gradeRecap.controller.js';
import {
  gradeRecapExportQuerySchema,
  gradeRecapQuerySchema,
} from './gradeRecap.dto.js';

export const classRecapRoutes = Router();

classRecapRoutes.use(authenticateToken);

classRecapRoutes.get(
  '/:classId/grade-recap/export',
  requireRole(ROLES.DOSEN, ROLES.ADMIN),
  validate(gradeRecapExportQuerySchema),
  GradeRecapController.exportRecap
);

classRecapRoutes.get(
  '/:classId/grade-recap',
  requireRole(ROLES.MAHASISWA, ROLES.DOSEN, ROLES.ADMIN),
  validate(gradeRecapQuerySchema),
  GradeRecapController.getRecap
);

classRecapRoutes.get(
  '/:classId/progress',
  requireRole(ROLES.MAHASISWA, ROLES.DOSEN, ROLES.ADMIN),
  validate(gradeRecapQuerySchema),
  GradeRecapController.getProgress
);
