/**
 * features/kelas/hooks/useMeeting.ts
 *
 * Detail pertemuan (GET /api/meetings/:id). staleTime 30 detik. Query key `['meeting', meetingId]`.
 */

import { useQuery } from '@tanstack/react-query';
import { getMeeting } from '../../../services/endpoints/meetings';
import type { Meeting } from '../../../types/kelas';

export function useMeeting(meetingId: string | undefined) {
  return useQuery<Meeting>({
    queryKey: ['meeting', meetingId],
    queryFn: () => getMeeting(meetingId as string),
    enabled: Boolean(meetingId),
    staleTime: 30_000,
  });
}
