/**
 * features/kelas/hooks/useClasses.ts
 *
 * Hook TanStack Query daftar kelas (Bab 3.2 IMPLEMENTATION_PLAN_MVP2_FRONTEND):
 * query key `['classes', params]`, staleTime 60 detik.
 */
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { getClasses } from '../../../services/endpoints/classes';
import type { ClassListParams, ClassListResult } from '../../../types/kelas';

export const CLASSES_QUERY_KEY = 'classes';

export function classesQueryKey(params: ClassListParams) {
  return [CLASSES_QUERY_KEY, params] as const;
}

export function useClasses(params: ClassListParams = {}) {
  return useQuery<ClassListResult, Error>({
    queryKey: classesQueryKey(params),
    queryFn: () => getClasses(params),
    staleTime: 60_000,
    // Saat pindah halaman/filter, tampilkan data terakhir alih-alih skeleton.
    placeholderData: keepPreviousData,
    retry: 1,
  });
}
