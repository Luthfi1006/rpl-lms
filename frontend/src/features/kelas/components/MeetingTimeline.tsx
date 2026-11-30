/**
 * MeetingTimeline — siklus 16 pertemuan vertikal (MVP 2 Fase 2).
 * Tandai P8 UTS & P16 UAS; status materi, sesi presensi, publikasi; klik → detail.
 * Pertemuan yang belum dipublikasikan (mahasiswa) ditandai "Belum dibuka" tanpa konten;
 * bila backend tidak mengirim pertemuan (mahasiswa), placeholder P-N ditampilkan.
 */

import { Link } from 'react-router-dom';
import { SessionStatusPill } from './AttendanceStatusBadge';
import { MeetingNumberBadge, MeetingTypeBadge } from './MeetingTypeBadge';
import type { MeetingSummary } from '../../../types/kelas';

export const TOTAL_MEETINGS = 16;

export interface MeetingTimelineProps {
  meetings: MeetingSummary[];
  classId: string;
  canManage: boolean;
  /** Synthesize placeholder untuk nomor pertemuan yang tidak dikembalikan API. */
  synthesizeMissing?: boolean;
}

function materialCount(meeting: MeetingSummary): number {
  return meeting.material_count ?? meeting.materials?.length ?? 0;
}

export function MeetingTimeline({ meetings, classId, canManage, synthesizeMissing = false }: MeetingTimelineProps) {
  const byNumber = new Map(meetings.map((m) => [m.meeting_number, m]));

  const rows: Array<{ meeting: MeetingSummary; placeholder: boolean }> = [];
  if (synthesizeMissing) {
    for (let n = 1; n <= TOTAL_MEETINGS; n++) {
      const found = byNumber.get(n);
      rows.push(found ? { meeting: found, placeholder: false } : { meeting: placeholderMeeting(n), placeholder: true });
    }
  } else {
    rows.push(...meetings.map((m) => ({ meeting: m, placeholder: false })));
  }

  return (
    <ol className="flex flex-col gap-2" aria-label="Siklus 16 pertemuan">
      {rows.map(({ meeting, placeholder }) => {
        const sessionStatus = meeting.attendance_session?.status === 'OPEN' ? 'OPEN' : meeting.attendance_session ? 'CLOSED' : 'NOT_OPENED';
        const materials = materialCount(meeting);

        const inner = (
          <>
            <MeetingNumberBadge number={meeting.meeting_number} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`font-semibold text-on-surface ${placeholder ? 'text-on-surface-variant' : ''}`}>{meeting.title}</span>
                <MeetingTypeBadge meeting={meeting} />
                {canManage && !placeholder && (
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    meeting.is_published ? 'bg-success-soft text-success-ink' : 'bg-surface-container-high text-on-surface-variant'
                  }`}>
                    {meeting.is_published ? 'Terbit' : 'Draf'}
                  </span>
                )}
                {!meeting.is_published && !canManage && !placeholder && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-high px-2 py-0.5 text-[11px] font-semibold text-on-surface-variant">
                    <span className="material-symbols-outlined text-[12px]" aria-hidden="true">lock</span>
                    Belum dibuka
                  </span>
                )}
              </div>
              {!placeholder && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
                  <span className="inline-flex items-center gap-1"><span className="material-symbols-outlined text-[14px]" aria-hidden="true">attach_file</span>{materials} Materi</span>
                  <SessionStatusPill status={sessionStatus} />
                </div>
              )}
              {placeholder && <p className="mt-1 text-xs text-on-surface-variant">Belum dibuka oleh Dosen Pengampu.</p>}
            </div>
            {!placeholder && <span className="material-symbols-outlined text-on-surface-variant shrink-0" aria-hidden="true">chevron_right</span>}
          </>
        );

        return (
          <li key={meeting.meeting_number}>
            {placeholder ? (
              <div className="flex items-center gap-3 rounded-xl border border-dashed border-outline-variant bg-surface-container-low px-4 py-3 opacity-70">{inner}</div>
            ) : (
              <Link
                to={`/classes/${classId}/meetings/${meeting.id}`}
                className="flex items-center gap-3 rounded-xl border border-outline-variant/30 bg-surface px-4 py-3 hover:bg-surface-container-low hover:border-primary/40 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {inner}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function placeholderMeeting(number: number): MeetingSummary {
  return {
    id: `placeholder-${number}`,
    class_id: '',
    meeting_number: number,
    title: `Pertemuan ${number}`,
    description: null,
    type: number === 8 ? 'UTS' : number === 16 ? 'UAS' : 'REGULAR',
    is_exam: number === 8 || number === 16,
    exam_type: number === 8 ? 'UTS' : number === 16 ? 'UAS' : 'NONE',
    is_published: false,
    scheduled_at: null,
    material_count: 0,
    attendance_session: null,
  };
}
