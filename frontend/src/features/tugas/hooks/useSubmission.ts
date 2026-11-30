/**
 * features/tugas/hooks/useSubmission.ts
 *
 * Hook TanStack Query pengumpulan tugas mahasiswa (Fase 3 MVP 3, Bab 3.2):
 * - `['my-submission', assignmentId]` — submission milik mahasiswa; per
 *   Bab 6 Fase 3 diambil ulang saat halaman difokuskan agar skor & feedback
 *   dari dosen tampil tanpa reload penuh (refetchOnWindowFocus).
 * - `['submission-roster', assignmentId, …]` diinvalidasi dari sini juga,
 *   agar roster dosen (Fase 4) ikut segar setelah unggah.
 * - Mutasi unggah → invalidasi my-submission, detail tugas, daftar tugas,
 *   roster, dasbor & timeline.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getMySubmission,
  uploadSubmission,
  type UploadSubmissionPayload,
} from '../../../services/endpoints/submissions';
import type { Submission } from '../../../types/tugas';
import { assignmentQueryKey, assignmentsQueryKey } from './useAssignments';

export const MY_SUBMISSION_QUERY_KEY = 'my-submission';
export const SUBMISSION_ROSTER_QUERY_KEY = 'submission-roster';

export function mySubmissionQueryKey(assignmentId: string | undefined) {
  return [MY_SUBMISSION_QUERY_KEY, assignmentId] as const;
}

/** Submission milik mahasiswa yang login; null bila belum mengumpulkan. */
export function useMySubmission(assignmentId: string | undefined) {
  return useQuery<Submission | null, Error>({
    queryKey: mySubmissionQueryKey(assignmentId),
    queryFn: () => getMySubmission(assignmentId as string),
    enabled: Boolean(assignmentId),
    // staleTime 0: query kecil & murah — skor/feedback dosen harus tampil
    // sesegera mungkin saat mahasiswa kembali ke tab (refetchOnWindowFocus).
    staleTime: 0,
    // Fase 3: skor & feedback dosen muncul saat mahasiswa kembali ke tab.
    refetchOnWindowFocus: true,
    retry: 1,
  });
}

export interface UploadSubmissionInput extends Omit<UploadSubmissionPayload, 'file'> {
  file: File;
}

/**
 * Unggah / timpa jawaban. Invalidasi mengikuti Bab 3.2:
 * my-submission, submission-roster, detail tugas (`my_submission` tertanam),
 * daftar tugas kelas, dasbor & timeline.
 */
export function useUploadSubmission(assignmentId: string | undefined, classId?: string) {
  const queryClient = useQueryClient();

  return useMutation<Submission, Error, UploadSubmissionInput>({
    mutationFn: ({ file, onProgress, signal }) =>
      uploadSubmission(assignmentId as string, { file, onProgress, signal }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mySubmissionQueryKey(assignmentId) });
      void queryClient.invalidateQueries({
        queryKey: [SUBMISSION_ROSTER_QUERY_KEY, assignmentId],
      });
      void queryClient.invalidateQueries({ queryKey: assignmentQueryKey(assignmentId) });
      if (classId) {
        void queryClient.invalidateQueries({ queryKey: assignmentsQueryKey(classId) });
      }
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['timeline'] });
    },
  });
}
