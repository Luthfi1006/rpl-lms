/**
 * features/kuis/hooks/useQuizEditor.ts
 *
 * Hook TanStack Query editor kuis & bank soal (Fase 4 MVP 4, Bab 3.4):
 * - `useCreateQuiz` — buat kuis draft pada pertemuan (dosen/Admin).
 * - `useUpdateQuiz` — perbarui metadata kuis (judul, instruksi, durasi,
 *   jendela waktu).
 * - `usePublishQuiz` — terbitkan/tarik publikasi (penerbitan memicu
 *   notifikasi mahasiswa di sisi backend).
 * - `useAddQuestion` / `useUpdateQuestion` / `useDeleteQuestion` — bank
 *   soal; backend menolak 409 bila sudah ada percobaan mahasiswa.
 *
 * Invalidasi: detail kuis, daftar kuis kelas (jumlah soal/percobaan),
 * dasbor, dan timeline (kartu kuis tampil di keduanya pada MVP 4).
 * Waktu server dari header `Date` respons disinkronkan agar status
 * jendela memakai acuan yang benar.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { syncServerTime } from '../../../lib/serverTime';
import {
  addQuestion,
  createQuiz,
  deleteQuestion,
  publishQuiz,
  updateQuestion,
  updateQuiz,
} from '../../../services/endpoints/quizzes';
import type {
  CreateQuestionPayload,
  CreateQuizPayload,
  QuizMutationResultEnvelope,
  QuizQuestion,
  UpdateQuestionPayload,
  UpdateQuizPayload,
} from '../../../types/quiz';

/** Kunci cache yang ikut dibersihkan setiap kali kuis/soal berubah. */
function invalidateQuizDependants(
  queryClient: ReturnType<typeof useQueryClient>,
  quizId?: string
) {
  void queryClient.invalidateQueries({ queryKey: ['quizzes'] });
  if (quizId) {
    void queryClient.invalidateQueries({ queryKey: ['quiz', quizId] });
  }
  void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  void queryClient.invalidateQueries({ queryKey: ['timeline'] });
}

/** Buat kuis draft pada pertemuan (dosen pengampu/Admin). */
export function useCreateQuiz() {
  const queryClient = useQueryClient();

  return useMutation<
    QuizMutationResultEnvelope,
    Error,
    { meetingId: string; payload: CreateQuizPayload }
  >({
    mutationFn: async ({ meetingId, payload }) => {
      const result = await createQuiz(meetingId, payload);
      syncServerTime(result.serverTime);
      return result;
    },
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ['meetings', variables.meetingId],
      });
      invalidateQuizDependants(queryClient);
    },
  });
}

/** Perbarui metadata kuis (judul, instruksi, durasi, jendela waktu). */
export function useUpdateQuiz(quizId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<QuizMutationResultEnvelope, Error, UpdateQuizPayload>({
    mutationFn: async (payload) => {
      const result = await updateQuiz(quizId as string, payload);
      syncServerTime(result.serverTime);
      return result;
    },
    onSuccess: () => invalidateQuizDependants(queryClient, quizId),
  });
}

/** Terbitkan / tarik publikasi kuis (konfirmasi ditangani halaman). */
export function usePublishQuiz(quizId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<QuizMutationResultEnvelope, Error, boolean>({
    mutationFn: async (isPublished) => {
      const result = await publishQuiz(quizId as string, isPublished);
      syncServerTime(result.serverTime);
      return result;
    },
    onSuccess: () => invalidateQuizDependants(queryClient, quizId),
  });
}

/** Tambah butir soal (PG wajib 2–10 opsi tepat satu kunci; esai tanpa opsi). */
export function useAddQuestion(quizId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<QuizQuestion, Error, CreateQuestionPayload>({
    mutationFn: (payload) => addQuestion(quizId as string, payload),
    onSuccess: () => invalidateQuizDependants(queryClient, quizId),
  });
}

/** Perbarui butir soal (tipe tidak dapat diubah; opsi PG diganti ulang). */
export function useUpdateQuestion(quizId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<
    QuizQuestion,
    Error,
    { questionId: string; payload: UpdateQuestionPayload }
  >({
    mutationFn: ({ questionId, payload }) =>
      updateQuestion(quizId as string, questionId, payload),
    onSuccess: () => invalidateQuizDependants(queryClient, quizId),
  });
}

/** Hapus butir soal (409 bila sudah ada percobaan mahasiswa). */
export function useDeleteQuestion(quizId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: (questionId) => deleteQuestion(quizId as string, questionId),
    onSuccess: () => invalidateQuizDependants(queryClient, quizId),
  });
}
