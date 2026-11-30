/**
 * features/dashboard/components/DashboardAttendanceWidget.tsx
 *
 * Widget presensi dasbor — Fase 2 MVP 4 (Bab 3.3 rencana), menggantikan
 * `components/AttendanceWidget.jsx` ber-fixture: ringkasan kehadiran dari
 * `GET /classes/:classId/attendance-recap` untuk kelas utama (kelas enrolled/
 * diampu pertama). Angka yang tidak tersedia dari backend ditampilkan `—`
 * dengan tooltip "Belum tersedia" — tidak ada angka hardcoded.
 */
import { Link } from 'react-router-dom';

import { useQuery } from '@tanstack/react-query';

import { cn } from '../../../utils/cn';
import { Skeleton } from '../../../components/ui';
import { formatNumber } from '../../../lib/format';
import { getAttendanceRecap } from '../../../services/endpoints/attendance';

export interface DashboardAttendanceWidgetProps {
  /** Kelas utama (pertama) — sumber rekap kehadiran. */
  classId?: string | null;
  classNameLabel?: string | null;
  /** Penentu tautan rekap: mahasiswa → presensi pribadi; dosen → rekap kelas. */
  role: 'mahasiswa' | 'dosen';
  className?: string;
}

export default function DashboardAttendanceWidget({
  classId,
  classNameLabel,
  role,
  className,
}: DashboardAttendanceWidgetProps) {
  const recapQuery = useQuery({
    queryKey: ['attendance-recap', classId],
    queryFn: () => getAttendanceRecap(classId as string),
    enabled: Boolean(classId),
    staleTime: 60_000,
    retry: 1,
  });

  // Persentase kehadiran: mahasiswa → barisnya sendiri (backend hanya
  // mengirim baris sendiri); dosen → rata-rata kelas. Tanpa data → `—`.
  const recap = recapQuery.data?.recap ?? [];
  const percentage =
    recap.length > 0
      ? recap.reduce((sum, row) => sum + (row.percentage ?? 0), 0) / recap.length
      : null;
  const percentageLabel =
    percentage != null ? `${formatNumber(percentage, { maximumFractionDigits: 1 })}%` : '—';
  const unavailable = percentage == null;

  const recapPath =
    role === 'dosen' ? `/classes/${classId}/attendance` : `/classes/${classId}/my-attendance`;

  return (
    <section
      aria-labelledby="dash-attendance-heading"
      className={cn(
        'rounded-xl bg-surface-container border border-outline-variant/30 p-space-md shadow-[0px_1px_3px_rgba(15,23,42,0.08)] flex flex-col gap-space-sm',
        className
      )}
    >
      <div className="flex items-center gap-2">
        <span
          className="w-10 h-10 rounded-lg bg-tertiary-container/40 text-tertiary flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <span className="material-symbols-outlined text-[22px]">how_to_reg</span>
        </span>
        <h2 id="dash-attendance-heading" className="font-title-md text-title-md text-on-surface font-bold">
          Presensi
        </h2>
      </div>

      {recapQuery.isLoading ? (
        <div className="flex flex-col gap-2" role="status" aria-label="Memuat presensi">
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-3 w-3/4" />
        </div>
      ) : (
        <div className="rounded-lg bg-surface-container-low p-space-md flex flex-col gap-1">
          <span className="font-caption text-caption text-outline uppercase tracking-wider font-semibold">
            Tingkat Kehadiran{classNameLabel ? ` — ${classNameLabel}` : ''}
          </span>
          <span
            title={unavailable ? 'Belum tersedia' : undefined}
            className={cn(
              'font-display-hero text-headline-lg font-bold tracking-tight',
              unavailable ? 'text-on-surface-variant' : 'text-on-surface'
            )}
          >
            {percentageLabel}
          </span>
          {unavailable && (
            <span className="font-caption text-caption text-on-surface-variant">
              Belum ada sesi presensi yang dapat direkap.
            </span>
          )}
        </div>
      )}

      {classId && (
        <Link
          to={recapPath}
          className="font-label-sm text-label-sm text-secondary hover:underline inline-flex items-center gap-1"
        >
          {role === 'dosen' ? 'Buka Rekap Kehadiran' : 'Riwayat Presensi Saya'}
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      )}
    </section>
  );
}
