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
import type { Material } from '../../types/kelas';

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
// Pembangun multipart/form-data manual (deterministik lintas runtime; MVP 1
// mencatat serialisasi `FormData` bawaan axios tidak dikenali di jsdom).
// ---------------------------------------------------------------------------

function encodePart(boundary: string, name: string, value: string): Uint8Array {
  return new TextEncoder().encode(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`);
}

function encodeFilePart(boundary: string, name: string, file: File, fileBytes: Uint8Array): Uint8Array {
  const safeName = (file.name || 'berkas').replace(/["\r\n]/g, '_');
  const header = `--${boundary}\r\nContent-Disposition: form-data; name="${name}"; filename="${safeName}"\r\nContent-Type: ${file.type || 'application/octet-stream'}\r\n\r\n`;
  const headerBytes = new TextEncoder().encode(header);
  const out = new Uint8Array(headerBytes.length + fileBytes.length + 2);
  out.set(headerBytes, 0);
  out.set(fileBytes, headerBytes.length);
  out.set([13, 10], headerBytes.length + fileBytes.length); // CRLF
  return out;
}

async function buildMultipartBody(
  boundary: string,
  fields: Array<{ name: string; value: string }>,
  fileField: string,
  file: File
): Promise<ArrayBuffer> {
  const chunks: Uint8Array[] = [];
  for (const field of fields) {
    chunks.push(encodePart(boundary, field.name, field.value));
  }
  const fileBytes = new Uint8Array(await file.arrayBuffer());
  chunks.push(encodeFilePart(boundary, fileField, file, fileBytes));
  const closing = new TextEncoder().encode(`--${boundary}--\r\n`);
  chunks.push(closing);

  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.length;
  }
  return body.buffer;
}

export async function uploadMaterial(meetingId: string, payload: UploadMaterialPayload): Promise<Material> {
  const boundary = `----elearningBoundary${Date.now()}${Math.random().toString(16).slice(2)}`;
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
    return response.data.data;
  } catch (error) {
    throw normalizeApiError(error);
  }
}

export async function updateMaterial(materialId: string, payload: UpdateMaterialPayload): Promise<Material> {
  const { data } = await requestData<Material>({ method: 'PUT', url: `/materials/${materialId}`, data: payload });
  return data;
}

export async function deleteMaterial(materialId: string): Promise<void> {
  await requestData<{ id: string }>({ method: 'DELETE', url: `/materials/${materialId}` });
}
