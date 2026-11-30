/**
 * types/monitoring.schema.ts
 *
 * Skema Zod runtime untuk kontrak respons API Monitoring Aktivitas Admin
 * MVP 5 Fase 5 (OpenAPI v1.5.0 `AdminMonitoring*`; implementasi backend
 * `monitoring.service.js`). Level pengujian "Contract" Bab 7
 * IMPLEMENTATION_PLAN_MVP5_FRONTEND:
 *
 * - `GET /admin/monitoring` → `adminMonitoringResultSchema`.
 *
 * Validasi dijalankan di `services/endpoints/monitoring.ts`; pelanggaran
 * kontrak melempar `HttpApiError` berkode `E_CONTRACT` (via `parseContract`).
 */

import { z } from 'zod';

// ---------------------------------------------------------------------------
// Ringkasan metrik lintas kelas
// ---------------------------------------------------------------------------

/**
 * Rasio `null` berarti belum ada aktivitas yang menjadi penyebut (bukan 0) —
 * UI menampilkan `—` dan frontend tidak menghitung metrik sendiri.
 */
export const adminMonitoringSummarySchema = z.object({
  total_classes: z.number(),
  total_students: z.number(),
  total_lecturers: z.number(),
  active_assignments: z.number(),
  published_quizzes: z.number(),
  published_exams: z.number(),
  submission_rate: z.number().nullable(),
  quiz_completion_rate: z.number().nullable(),
  exam_completion_rate: z.number().nullable(),
  average_attendance_percentage: z.number().nullable(),
  at_risk_students: z.number(),
});

// ---------------------------------------------------------------------------
// Baris tabel kelas
// ---------------------------------------------------------------------------

export const adminMonitoringClassSchema = z.object({
  class_id: z.string(),
  course: z.string(),
  course_name: z.string(),
  class_name: z.string(),
  academic_year: z.string(),
  semester: z.enum(['ganjil', 'genap']),
  lecturer: z.string().nullable(),
  enrolled: z.number(),
  submission_rate: z.number().nullable(),
  quiz_completion_rate: z.number().nullable(),
  exam_completion_rate: z.number().nullable(),
  average_attendance: z.number().nullable(),
  at_risk: z.number(),
});

// ---------------------------------------------------------------------------
// Feed aktivitas terbaru (berasal dari audit log)
// ---------------------------------------------------------------------------

export const adminMonitoringActivitySchema = z.object({
  id: z.string(),
  action: z.string(),
  entity: z.string(),
  entity_id: z.string().nullable(),
  user: z
    .object({
      username: z.string(),
      role: z.enum(['ADMIN', 'DOSEN', 'MAHASISWA']),
      full_name: z.string().nullable(),
    })
    .nullable(),
  created_at: z.string(),
});

// ---------------------------------------------------------------------------
// Envelope lengkap
// ---------------------------------------------------------------------------

export const adminMonitoringSchema = z.object({
  summary: adminMonitoringSummarySchema,
  classes: z.array(adminMonitoringClassSchema),
  recent_activity: z.array(adminMonitoringActivitySchema),
});

export const adminMonitoringMetaSchema = z.object({
  page: z.number(),
  limit: z.number(),
  total: z.number(),
  total_pages: z.number(),
  has_next_page: z.boolean(),
  has_prev_page: z.boolean(),
  threshold_percentage: z.number(),
  server_time: z.string(),
});

/** Envelope `GET /admin/monitoring` setelah data/meta dipisah. */
export const adminMonitoringResultSchema = z.object({
  data: adminMonitoringSchema,
  meta: adminMonitoringMetaSchema,
});
