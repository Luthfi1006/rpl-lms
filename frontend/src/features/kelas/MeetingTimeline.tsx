/**
 * features/kelas/MeetingTimeline.tsx
 *
 * Timeline vertikal 16 pertemuan ruang kelas (Fase 2). Setiap item menampilkan
 * nomor, judul, tipe (badge khusus UTS/UAS), jumlah materi, status sesi
 * presensi, penanda "Belum dibuka" untuk pertemuan yang belum dipublikasikan
 * (hanya terlihat dosen/admin — mahasiswa tidak menerima baris ini dari
 * backend), tautan detail, dan aksi sunting untuk dosen/admin.
 */
import { Link } from 'react-router-dom';

import { Badge, Button, EmptyState } from '../../components/ui';
import type { Meeting } from '../../types/kelas';
import { meetingType, meetingTypeLabel, meetingTypeBadgeVariant, sessionStatusLabel, sessionStatusBadgeVariant } from './meetingMeta';

export interface MeetingTimelineProps {
  classId: string;
  meetings: Meeting[];
  /** Dosen pengampu/Admin: tampilkan aksi sunting metadata pertemuan. */
  canManage: boolean;
  onEdit: (meeting: Meeting) => void;
}

export default function MeetingTimeline({ classId, meetings, canManage, onEdit }: MeetingTimelineProps) {
  if (meetings.length === 0) {
    return (
      <EmptyState
        icon="event_busy"
        title="Belum ada pertemuan terbuka"
        description="Pertemuan akan muncul di sini setelah dosen mempublikasikan jadwal perkuliahan."
      />
    );
  }

  return (
    <ol className="flex flex-col gap-space-sm" aria-label="Timeline 16 pertemuan">
      {meetings.map((meeting) => {
        const type = meetingType(meeting);
        const sessionStatus = meeting.attendance_session?.status ?? null;

        return (
          <li
            key={meeting.id}
            className="flex flex-col sm:flex-row sm:items-center gap-space-sm rounded-2xl border border-outline-variant/40 bg-surface-container p-space-md"
          >
            {/* Nomor pertemuan */}
            <div
              className="w-11 h-11 shrink-0 rounded-xl bg-primary-container/50 text-on-primary-container flex items-center justify-center font-label-lg text-label-lg font-bold"
              aria-hidden="true"
            >
              {meeting.meeting_number}
            </div>

            {/* Judul + badge */}
            <div className="flex flex-col gap-1 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-space-xs">
                <h3 className="font-title-md text-title-md text-on-surface font-semibold truncate">
                  {meeting.title}
                </h3>
                <Badge variant={meetingTypeBadgeVariant(type)}>{meetingTypeLabel(type)}</Badge>
                {!meeting.is_published && <Badge variant="neutral">Belum dibuka</Badge>}
                {meeting.attendance_session && (
                  <Badge variant={sessionStatusBadgeVariant(sessionStatus)}>
                    {sessionStatusLabel(sessionStatus)}
                  </Badge>
                )}
              </div>
              {meeting.description && (
                <p className="font-body-sm text-body-sm text-on-surface-variant line-clamp-1">
                  {meeting.description}
                </p>
              )}
              <p className="flex items-center gap-1 font-caption text-caption text-on-surface-variant">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">folder_open</span>
                {meeting.material_count} materi
              </p>
            </div>

            {/* Aksi */}
            <div className="flex items-center gap-2 shrink-0">
              {canManage && (
                <Button
                  variant="text"
                  size="sm"
                  onClick={() => onEdit(meeting)}
                  aria-label={`Sunting pertemuan ${meeting.meeting_number}`}
                  icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>}
                >
                  Sunting
                </Button>
              )}
              <Link
                to={`/classes/${classId}/meetings/${meeting.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-outline text-primary hover:bg-primary/8 px-3 h-8 font-label-sm text-label-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                aria-label={`Buka detail pertemuan ${meeting.meeting_number}`}
              >
                Detail
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
              </Link>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
