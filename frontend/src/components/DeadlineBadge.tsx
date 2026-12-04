/**
 * components/DeadlineBadge.tsx
 *
 * Chip kecil penanda hitungan mundur deadline ("3 hari lagi" / "Hari ini" /
 * "Terlambat") berbasis helper `getDeadlineBadgeInfo` di `lib/format.ts`.
 */
import { Badge } from './ui';
import { formatDateTimeWithZone, getDeadlineBadgeInfo } from '../lib/format';
import { cn } from '../utils/cn';

export interface DeadlineBadgeProps {
  target: Date | string | number | null | undefined;
  /** Waktu acuan (sebaiknya waktu server); fallback ke waktu perangkat. */
  now?: Date | string | number;
  /** Keterangan tambahan di tooltip (`title`). */
  contextLabel?: string;
  className?: string;
}

const STATUS_ICON: Record<'overdue' | 'today' | 'upcoming', string> = {
  overdue: 'event_busy',
  today: 'schedule',
  upcoming: 'hourglass_top',
};

export default function DeadlineBadge({
  target,
  now,
  contextLabel = 'Batas waktu',
  className,
}: DeadlineBadgeProps) {
  const info = getDeadlineBadgeInfo(target, now);
  if (!info) return null;

  const formattedTarget = target != null ? formatDateTimeWithZone(target) : '—';
  const title = formattedTarget !== '—' ? `${contextLabel}: ${formattedTarget}` : undefined;

  return (
    <Badge
      variant={info.tone}
      title={title}
      className={cn('px-2 py-0.5 text-[11px] leading-4', className)}
    >
      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
        {STATUS_ICON[info.status]}
      </span>
      <span className="sr-only">{contextLabel}: </span>
      <span>{info.label}</span>
    </Badge>
  );
}
