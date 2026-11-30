/**
 * features/ujian/hooks/useExams.ts
 *
 * Hook TanStack Query daftar & detail ujian (Fase 3 MVP 5):
 * - `['exams', classId]` — daftar UTS/UAS kelas (mahasiswa hanya terbit).
 * - `['exam', examId]` — detail ujian.
 * - `useStartExamAttempt` — mulai/lanjutkan percobaan; 403 gatekeeping
 *   dilempar apa adanya agar halaman dapat menampilkan alasan dari backend.
 *
 * Setiap pengambilan menyinkronkan offset waktu server dari header `Date`
 * (`syncServerTime`) sehingga status jendela memakai jam server.
 */
import { useMutation, useQuery } from '@tanstack/react-query';

import { syncServerTime } from '../../../lib/serverTime';
import { getClassExams, getExam, startExamAttempt } from '../../../services/endpoints/exams';
import type {
  ExamAttemptDetail,
  ExamDetailResult,
  ExamListResult,
} from '../../../types/ujian';

export const EXAMS_QUERY_KEY = 'exams';
export const EXAM_QUERY_KEY = 'exam';

export function examsQueryKey(classId: string | undefined) {
  return [EXAMS_QUERY_KEY, classId] as const;
}

export function examQueryKey(examId: string | undefined) {
  return [EXAM_QUERY_KEY, examId] as const;
}

/** Daftar ujian UTS/UAS kelas (semua peran; pembatasan ditegakkan backend). */
export function useClassExams(classId: string | undefined) {
  return useQuery<ExamListResult, Error>({
    queryKey: examsQueryKey(classId),
    queryFn: async () => {
      const result = await getClassExams(classId as string);
      syncServerTime(result.serverTime);
      return result;
    },
    enabled: Boolean(classId),
    staleTime: 30_000,
    retry: 1,
  });
}

/** Detail ujian (semua peran; draft → 404 bagi mahasiswa). */
export function useExam(examId: string | undefined) {
  return useQuery<ExamDetailResult, Error>({
    queryKey: examQueryKey(examId),
    queryFn: async () => {
      const result = await getExam(examId as string);
      syncServerTime(result.serverTime);
      return result;
    },
    enabled: Boolean(examId),
    staleTime: 30_000,
    retry: 1,
  });
}

/**
 * Mulai / lanjutkan percobaan ujian (mahasiswa). Backend menegakkan jendela,
 * status percobaan, DAN gatekeeping kehadiran (403 + detail eligibility).
 */
export function useStartExamAttempt(examId: string | undefined) {
  return useMutation<ExamAttemptDetail, Error, void>({
    mutationFn: async () => {
      const result = await startExamAttempt(examId as string);
      syncServerTime(result.attempt.server_time);
      return result;
    },
  });
}
