/**
 * tests/mocks/notificationFixtures.ts
 *
 * Fixture payload `GET /api/notifications` untuk test integrasi Fase 2
 * MVP 4. Bentuk mencerminkan backend (notification.service.js — envelope
 * `data` berisi daftar, `meta` pagination standar). HANYA untuk test (MSW);
 * kode produksi tidak memakai mock/fixture.
 */
import type { Notification } from '../../src/types/notification';

export const NOTIF_CLASS_ID = 'cls-ntf-1';

/** `created_at` relatif terhadap `now` (ISO UTC). */
function at(base: Date, minutesAgo: number): string {
  return new Date(base.getTime() - minutesAgo * 60_000).toISOString();
}

/**
 * Daftar notifikasi campuran (terbaru lebih dulu, sesuai urutan backend):
 * - 2 belum dibaca dengan deep-link (tugas, kuis)
 * - 1 belum dibaca tanpa link (fallback)
 * - 3 sudah dibaca dengan berbagai tipe
 */
export function buildNotifications(now: Date = new Date()): Notification[] {
  return [
    {
      id: 'ntf-1',
      type: 'DEADLINE_REMINDER',
      title: 'Pengingat: Tugas 01 jatuh tempo besok',
      message: 'Tugas 01: Dokumen SRS akan jatuh tempo dalam 24 jam. Segera kumpulkan.',
      link: `/classes/${NOTIF_CLASS_ID}/assignments/asg-1`,
      is_read: false,
      created_at: at(now, 5),
    },
    {
      id: 'ntf-2',
      type: 'QUIZ_PUBLISHED',
      title: 'Kuis baru diterbitkan',
      message: 'Kuis CPMK-1: Sharding telah diterbitkan pada kelas RPL A.',
      link: `/classes/${NOTIF_CLASS_ID}/quizzes/quiz-1`,
      is_read: false,
      created_at: at(now, 60),
    },
    {
      id: 'ntf-3',
      type: 'ATTENDANCE_OPENED',
      title: 'Presensi dibuka',
      message: 'Presensi Pertemuan 5 telah dibuka. Segera lakukan check-in.',
      link: null,
      is_read: false,
      created_at: at(now, 120),
    },
    {
      id: 'ntf-4',
      type: 'ASSIGNMENT_CREATED',
      title: 'Tugas baru: Desain API Gateway',
      message: 'Tugas baru telah diterbitkan pada kelas Web B.',
      link: `/classes/cls-ntf-2/assignments/asg-2`,
      is_read: true,
      created_at: at(now, 60 * 24),
    },
    {
      id: 'ntf-5',
      type: 'GRADE_PUBLISHED',
      title: 'Nilai dipublikasikan',
      message: 'Nilai Tugas 01 telah dipublikasikan.',
      link: `/classes/${NOTIF_CLASS_ID}/assignments/asg-1`,
      is_read: true,
      created_at: at(now, 60 * 48),
    },
    {
      id: 'ntf-6',
      type: 'ENROLLMENT_CREATED',
      title: 'Enrollment kelas baru',
      message: 'Anda terdaftar pada kelas RPL A.',
      link: `/classes/${NOTIF_CLASS_ID}`,
      is_read: true,
      created_at: at(now, 60 * 72),
    },
  ];
}

/** Envelope `GET /notifications` dengan pagination standar backend. */
export function notificationsResponse(
  items: Notification[],
  { page = 1, limit = 20, total = items.length }: { page?: number; limit?: number; total?: number } = {}
) {
  return {
    success: true,
    message: 'Daftar notifikasi berhasil diambil',
    data: items,
    meta: {
      page,
      limit,
      total,
      total_pages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
