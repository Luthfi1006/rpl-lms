/**
 * services/endpoints/submissions.ts
 *
 * Pemanggil endpoint submission tugas MVP 3 (Bab 4
 * IMPLEMENTATION_PLAN_MVP3_FRONTEND):
 * - `GET  /assignments/:assignmentId/submission` — submission milik mahasiswa
 *   yang login (`data: null` bila belum mengumpulkan).
 * - `POST /assignments/:assignmentId/submissions` — unggah / timpa jawaban
 *   (multipart `file`; 400 format, 403 bukan peserta/deadline, 409 sudah
 *   dinilai, 413 ukuran).
 * - `GET  /assignments/:assignmentId/submissions` — roster penilaian
 *   (dosen pengampu/Admin): ringkasan + seluruh baris mahasiswa terdaftar.
 * - `PUT  /submissions/:id/grade` — simpan skor 0–100 (maks 2 desimal) dan
 *   feedback opsional ≤ 2000 karakter (dosen pengampu/Admin).
 * - `GET  /submissions/:id/download` — unduh berkas jawaban via blob
 *   terautentikasi, TANPA interceptor JSON.
 *
 * Error dinormalisasi interceptor `services/http.ts` menjadi `HttpApiError`.
 */
import { downloadFile, http, normalizeApiError } from '../http';
import { buildMultipartBody, newMultipartBoundary } from '../multipart';
import type { ApiEnvelope } from '../../types/api';
import type {
  GradeSubmissionPayload,
  Submission,
  SubmissionRoster,
} from '../../types/tugas';

/** Submission milik mahasiswa yang login; null bila belum mengumpulkan. */
export async function getMySubmission(assignmentId: string): Promise<Submission | null> {
  const res = await http.get<ApiEnvelope<Submission | null>>(
    `/assignments/${assignmentId}/submission`
  );
  return res.data.data ?? null;
}

export interface UploadSubmissionPayload {
  file: File;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

/**
 * Unggah jawaban (atau timpa submission sebelumnya selama belum dinilai).
 * Satu submission per mahasiswa per tugas — penimpaan ditangani backend.
 */
export async function uploadSubmission(
  assignmentId: string,
  payload: UploadSubmissionPayload
): Promise<Submission> {
  const boundary = newMultipartBoundary();
  const body = await buildMultipartBody(boundary, [], 'file', payload.file);

  try {
    const response = await http.post<ApiEnvelope<Submission>>(
      `/assignments/${assignmentId}/submissions`,
      body,
      {
        headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
        signal: payload.signal,
        onUploadProgress: (event) => {
          if (!payload.onProgress) return;
          const total = event.total ?? payload.file.size ?? 0;
          if (total > 0) {
            payload.onProgress(Math.min(100, Math.round((event.loaded / total) * 100)));
          }
        },
      }
    );
    return response.data.data;
  } catch (error) {
    throw normalizeApiError(error);
  }
}

/** Unduh berkas jawaban (blob terautentikasi + nama dari Content-Disposition). */
export function downloadSubmissionFile(submissionId: string) {
  return downloadFile(`/submissions/${submissionId}/download`);
}

/**
 * Roster penilaian tugas (dosen pengampu/Admin). Backend mengirim seluruh
 * baris mahasiswa terdaftar sekaligus (tanpa parameter pagination/filter pada
 * OpenAPI v1.4.1) — pencarian, filter, dan pagination diterapkan di klien.
 */
export async function getSubmissionRoster(assignmentId: string): Promise<SubmissionRoster> {
  const res = await http.get<ApiEnvelope<SubmissionRoster>>(
    `/assignments/${assignmentId}/submissions`
  );
  return res.data.data;
}

/**
 * Simpan penilaian (dosen pengampu/Admin): skor 0–100 maks 2 desimal dan
 * feedback opsional ≤ 2000 karakter. Feedback `null` eksplisit mengosongkan
 * feedback sebelumnya (semantik backend); dihilangkan = dipertahankan.
 */
export async function gradeSubmission(
  submissionId: string,
  payload: GradeSubmissionPayload
): Promise<Submission> {
  try {
    const res = await http.put<ApiEnvelope<Submission>>(
      `/submissions/${submissionId}/grade`,
      payload
    );
    return res.data.data;
  } catch (error) {
    throw normalizeApiError(error);
  }
}
