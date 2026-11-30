/**
 * services/endpoints/assignments.ts
 *
 * Pemanggil endpoint tugas MVP 3 (Bab 4 IMPLEMENTATION_PLAN_MVP3_FRONTEND):
 * - `GET /classes/:classId/assignments` — daftar tugas kelas (mahasiswa hanya
 *   menerima tugas terpublikasi + `my_submission`; dosen pengampu & Admin
 *   menerima seluruhnya + `_count.submissions`).
 * - `GET /assignments/:id` — detail tugas (mahasiswa: `my_submission`;
 *   dosen pengampu/Admin: `roster_summary`).
 * - `DELETE /assignments/:id` — hapus tugas beserta submission (dosen/Admin).
 * - `GET /assignments/:id/download` — unduh berkas soal via blob
 *   terautentikasi (G3-06), TANPA interceptor JSON.
 *
 * Waktu server diekstrak dari header `Date` respons (G3-02) agar status
 * keterlambatan & countdown tidak bergantung pada jam perangkat. Error sudah
 * dinormalisasi interceptor `services/http.ts` menjadi `HttpApiError`.
 */
import type { AxiosResponse } from 'axios';
import { downloadFile, http } from '../http';
import type { ApiEnvelope } from '../../types/api';
import { buildMultipartBody, newMultipartBoundary } from '../multipart';
import { normalizeApiError } from '../http';
import type {
  AssignmentDetail,
  AssignmentDetailResult,
  AssignmentListEntry,
  AssignmentListResult,
  AssignmentPayload,
} from '../../types/tugas';

/** ISO waktu server dari header `Date` respons; null bila tidak tersedia. */
function extractServerTime(headers: AxiosResponse['headers']): string | null {
  const raw = headers?.date as string | string[] | undefined;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

/** Daftar tugas kelas (semua peran; pembatasan data ditegakkan backend). */
export async function getAssignments(classId: string): Promise<AssignmentListResult> {
  const res = await http.get<ApiEnvelope<AssignmentListEntry[]>>(
    `/classes/${classId}/assignments`
  );
  return { items: res.data.data ?? [], serverTime: extractServerTime(res.headers) };
}

/** Detail tugas (semua peran; tugas non-publikasi → 404 bagi mahasiswa). */
export async function getAssignment(assignmentId: string): Promise<AssignmentDetailResult> {
  const res = await http.get<ApiEnvelope<AssignmentDetail>>(`/assignments/${assignmentId}`);
  return { assignment: res.data.data, serverTime: extractServerTime(res.headers) };
}

/** Hapus tugas beserta submission & berkasnya (dosen pengampu/Admin). */
export async function deleteAssignment(assignmentId: string): Promise<void> {
  await http.delete<ApiEnvelope<unknown>>(`/assignments/${assignmentId}`);
}

/** Unduh berkas soal tugas (blob terautentikasi + nama dari Content-Disposition). */
export function downloadAssignmentFile(assignmentId: string) {
  return downloadFile(`/assignments/${assignmentId}/download`);
}

async function buildAssignmentMultipart(
  payload: AssignmentPayload
): Promise<{ body: ArrayBuffer; boundary: string }> {
  const boundary = newMultipartBoundary();
  const fields: Array<{ name: string; value: string }> = [];

  if (payload.title !== undefined) fields.push({ name: 'title', value: payload.title });
  if (payload.instructions !== undefined) {
    fields.push({ name: 'instructions', value: payload.instructions ?? '' });
  }
  if (payload.weight_percentage !== undefined) {
    fields.push({ name: 'weight_percentage', value: String(payload.weight_percentage) });
  }
  if (payload.due_date !== undefined) fields.push({ name: 'due_date', value: payload.due_date });
  if (payload.allow_late !== undefined) fields.push({ name: 'allow_late', value: String(payload.allow_late) });
  if (payload.is_published !== undefined) {
    fields.push({ name: 'is_published', value: String(payload.is_published) });
  }

  const body = await buildMultipartBody(
    boundary,
    fields,
    payload.file ? 'file' : undefined,
    payload.file
  );
  return { body, boundary };
}

async function sendAssignmentMultipart(
  url: string,
  method: 'post' | 'put',
  payload: AssignmentPayload
): Promise<AssignmentDetail> {
  const { body, boundary } = await buildAssignmentMultipart(payload);
  try {
    const response =
      method === 'post'
        ? await http.post<ApiEnvelope<AssignmentDetail>>(url, body, {
            headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
            signal: payload.signal,
            onUploadProgress: (event) => {
              if (!payload.onProgress) return;
              const total = event.total ?? payload.file?.size ?? 0;
              if (total > 0) payload.onProgress(Math.min(100, Math.round((event.loaded / total) * 100)));
            },
          })
        : await http.put<ApiEnvelope<AssignmentDetail>>(url, body, {
            headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
            signal: payload.signal,
            onUploadProgress: (event) => {
              if (!payload.onProgress) return;
              const total = event.total ?? payload.file?.size ?? 0;
              if (total > 0) payload.onProgress(Math.min(100, Math.round((event.loaded / total) * 100)));
            },
          });
    return response.data.data;
  } catch (error) {
    throw normalizeApiError(error);
  }
}

export function createAssignment(meetingId: string, payload: AssignmentPayload): Promise<AssignmentDetail> {
  return sendAssignmentMultipart(`/meetings/${meetingId}/assignments`, 'post', payload);
}

export function updateAssignment(assignmentId: string, payload: AssignmentPayload): Promise<AssignmentDetail> {
  return sendAssignmentMultipart(`/assignments/${assignmentId}`, 'put', payload);
}
