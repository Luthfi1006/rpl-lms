/**
 * tests/unit/gradeMeta.test.ts
 *
 * Unit test helper murni Rekap Nilai MVP 5 Fase 4 (Bab 7 matriks: format
 * persentase/ambang, label status). Fokus:
 * - `formatScore`: `null`/non-finite → `—` (data belum tersedia, bukan 0);
 *   angka diformat locale id-ID maksimal 2 desimal.
 * - `describeGradeRecapEligibilityBadge`: null → "Belum ada ujian";
 *   eligible → "Lolos"; else → "Terkunci" dengan tooltip persentase vs ambang.
 * - `summarizeGradeRecap`: hitung lengkap vs menunggu komponen.
 */
import { describe, expect, it } from 'vitest';
import {
  describeGradeRecapEligibilityBadge,
  formatScore,
  summarizeGradeRecap,
} from '@/features/nilai/gradeMeta';
import type { GradeRecapItem } from '@/types/nilai';

function eligibility(overrides: Partial<Parameters<typeof describeGradeRecapEligibilityBadge>[0]> = {}) {
  return {
    exam_id: 'exam-uts-1',
    eligible: true,
    attendance_percentage: 70,
    threshold_percentage: 70,
    attended: 7,
    total_sessions: 10,
    sessions_needed: 0,
    shortfall_percentage: 0,
    reason: null,
    ...overrides,
  };
}

describe('formatScore', () => {
  it('menampilkan — untuk null/undefined/non-finite (bukan 0)', () => {
    expect(formatScore(null)).toBe('—');
    expect(formatScore(undefined)).toBe('—');
    expect(formatScore(Number.NaN)).toBe('—');
  });

  it('memformat angka locale id-ID maksimal 2 desimal', () => {
    expect(formatScore(0)).toBe('0');
    expect(formatScore(85.2)).toBe('85,2');
    expect(formatScore(57.142857)).toBe('57,14');
  });
});

describe('describeGradeRecapEligibilityBadge', () => {
  it('null berarti ujian belum dibuat — bukan gagal', () => {
    const badge = describeGradeRecapEligibilityBadge(null);
    expect(badge.label).toBe('Belum ada ujian');
    expect(badge.variant).toBe('neutral');
  });

  it('eligible pada batas inklusif 70% ≥ ambang 70% → Lolos', () => {
    const badge = describeGradeRecapEligibilityBadge(eligibility());
    expect(badge.label).toBe('Lolos');
    expect(badge.variant).toBe('success');
    expect(badge.title).toContain('70%');
  });

  it('di bawah ambang → Terkunci dengan alasan backend pada tooltip', () => {
    const badge = describeGradeRecapEligibilityBadge(
      eligibility({
        eligible: false,
        attendance_percentage: 57.14,
        shortfall_percentage: 12.86,
        reason: 'Persentase kehadiran di bawah ambang batas',
      })
    );
    expect(badge.label).toBe('Terkunci');
    expect(badge.variant).toBe('danger');
    expect(badge.title).toContain('57,14%');
    expect(badge.title).toContain('ambang 70%');
    expect(badge.title).toContain('Persentase kehadiran di bawah ambang batas');
  });
});

describe('summarizeGradeRecap', () => {
  it('menghitung baris lengkap vs menunggu komponen', () => {
    const items = [
      { is_complete: true },
      { is_complete: false },
      { is_complete: false },
    ] as unknown as GradeRecapItem[];
    expect(summarizeGradeRecap(items)).toEqual({ total: 3, complete: 1, incomplete: 2 });
  });
});
