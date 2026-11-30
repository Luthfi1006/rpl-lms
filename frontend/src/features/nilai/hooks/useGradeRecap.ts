/**
 * features/nilai/hooks/useGradeRecap.ts
 *
 * Query Rekap Nilai & Kehadiran MVP 5 Fase 4:
 * - `useGradeRecap(classId, filters)` — GET /api/classes/:classId/grade-recap;
 *   key `['grade-recap', classId, filters]`. `staleTime` 30 detik; refetch
 *   manual diperlukan setelah perubahan nilai (penilaian esai) karena rekap
 *   read-only snapshot.
 */

import { useQuery } from '@tanstack/react-query';
import { getGradeRecap } from '../../../services/endpoints/gradeRecap';
import type { GradeRecapFilters, GradeRecapResult } from '../../../types/nilai';

export const GRADE_RECAP_QUERY_KEY = 'grade-recap';

export function gradeRecapQueryKey(
  classId: string | undefined,
  filters?: GradeRecapFilters
): unknown[] {
  return [GRADE_RECAP_QUERY_KEY, classId, filters ?? null];
}

export function useGradeRecap(classId: string | undefined, filters?: GradeRecapFilters) {
  return useQuery<GradeRecapResult>({
    queryKey: gradeRecapQueryKey(classId, filters),
    queryFn: () => getGradeRecap(classId as string, filters),
    enabled: Boolean(classId),
    staleTime: 30_000,
  });
}
