/**
 * materialValidation — validasi klien berkas materi (UX; validasi final tetap backend).
 *
 * Aturan mengikuti kebijakan `GET /api/admin/config` (`file.allowed_extensions`,
 * `file.max_size_mb`); default aman `.pdf .docx .xlsx .zip` maks 10MB (BR-007).
 */

import type { UploadPolicy } from '../../../types/kelas';
import { DEFAULT_UPLOAD_POLICY } from '../../../services/endpoints/config';
import { fileExtension } from './formatFileSize';

export const INVALID_FORMAT_MESSAGE =
  'Format berkas tidak didukung. Harap unggah file berformat .pdf, .docx, .xlsx, atau .zip';
export const OVERSIZE_MESSAGE = 'Ukuran berkas melebihi batas maksimal yang diizinkan';

export interface MaterialFileValidation {
  ok: boolean;
  error?: string;
}

export function validateMaterialFile(file: File, policy: UploadPolicy = DEFAULT_UPLOAD_POLICY): MaterialFileValidation {
  const ext = `.${fileExtension(file.name)}`;
  const allowed = (policy.allowed_extensions ?? DEFAULT_UPLOAD_POLICY.allowed_extensions).map((e) =>
    e.toLowerCase().startsWith('.') ? e.toLowerCase() : `.${e.toLowerCase()}`
  );

  if (!allowed.includes(ext)) {
    return { ok: false, error: `${INVALID_FORMAT_MESSAGE}` };
  }

  const maxBytes = policy.max_size_bytes ?? Math.round((policy.max_size_mb ?? DEFAULT_UPLOAD_POLICY.max_size_mb) * 1024 * 1024);
  if (file.size > maxBytes) {
    const maxMb = policy.max_size_mb ?? DEFAULT_UPLOAD_POLICY.max_size_mb;
    return { ok: false, error: `${OVERSIZE_MESSAGE} (maks. ${maxMb}MB)` };
  }

  return { ok: true };
}
