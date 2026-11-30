/**
 * tests/unit/monitoringMeta.test.ts
 *
 * Unit test helper murni Monitoring Aktivitas Admin MVP 5 Fase 5 (Bab 7
 * matriks: format persentase, validasi filter). Fokus:
 * - `formatRate`: `null`/non-finite → `—` (belum ada aktivitas penyebut,
 *   bukan 0); angka diformat locale id-ID dengan sufiks `%`.
 * - `normalizeAcademicYearInput`: string kosong → `undefined` (tanpa filter).
 * - `validateMonitoringFilters`: tahun akademik wajib format `YYYY/YYYY`
 *   (sama dengan DTO backend `monitoring.dto.js`).
 */
import { describe, expect, it } from 'vitest';
import {
  formatRate,
  normalizeAcademicYearInput,
  validateMonitoringFilters,
} from '@/features/admin/monitoring/monitoringMeta';

describe('formatRate', () => {
  it('menampilkan — untuk null/undefined/non-finite (bukan 0)', () => {
    expect(formatRate(null)).toBe('—');
    expect(formatRate(undefined)).toBe('—');
    expect(formatRate(Number.NaN)).toBe('—');
  });

  it('menampilkan persen dengan locale id-ID maksimal 2 desimal', () => {
    expect(formatRate(0)).toBe('0%');
    expect(formatRate(62.5)).toBe('62,5%');
    expect(formatRate(78.336)).toBe('78,34%');
  });
});

describe('normalizeAcademicYearInput', () => {
  it('string kosong/whitespace → undefined (tanpa filter)', () => {
    expect(normalizeAcademicYearInput('')).toBeUndefined();
    expect(normalizeAcademicYearInput('   ')).toBeUndefined();
  });

  it('melakukan trim pada nilai terisi', () => {
    expect(normalizeAcademicYearInput(' 2026/2027 ')).toBe('2026/2027');
  });
});

describe('validateMonitoringFilters', () => {
  it('menerima tahun akademik format YYYY/YYYY atau kosong', () => {
    expect(validateMonitoringFilters({})).toEqual({});
    expect(validateMonitoringFilters({ academic_year: '2026/2027' })).toEqual({});
  });

  it('menolak format di luar YYYY/YYYY dengan pesan yang menjelaskan', () => {
    const errors = validateMonitoringFilters({ academic_year: '2026' });
    expect(errors.academic_year).toMatch(/yyyy\/yyyy/i);
  });
});
