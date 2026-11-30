/**
 * GradeRecapTable — tabel rekap nilai & kelayakan (MVP 5 Fase 4).
 *
 * Kolom: Mahasiswa (nama + NIM), komponen Tugas/Kuis/Presensi/UTS/UAS,
 * Nilai Akhir, dan status kelayakan UTS/UAS. Nilai `null` ditampilkan `—`
 * (data belum tersedia, bukan 0); nilai akhir SELALU dari backend — frontend
 * tidak menghitung (Bab 3.3 IMPLEMENTATION_PLAN_MVP5_FRONTEND).
 *
 * Badge kelayakan memakai data `eligibility` backend; `null` berarti ujian
 * belum dibuat/belum terbit. Tooltip memuat persentase vs ambang.
 */

import { Badge } from '../../../components/ui';
import {
  describeGradeRecapEligibilityBadge,
  formatScore,
  GRADE_COMPONENT_LABELS,
} from '../gradeMeta';
import type { GradeRecapItem } from '../../../types/nilai';

export interface GradeRecapTableProps {
  items: GradeRecapItem[];
}

const COMPONENT_KEYS = ['assignment', 'quiz', 'attendance', 'uts', 'uas'] as const;

export default function GradeRecapTable({ items }: GradeRecapTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-outline-variant/30">
      <table className="w-full text-sm border-separate border-spacing-0">
        <caption className="sr-only">Rekap nilai dan kelayakan ujian per mahasiswa</caption>
        <thead>
          <tr className="bg-surface-container-low text-on-surface-variant text-xs">
            <th scope="col" className="sticky left-0 z-10 bg-surface-container-low px-3 py-2 text-left min-w-[180px]">
              Mahasiswa
            </th>
            <th scope="col" className="px-3 py-2 text-left">NIM</th>
            {COMPONENT_KEYS.map((key) => (
              <th key={key} scope="col" className="px-3 py-2 text-center whitespace-nowrap">
                {GRADE_COMPONENT_LABELS[key]}
              </th>
            ))}
            <th scope="col" className="px-3 py-2 text-center whitespace-nowrap">Nilai Akhir</th>
            <th scope="col" className="px-3 py-2 text-center">Kelayakan UTS</th>
            <th scope="col" className="px-3 py-2 text-center">Kelayakan UAS</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.student_id} className="hover:bg-surface-container-low">
              <th
                scope="row"
                className="sticky left-0 z-10 bg-surface px-3 py-2 text-left font-medium text-on-surface truncate max-w-[200px]"
              >
                {item.full_name || '—'}
              </th>
              <td className="px-3 py-2 font-mono text-xs text-on-surface-variant">{item.nim}</td>
              {COMPONENT_KEYS.map((key) => (
                <td key={key} className="px-3 py-2 text-center font-mono">
                  {formatScore(item.components[key])}
                </td>
              ))}
              <td className="px-3 py-2 text-center font-mono font-bold">
                {item.final_score === null ? (
                  <span title="Nilai akhir menunggu seluruh komponen tersedia">
                    {formatScore(null)}
                  </span>
                ) : (
                  formatScore(item.final_score)
                )}
              </td>
              <td className="px-3 py-2 text-center">
                <EligibilityBadge eligibility={item.eligibility.uts} />
              </td>
              <td className="px-3 py-2 text-center">
                <EligibilityBadge eligibility={item.eligibility.uas} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EligibilityBadge({ eligibility }: { eligibility: GradeRecapItem['eligibility']['uts'] }) {
  const badge = describeGradeRecapEligibilityBadge(eligibility);
  return (
    <span title={badge.title} className="inline-flex">
      <Badge variant={badge.variant}>{badge.label}</Badge>
    </span>
  );
}
