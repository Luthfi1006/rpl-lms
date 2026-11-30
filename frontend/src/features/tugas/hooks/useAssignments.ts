/**
 * features/tugas/hooks/useAssignments.ts
 *
 * Hook TanStack Query modul tugas (Fase 1 MVP 3, Bab 3.2):
 * - `['assignments', classId]` — daftar tugas kelas, staleTime 30 detik.
 * - `['assignment', assignmentId]` — detail tugas.
 * - Mutasi hapus tugas → invalidasi daftar & detail + dasbor/timeline
 *   (kartu tugas tampil di keduanya pada MVP 4).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteAssignment,
  getAssignment,
  getAssignments,
} from '../../../services/endpoints/assignments';
import type {
  AssignmentDetailResult,
  AssignmentListResult,
} from '../../../types/tugas';

export const ASSIGNMENTS_QUERY_KEY = 'assignments';
export const ASSIGNMENT_QUERY_KEY = 'assignment';

export function assignmentsQueryKey(classId: string | undefined) {
  return [ASSIGNMENTS_QUERY_KEY, classId] as const;
}

export function assignmentQueryKey(assignmentId: string | undefined) {
  return [ASSIGNMENT_QUERY_KEY, assignmentId] as const;
}

/** Daftar tugas kelas (semua peran; pembatasan data ditegakkan backend). */
export function useAssignments(classId: string | undefined) {
  return useQuery<AssignmentListResult, Error>({
    queryKey: assignmentsQueryKey(classId),
    queryFn: () => getAssignments(classId as string),
    enabled: Boolean(classId),
    staleTime: 30_000,
    retry: 1,
  });
}

/** Detail tugas (semua peran; tugas non-publikasi → 404 bagi mahasiswa). */
export function useAssignment(assignmentId: string | undefined) {
  return useQuery<AssignmentDetailResult, Error>({
    queryKey: assignmentQueryKey(assignmentId),
    queryFn: () => getAssignment(assignmentId as string),
    enabled: Boolean(assignmentId),
    staleTime: 30_000,
    retry: 1,
  });
}

/**
 * Hapus tugas (dosen pengampu/Admin). Invalidasi mengikuti Bab 3.2:
 * daftar kelas, detail tugas (dihapus), dasbor, dan timeline.
 */
export function useDeleteAssignment(classId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: (assignmentId) => deleteAssignment(assignmentId),
    onSuccess: (_result, assignmentId) => {
      if (classId) {
        void queryClient.invalidateQueries({ queryKey: assignmentsQueryKey(classId) });
      }
      void queryClient.removeQueries({ queryKey: assignmentQueryKey(assignmentId) });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['timeline'] });
    },
  });
}
