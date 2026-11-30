/**
 * features/tugas/hooks/useGrading.ts
 *
 * Hook TanStack Query pemeriksaan & penilaian (Fase 4 MVP 3, Bab 3.2):
 * - `['submission-roster', assignmentId]` — roster penilaian dosen/Admin.
 *   Backend mengirim seluruh baris sekaligus (OpenAPI v1.4.1 tidak memiliki
 *   parameter pagination/filter), sehingga pencarian, filter status, dan
 *   pagination diterapkan di klien; query key tidak memuat state filter.
 * - Mutasi `PUT /submissions/:id/grade` → invalidasi roster, my-submission
 *   (skor mahasiswa tampil), detail & daftar tugas (`roster_summary`,
 *   `_count`), dasbor & timeline.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getSubmissionRoster,
  gradeSubmission,
} from '../../../services/endpoints/submissions';
import type {
  GradeSubmissionPayload,
  Submission,
  SubmissionRoster,
} from '../../../types/tugas';
import {
  assignmentQueryKey,
  assignmentsQueryKey,
} from './useAssignments';
import {
  MY_SUBMISSION_QUERY_KEY,
  SUBMISSION_ROSTER_QUERY_KEY,
} from './useSubmission';

export function submissionRosterQueryKey(assignmentId: string | undefined) {
  return [SUBMISSION_ROSTER_QUERY_KEY, assignmentId] as const;
}

/** Roster penilaian tugas (dosen pengampu/Admin; 403 ditegakkan backend). */
export function useSubmissionRoster(assignmentId: string | undefined) {
  return useQuery<SubmissionRoster, Error>({
    queryKey: submissionRosterQueryKey(assignmentId),
    queryFn: () => getSubmissionRoster(assignmentId as string),
    enabled: Boolean(assignmentId),
    staleTime: 15_000,
    retry: 1,
  });
}

/**
 * Simpan penilaian submission. Invalidasi mengikuti Bab 3.2: roster,
 * my-submission (mahasiswa melihat skor/feedback), detail tugas
 * (`roster_summary`), daftar tugas kelas, dasbor & timeline.
 */
export function useGradeSubmission(
  assignmentId: string | undefined,
  classId?: string
) {
  const queryClient = useQueryClient();

  return useMutation<
    Submission,
    Error,
    GradeSubmissionPayload & { submissionId: string }
  >({
    mutationFn: ({ submissionId, ...payload }) =>
      gradeSubmission(submissionId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [SUBMISSION_ROSTER_QUERY_KEY, assignmentId],
      });
      void queryClient.invalidateQueries({
        queryKey: [MY_SUBMISSION_QUERY_KEY, assignmentId],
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
