/**
 * features/ujian/hooks/useExamMonitor.ts
 *
 * Hook monitoring & penilaian ujian (dosen pengampu/Admin):
 * - `['exam-roster', examId]` — seluruh mahasiswa ter-enroll beserta status,
 *   sisa waktu, dan eligibility dari backend.
 * - `['exam-grader-attempt', attemptId]` — detail percobaan versi dosen
 *   (memuat kunci jawaban dan `answers[].id` untuk penilaian).
 * - Mutasi `PUT /exam-attempts/:attemptId/grade` → invalidasi roster, detail
 *   ujian, daftar ujian, percobaan mahasiswa, dasbor & timeline.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getExamAttempt,
  getExamRoster,
  gradeExamAttempt,
} from '../../../services/endpoints/exams';
import type {
  ExamGraderAttemptDetail,
  ExamGradePayload,
  ExamGradeResult,
  ExamRoster,
} from '../../../types/ujian';
import { examAttemptQueryKey } from './useExamAttempt';
import { examQueryKey } from './useExams';

export const EXAM_ROSTER_QUERY_KEY = 'exam-roster';
export const EXAM_GRADER_ATTEMPT_QUERY_KEY = 'exam-grader-attempt';

export function examRosterQueryKey(examId: string | undefined) {
  return [EXAM_ROSTER_QUERY_KEY, examId] as const;
}

export function examGraderAttemptQueryKey(attemptId: string | null | undefined) {
  return [EXAM_GRADER_ATTEMPT_QUERY_KEY, attemptId ?? 'none'] as const;
}

/** Roster & monitoring ujian (dosen pengampu/Admin; 403 ditegakkan backend). */
export function useExamRoster(examId: string | undefined) {
  return useQuery<ExamRoster, Error>({
    queryKey: examRosterQueryKey(examId),
    queryFn: () => getExamRoster(examId as string),
    enabled: Boolean(examId),
    staleTime: 15_000,
    retry: 1,
  });
}

/** Detail percobaan versi dosen (kunci jawaban + ID jawaban). */
export function useExamGraderAttempt(attemptId: string | null | undefined) {
  return useQuery<ExamGraderAttemptDetail, Error>({
    queryKey: examGraderAttemptQueryKey(attemptId),
    queryFn: () => getExamAttempt(attemptId as string),
    enabled: Boolean(attemptId),
    staleTime: 0,
    retry: 1,
  });
}

/** Simpan penilaian esai ujian; skor & status akhir dihitung backend. */
export function useGradeExamAttempt(examId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<ExamGradeResult, Error, ExamGradePayload & { attemptId: string }>({
    mutationFn: ({ attemptId, ...payload }) => gradeExamAttempt(attemptId, payload),
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({ queryKey: examRosterQueryKey(examId) });
      void queryClient.invalidateQueries({ queryKey: examQueryKey(examId) });
      void queryClient.invalidateQueries({ queryKey: ['exams'] });
      void queryClient.invalidateQueries({
        queryKey: examGraderAttemptQueryKey(variables.attemptId),
      });
      void queryClient.invalidateQueries({
        queryKey: examAttemptQueryKey(variables.attemptId),
      });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['timeline'] });
    },
  });
}
