/**
 * features/timeline/hooks/useTimeline.ts
 *
 * Hook TanStack Query Central Timeline MVP 4 (Bab 3.2):
 * query key `['timeline', params]` — juga di-invalidasi modul tugas/kuis
 * (`useDeleteAssignment` dll). Setiap fetch menyinkronkan offset waktu
 * server dari `meta.window.server_time` (lib/serverTime.ts).
 */
import { useQuery } from '@tanstack/react-query';

import { getTimeline } from '../../../services/endpoints/timeline';
import { syncServerTime } from '../../../lib/serverTime';
import type { TimelineQueryParams, TimelineResult } from '../../../types/timeline';

export const TIMELINE_QUERY_KEY = 'timeline';

export function timelineQueryKey(params: TimelineQueryParams) {
  return [TIMELINE_QUERY_KEY, params] as const;
}

/** Central Timeline gabungan (mahasiswa/dosen; admin 403 fail-closed backend). */
export function useTimeline(params: TimelineQueryParams) {
  return useQuery<TimelineResult, Error>({
    queryKey: timelineQueryKey(params),
    queryFn: async () => {
      const result = await getTimeline(params);
      syncServerTime(result.window.server_time);
      return result;
    },
    staleTime: 30_000,
    retry: 1,
  });
}
