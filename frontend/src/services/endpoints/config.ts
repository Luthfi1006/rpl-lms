/**
 * services/endpoints/config.ts
 *
 * Konfigurasi sistem (MVP 1 + dipakai MVP 2 untuk kebijakan berkas):
 * - `GET /api/admin/config` — Admin; kebijakan berkas `file.allowed_extensions`, `file.max_size_mb`
 * - `PUT /api/admin/config` — Admin; ubah kebijakan (dicatat audit)
 *
 * `getUploadPolicy()` aman dipanggil peran apa pun: bila endpoint menolak
 * (403 non-admin) atau gagal, mengembalikan nilai default aman backend
 * (`.pdf .docx .xlsx .zip`, maks 10MB) — validasi final tetap di server.
 */

import { requestData } from '../http';
import type { SystemConfig, UploadPolicy } from '../../types/kelas';

/** Default aman mengikuti `CONFIG_DEFAULTS` backend (BR-007/FR-019). */
export const DEFAULT_UPLOAD_POLICY: UploadPolicy = {
  allowed_extensions: ['.pdf', '.docx', '.xlsx', '.zip'],
  max_size_mb: 10,
  max_size_bytes: 10 * 1024 * 1024,
};

export async function getSystemConfig(): Promise<SystemConfig> {
  const { data } = await requestData<SystemConfig>({ method: 'GET', url: '/admin/config' });
  return data;
}

export async function getUploadPolicy(): Promise<UploadPolicy> {
  try {
    const { data } = await requestData<SystemConfig>({ method: 'GET', url: '/admin/config' });
    const file = data?.file;
    if (file?.allowed_extensions && typeof file.max_size_mb === 'number') {
      return {
        allowed_extensions: file.allowed_extensions,
        max_size_mb: file.max_size_mb,
        max_size_bytes: file.max_size_bytes ?? Math.round(file.max_size_mb * 1024 * 1024),
      };
    }
    return { ...DEFAULT_UPLOAD_POLICY };
  } catch {
    // Non-admin (403) atau kegagalan → default aman; server tetap memvalidasi.
    return { ...DEFAULT_UPLOAD_POLICY };
  }
}

export async function updateSystemConfig(payload: {
  file?: { allowed_extensions?: string[]; max_size_mb?: number };
  attendance?: { threshold_percentage?: number };
}): Promise<SystemConfig> {
  const { data } = await requestData<SystemConfig>({ method: 'PUT', url: '/admin/config', data: payload });
  return data;
}
