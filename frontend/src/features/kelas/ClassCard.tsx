/**
 * features/kelas/ClassCard.tsx
 *
 * Kartu kelas pada daftar kelas (Fase 1). Seluruh isi dibaca dari API
 * (`ClassListItem`); klik kartu mengarahkan ke ruang kelas `/classes/:classId`.
 */
import { useNavigate } from 'react-router-dom';
import type { KeyboardEvent } from 'react';

import type { ClassListItem } from '../../types/kelas';

const SEMESTER_LABELS: Record<string, string> = {
  ganjil: 'Ganjil',
  genap: 'Genap',
};

export function semesterLabel(semester: string | null | undefined): string {
  if (!semester) return '—';
  return SEMESTER_LABELS[semester.toLowerCase()] ?? semester;
}

interface ClassCardProps {
  kelas: ClassListItem;
}

export default function ClassCard({ kelas }: ClassCardProps) {
  const navigate = useNavigate();

  const openClass = () => navigate(`/classes/${kelas.id}`);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openClass();
    }
  };

  const lecturerName = kelas.lecturer?.formatted_name ?? kelas.lecturer?.full_name ?? null;
  const isFull = kelas.capacity > 0 && kelas.enrolled_count >= kelas.capacity;

  return (
    <div
      role="link"
      tabIndex={0}
      aria-label={`Buka ruang kelas ${kelas.course?.code ?? ''} ${kelas.course?.name ?? kelas.name}`}
      onClick={openClass}
      onKeyDown={handleKeyDown}
      className="group flex flex-col gap-space-sm rounded-2xl border border-outline-variant/40 bg-surface-container p-space-md cursor-pointer transition-shadow hover:shadow-[0px_2px_6px_rgba(15,23,42,0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {/* Kode MK + badge kapasitas */}
      <div className="flex items-start justify-between gap-space-sm">
        <span className="inline-flex items-center rounded-md bg-primary-container/40 px-2 py-0.5 font-label-sm text-label-sm font-bold text-primary font-mono">
          {kelas.course?.code ?? '—'}
        </span>
        <span
          className={`inline-flex items-center gap-1 font-caption text-caption font-semibold ${
            isFull ? 'text-error' : 'text-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">group</span>
          {kelas.enrolled_count}/{kelas.capacity}
        </span>
      </div>

      {/* Nama mata kuliah + nama kelas */}
      <div className="flex flex-col gap-0.5 min-w-0">
        <h3 className="font-title-md text-title-md text-on-surface font-bold leading-snug line-clamp-2">
          {kelas.course?.name ?? kelas.name}
        </h3>
        <p className="font-body-sm text-body-sm text-on-surface-variant truncate">
          {kelas.name} • {kelas.course?.credits ?? 0} SKS
        </p>
      </div>

      {/* Dosen pengampu */}
      <p className="flex items-center gap-1.5 font-body-sm text-body-sm text-on-surface-variant min-w-0">
        <span className="material-symbols-outlined text-[18px] text-secondary shrink-0" aria-hidden="true">
          co_present
        </span>
        <span className="truncate">{lecturerName ?? 'Dosen Pengampu: —'}</span>
      </p>

      {/* Tahun/semester + jumlah pertemuan + CTA */}
      <div className="flex items-center justify-between gap-space-sm border-t border-outline-variant/30 pt-space-sm mt-auto">
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-caption text-caption text-on-surface-variant">
            {kelas.academic_year ?? '—'} • Semester {semesterLabel(kelas.semester)}
          </span>
          <span className="font-caption text-caption text-on-surface-variant">
            {kelas.total_meetings ?? 16} pertemuan
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-xl bg-primary text-on-primary px-3 py-1.5 font-label-sm text-label-sm font-semibold transition-colors group-hover:bg-primary-hover">
          Buka
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
        </span>
      </div>
    </div>
  );
}
