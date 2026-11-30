/**
 * features/kuis/hooks/useQuizAttempt.ts
 *
 * Hook TanStack Query pengerjaan kuis (Fase 5 MVP 4, Bab 3.5):
 * - `['quiz-attempt', attemptId]` — detail percobaan + soal tersanitasi +
 *   jawaban tersimpan; dipakai juga untuk resume setelah refresh.
 * - `useSaveQuizAnswers` — simpan bertahap (parsial). Respons terbaru
 *   ditulis ke cache agar `attempt.server_time`/`remaining_seconds`
 *   menyegarkan acuan countdown tanpa refetch tambahan.
 * - `useSubmitQuizAttempt` — kumpulkan percobaan; auto-score PG di backend.
 *   Invalidasi daftar/detail kuis, dasbor, dan timeline (nilai & status
 *   percobaan tampil di sana).
 *
 * Seluruh keputusan buka/tutup/deadline dan countdown ditegakkan server;
 * hook hanya menyinkronkan offset waktu server dari `attempt.server_time`.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { syncServerTime } from '../../../lib/serverTime';
import {
  getQuizAttempt,
  saveQuizAnswers,
  submitQuizAttempt,
} from '../../../services/endpoints/quizzes';
import type { QuizAttemptDetail, SaveQuizAnswersPayload } from '../../../types/quiz';
import { quizQueryKey } from './useQuizzes';

export const QUIZ_ATTEMPT_QUERY_KEY = 'quiz-attempt';

export function quizAttemptQueryKey(attemptId: string | undefined) {
  return [QUIZ_ATTEMPT_QUERY_KEY, attemptId] as const;
}

/**
 * Detail percobaan kuis (mahasiswa pemilik; dosen/Admin memakai roster).
 * `staleTime: 0` agar resinkronisasi countdown (60 detik / tab fokus)
 * benar-benar mengambil `remaining_seconds` terbaru dari server.
 */
export function useQuizAttempt(attemptId: string | undefined) {
  return useQuery<QuizAttemptDetail, Error>({
    queryKey: quizAttemptQueryKey(attemptId),
    queryFn: async () => {
      const result = await getQuizAttempt(attemptId as string);
      syncServerTime(result.attempt.server_time);
      return result;
    },
    enabled: Boolean(attemptId),
    staleTime: 0,
    // Resinkronisasi tab fokus ditangani halaman agar tidak menimpa input
    // lokal; refetch otomatis TanStack dimatikan untuk query ini.
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

/** Simpan jawaban bertahap (parsial) — respons ditulis ke cache. */
export function useSaveQuizAnswers(attemptId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<QuizAttemptDetail, Error, SaveQuizAnswersPayload>({
    mutationFn: (payload) => saveQuizAnswers(attemptId as string, payload),
    onSuccess: (result) => {
      syncServerTime(result.attempt.server_time);
      // Jangan invalidate: respons simpan sudah memuat state terbaru dan
      // refetch akan mengganggu input yang sedang diketik.
      queryClient.setQueryData(quizAttemptQueryKey(attemptId), result);
    },
  });
}

/** Kumpulkan percobaan; hasil penilaian PG/esai tampil dari respons. */
export function useSubmitQuizAttempt(attemptId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<QuizAttemptDetail, Error, void>({
    mutationFn: () => submitQuizAttempt(attemptId as string),
    onSuccess: (result) => {
      syncServerTime(result.attempt.server_time);
      queryClient.setQueryData(quizAttemptQueryKey(attemptId), result);
      void queryClient.invalidateQueries({ queryKey: quizQueryKey(result.attempt.quiz_id) });
      void queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['timeline'] });
    },
  });
}
