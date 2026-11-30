/**
 * formatFileSize — ukuran berkas materi (byte → label rapi, locale id-ID).
 * Konsisten dengan backend `formatMegabytes`.
 */
export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null || Number.isNaN(bytes) || bytes < 0) return '—';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, exponent);
  const rounded = exponent === 0 ? value : Math.round(value * 100) / 100;
  return `${rounded.toLocaleString('id-ID')} ${units[exponent]}`;
}

/** Ekstensi berkas lowercase tanpa titik. */
export function fileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}
