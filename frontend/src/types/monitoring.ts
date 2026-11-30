/**
 * types/monitoring.ts
 *
 * Tipe statis Monitoring Aktivitas Admin MVP 5 Fase 5 (OpenAPI v1.5.0,
 * `AdminMonitoring*`; implementasi backend `monitoring.service.js`).
 *
 * Aturan penting (Bab 3 & Fase 5 IMPLEMENTATION_PLAN_MVP5_FRONTEND):
 * - Metrik rasio (`submission_rate`, `quiz_completion_rate`,
 *   `exam_completion_rate`, `average_attendance_percentage`) bernilai `null`
 *   bila belum ada aktivitas yang menjadi penyebut — UI menampilkan `—`
 *   (BUKAN 0); frontend tidak menghitung metrik sendiri.
 * - Ringkasan (`summary`) selalu mencakup seluruh kelas yang cocok dengan
 *   filter akademik; paginasi hanya berlaku untuk tabel `classes`.
 * - `recent_activity` berasal dari audit log (maks 20 baris terbaru backend).
 */

/** Ringkasan metrik lintas kelas (`AdminMonitoringSummary`). */
export interface AdminMonitoringSummary {
  total_classes: number;
  /** Mahasiswa unik lintas kelas yang cocok dengan filter. */
  total_students: number;
  total_lecturers: number;
  /** Tugas terbit pada kelas yang cocok dengan filter. */
  active_assignments: number;
  published_quizzes: number;
  published_exams: number;
  submission_rate: number | null;
  quiz_completion_rate: number | null;
  exam_completion_rate: number | null;
  average_attendance_percentage: number | null;
  /** Baris mahasiswa-kelas dengan kehadiran di bawah ambang. */
  at_risk_students: number;
}

/** Baris tabel kelas (`AdminMonitoringClass`). */
export interface AdminMonitoringClass {
  class_id: string;
  /** Kode mata kuliah. */
  course: string;
  course_name: string;
  class_name: string;
  academic_year: string;
  semester: 'ganjil' | 'genap';
  lecturer: string | null;
  enrolled: number;
  submission_rate: number | null;
  quiz_completion_rate: number | null;
  exam_completion_rate: number | null;
  average_attendance: number | null;
  at_risk: number;
}

/** Satu baris feed aktivitas terbaru (`AdminMonitoringActivity`). */
export interface AdminMonitoringActivity {
  id: string;
  action: string;
  entity: string;
  entity_id: string | null;
  user: {
    username: string;
    role: 'ADMIN' | 'DOSEN' | 'MAHASISWA';
    full_name: string | null;
  } | null;
  created_at: string;
}

/** Isi monitoring (`data` envelope). */
export interface AdminMonitoring {
  summary: AdminMonitoringSummary;
  classes: AdminMonitoringClass[];
  recent_activity: AdminMonitoringActivity[];
}

/** Metadata monitoring (`meta` envelope); paginasi hanya untuk tabel kelas. */
export interface AdminMonitoringMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
  has_next_page: boolean;
  has_prev_page: boolean;
  threshold_percentage: number;
  server_time: string;
}

/** Hasil `GET /admin/monitoring`. */
export interface AdminMonitoringResult {
  data: AdminMonitoring;
  meta: AdminMonitoringMeta;
}

/** Filter akademik opsional; invalid → backend 400. */
export interface AdminMonitoringFilters {
  academic_year?: string;
  semester?: 'ganjil' | 'genap';
}
