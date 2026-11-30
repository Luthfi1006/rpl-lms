/**
 * features/kelas/hooks/useMeetings.ts
 *
 * Hook TanStack Query daftar 16 pertemuan kelas (Fase 2):
 * query key `['meetings', classId]`, staleTime 30 detik (Bab 3.2).
 */
import { useQuery } from '@tanstack/react-query';
import { getMeetings } from '../../../services/endpoints/meetings';
import type { Meeting } from '../../../types/kelas';

export const MEETINGS_QUERY_KEY = 'meetings';

export function meetingsQueryKey(classId: string | undefined) {
  return [MEETINGS_QUERY_KEY, classId] as const;
}

export function useMeetings(classId: string | undefined) {
  return useQuery<Meeting[], Error>({
    queryKey: meetingsQueryKey(classId),
    queryFn: () => getMeetings(classId as string),
    enabled: Boolean(classId),
    staleTime: 30_000,
    retry: 1,
  });
}
