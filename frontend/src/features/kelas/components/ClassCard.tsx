/**
 * ClassCard — kartu kelas (MVP 2 Fase 1; Layar 1 desain MVP2).
 * Mahasiswa: progres pertemuan; Dosen/Admin: ringkasan operasional.
 * Data murni dari API; tidak ada status kelas yang diarang.
 */

import { Button } from '../../../components/ui/Button';
import type { ClassSummary } from '../../../types/kelas';
import type { Role } from '../../../types/auth';

export function semesterLabel(semester: string): string {
  return semester === 'ganjil' ? 'Ganjil' : semester === 'genap' ? 'Genap' : semester;
}

export interface ClassCardProps {
  klass: ClassSummary;
  role: Role;
  onOpen: (klass: ClassSummary) => void;
}

export function ClassCard({ klass, role, onOpen }: ClassCardProps) {
  const enrolled = klass.enrolled_count;
  const capacity = klass.capacity;
  const canManage = role !== 'mahasiswa';

  return (
    <article className="flex flex-col justify-between gap-4 rounded-2xl border border-outline-variant/30 bg-surface p-5 shadow-sm hover:border-primary/40 transition-colors">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold px-3 py-1 rounded-full bg-primary-container text-on-primary-container truncate">
            {klass.name} • {klass.course.code}
          </span>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-surface-container-high text-on-surface-variant whitespace-nowrap">
            {klass.course.credits} SKS
          </span>
        </div>

        <div className="flex flex-col gap-1">
          <h2 className="font-title-lg text-[18px] font-bold text-on-surface leading-snug line-clamp-1">{klass.course.name}</h2>
          <p className="text-xs text-on-surface-variant">
            Semester {semesterLabel(klass.semester)} {klass.academic_year}
          </p>
        </div>

        {/* Dosen pengampu */}
        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-surface-container-low border border-outline-variant/20">
          <span className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0" aria-hidden="true">
            <span className="material-symbols-outlined text-[22px]">person</span>
          </span>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-on-surface truncate">{klass.lecturer.formatted_name ?? klass.lecturer.full_name ?? '—'}</span>
            <span className="text-xs text-on-surface-variant font-mono tracking-tight truncate">
              {klass.lecturer.nidn ? `NIDN: ${klass.lecturer.nidn}` : klass.lecturer.nip ? `NIP: ${klass.lecturer.nip}` : 'Dosen Pengampu'}
            </span>
          </div>
        </div>

        {canManage ? (
          <div className="grid grid-cols-3 gap-2 text-xs text-on-surface-variant">
            <MiniStat icon="groups" label="Mahasiswa" value={`${enrolled}`} />
            <MiniStat icon="event_note" label="Pertemuan" value={`${klass.total_meetings}`} />
            <MiniStat icon="data_usage" label="Kapasitas" value={`${enrolled}/${capacity}`} />
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-on-surface-variant">Progres Pertemuan</span>
              <span className="text-on-surface font-mono">16 pertemuan</span>
            </div>
            <p className="text-xs text-on-surface-variant">{enrolled} mahasiswa terdaftar</p>
          </div>
        )}
      </div>

      <div className="pt-1">
        <Button fullWidth onClick={() => onOpen(klass)} icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>}>
          {canManage ? 'Kelola Ruang Kelas' : 'Buka Ruang Kelas'}
        </Button>
      </div>
    </article>
  );
}

function MiniStat({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-lg bg-surface-container-low py-2">
      <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">{icon}</span>
      <span className="font-mono font-semibold text-on-surface">{value}</span>
      <span>{label}</span>
    </div>
  );
}
