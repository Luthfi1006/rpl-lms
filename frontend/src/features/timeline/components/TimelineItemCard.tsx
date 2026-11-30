/**
 * features/timeline/components/TimelineItemCard.tsx
 *
 * Kartu item Central Timeline (Bab 3.2): ikon per jenis, badge jenis &
 * status server, judul, kelas/mata kuliah, label waktu, dan progres
 * mahasiswa dari `meta`. Seluruh kartu dapat diklik menuju `link`
 * backend; `link` null → fallback halaman kelas.
 */
import { Link } from 'react-router-dom';

import { Badge } from '../../../components/ui';
import { formatTime } from '../../../lib/format';
import TimelineStatusBadge from './TimelineStatusBadge';
import {
  timelineProgressBadge,
  timelineTypeIcon,
  timelineTypeLabel,
} from '../timelineMeta';
import type { TimelineItem } from '../../../types/timeline';

export interface TimelineItemCardProps {
  item: TimelineItem;
  /** Target navigasi hasil resolusi deep-link (fallback halaman kelas). */
  target: string;
}

/** Label waktu sesuai jenis item: tenggat tugas, jendela kuis, mulai sesi. */
export function timelineTimeLabel(item: TimelineItem): string {
  const start = formatTime(item.starts_at);
  if (item.type === 'ASSIGNMENT') {
    return `Tenggat ${start}`;
  }
  if (item.type === 'QUIZ') {
    return item.ends_at ? `Buka ${start} – Tutup ${formatTime(item.ends_at)}` : `Buka ${start}`;
  }
  return `Mulai ${start}`;
}

export default function TimelineItemCard({ item, target }: TimelineItemCardProps) {
  const progress = timelineProgressBadge(item);
  const emphasized = item.status === 'OVERDUE' || item.status === 'ONGOING';
  const isExam = item.type === 'EXAM';

  const content = (
    <>
      <div className="flex items-start gap-space-md min-w-0">
        <div
          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
            isExam
              ? 'bg-error-container/40 text-error'
              : item.type === 'ASSIGNMENT'
                ? 'bg-secondary-container/40 text-secondary'
                : item.type === 'QUIZ'
                  ? 'bg-primary-container/40 text-primary'
                  : 'bg-tertiary-container/40 text-tertiary'
          }`}
          aria-hidden="true"
        >
          <span className="material-symbols-outlined text-[22px]">
            {timelineTypeIcon(item.type)}
          </span>
        </div>

        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="neutral">
              {item.class_name} • {item.course_code}
            </Badge>
            <Badge variant={isExam ? 'danger' : 'primary'}>{timelineTypeLabel(item.type)}</Badge>
            <TimelineStatusBadge status={item.status} />
            {progress && <Badge variant={progress.variant}>{progress.label}</Badge>}
          </div>

          <h3 className="font-title-md text-title-md font-bold text-on-surface leading-snug">
            {item.title}
          </h3>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5 font-label-sm text-label-sm">
            <span className="text-on-surface-variant flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                schedule
              </span>
              {timelineTimeLabel(item)}
            </span>
            {item.meeting_number != null && (
              <span className="text-on-surface-variant">Pertemuan {item.meeting_number}</span>
            )}
          </div>
        </div>
      </div>

      <span className="self-end md:self-center shrink-0 inline-flex items-center gap-1 font-label-md text-label-md font-semibold text-primary">
        Buka
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          arrow_forward
        </span>
      </span>
    </>
  );
  return (
    <Link
      to={target}
      className={`block rounded-2xl border p-space-md sm:p-space-lg shadow-sm transition-all hover:shadow-md hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        emphasized
          ? 'border-primary/40 bg-surface-container-low'
          : 'border-outline-variant/30 bg-surface-container-low'
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md">
        {content}
      </div>
    </Link>
  );
}
