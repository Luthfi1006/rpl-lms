/**
 * GradeRecapTable — tabel rekap nilai & kelayakan (MVP 5 Fase 4).
 *
 * Kolom: Mahasiswa (nama + NIM), komponen Tugas/Kuis/Presensi/UTS/UAS,
 * Nilai Akhir, dan status kelayakan UTS/UAS. Nilai `null` ditampilkan `—`
 * (data belum tersedia, bukan 0); nilai akhir SELALU dari backend — frontend
 * tidak menghitung (Bab 3.3 IMPLEMENTATION_PLAN_MVP5_FRONTEND).
 *
 * Badge kelayakan memakai data `eligibility` backend; `null` berarti ujian
 * belum dibuat/belum terbit. Detail persentase vs ambang dirender sebagai
 * teks sr-only (bukan hanya tooltip `title`) agar teraksesibel keyboard &
 * pembaca layar (Fase 6).
 *
 * Responsif (Fase 6): `useCompactView` memilih satu render — tabel pada
 * ≥ 768px, kartu `dl` di bawahnya (pola JejakAudit). Hasil pencarian yang
 * kosong menampilkan pesan, bukan `<tbody>` tanpa baris.
 */

import { Badge } from '../../../components/ui';
import { useCompactView } from '../../../hooks/useMediaQuery';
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
  const isCompact = useCompactView();

  if (items.length === 0) {
    return (
      <p
        role="status"
        className="rounded-xl border border-outline-variant/30 bg-surface-container-low px-4 py-6 text-center font-body-md text-body-md text-on-surface-variant"
      >
        Tidak ada mahasiswa yang cocok dengan pencarian.
      </p>
    );
  }

  if (isCompact) {
    return (
      <ul aria-label="Rekap nilai per mahasiswa" className="flex flex-col gap-3">
        {items.map((item) => (
          <li
            key={item.student_id}
            className="rounded-xl border border-outline-variant/40 bg-surface-container p-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-label-lg text-label-lg text-on-surface font-medium truncate">
                {item.full_name || '—'}
              </p>
              <p className="font-body-sm text-body-sm font-mono text-on-surface-variant">
                {item.nim}
              </p>
            </div>
            <dl className="mt-2 grid grid-cols-3 gap-2 font-body-sm text-body-sm">
              {COMPONENT_KEYS.map((key) => (
                <div key={key}>
                  <dt className="text-on-surface-variant">{GRADE_COMPONENT_LABELS[key]}</dt>
                  <dd className="text-on-surface font-mono tabular-nums">
                    {formatScore(item.components[key])}
                  </dd>
                </div>
              ))}
              <div>
                <dt className="text-on-surface-variant">Nilai Akhir</dt>
                <dd className="text-on-surface font-mono font-bold tabular-nums">
                  {formatScore(item.final_score)}
                </dd>
              </div>
            </dl>
            <div className="mt-2 flex flex-wrap gap-2">
              <EligibilityBadge eligibility={item.eligibility.uts} label="Kelayakan UTS" />
              <EligibilityBadge eligibility={item.eligibility.uas} label="Kelayakan UAS" />
            </div>
          </li>
        ))}
      </ul>
    );
  }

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
                <EligibilityBadge eligibility={item.eligibility.uts} label="Kelayakan UTS" />
              </td>
              <td className="px-3 py-2 text-center">
                <EligibilityBadge eligibility={item.eligibility.uas} label="Kelayakan UAS" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Badge kelayakan dengan detail teraksesibel: teks sr-only memuat
 * persentase vs ambang (sebelumnya hanya `title` yang tidak dibacakan
 * pembaca layar dan tak terjangkau keyboard).
 */
function EligibilityBadge({
  eligibility,
  label,
}: {
  eligibility: GradeRecapItem['eligibility']['uts'];
  label: string;
}) {
  const badge = describeGradeRecapEligibilityBadge(eligibility);
  return (
    <span title={badge.title} className="inline-flex items-center gap-1.5">
      <Badge variant={badge.variant}>{badge.label}</Badge>
      <span className="sr-only">
        {label}: {badge.title}
      </span>
    </span>
  );
}
