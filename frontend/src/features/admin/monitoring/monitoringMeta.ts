/**
 * features/admin/monitoring/monitoringMeta.ts
 *
 * Helper murni modul Monitoring Aktivitas Admin (Fase 5 MVP 5):
 * - Format rasio persen: `null` → `—` (belum ada aktivitas penyebut, BUKAN 0)
 *   sesuai aturan "jangan menampilkan metrik yang tidak dikirim backend".
 * - Validasi klien filter tahun akademik (format `YYYY/YYYY`, sama dengan
 *   DTO backend `monitoring.dto.js`).
 *
 * Semua fungsi murni (tanpa efek samping) agar mudah diuji unit (Bab 7).
 */
import { formatNumber } from '../../../lib/format';

/** Format rasio 0–100%; `null` berarti belum ada aktivitas penyebut → `—`. */
export function formatRate(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${formatNumber(value, { maximumFractionDigits: 2 })}%`;
}

/** Pola tahun akademik yang diterima backend (`monitoring.dto.js`). */
export const ACADEMIC_YEAR_PATTERN = /^\d{4}\/\d{4}$/;

/**
 * Normalisasi input tahun akademik filter: string kosong → `undefined`
 * (tanpa filter); selain itu trim. Validasi pola dilakukan pemanggil.
 */
export function normalizeAcademicYearInput(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export interface MonitoringFilterError {
  academic_year?: string;
}

/**
 * Validasi filter monitoring sebelum dikirim; backend menolak payload tidak
 * valid dengan 400, klien memvalidasi lebih dulu agar tidak boros request.
 */
export function validateMonitoringFilters(input: {
  academic_year?: string;
}): MonitoringFilterError {
  const errors: MonitoringFilterError = {};
  if (input.academic_year && !ACADEMIC_YEAR_PATTERN.test(input.academic_year)) {
    errors.academic_year = 'Format tahun akademik harus YYYY/YYYY (mis. 2026/2027)';
  }
  return errors;
}
