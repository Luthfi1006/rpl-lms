/**
 * features/timeline/components/TimelineGroup.tsx
 *
 * Grup timeline per tanggal (Bab 3.2): kepala grup menampilkan bucket
 * kronologis (Hari Ini / Besok / Minggu Ini / dst.) dan label tanggal
 * lokal, diikuti kartu item terurut `starts_at` menaik.
 */
import TimelineItemCard from './TimelineItemCard';
import type { TimelineDateGroup } from '../timelineMeta';

export interface TimelineGroupProps {
  group: TimelineDateGroup;
}

export default function TimelineGroup({ group }: TimelineGroupProps) {
  return (
    <section aria-label={`${group.bucketLabel} — ${group.dateLabel}`} className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h2 className="font-title-sm text-title-sm font-bold text-on-surface">
          {group.bucketLabel}
        </h2>
        <span className="font-label-sm text-label-sm text-on-surface-variant">
          {group.dateLabel}
        </span>
        <span className="h-px flex-1 bg-outline-variant/40" aria-hidden="true" />
      </div>
      <ul className="flex flex-col gap-3">
        {group.items.map((item) => (
          <li key={item.id}>
            <TimelineItemCard item={item} target={resolveItemTarget(item)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Resolusi deep-link (Bab 3.2): pakai `link` backend bila berupa path
 * internal; `link` null/eksternal → fallback halaman kelas item.
 */
function resolveItemTarget(item: TimelineDateGroup['items'][number]): string {
  if (item.link && item.link.startsWith('/')) {
    return item.link;
  }
  return `/classes/${item.class_id}`;
}
