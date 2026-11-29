/**
 * features/kelas/hooks/useMeeting.ts
 *
 * Hook TanStack Query detail pertemuan + mutasi penyuntingan metadata
 * (Fase 2). Query key `['meeting', meetingId]`, staleTime 30 detik.
 * Mutasi `updateMeeting` meng-invalidasi detail pertemuan, daftar pertemuan
 * kelas, dan detail kelas (judul tampil di keduanya).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMeeting, updateMeeting } from '../../../services/endpoints/meetings';
import type { Meeting, UpdateMeetingPayload } from '../../../types/kelas';
import { meetingsQueryKey } from './useMeetings';
import { classQueryKey } from './useClassDetail';

export const MEETING_QUERY_KEY = 'meeting';

export function meetingQueryKey(meetingId: string | undefined) {
  return [MEETING_QUERY_KEY, meetingId] as const;
}

export function useMeeting(meetingId: string | undefined) {
  return useQuery<Meeting, Error>({
    queryKey: meetingQueryKey(meetingId),
    queryFn: () => getMeeting(meetingId as string),
    enabled: Boolean(meetingId),
    staleTime: 30_000,
    retry: 1,
  });
}

export function useUpdateMeeting(meetingId: string) {
  const queryClient = useQueryClient();

  return useMutation<Meeting, Error, UpdateMeetingPayload>({
    mutationFn: (payload) => updateMeeting(meetingId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(meetingQueryKey(meetingId), updated);
      void queryClient.invalidateQueries({ queryKey: meetingsQueryKey(updated.class_id) });
      void queryClient.invalidateQueries({ queryKey: classQueryKey(updated.class_id) });
    },
  });
}
