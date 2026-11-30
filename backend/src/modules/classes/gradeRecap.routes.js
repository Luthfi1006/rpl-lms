import { Router } from "express";
import { authenticateToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/rbac.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { ROLES } from "../../constants/roles.js";
import { GradeRecapController } from "./gradeRecap.controller.js";
import { gradeRecapParamSchema, gradeRecapQuerySchema } from "./gradeRecap.dto.js";

export const gradeRecapRoutes = Router();
gradeRecapRoutes.use(authenticateToken);

gradeRecapRoutes.get(
  "/:classId/grade-recap",
  requireRole(ROLES.MAHASISWA, ROLES.DOSEN, ROLES.ADMIN),
  validate(gradeRecapParamSchema),
  validate(gradeRecapQuerySchema),
  GradeRecapController.getRecap
);

gradeRecapRoutes.get(
  "/:classId/grade-recap/export",
  requireRole(ROLES.DOSEN, ROLES.ADMIN),
  validate(gradeRecapParamSchema),
  validate(gradeRecapQuerySchema),
  GradeRecapController.exportRecap
);

gradeRecapRoutes.get(
  "/:classId/progress",
  requireRole(ROLES.MAHASISWA, ROLES.DOSEN, ROLES.ADMIN),
  validate(gradeRecapParamSchema),
  validate(gradeRecapQuerySchema),
  GradeRecapController.getProgress
);