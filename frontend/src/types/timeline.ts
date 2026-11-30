/**
 * types/timeline.ts
 *
 * Kontrak `GET /api/timeline` (OpenAPI v1.4.1, TimelineItem/TimelineResponse)
 * sesuai `backend/src/modules/timeline/timeline.service.js`: envelope memuat
 * daftar item pada `data` dan jendela waktu (`from`, `to`, `server_time`)
 * pada `meta`.
 */

/** Jenis item kronologis (FR-009–FR-012). */
export type TimelineType = 'ASSIGNMENT' | 'QUIZ' | 'MEETING' | 'EXAM';

/**
 * Status item dihitung backend relatif terhadap waktu server (BR-013);
 * klien TIDAK menghitung ulang status (Bab 3.2 rencana MVP 4).
 */
export type TimelineItemStatus = 'UPCOMING' | 'ONGOING' | 'OVERDUE' | 'PAST';

export interface TimelineItem {
  id: string;
  type: TimelineType;
  title: string;
  class_id: string;
  class_name: string;
  course_code: string;
  course_name?: string;
  /** Tugas: `due_date`; kuis: `open_at`; pertemuan/ujian: `scheduled_at`. */
  starts_at: string;
  /** Hanya kuis yang mengirim `ends_at` (`close_at`). */
  ends_at?: string | null;
  status: TimelineItemStatus;
  /** Deep-link path internal; `null` → fallback halaman kelas. */
  link?: string | null;
  meeting_number?: number;
  /** Mahasiswa: `submission_status` (tugas) / `attempt_status`+`score` (kuis). */
  meta?: Record<string, unknown> | null;
}

/** Jendela waktu efektif dari `meta` envelope respons timeline. */
export interface TimelineWindow {
  from: string;
  to: string;
  server_time: string;
}

export interface TimelineResult {
  items: TimelineItem[];
  window: TimelineWindow;
}

/** Parameter query `GET /timeline`; `types` dikirim dipisah koma. */
export interface TimelineQueryParams {
  from?: string;
  to?: string;
  class_id?: string;
  types?: TimelineType[];
  limit?: number;
}
