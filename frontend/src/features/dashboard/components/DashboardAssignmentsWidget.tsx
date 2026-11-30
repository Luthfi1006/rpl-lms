/**
 * features/dashboard/components/DashboardAssignmentsWidget.tsx
 *
 * Widget tugas terdekat dasbor — Fase 2 MVP 4 (Bab 3.3 rencana),
 * menggantikan `components/AssignmentWidget.jsx` yang hardcoded (gap G4-05):
 * daftar 3–5 tugas terdekat dari `timeline_preview` (tipe `ASSIGNMENT`)
 * beserta status dari server. Kosong → empty state; footer menuju
 * Central Timeline dengan filter jenis Tugas (`/timeline?types=ASSIGNMENT`).
 */
import { Link } from 'react-router-dom';

import { cn } from '../../../utils/cn';
import { Skeleton } from '../../../components/ui';
import { formatDateTime } from '../../../lib/format';
import { timelineStatusBadge } from '../../timeline/timelineMeta';
import type { TimelinePreviewItem } from '../../../types/dashboard';
import type { TimelineItemStatus } from '../../../types/timeline';

export interface DashboardAssignmentsWidgetProps {
  items: TimelinePreviewItem[];
  isLoading?: boolean;
  className?: string;
}

/** Batas daftar sesuai rencana: 3–5 tugas terdekat. */
const ASSIGNMENT_LIMIT = 5;

export default function DashboardAssignmentsWidget({
  items,
  isLoading = false,
  className,
}: DashboardAssignmentsWidgetProps) {
  const assignments = items
    .filter((item) => item.type === 'ASSIGNMENT')
    .slice(0, ASSIGNMENT_LIMIT);

  return (
    <section
      aria-labelledby="dash-assignments-heading"
      className={cn(
        'rounded-xl bg-surface-container border border-outline-variant/30 p-space-md shadow-[0px_1px_3px_rgba(15,23,42,0.08)] flex flex-col gap-space-sm',
        className
      )}
    >
      <div className="flex items-center justify-between gap-space-sm">
        <div className="flex items-center gap-2">
          <span
            className="w-10 h-10 rounded-lg bg-error-container/40 text-error flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <span className="material-symbols-outlined text-[22px]">assignment_late</span>
          </span>
          <h2 id="dash-assignments-heading" className="font-title-md text-title-md text-on-surface font-bold">
            Tugas Terdekat
          </h2>
        </div>
        <Link
          to="/timeline?types=ASSIGNMENT"
          className="font-label-sm text-label-sm text-primary hover:underline inline-flex items-center gap-1"
        >
          Lihat Semua
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2" role="status" aria-label="Memuat tugas">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ) : assignments.length === 0 ? (
        <div className="rounded-lg bg-surface-container-low p-space-md text-center">
          <p className="font-body-md text-body-md text-on-surface-variant">
            Tidak ada tugas mendatang.
          </p>
          <Link
            to="/timeline?types=ASSIGNMENT"
            className="mt-1 inline-block font-label-sm text-label-sm text-primary hover:underline"
          >
            Lihat Agenda Tugas
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-space-xs" aria-label="Tugas terdekat">
          {assignments.map((item) => {
            const badge = timelineStatusBadge((item.status ?? 'UPCOMING') as TimelineItemStatus);
            const overdue = item.status === 'OVERDUE';
            const target = item.link ?? (item.class_id ? `/classes/${item.class_id}` : '/timeline');
            return (
              <li key={item.id}>
                <Link
                  to={target}
                  className={cn(
                    'flex items-center justify-between gap-space-sm p-space-sm rounded-lg transition-colors',
                    overdue
                      ? 'bg-danger-soft/60 hover:bg-danger-soft'
                      : 'bg-surface-container-low hover:bg-surface-container-high'
                  )}
                >
                  <span className="flex flex-col min-w-0">
                    <span
                      className={cn(
                        'font-label-md text-label-md font-semibold truncate',
                        overdue ? 'text-danger-ink' : 'text-on-surface'
                      )}
                    >
                      {item.title}
                    </span>
                    <span className="font-caption text-caption text-on-surface-variant truncate">
                      {[item.course_code, item.class_name].filter(Boolean).join(' • ') || '—'}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-0.5 shrink-0">
                    <span
                      className={cn(
                        'font-caption text-caption font-bold inline-flex items-center gap-1',
                        overdue ? 'text-danger-ink' : 'text-on-surface-variant'
                      )}
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        schedule
                      </span>
                      {item.starts_at ? formatDateTime(item.starts_at) : '—'}
                    </span>
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-full font-caption text-caption font-bold',
                        badge.variant === 'danger'
                          ? 'bg-danger-soft text-danger-ink'
                          : badge.variant === 'success'
                            ? 'bg-success-soft text-success-ink'
                            : 'bg-surface-container-highest text-on-surface-variant'
                      )}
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
