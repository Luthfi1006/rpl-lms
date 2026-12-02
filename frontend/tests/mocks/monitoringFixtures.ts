/**
 * tests/mocks/monitoringFixtures.ts
 *
 * Fixture payload endpoint Monitoring Aktivitas Admin MVP 5 Fase 5 (OpenAPI
 * v1.5.0 `AdminMonitoring*`) untuk test integrasi. Bentuk mencerminkan
 * backend `monitoring.service.js`:
 * - Rasio `null` berarti belum ada aktivitas yang menjadi penyebut (bukan 0).
 * - Ringkasan mencakup seluruh kelas yang cocok dengan filter; paginasi hanya
 *   berlaku untuk tabel `classes`.
 * - `recent_activity` berasal dari audit log (maks 20 baris terbaru).
 *
 * HANYA untuk test (MSW); kode produksi tidak memakai mock/fixture.
 */

export const MONITORING_THRESHOLD = 70;

/** Ringkasan lintas kelas: sebagian rasio terisi, ujian belum ada aktivitas. */
export const monitoringSummary = {
  total_classes: 3,
  total_students: 5,
  total_lecturers: 2,
  active_assignments: 4,
  published_quizzes: 3,
  published_exams: 2,
  submission_rate: 62.5,
  quiz_completion_rate: 55.0,
  exam_completion_rate: null,
  average_attendance_percentage: 78.33,
  at_risk_students: 2,
};

/** Baris kelas lengkap: seluruh metrik tersedia. */
export const monitoredClassRow = {
  class_id: 'cls-1',
  course: 'TIF101',
  course_name: 'Rekayasa Perangkat Lunak',
  class_name: 'TI-A',
  academic_year: '2026/2027',
  semester: 'ganjil' as const,
  lecturer: 'Dr. Budi Santoso, M.Kom.',
  enrolled: 3,
  submission_rate: 66.67,
  quiz_completion_rate: 55.0,
  exam_completion_rate: null,
  average_attendance: 78.33,
  at_risk: 1,
};

/** Baris kelas tanpa aktivitas: rasio `null` → UI `—` (bukan 0). */
export const idleClassRow = {
  class_id: 'cls-2',
  course: 'TIF102',
  course_name: 'Basis Data',
  class_name: 'TI-B',
  academic_year: '2026/2027',
  semester: 'ganjil' as const,
  lecturer: null,
  enrolled: 2,
  submission_rate: null,
  quiz_completion_rate: null,
  exam_completion_rate: null,
  average_attendance: null,
  at_risk: 0,
};

/** Feed aktivitas terbaru (berasal dari audit log). */
export const monitoringActivities = [
  {
    id: 'log-1',
    action: 'GRADE_SUBMISSION',
    entity: 'submissions',
    entity_id: 'sub-1',
    user: {
      username: 'budi.santoso',
      role: 'dosen' as const,
      full_name: 'Budi Santoso',
    },
    created_at: '2026-12-01T09:30:00.000Z',
  },
  {
    id: 'log-2',
    action: 'UPDATE_CONFIG',
    entity: 'system_config',
    entity_id: null,
    user: {
      username: 'admin',
      role: 'admin' as const,
      full_name: 'Admin Sistem',
    },
    created_at: '2026-12-01T08:00:00.000Z',
  },
  {
    id: 'log-3',
    action: 'LOGIN',
    entity: 'auth',
    entity_id: null,
    user: null,
    created_at: '2026-12-01T07:00:00.000Z',
  },
];

export const monitoringMeta = {
  page: 1,
  limit: 20,
  total: 2,
  total_pages: 1,
  has_next_page: false,
  has_prev_page: false,
  threshold_percentage: MONITORING_THRESHOLD,
  server_time: '2026-12-01T10:00:00.000Z',
};

export const monitoringData = {
  summary: monitoringSummary,
  classes: [monitoredClassRow, idleClassRow],
  recent_activity: monitoringActivities,
};

/** Envelope `GET /admin/monitoring`. */
export function monitoringEnvelope(
  overrides: Partial<{ data: typeof monitoringData; meta: Partial<typeof monitoringMeta> }> = {}
) {
  return {
    success: true,
    message: 'Monitoring aktivitas pembelajaran',
    data: overrides.data ?? monitoringData,
    meta: { ...monitoringMeta, ...overrides.meta },
  };
}
