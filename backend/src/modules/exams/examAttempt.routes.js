import { Router } from 'express';
import { authenticateToken } from '../../middlewares/auth.middleware.js';
import { requireRole } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { ROLES } from '../../constants/roles.js';
import { ExamAttemptController } from './examAttempt.controller.js';
import {
  examAttemptParamSchema,
  saveExamAnswersSchema,
  gradeExamAttemptSchema,
} from './examAttempt.dto.js';

/**
 * Rute resource percobaan ujian UTS/UAS (dipasang di /api/exam-attempts).
 */
export const examAttemptRoutes = Router();

examAttemptRoutes.use(authenticateToken);

examAttemptRoutes.get(
  '/:attemptId',
  requireRole(ROLES.MAHASISWA, ROLES.DOSEN, ROLES.ADMIN),
  validate(examAttemptParamSchema),
  ExamAttemptController.getAttempt
);

examAttemptRoutes.put(
  '/:attemptId/answers',
  requireRole(ROLES.MAHASISWA),
  validate(examAttemptParamSchema),
  validate(saveExamAnswersSchema),
  ExamAttemptController.saveAnswers
);

examAttemptRoutes.post(
  '/:attemptId/submit',
  requireRole(ROLES.MAHASISWA),
  validate(examAttemptParamSchema),
  ExamAttemptController.submitAttempt
);

examAttemptRoutes.put(
  '/:attemptId/grade',
  requireRole(ROLES.DOSEN, ROLES.ADMIN),
  validate(examAttemptParamSchema),
  validate(gradeExamAttemptSchema),
  ExamAttemptController.gradeAttempt
);