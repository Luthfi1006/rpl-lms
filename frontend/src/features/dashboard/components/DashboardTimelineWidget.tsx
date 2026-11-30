/**
 * features/dashboard/components/DashboardTimelineWidget.tsx
 *
 * Widget timeline dasbor — Fase 2 MVP 4 (Bab 3.3 rencana): pratinjau agenda
 * dari `timeline_preview` milik `GET /dashboard` (tanpa data statis).
 * Kosong → empty state dengan tautan ke `/timeline`; footer "Lihat Semua"
 * selalu menuju Central Timeline.
 */
import { Link } from 'react-router-dom';

import { cn } from '../../../utils/cn';
import { Skeleton } from '../../../components/ui';
import { formatDateTime } from '../../../lib/format';
import {
  timelineStatusBadge,
  timelineTypeIcon,
} from '../../timeline/timelineMeta';
import type { TimelinePreviewItem } from '../../../types/dashboard';
import type { TimelineItemStatus, TimelineType } from '../../../types/timeline';

export interface DashboardTimelineWidgetProps {
  items: TimelinePreviewItem[];
  isLoading?: boolean;
  className?: string;
}

/** Maksimum item pratinjau yang dirender (backend mengirim maks 5). */
const PREVIEW_LIMIT = 5;

export default function DashboardTimelineWidget({
  items,
  isLoading = false,
  className,
}: DashboardTimelineWidgetProps) {
  const preview = items.slice(0, PREVIEW_LIMIT);

  return (
    <section
      aria-labelledby="dash-timeline-heading"
      className={cn(
        'rounded-xl bg-surface-container border border-outline-variant/30 p-space-md shadow-[0px_1px_3px_rgba(15,23,42,0.08)] flex flex-col gap-space-sm',
        className
      )}
    >
      <div className="flex items-center justify-between gap-space-sm">
        <div className="flex items-center gap-2">
          <span
            className="w-10 h-10 rounded-lg bg-primary-container/20 text-primary flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <span className="material-symbols-outlined text-[22px]">calendar_month</span>
          </span>
          <h2 id="dash-timeline-heading" className="font-title-md text-title-md text-on-surface font-bold">
            Agenda Terdekat
          </h2>
        </div>
        <Link
          to="/timeline"
          className="font-label-sm text-label-sm text-primary hover:underline inline-flex items-center gap-1"
        >
          Lihat Semua
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2" role="status" aria-label="Memuat agenda">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ) : preview.length === 0 ? (
        <div className="rounded-lg bg-surface-container-low p-space-md text-center">
          <p className="font-body-md text-body-md text-on-surface-variant">
            Belum ada agenda mendatang.
          </p>
          <Link
            to="/timeline"
            className="mt-1 inline-block font-label-sm text-label-sm text-primary hover:underline"
          >
            Buka Central Timeline
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-space-xs" aria-label="Pratinjau agenda">
          {preview.map((item) => {
            const badge = timelineStatusBadge((item.status ?? 'UPCOMING') as TimelineItemStatus);
            const target = item.link ?? (item.class_id ? `/classes/${item.class_id}` : '/timeline');
            return (
              <li key={item.id}>
                <Link
                  to={target}
                  className="flex items-center gap-space-sm p-space-sm rounded-lg bg-surface-container-low hover:bg-surface-container-high transition-colors"
                >
                  <span
                    aria-hidden="true"
                    className="w-9 h-9 rounded-lg bg-surface-container-highest text-on-surface-variant flex items-center justify-center shrink-0"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {timelineTypeIcon((item.type ?? 'MEETING') as TimelineType)}
                    </span>
                  </span>
                  <span className="flex flex-col min-w-0 flex-1">
                    <span className="font-label-md text-label-md text-on-surface font-semibold truncate">
                      {item.title}
                    </span>
                    <span className="font-caption text-caption text-on-surface-variant truncate">
                      {[item.course_code, item.class_name].filter(Boolean).join(' • ') || '—'}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-0.5 shrink-0">
                    <span className="font-caption text-caption text-on-surface-variant">
                      {item.starts_at ? formatDateTime(item.starts_at) : '—'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-caption text-caption font-bold ${
                        badge.variant === 'danger'
                          ? 'bg-danger-soft text-danger-ink'
                          : badge.variant === 'success'
                            ? 'bg-success-soft text-success-ink'
                            : 'bg-surface-container-highest text-on-surface-variant'
                      }`}
                    >
                      {badge.label}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
