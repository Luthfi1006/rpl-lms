/**
 * features/kuis/hooks/useQuizGrading.ts
 *
 * Hook TanStack Query roster & penilaian esai (Fase 6 MVP 4, Bab 3.4):
 * - `['quiz-roster', quizId]` — roster hasil kuis dosen/Admin. Backend
 *   mengirim seluruh baris sekaligus (tanpa pagination/filter), sehingga
 *   pencarian, filter status, dan pagination diterapkan di klien.
 * - `['quiz-grader-attempt', attemptId]` — detail percobaan versi dosen
 *   (memuat `answer_key`, `is_correct`, dan `answers[].id`).
 * - Mutasi `PUT /quiz-attempts/:attemptId/grade` → invalidasi roster,
 *   detail kuis (`attempt_count`), daftar kuis, detail percobaan
 *   mahasiswa (skor/feedback tampil), dasbor & timeline.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getQuizAttemptForGrader,
  getQuizRoster,
  gradeQuizAttempt,
} from '../../../services/endpoints/quizzes';
import type {
  QuizGradePayload,
  QuizGradeResult,
  QuizGraderAttemptDetail,
  QuizRoster,
} from '../../../types/quiz';
import { quizAttemptQueryKey } from './useQuizAttempt';
import { quizQueryKey } from './useQuizzes';

export const QUIZ_ROSTER_QUERY_KEY = 'quiz-roster';
export const QUIZ_GRADER_ATTEMPT_QUERY_KEY = 'quiz-grader-attempt';

export function quizRosterQueryKey(quizId: string | undefined) {
  return [QUIZ_ROSTER_QUERY_KEY, quizId] as const;
}

export function quizGraderAttemptQueryKey(attemptId: string | undefined) {
  return [QUIZ_GRADER_ATTEMPT_QUERY_KEY, attemptId] as const;
}

/** Roster hasil kuis (dosen pengampu/Admin; 403 ditegakkan backend). */
export function useQuizRoster(quizId: string | undefined) {
  return useQuery<QuizRoster, Error>({
    queryKey: quizRosterQueryKey(quizId),
    queryFn: () => getQuizRoster(quizId as string),
    enabled: Boolean(quizId),
    staleTime: 15_000,
    retry: 1,
  });
}

/** Detail percobaan versi dosen (kunci jawaban + ID jawaban). */
export function useQuizGraderAttempt(attemptId: string | null | undefined) {
  return useQuery<QuizGraderAttemptDetail, Error>({
    queryKey: quizGraderAttemptQueryKey(attemptId ?? undefined),
    queryFn: () => getQuizAttemptForGrader(attemptId as string),
    enabled: Boolean(attemptId),
    staleTime: 0,
    retry: 1,
  });
}

/** Simpan penilaian esai; skor & status akhir dihitung backend. */
export function useGradeQuizAttempt(quizId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<
    QuizGradeResult,
    Error,
    QuizGradePayload & { attemptId: string }
  >({
    mutationFn: ({ attemptId, ...payload }) => gradeQuizAttempt(attemptId, payload),
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({ queryKey: quizRosterQueryKey(quizId) });
      void queryClient.invalidateQueries({ queryKey: quizQueryKey(quizId) });
      void queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      void queryClient.invalidateQueries({
        queryKey: quizGraderAttemptQueryKey(variables.attemptId),
      });
      void queryClient.invalidateQueries({
        queryKey: quizAttemptQueryKey(variables.attemptId),
      });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['timeline'] });
    },
  });
}
