/**
 * features/kelas/hooks/useClassDetail.ts
 *
 * Hook TanStack Query detail ruang kelas (Fase 2):
 * query key `['class', classId]`, staleTime 60 detik.
 */
import { useQuery } from '@tanstack/react-query';
import { getClassDetail } from '../../../services/endpoints/classes';
import type { ClassDetail } from '../../../types/kelas';

export const CLASS_QUERY_KEY = 'class';

export function classQueryKey(classId: string | undefined) {
  return [CLASS_QUERY_KEY, classId] as const;
}

export function useClassDetail(classId: string | undefined) {
  return useQuery<ClassDetail, Error>({
    queryKey: classQueryKey(classId),
    queryFn: () => getClassDetail(classId as string),
    enabled: Boolean(classId),
    staleTime: 60_000,
    retry: 1,
  });
}
