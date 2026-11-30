/**
 * features/ujian/hooks/useExamEditor.ts
 *
 * Hook TanStack Query setup ujian UTS/UAS (Fase 3 MVP 5, Bab 3.5):
 * - `useCreateExam` — buat ujian draft pada pertemuan ujian (P-8/P-16).
 * - `useUpdateExam` — metadata ujian (judul, instruksi, durasi, jendela).
 * - `usePublishExam` — terbitkan/tarik publikasi.
 * - `useDeleteExam` — hapus ujian tanpa percobaan.
 * - `useAddExamQuestion` / `useUpdateExamQuestion` / `useDeleteExamQuestion`.
 *
 * Invalidasi: detail ujian, daftar ujian kelas, eligibility, serta dasbor &
 * timeline (kartu ujian tampil di keduanya).
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { syncServerTime } from '../../../lib/serverTime';
import {
  addExamQuestion,
  createExam,
  deleteExam,
  deleteExamQuestion,
  publishExam,
  updateExam,
  updateExamQuestion,
} from '../../../services/endpoints/exams';
import type {
  CreateQuestionPayload,
  CreateQuizPayload,
  QuizQuestion,
  UpdateQuestionPayload,
  UpdateQuizPayload,
} from '../../../types/quiz';
import type { ExamDetailResult } from '../../../types/ujian';
import { examQueryKey } from './useExams';

function invalidateExamDependants(
  queryClient: ReturnType<typeof useQueryClient>,
  examId?: string
) {
  void queryClient.invalidateQueries({ queryKey: ['exams'] });
  if (examId) {
    void queryClient.invalidateQueries({ queryKey: examQueryKey(examId) });
  }
  void queryClient.invalidateQueries({ queryKey: ['exam-eligibility'] });
  void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  void queryClient.invalidateQueries({ queryKey: ['timeline'] });
}

/** Buat ujian draft pada pertemuan ujian (dosen pengampu/Admin). */
export function useCreateExam() {
  const queryClient = useQueryClient();

  return useMutation<
    ExamDetailResult,
    Error,
    { meetingId: string; payload: CreateQuizPayload }
  >({
    mutationFn: async ({ meetingId, payload }) => {
      const result = await createExam(meetingId, payload);
      syncServerTime(result.serverTime);
      return result;
    },
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ['meetings', variables.meetingId],
      });
      invalidateExamDependants(queryClient);
    },
  });
}

/** Perbarui metadata ujian (409 bila sudah ada percobaan). */
export function useUpdateExam(examId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<ExamDetailResult, Error, UpdateQuizPayload>({
    mutationFn: async (payload) => {
      const result = await updateExam(examId as string, payload);
      syncServerTime(result.serverTime);
      return result;
    },
    onSuccess: () => invalidateExamDependants(queryClient, examId),
  });
}

/** Terbitkan / tarik publikasi ujian (konfirmasi ditangani halaman). */
export function usePublishExam(examId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<ExamDetailResult, Error, boolean>({
    mutationFn: async (isPublished) => {
      const result = await publishExam(examId as string, isPublished);
      syncServerTime(result.serverTime);
      return result;
    },
    onSuccess: () => invalidateExamDependants(queryClient, examId),
  });
}

/** Hapus ujian yang belum memiliki percobaan. */
export function useDeleteExam(classId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: (examId) => deleteExam(examId),
    onSuccess: (_result, examId) => {
      void queryClient.invalidateQueries({ queryKey: ['exams', classId] });
      // Ujian terhapus tak boleh meninggalkan cache detail/dasbor/timeline basi.
      invalidateExamDependants(queryClient, examId);
    },
  });
}

/** Tambah butir soal (PG 2–10 opsi tepat satu kunci; esai tanpa opsi). */
export function useAddExamQuestion(examId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<QuizQuestion, Error, CreateQuestionPayload>({
    mutationFn: (payload) => addExamQuestion(examId as string, payload),
    onSuccess: () => invalidateExamDependants(queryClient, examId),
  });
}

/** Perbarui butir soal (tipe tidak dapat diubah; opsi PG diganti ulang). */
export function useUpdateExamQuestion(examId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<
    QuizQuestion,
    Error,
    { questionId: string; payload: UpdateQuestionPayload }
  >({
    mutationFn: ({ questionId, payload }) =>
      updateExamQuestion(examId as string, questionId, payload),
    onSuccess: () => invalidateExamDependants(queryClient, examId),
  });
}

/** Hapus butir soal (409 bila sudah ada percobaan mahasiswa). */
export function useDeleteExamQuestion(examId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: (questionId) => deleteExamQuestion(examId as string, questionId),
    onSuccess: () => invalidateExamDependants(queryClient, examId),
  });
}
