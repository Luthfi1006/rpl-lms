/**
 * types/notification.ts
 *
 * Kontrak `GET /api/notifications` (OpenAPI v1.4.1, schema `Notification`)
 * sesuai `backend/src/modules/notifications/notification.service.js`:
 * envelope `data` berisi daftar notifikasi, `meta` berisi pagination
 * standar (`page`, `limit`, `total`, `total_pages`).
 */

/** Tipe notifikasi internal (FR-057) — identik dengan enum Prisma. */
export type NotificationType =
  | 'ASSIGNMENT_CREATED'
  | 'DEADLINE_REMINDER'
  | 'ATTENDANCE_OPENED'
  | 'ATTENDANCE_UPDATED'
  | 'GRADE_PUBLISHED'
  | 'ENROLLMENT_CREATED'
  | 'QUIZ_PUBLISHED'
  | 'EXAM_PUBLISHED';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  /** Deep-link path internal (konvensi path timeline); `null` → fallback. */
  link: string | null;
  is_read: boolean;
  created_at: string;
}

/** `meta` pagination envelope backend (notification.service.js). */
export interface NotificationListMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface NotificationListResult {
  items: Notification[];
  meta: NotificationListMeta;
}

/** Parameter query `GET /notifications`; `is_read` dikirim sebagai `'true'/'false'`. */
export interface NotificationQueryParams {
  page?: number;
  limit?: number;
  is_read?: boolean;
  type?: NotificationType;
}

/** Respons `GET /notifications/unread-count`. */
export interface UnreadCountResult {
  unread_count: number;
}
