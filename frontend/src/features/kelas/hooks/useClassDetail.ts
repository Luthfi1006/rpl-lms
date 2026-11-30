/**
 * features/kelas/hooks/useClassDetail.ts
 *
 * Detail kelas + daftar pertemuan. Dua sumber ditarik paralel:
 * - header kelas (GET /classes/:id atau /admin/classes/:id)
 * - 16 pertemuan (GET /classes/:classId/meetings)
 * Query key `['class', classId]` + `['meetings', classId]`.
 */

import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../stores/authStore';
import { getClassDetail, getClassMeetings } from '../../../services/endpoints/classes';
import type { ClassDetail, MeetingSummary } from '../../../types/kelas';

export function useClassDetail(classId: string | undefined) {
  const role = useAuthStore((s) => s.getCurrentRole());
  const enabled = Boolean(classId);

  const classQuery = useQuery<ClassDetail>({
    queryKey: ['class', classId],
    queryFn: () => getClassDetail(classId as string, role),
    enabled,
    staleTime: 30_000,
  });

  const meetingsQuery = useQuery<MeetingSummary[]>({
    queryKey: ['meetings', classId],
    queryFn: () => getClassMeetings(classId as string),
    enabled,
    staleTime: 30_000,
  });

  return { classQuery, meetingsQuery, role };
}
