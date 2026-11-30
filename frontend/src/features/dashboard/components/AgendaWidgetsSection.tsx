/**
 * features/dashboard/components/AgendaWidgetsSection.tsx
 *
 * Seksi widget agenda dasbor — Fase 2 MVP 4 (Bab 3.3 rencana): gabungan
 * widget timeline (`timeline_preview`), tugas terdekat, dan presensi untuk
 * dasbor mahasiswa & dosen. Seluruh angka dari API; tanpa data statis.
 */
import DashboardAssignmentsWidget from './DashboardAssignmentsWidget';
import DashboardAttendanceWidget from './DashboardAttendanceWidget';
import DashboardTimelineWidget from './DashboardTimelineWidget';
import type { TimelinePreviewItem } from '../../../types/dashboard';

export interface AgendaWidgetsSectionProps {
  isLoading?: boolean;
  /** `timeline_preview` dari `GET /dashboard` (maks 5 item dari backend). */
  preview: TimelinePreviewItem[];
  /** Kelas utama (pertama) untuk widget presensi; `null` → fallback `—`. */
  primaryClass: { id: string; name: string } | null;
  role: 'mahasiswa' | 'dosen';
}

export default function AgendaWidgetsSection({
  isLoading = false,
  preview,
  primaryClass,
  role,
}: AgendaWidgetsSectionProps) {
  return (
    <section aria-label="Agenda & aktivitas" className="flex flex-col gap-space-md">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-space-md">
        <DashboardTimelineWidget
          items={preview}
          isLoading={isLoading}
          className="lg:col-span-2"
        />
        <DashboardAttendanceWidget
          classId={primaryClass?.id ?? null}
          classNameLabel={primaryClass?.name ?? null}
          role={role}
        />
      </div>
      <DashboardAssignmentsWidget items={preview} isLoading={isLoading} />
    </section>
  );
}
