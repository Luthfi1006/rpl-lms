/**
 * features/ujian/hooks/useExamAttempt.ts
 *
 * Hook pengerjaan ujian (Fase 3 MVP 5) — pola sama dengan kuis MVP 4:
 * - `['exam-attempt', attemptId]` — detail percobaan + soal tersanitasi +
 *   jawaban tersimpan; dipakai untuk resume setelah refresh.
 * - `useSaveExamAnswers` — autosave parsial; respons terbaru ditulis ke
 *   cache agar `remaining_seconds`/`server_time` menyegarkan countdown.
 * - `useSubmitExamAttempt` — kumpulkan; PG dinilai otomatis backend.
 *
 * Gatekeeping tetap ditegakkan server saat autosave/detail; error 403 dari
 * backend dilempar agar halaman menampilkan alasan (fail-closed).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { syncServerTime } from '../../../lib/serverTime';
import {
  getExamAttempt,
  saveExamAnswers,
  submitExamAttempt,
} from '../../../services/endpoints/exams';
import type { SaveQuizAnswersPayload } from '../../../types/quiz';
import type { ExamAttemptDetail } from '../../../types/ujian';
import { examQueryKey } from './useExams';

export const EXAM_ATTEMPT_QUERY_KEY = 'exam-attempt';

export function examAttemptQueryKey(attemptId: string | undefined) {
  return [EXAM_ATTEMPT_QUERY_KEY, attemptId] as const;
}

/** Detail percobaan ujian; `staleTime: 0` agar resinkronisasi timer akurat. */
export function useExamAttempt(attemptId: string | undefined) {
  return useQuery<ExamAttemptDetail, Error>({
    queryKey: examAttemptQueryKey(attemptId),
    queryFn: async () => {
      const result = await getExamAttempt(attemptId as string);
      syncServerTime(result.attempt.server_time);
      return result;
    },
    enabled: Boolean(attemptId),
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

/** Simpan jawaban bertahap (parsial) — respons ditulis ke cache. */
export function useSaveExamAnswers(attemptId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<ExamAttemptDetail, Error, SaveQuizAnswersPayload>({
    mutationFn: (payload) => saveExamAnswers(attemptId as string, payload),
    onSuccess: (result) => {
      syncServerTime(result.attempt.server_time);
      queryClient.setQueryData(examAttemptQueryKey(attemptId), result);
    },
  });
}

/** Kumpulkan percobaan; skor/status akhir berasal dari respons backend. */
export function useSubmitExamAttempt(attemptId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<ExamAttemptDetail, Error, void>({
    mutationFn: () => submitExamAttempt(attemptId as string),
    onSuccess: (result) => {
      syncServerTime(result.attempt.server_time);
      queryClient.setQueryData(examAttemptQueryKey(attemptId), result);
      void queryClient.invalidateQueries({ queryKey: examQueryKey(result.attempt.exam_id) });
      void queryClient.invalidateQueries({ queryKey: ['exams'] });
      void queryClient.invalidateQueries({ queryKey: ['exam-eligibility'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['timeline'] });
    },
  });
}
