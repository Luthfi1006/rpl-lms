/**
 * GradeComponentBreakdown — rincian komponen nilai satu mahasiswa (MVP 5
 * Fase 4). Dipakai pada tampilan mahasiswa (kartu nilai sendiri) dan
 * menampilkan bobot dari backend agar bobot tidak ditebak frontend.
 *
 * Nilai `null` ditampilkan `—` (belum tersedia, bukan 0).
 */

import {
  formatScore,
  GRADE_COMPONENT_LABELS,
} from '../gradeMeta';
import type { GradeRecapComponents, GradeRecapWeights } from '../../../types/nilai';

export interface GradeComponentBreakdownProps {
  components: GradeRecapComponents;
  weights: GradeRecapWeights;
  finalScore: number | null;
  isComplete: boolean;
}

const COMPONENT_KEYS = ['assignment', 'quiz', 'attendance', 'uts', 'uas'] as const;

export default function GradeComponentBreakdown({
  components,
  weights,
  finalScore,
  isComplete,
}: GradeComponentBreakdownProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {COMPONENT_KEYS.map((key) => (
          <div key={key} className="rounded-xl border border-outline-variant/30 bg-surface p-3">
            <p className="text-xs text-on-surface-variant">
              {GRADE_COMPONENT_LABELS[key]}
              <span className="ml-1 font-mono">({formatScore(weights[key])}%)</span>
            </p>
            <p className="font-mono text-lg font-bold text-on-surface mt-0.5">
              {formatScore(components[key])}
            </p>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-on-surface-variant">Nilai Akhir</p>
          <p className="font-mono text-xl font-bold text-on-surface">{formatScore(finalScore)}</p>
        </div>
        <span
          aria-live="polite"
          className={`text-xs font-medium ${isComplete ? 'text-success-ink' : 'text-on-surface-variant'}`}
        >
          {isComplete
            ? 'Seluruh komponen tersedia'
            : 'Menunggu seluruh komponen tersedia (komponen — belum tersedia)'}
        </span>
      </div>
    </div>
  );
}
