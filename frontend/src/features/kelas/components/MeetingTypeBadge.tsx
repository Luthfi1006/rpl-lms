/**
 * MeetingTypeBadge — penandaan jenis pertemuan (DESIGN_INSTRUCTIONS_MVP2_UIUX).
 * P1–7 Pra-UTS (biru), P8 UTS (oranye), P9–15 Pasca-UTS (biru), P16 UAS (marun).
 */

import { cn } from '../../../utils/cn';
import type { MeetingSummary } from '../../../types/kelas';

type MeetingKind = 'PRA_UTS' | 'UTS' | 'PASCA_UTS' | 'UAS';

const KIND_STYLE: Record<MeetingKind, { label: string; icon: string; cls: string }> = {
  PRA_UTS: { label: 'Pembelajaran Pra-UTS', icon: 'school', cls: 'bg-info-soft text-info-ink border-info-border' },
  UTS: { label: 'Ujian Tengah Semester (UTS)', icon: 'flag', cls: 'bg-warning-soft text-warning-ink border-warning-border' },
  PASCA_UTS: { label: 'Pembelajaran Pasca-UTS', icon: 'school', cls: 'bg-info-soft text-info-ink border-info-border' },
  UAS: { label: 'Ujian Akhir Semester (UAS)', icon: 'military_tech', cls: 'bg-danger-soft text-danger-ink border-danger-border' },
};

export function meetingKind(meeting: Pick<MeetingSummary, 'meeting_number' | 'is_exam' | 'exam_type'>): MeetingKind {
  if (meeting.is_exam || meeting.exam_type === 'UTS' || meeting.exam_type === 'UAS') {
    if (meeting.exam_type === 'UAS' || meeting.meeting_number === 16) return 'UAS';
    return 'UTS';
  }
  if (meeting.meeting_number === 8) return 'UTS';
  if (meeting.meeting_number === 16) return 'UAS';
  return meeting.meeting_number > 8 ? 'PASCA_UTS' : 'PRA_UTS';
}

export function MeetingTypeBadge({ meeting, className }: { meeting: Pick<MeetingSummary, 'meeting_number' | 'is_exam' | 'exam_type'>; className?: string }) {
  const kind = meetingKind(meeting);
  const style = KIND_STYLE[kind];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-label-sm text-label-sm font-semibold whitespace-nowrap',
        style.cls,
        className
      )}
    >
      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">{style.icon}</span>
      {style.label}
    </span>
  );
}

/** Badge nomor pertemuan monospace (P1…P16). */
export function MeetingNumberBadge({ number, className }: { number: number; className?: string }) {
  return (
    <span
      aria-label={`Pertemuan ${number}`}
      className={cn(
        'inline-flex items-center justify-center w-10 h-10 shrink-0 rounded-full bg-primary-container text-on-primary-container font-mono text-sm font-semibold',
        className
      )}
    >
      P{number}
    </span>
  );
}
