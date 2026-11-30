/**
 * features/kelas/hooks/useAttendance.ts
 *
 * Presensi (MVP 2):
 * - `useAttendanceRecords(sessionId)` — GET /api/attendance/:sessionId/records (Dosen/Admin);
 *   polling ringan 20s hanya saat sesi OPEN & tab aktif (G2-04); query key `['attendance-session', sessionId]`.
 * - `useAttendanceRecap(classId)`     — GET /api/classes/:classId/attendance-recap; key `['attendance-recap', classId]`.
 */

import { useQuery } from '@tanstack/react-query';
import { getAttendanceRecords, getAttendanceRecap } from '../../../services/endpoints/attendance';
import type { AttendanceRecap, AttendanceRecordsResult } from '../../../types/kelas';

const POLL_INTERVAL_MS = 20_000;

export function useAttendanceRecords(sessionId: string | null | undefined) {
  return useQuery<AttendanceRecordsResult>({
    queryKey: ['attendance-session', sessionId],
    queryFn: () => getAttendanceRecords(sessionId as string),
    enabled: Boolean(sessionId),
    staleTime: 0,
    refetchInterval: (query) => {
      const status = query.state.data?.session?.status;
      const tabVisible = typeof document === 'undefined' ? true : document.visibilityState === 'visible';
      return status === 'OPEN' && tabVisible ? POLL_INTERVAL_MS : false;
    },
    refetchIntervalInBackground: false,
  });
}

export function useAttendanceRecap(classId: string | undefined, enabled = true) {
  return useQuery<AttendanceRecap>({
    queryKey: ['attendance-recap', classId],
    queryFn: () => getAttendanceRecap(classId as string),
    enabled: Boolean(classId) && enabled,
    staleTime: 30_000,
  });
}
