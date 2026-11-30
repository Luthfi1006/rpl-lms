/**
 * features/nilai/gradeMeta.ts
 *
 * Helper murni modul Rekap Nilai (Fase 4 MVP 5, Bab 3.3
 * IMPLEMENTATION_PLAN_MVP5_FRONTEND):
 * - Format skor komponen/akhir: `null` → `—` (data belum tersedia, BUKAN 0).
 * - Label/varian badge kelayakan UTS/UAS dari data backend — klien tidak
 *   menghitung eligibility sendiri.
 * - Ringkasan rekap untuk KPI (rata-rata, lengkap/belum).
 *
 * Semua fungsi murni (tanpa efek samping) agar mudah diuji unit (Bab 7).
 */
import { formatNumber } from '../../lib/format';
import type { BadgeVariant } from '../../components/ui';
import type {
  GradeRecapEligibility,
  GradeRecapItem,
  GradeRecapWeights,
} from '../../types/nilai';

/** Format skor 0–100; `null` berarti belum tersedia → `—`. */
export function formatScore(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return formatNumber(value, { maximumFractionDigits: 2 });
}

export interface GradeRecapEligibilityBadge {
  label: string;
  variant: BadgeVariant;
  /** Tooltip/`title` singkat: persentase vs ambang, atau alasan backend. */
  title: string;
}

/**
 * Badge kelayakan satu jenis ujian dari respons backend.
 * `null` = ujian belum dibuat (atau belum terbit bagi mahasiswa) — berbeda
 * dari `eligible: false`.
 */
export function describeGradeRecapEligibilityBadge(
  eligibility: GradeRecapEligibility | null
): GradeRecapEligibilityBadge {
  if (!eligibility) {
    return { label: 'Belum ada ujian', variant: 'neutral', title: 'Ujian belum dibuat atau belum terbit.' };
  }
  const attendance = formatNumber(eligibility.attendance_percentage, {
    maximumFractionDigits: 2,
  });
  const threshold = formatNumber(eligibility.threshold_percentage, {
    maximumFractionDigits: 2,
  });
  if (eligibility.eligible) {
    return {
      label: 'Lolos',
      variant: 'success',
      title: `Kehadiran ${attendance}% ≥ ambang ${threshold}%.`,
    };
  }
  const reason = eligibility.reason ?? 'Persentase kehadiran di bawah ambang batas';
  return {
    label: 'Terkunci',
    variant: 'danger',
    title: `Kehadiran ${attendance}% < ambang ${threshold}% — ${reason}.`,
  };
}

/** Label komponen nilai untuk kepala tabel & kartu rincian. */
export const GRADE_COMPONENT_LABELS: Record<keyof GradeRecapWeights, string> = {
  assignment: 'Tugas',
  quiz: 'Kuis',
  attendance: 'Presensi',
  uts: 'UTS',
  uas: 'UAS',
};

export interface GradeRecapSummary {
  total: number;
  complete: number;
  incomplete: number;
}

/** Ringkasan baris rekap: jumlah nilai akhir sudah lengkap vs belum. */
export function summarizeGradeRecap(items: GradeRecapItem[]): GradeRecapSummary {
  const total = items.length;
  const complete = items.filter((item) => item.is_complete).length;
  return { total, complete, incomplete: total - complete };
}
