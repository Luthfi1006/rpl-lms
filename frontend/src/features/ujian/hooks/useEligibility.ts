/**
 * features/ujian/hooks/useEligibility.ts
 *
 * Hook kelayakan ujian (Fase 3 MVP 5, Bab 3.2):
 * - `['exam-eligibility', classId, examId, studentId]`.
 * - `staleTime: 0` agar perubahan ambang oleh Admin langsung tercermin
 *   setelah refetch — UI tidak boleh "membuka" ujian dari cache lama.
 * - `retry: 0`: kegagalan verifikasi harus cepat tampil sebagai fail-closed,
 *   bukan diulang diam-diam sambil menampilkan status lama.
 */
import { useQuery } from '@tanstack/react-query';

import { getExamEligibility } from '../../../services/endpoints/exams';
import type { ExamEligibility } from '../../../types/ujian';

export const EXAM_ELIGIBILITY_QUERY_KEY = 'exam-eligibility';

export function examEligibilityQueryKey(
  classId: string | undefined,
  examId: string | undefined,
  studentId?: string
) {
  return [EXAM_ELIGIBILITY_QUERY_KEY, classId, examId, studentId ?? 'self'] as const;
}

/** Status kelayakan seorang mahasiswa (server sebagai sumber kebenaran). */
export function useExamEligibility(
  classId: string | undefined,
  examId: string | undefined,
  studentId?: string
) {
  return useQuery<ExamEligibility, Error>({
    queryKey: examEligibilityQueryKey(classId, examId, studentId),
    queryFn: () => getExamEligibility(classId as string, examId as string, studentId),
    enabled: Boolean(classId && examId),
    staleTime: 0,
    retry: 0,
  });
}
