import { Router } from 'express';
import { authenticateToken } from '../../middlewares/auth.middleware.js';
import { requireRole } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { ROLES } from '../../constants/roles.js';
import { ExamController } from './exam.controller.js';
import {
  examMeetingIdParamSchema, examClassIdParamSchema, examIdParamSchema, examQuestionParamSchema,
  createExamSchema, updateExamSchema, publishExamSchema, createExamQuestionSchema, updateExamQuestionSchema,
} from './exam.dto.js';

export const meetingExamRoutes = Router();
meetingExamRoutes.use(authenticateToken);
meetingExamRoutes.post('/:meetingId/exams', requireRole(ROLES.DOSEN, ROLES.ADMIN), validate(examMeetingIdParamSchema), validate(createExamSchema), ExamController.create);

export const classExamRoutes = Router();
classExamRoutes.use(authenticateToken);
classExamRoutes.get('/:classId/exams', requireRole(ROLES.MAHASISWA, ROLES.DOSEN, ROLES.ADMIN), validate(examClassIdParamSchema), ExamController.list);

export const examRoutes = Router();
examRoutes.use(authenticateToken);
examRoutes.get('/:id', requireRole(ROLES.MAHASISWA, ROLES.DOSEN, ROLES.ADMIN), validate(examIdParamSchema), ExamController.detail);
examRoutes.put('/:id', requireRole(ROLES.DOSEN, ROLES.ADMIN), validate(examIdParamSchema), validate(updateExamSchema), ExamController.update);
examRoutes.delete('/:id', requireRole(ROLES.DOSEN, ROLES.ADMIN), validate(examIdParamSchema), ExamController.delete);
examRoutes.patch('/:id/publish', requireRole(ROLES.DOSEN, ROLES.ADMIN), validate(examIdParamSchema), validate(publishExamSchema), ExamController.publish);
examRoutes.post('/:id/questions', requireRole(ROLES.DOSEN, ROLES.ADMIN), validate(examIdParamSchema), validate(createExamQuestionSchema), ExamController.addQuestion);
examRoutes.put('/:id/questions/:questionId', requireRole(ROLES.DOSEN, ROLES.ADMIN), validate(examQuestionParamSchema), validate(updateExamQuestionSchema), ExamController.updateQuestion);
examRoutes.delete('/:id/questions/:questionId', requireRole(ROLES.DOSEN, ROLES.ADMIN), validate(examQuestionParamSchema), ExamController.deleteQuestion);
