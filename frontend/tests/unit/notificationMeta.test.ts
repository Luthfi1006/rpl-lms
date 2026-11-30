/**
 * tests/unit/notificationMeta.test.ts
 *
 * Unit test logika domain notifikasi Fase 2 MVP 4: label/ikon tipe
 * (Bab 3.6) dan resolusi target navigasi dari `link` backend.
 */
import { describe, expect, it } from 'vitest';
import {
  NOTIFICATION_TYPE_OPTIONS,
  NOTIFICATIONS_FALLBACK_PATH,
  isNotificationTypeValue,
  notificationTypeIcon,
  notificationTypeLabel,
  resolveNotificationTarget,
} from '../../src/features/notifications/notificationMeta';

describe('notificationTypeLabel / notificationTypeIcon', () => {
  it('memetakan seluruh tipe ke label manusiawi sesuai rencana', () => {
    expect(notificationTypeLabel('ASSIGNMENT_CREATED')).toBe('Tugas Baru');
    expect(notificationTypeLabel('DEADLINE_REMINDER')).toBe('Pengingat Deadline');
    expect(notificationTypeLabel('ATTENDANCE_OPENED')).toBe('Presensi Dibuka');
    expect(notificationTypeLabel('ATTENDANCE_UPDATED')).toBe('Presensi Diperbarui');
    expect(notificationTypeLabel('GRADE_PUBLISHED')).toBe('Nilai Dipublikasikan');
    expect(notificationTypeLabel('ENROLLMENT_CREATED')).toBe('Enrollment Kelas');
    expect(notificationTypeLabel('QUIZ_PUBLISHED')).toBe('Kuis Diterbitkan');
    expect(notificationTypeLabel('EXAM_PUBLISHED')).toBe('Ujian Diterbitkan');
  });

  it('nilai tak dikenal jatuh ke nilai mentah & ikon generik', () => {
    expect(notificationTypeLabel('UNKNOWN_TYPE' as never)).toBe('UNKNOWN_TYPE');
    expect(notificationTypeIcon('UNKNOWN_TYPE' as never)).toBe('notifications');
  });

  it('setiap opsi memiliki label & ikon', () => {
    expect(NOTIFICATION_TYPE_OPTIONS.length).toBe(8);
    for (const option of NOTIFICATION_TYPE_OPTIONS) {
      expect(option.label).toBeTruthy();
      expect(option.icon).toBeTruthy();
    }
  });
});

describe('resolveNotificationTarget', () => {
  it('menerima path internal apa adanya', () => {
    expect(resolveNotificationTarget('/classes/cls-1/assignments/asg-1')).toBe(
      '/classes/cls-1/assignments/asg-1'
    );
    expect(resolveNotificationTarget('/timeline')).toBe('/timeline');
  });

  it('menolak link null/kosong/path eksternal (fallback /notifications)', () => {
    expect(resolveNotificationTarget(null)).toBeNull();
    expect(resolveNotificationTarget(undefined)).toBeNull();
    expect(resolveNotificationTarget('')).toBeNull();
    expect(resolveNotificationTarget('https://eksternal.example.com/phishing')).toBeNull();
    expect(resolveNotificationTarget('classes/cls-1')).toBeNull();
  });

  it('konstanta fallback adalah /notifications', () => {
    expect(NOTIFICATIONS_FALLBACK_PATH).toBe('/notifications');
  });
});

describe('isNotificationTypeValue', () => {
  it('menerima hanya nilai query string yang valid', () => {
    expect(isNotificationTypeValue('QUIZ_PUBLISHED')).toBe(true);
    expect(isNotificationTypeValue('BUKAN_TIPE')).toBe(false);
    expect(isNotificationTypeValue(null)).toBe(false);
    expect(isNotificationTypeValue('')).toBe(false);
  });
});
