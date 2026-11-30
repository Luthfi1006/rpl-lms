/**
 * features/kelas/meetingMeta.ts
 *
 * Pemetaan metadata pertemuan → label & varian badge (Bab 3.4 rencana MVP 2):
 * - Tipe: REGULAR netral; UTS warning; UAS danger (badge khusus ujian).
 * - Sesi presensi: OPEN success (hijau); CLOSED netral.
 */

import type { BadgeVariant } from '../../components/ui/Badge';
import type { Meeting, MeetingType } from '../../types/kelas';

export function meetingType(meeting: Pick<Meeting, 'is_exam' | 'exam_type'>): MeetingType {
  if (!meeting.is_exam || meeting.exam_type === 'NONE') return 'REGULAR';
  return meeting.exam_type;
}

export function meetingTypeLabel(type: MeetingType): string {
  if (type === 'UTS') return 'UTS';
  if (type === 'UAS') return 'UAS';
  return 'Reguler';
}

export function meetingTypeBadgeVariant(type: MeetingType): BadgeVariant {
  if (type === 'UTS') return 'warning';
  if (type === 'UAS') return 'danger';
  return 'neutral';
}

export function sessionStatusLabel(status: 'OPEN' | 'CLOSED' | null | undefined): string {
  return status === 'OPEN' ? 'Presensi Dibuka' : 'Presensi Ditutup';
}

export function sessionStatusBadgeVariant(status: 'OPEN' | 'CLOSED' | null | undefined): BadgeVariant {
  return status === 'OPEN' ? 'success' : 'neutral';
}
