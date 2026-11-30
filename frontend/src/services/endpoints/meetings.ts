/**
 * services/endpoints/meetings.ts
 *
 * Pemanggil endpoint pertemuan MVP 2 (Bab 4 IMPLEMENTATION_PLAN_MVP2_FRONTEND):
 * - `GET /classes/:classId/meetings` — 16 pertemuan (mahasiswa hanya menerima
 *   yang sudah dipublikasikan; dosen pengampu & admin menerima seluruhnya).
 * - `GET /meetings/:id` — detail pertemuan (materi, sesi presensi, kelas).
 * - `PUT /meetings/:id` — ubah judul/deskripsi/publikasi (dosen pengampu/admin).
 *
 * Respons backend berupa baris Prisma dengan `_count.materials`; bentuk
 * dinormalisasi ke `Meeting` (material_count) agar UI tidak menyentuh
 * struktur `_count`. Error sudah dinormalisasi interceptor `services/http.ts`.
 */
import { http } from '../http';
import type { ApiEnvelope } from '../../types/api';
import type { Meeting, UpdateMeetingPayload } from '../../types/kelas';
import { meetingListSchema, meetingSchema, parseContract } from '../../types/kelas.schema';

/** Baris mentah backend sebelum normalisasi. */
interface RawMeeting extends Omit<Meeting, 'material_count'> {
  _count?: { materials?: number };
}

export function normalizeMeeting(row: RawMeeting): Meeting {
  const { _count, ...rest } = row;
  return {
    ...rest,
    materials: rest.materials ?? [],
    material_count: _count?.materials ?? rest.materials?.length ?? 0,
  };
}

export async function getMeetings(classId: string): Promise<Meeting[]> {
  const res = await http.get<ApiEnvelope<RawMeeting[]>>(`/classes/${classId}/meetings`);
  const meetings = (res.data.data ?? []).map(normalizeMeeting);
  return parseContract(meetingListSchema, meetings, 'GET /classes/:classId/meetings');
}

export async function getMeeting(meetingId: string): Promise<Meeting> {
  const res = await http.get<ApiEnvelope<RawMeeting>>(`/meetings/${meetingId}`);
  return parseContract(meetingSchema, normalizeMeeting(res.data.data), 'GET /meetings/:id');
}

export async function updateMeeting(meetingId: string, payload: UpdateMeetingPayload): Promise<Meeting> {
  const res = await http.put<ApiEnvelope<RawMeeting>>(`/meetings/${meetingId}`, payload);
  return parseContract(meetingSchema, normalizeMeeting(res.data.data), 'PUT /meetings/:id');
}
