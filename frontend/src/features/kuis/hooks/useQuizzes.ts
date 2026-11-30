/**
 * features/kuis/hooks/useQuizzes.ts
 *
 * Hook TanStack Query modul kuis (Fase 3 MVP 4, Bab 3.2):
 * - `['quizzes', classId]` — daftar kuis kelas, staleTime 30 detik.
 * - `['quiz', quizId]` — detail kuis.
 * - Mutasi hapus kuis → invalidasi daftar & detail + dasbor/timeline
 *   (kartu kuis tampil di keduanya pada MVP 4).
 * - Mutasi mulai percobaan → waktu server dari respons disinkronkan agar
 *   countdown Fase 5 berangkat dari acuan yang benar.
 *
 * Kedua query menyinkronkan offset waktu server dari header `Date`
 * respons (`syncServerTime`) setiap kali data diambil.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { syncServerTime } from '../../../lib/serverTime';
import {
  deleteQuiz,
  getClassQuizzes,
  getQuiz,
  startQuizAttempt,
} from '../../../services/endpoints/quizzes';
import type {
  QuizDetailResult,
  QuizListResult,
  StartQuizAttemptResult,
} from '../../../types/quiz';

export const QUIZZES_QUERY_KEY = 'quizzes';
export const QUIZ_QUERY_KEY = 'quiz';

export function quizzesQueryKey(classId: string | undefined) {
  return [QUIZZES_QUERY_KEY, classId] as const;
}

export function quizQueryKey(quizId: string | undefined) {
  return [QUIZ_QUERY_KEY, quizId] as const;
}

/** Daftar kuis kelas (semua peran; pembatasan data ditegakkan backend). */
export function useClassQuizzes(classId: string | undefined) {
  return useQuery<QuizListResult, Error>({
    queryKey: quizzesQueryKey(classId),
    queryFn: async () => {
      const result = await getClassQuizzes(classId as string);
      syncServerTime(result.serverTime);
      return result;
    },
    enabled: Boolean(classId),
    staleTime: 30_000,
    retry: 1,
  });
}

/** Detail kuis (semua peran; draft → 404 bagi mahasiswa). */
export function useQuiz(quizId: string | undefined) {
  return useQuery<QuizDetailResult, Error>({
    queryKey: quizQueryKey(quizId),
    queryFn: async () => {
      const result = await getQuiz(quizId as string);
      syncServerTime(result.serverTime);
      return result;
    },
    enabled: Boolean(quizId),
    staleTime: 30_000,
    retry: 1,
  });
}

/**
 * Hapus kuis (dosen pengampu/Admin). Invalidasi mengikuti pola tugas:
 * daftar kelas, detail kuis (dihapus), dasbor, dan timeline.
 */
export function useDeleteQuiz(classId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: (quizId) => deleteQuiz(quizId),
    onSuccess: (_result, quizId) => {
      if (classId) {
        void queryClient.invalidateQueries({ queryKey: quizzesQueryKey(classId) });
      }
      void queryClient.removeQueries({ queryKey: quizQueryKey(quizId) });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['timeline'] });
    },
  });
}

/**
 * Mulai / lanjutkan percobaan kuis (mahasiswa). Backend menegakkan jendela
 * & status percobaan (400 di luar jendela, 409 telah selesai) — klien hanya
 * menampilkan pesan dan menavigasi ke halaman pengerjaan (Fase 5).
 */
export function useStartQuizAttempt(quizId: string | undefined) {
  return useMutation<StartQuizAttemptResult, Error, void>({
    mutationFn: async () => {
      const result = await startQuizAttempt(quizId as string);
      syncServerTime(result.attempt.server_time);
      return result;
    },
  });
}
