import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { ENV } from './config/env.js';
import { apiResponse } from './utils/apiResponse.js';
import { AppError } from './utils/errors.js';
import authRoutes from './modules/auth/auth.routes.js';
import profileRoutes from './modules/profile/profile.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import userClassesRoutes from './modules/classes/user-classes.routes.js';
import auditLogRoutes from './modules/audit-log/audit-log.routes.js';
import monitoringRoutes from './modules/monitoring/monitoring.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import coursesRoutes from './modules/courses/courses.routes.js';
import classesRoutes from './modules/classes/classes.routes.js';
import enrollmentsRoutes from './modules/enrollments/enrollments.routes.js';
import configRoutes from './modules/config/config.routes.js';
import {
  meetingAttendanceRoutes,
  attendanceRoutes,
} from './modules/attendance/attendance.routes.js';
import {
  classMeetingsRoutes,
  meetingRoutes,
} from './modules/meetings/meeting.routes.js';
import {
  meetingMaterialRoutes,
  materialRoutes,
} from './modules/materials/material.routes.js';
import {
  meetingAssignmentRoutes,
  classAssignmentRoutes,
  assignmentRoutes,
} from './modules/assignments/assignment.routes.js';
import {
  assignmentSubmissionRoutes,
  submissionRoutes,
} from './modules/submissions/submission.routes.js';
import timelineRoutes from './modules/timeline/timeline.routes.js';
import notificationRoutes from './modules/notifications/notification.routes.js';
import {
  meetingQuizRoutes,
  classQuizRoutes,
  quizRoutes,
  quizAttemptRoutes,
} from './modules/quizzes/quiz.routes.js';
import {
  meetingExamRoutes,
  classExamRoutes,
  examRoutes,
} from './modules/exams/exam.routes.js';
import { examAttemptRoutes } from './modules/exams/examAttempt.routes.js';
import { classRecapRoutes } from './modules/exams/gradeRecap.routes.js';
import { errorHandler } from './middlewares/error.middleware.js';
import { attachAuditHelper } from './middlewares/audit.middleware.js';
import { generalLimiter, authLimiter } from './middlewares/rateLimit.middleware.js';

const app = express();

// Keamanan HTTP Headers (Helmet yang disesuaikan untuk API)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Keamanan CORS Terproteksi (SRS Bab 35)
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || ENV.CORS_ORIGIN.includes(origin) || ENV.CORS_ORIGIN.includes('*')) {
        return callback(null, true);
      }
      return callback(new AppError('Akses diblokir oleh kebijakan CORS', 403));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Enforce-Rate-Limit'],
  })
);

// Pembatasan Frekuensi Global (General Rate Limiting)
app.use(generalLimiter);

// Middleware Body Parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Middleware Interceptor Jejak Audit Klien (SRS Bab 35)
app.use(attachAuditHelper);

if (ENV.NODE_ENV !== 'test') {
  // R-13: endpoint auth tidak boleh merekam query string pada access log —
  // token reset kata sandi bersifat sensitif dan berlaku sekali pakai.
  morgan.token('url', (req) => {
    const url = req.originalUrl || req.url;
    if (url.startsWith('/api/auth')) {
      return url.split('?')[0];
    }
    return url;
  });
  app.use(morgan('dev'));
}

// Health check endpoint (FIX F13: Hapus publicApiLimiter ganda, cukup generalLimiter global)
app.get('/health', (req, res) => {
  return apiResponse.success(res, {
    message: 'E-Learning Kampus Backend API is operational',
    data: {
      timestamp: new Date().toISOString(),
      env: ENV.NODE_ENV,
      status: 'healthy',
      service: 'E-Learning Kampus Backend API',
      version: '1.0.0',
    },
  });
});

// Root API welcome (flat /api per SRS Bab 21)
app.get('/api', (req, res) => {
  return apiResponse.success(res, {
    message: 'Selamat datang di API E-Learning Kampus — Universitas',
    data: {
      version: '1.0.0 (MVP 1)',
      status: 'active',
      endpoints: {
        auth: '/api/auth',
        profile: '/api/profile',
        dashboard: '/api/dashboard',
        classes: '/api/classes',
        admin_users: '/api/admin/users',
        admin_courses: '/api/admin/courses',
        admin_classes: '/api/admin/classes',
        admin_enrollments: '/api/admin/enrollments',
        admin_config: '/api/admin/config',
        admin_audit_logs: '/api/admin/audit-logs',
        admin_monitoring: '/api/admin/monitoring',
        materials: '/api/materials',
        timeline: '/api/timeline',
        notifications: '/api/notifications',
        quizzes: '/api/quizzes',
        quiz_attempts: '/api/quiz-attempts',
        exams: '/api/exams',
        exam_attempts: '/api/exam-attempts',
      },
    },
  });
});

// Proteksi Frekuensi Percobaan Autentikasi (Brute-force protection)
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);
app.use('/api/auth/reset-password', authLimiter);

// === Modul Inti E-Learning Kampus (flat /api paths per SRS Bab 21) ===
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/classes', classMeetingsRoutes);
// Rekap nilai/progres dipasang sebelum `userClassesRoutes`: router tersebut
// memakai guard `requireRole(mahasiswa, dosen)` yang memblokir Admin untuk
// seluruh path `/api/classes/*`, sedangkan ekspor rekap wajib dapat diakses
// Admin (BR-003 tetap ditegakkan di service).
app.use('/api/classes', classRecapRoutes);
app.use('/api/classes', userClassesRoutes);
app.use('/api/admin/users', usersRoutes);
app.use('/api/admin/courses', coursesRoutes);
app.use('/api/admin/classes', classesRoutes);
app.use('/api/admin/enrollments', enrollmentsRoutes);
app.use('/api/admin/config', configRoutes);
app.use('/api/admin/audit-logs', auditLogRoutes);
app.use('/api/admin/monitoring', monitoringRoutes);
app.use('/api/audit-logs', auditLogRoutes); // Alias kemudahan akses

// === Presensi Digital MVP 2 (Fase 4) ===
app.use('/api/meetings', meetingRoutes);
app.use('/api/meetings', meetingAttendanceRoutes);
app.use('/api/meetings', meetingMaterialRoutes);
app.use('/api/materials', materialRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/meetings', meetingAssignmentRoutes);
app.use('/api/classes', classAssignmentRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/assignments', assignmentSubmissionRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/timeline', timelineRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/meetings', meetingQuizRoutes);
app.use('/api/classes', classQuizRoutes);
app.use('/api/quizzes', quizRoutes);
app.use('/api/quiz-attempts', quizAttemptRoutes);
app.use('/api/meetings', meetingExamRoutes);
app.use('/api/classes', classExamRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/exam-attempts', examAttemptRoutes);

// 404 Handler untuk rute tak terdefinisi
app.use((req, res) => {
  return apiResponse.error(res, {
    statusCode: 404,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
  });
});

// Global Error Handler Terpusat
app.use(errorHandler);

export default app;
