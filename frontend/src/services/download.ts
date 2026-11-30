/**
 * services/download.ts
 *
 * Helper unduhan berkas terautentikasi (IMPLEMENTATION_PLAN_MVP2_FRONTEND Bab 3.3).
 *
 * `downloadFile(path, fallbackName)` mengambil blob dengan `responseType: 'blob'`
 * (TIDAK lewat interceptor JSON), mengekstrak nama berkas dari `Content-Disposition`,
 * lalu memicu unduhan browser. Bila nama berkas tidak terbaca, `fallbackName`
 * dipakai (tautan fallback tetap tersedia di pemanggil).
 */

import { downloadFile as httpDownloadFile } from './http';
import type { AxiosRequestConfig } from 'axios';

export type { PaginationMeta } from '../types/api';

export async function downloadFile(
  path: string,
  fallbackName = 'unduhan',
  config: AxiosRequestConfig = {}
): Promise<{ filename: string }> {
  const { blob, filename } = await httpDownloadFile(path, config);
  const resolvedName = filename && filename !== 'unduhan' ? filename : fallbackName;
  triggerBrowserDownload(blob, resolvedName);
  return { filename: resolvedName };
}

/** Unduh versi mentah (tanpa memicu anchor) — berguna untuk test/tautan fallback. */
export async function fetchFileBlob(
  path: string,
  fallbackName = 'unduhan',
  config: AxiosRequestConfig = {}
): Promise<{ blob: Blob; filename: string }> {
  const { blob, filename } = await httpDownloadFile(path, config);
  return { blob, filename: filename && filename !== 'unduhan' ? filename : fallbackName };
}

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  if (typeof document === 'undefined') return;
  // jsdom / lingkungan non-browser tidak selalu mengimplementasi object URL.
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Lepaskan setelah tick agar unduhan sempat dimulai.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
