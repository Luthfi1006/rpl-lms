/**
 * features/timeline/components/TimelineStatusBadge.tsx
 *
 * Badge status item timeline dari server (BR-013) — klien hanya
 * memetakan label/varian, tidak menghitung ulang status (Bab 3.2).
 */
import { Badge } from '../../../components/ui';
import { timelineStatusBadge } from '../timelineMeta';
import type { TimelineItemStatus } from '../../../types/timeline';

export interface TimelineStatusBadgeProps {
  status: TimelineItemStatus;
}

export default function TimelineStatusBadge({ status }: TimelineStatusBadgeProps) {
  const spec = timelineStatusBadge(status);
  return <Badge variant={spec.variant}>{spec.label}</Badge>;
}
