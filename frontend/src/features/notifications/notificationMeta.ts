/**
 * features/notifications/notificationMeta.ts
 *
 * Logika domain Notifikasi Internal MVP 4 (Bab 3.6 rencana):
 * - Tipe → label manusiawi & ikon (tugas baru, pengingat deadline,
 *   presensi dibuka, nilai dipublikasikan, enrollment, kuis diterbitkan).
 * - Resolusi target navigasi dari `link` backend: hanya path internal
 *   (`/...`) yang dinavigasi; selain itu `null` → fallback `/notifications`.
 */
import type { NotificationType } from '../../types/notification';

export interface NotificationTypeOption {
  value: NotificationType;
  label: string;
  icon: string;
}

/** Label manusiawi sesuai Bab 3.6 rencana. */
export const NOTIFICATION_TYPE_OPTIONS: NotificationTypeOption[] = [
  { value: 'ASSIGNMENT_CREATED', label: 'Tugas Baru', icon: 'assignment' },
  { value: 'DEADLINE_REMINDER', label: 'Pengingat Deadline', icon: 'alarm' },
  { value: 'ATTENDANCE_OPENED', label: 'Presensi Dibuka', icon: 'how_to_reg' },
  { value: 'ATTENDANCE_UPDATED', label: 'Presensi Diperbarui', icon: 'fact_check' },
  { value: 'GRADE_PUBLISHED', label: 'Nilai Dipublikasikan', icon: 'grading' },
  { value: 'ENROLLMENT_CREATED', label: 'Enrollment Kelas', icon: 'group_add' },
  { value: 'QUIZ_PUBLISHED', label: 'Kuis Diterbitkan', icon: 'quiz' },
  { value: 'EXAM_PUBLISHED', label: 'Ujian Diterbitkan', icon: 'grading' },
];

export function notificationTypeLabel(type: NotificationType): string {
  return NOTIFICATION_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type;
}

export function notificationTypeIcon(type: NotificationType): string {
  return NOTIFICATION_TYPE_OPTIONS.find((option) => option.value === type)?.icon ?? 'notifications';
}

/** Halaman fallback bila `link` tidak dapat dinavigasi. */
export const NOTIFICATIONS_FALLBACK_PATH = '/notifications';

/**
 * `link` backend → target navigasi internal. Hanya path absolut internal
 * (`/...`) yang dianggap dikenal; `null`/path eksternal → `null` agar
 * pemanggil memakai fallback (Bab 3.6: "validasi bahwa path dikenal").
 */
export function resolveNotificationTarget(link: string | null | undefined): string | null {
  if (!link) return null;
  return link.startsWith('/') ? link : null;
}

/** Guard nilai query string filter jenis (`?type=`). */
export function isNotificationTypeValue(value: string | null): value is NotificationType {
  return NOTIFICATION_TYPE_OPTIONS.some((option) => option.value === value);
}
