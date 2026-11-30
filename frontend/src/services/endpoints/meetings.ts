/**
 * services/endpoints/meetings.ts
 *
 * Pertemuan (MVP 2):
 * - `GET  /api/meetings/:id`  — detail pertemuan + materi + sesi presensi; semua peran berhak baca
 * - `PUT  /api/meetings/:id`  — ubah judul (≤150), deskripsi (≤2000), is_published, scheduled_at; Dosen pengampu/Admin
 */

import { requestData } from '../http';
import type { Meeting, MeetingSummary } from '../../types/kelas';

export interface UpdateMeetingPayload {
  title?: string;
  description?: string | null;
  is_published?: boolean;
  scheduled_at?: string | null;
}

export async function getMeeting(meetingId: string): Promise<Meeting> {
  const { data } = await requestData<Meeting>({ method: 'GET', url: `/meetings/${meetingId}` });
  return { ...data, materials: data.materials ?? [] };
}

export async function updateMeeting(meetingId: string, payload: UpdateMeetingPayload): Promise<MeetingSummary> {
  const { data } = await requestData<MeetingSummary>({
    method: 'PUT',
    url: `/meetings/${meetingId}`,
    data: payload,
  });
  return data;
}
