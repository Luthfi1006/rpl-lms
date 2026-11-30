/**
 * services/endpoints/materials.ts
 *
 * Materi pembelajaran (MVP 2):
 * - `POST   /api/meetings/:meetingId/materials` — multipart `file` + `title` + `description`; Dosen pengampu/Admin
 * - `PUT    /api/materials/:id`                 — ubah judul (≤150)/deskripsi (≤5000); Dosen/Admin
 * - `DELETE /api/materials/:id`                 — hapus materi + berkas; Dosen/Admin
 * - `GET    /api/materials/:id/download`        — unduhan terproteksi (blob, BUKAN envelope JSON)
 *
 * Unduhan memakai `downloadFile()` dari services/download.ts, bukan instance JSON.
 */

import { requestData } from '../http';
import { http } from '../http';
import { normalizeApiError } from '../http';
import { buildMultipartBody, newMultipartBoundary } from '../multipart';
import type { Material } from '../../types/kelas';
import { materialSchema, parseContract } from '../../types/kelas.schema';

export interface UploadMaterialPayload {
  title: string;
  description?: string;
  file: File;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

export interface UpdateMaterialPayload {
  title?: string;
  description?: string | null;
}

// ---------------------------------------------------------------------------
// Pembangun multipart/form-data — ausgelagert nach services/multipart.ts
// (gemeinsam mit der Submission-Upload-API, MVP 3 Fase 3).
// ---------------------------------------------------------------------------

export async function uploadMaterial(meetingId: string, payload: UploadMaterialPayload): Promise<Material> {
  const boundary = newMultipartBoundary();
  const fields: Array<{ name: string; value: string }> = [{ name: 'title', value: payload.title }];
  if (payload.description && payload.description.trim()) {
    fields.push({ name: 'description', value: payload.description.trim() });
  }

  const body = await buildMultipartBody(boundary, fields, 'file', payload.file);

  try {
    const response = await http.post<{ data: Material }>(`/meetings/${meetingId}/materials`, body, {
      headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
      signal: payload.signal,
      onUploadProgress: (event) => {
        if (!payload.onProgress) return;
        const total = event.total ?? payload.file.size ?? 0;
        if (total > 0) {
          payload.onProgress(Math.min(100, Math.round((event.loaded / total) * 100)));
        }
      },
    });
    return parseContract(materialSchema, response.data.data, 'POST /meetings/:meetingId/materials');
  } catch (error) {
    throw normalizeApiError(error);
  }
}

export async function updateMaterial(materialId: string, payload: UpdateMaterialPayload): Promise<Material> {
  const { data } = await requestData<Material>({ method: 'PUT', url: `/materials/${materialId}`, data: payload });
  return parseContract(materialSchema, data, 'PUT /materials/:id');
}

export async function deleteMaterial(materialId: string): Promise<void> {
  await requestData<{ id: string }>({ method: 'DELETE', url: `/materials/${materialId}` });
}
