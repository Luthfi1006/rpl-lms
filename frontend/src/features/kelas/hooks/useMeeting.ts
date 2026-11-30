/**
 * features/kelas/hooks/useMeeting.ts
 *
 * Detail pertemuan (GET /api/meetings/:id). staleTime 30 detik. Query key `['meeting', meetingId]`.
 *
 * G2-04 / Fase 4: **polling ringan untuk SEMUA peran** saat sesi presensi
 * `OPEN` (refetchInterval 20s; `refetchIntervalInBackground:false`; hanya tab
 * aktif; berhenti saat sesi `CLOSED`/`NOT_OPENED`). Mahasiswa tidak perlu
 * reload manual untuk melihat tombol check-in menjadi aktif saat dosen membuka
 * sesi; hentikan saat sesi ditutup. `meeting.attendance_session.status`
 * dipakai sebagai sinyal.
 */

import { useQuery } from '@tanstack/react-query';
import { getMeeting } from '../../../services/endpoints/meetings';
import type { Meeting } from '../../../types/kelas';

const SESSION_POLL_INTERVAL_MS = 20_000;

export function useMeeting(meetingId: string | undefined) {
  return useQuery<Meeting>({
    queryKey: ['meeting', meetingId],
    queryFn: () => getMeeting(meetingId as string),
    enabled: Boolean(meetingId),
    staleTime: 30_000,
    refetchIntervalInBackground: false,
    refetchInterval: (query) => {
      const status = query.state.data?.attendance_session?.status;
      const tabVisible = typeof document === 'undefined' ? true : document.visibilityState === 'visible';
      return status === 'OPEN' && tabVisible ? SESSION_POLL_INTERVAL_MS : false;
    },
  });
}
