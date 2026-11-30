/**
 * AttendanceStatusBadge — badge status kehadiran.
 *
 * Wajib ikon + label teks (tidak bergantung warna saja; WCAG 2.1 AA).
 * Warna mengikuti IMPLEMENTATION_PLAN_MVP2_FRONTEND Bab 3.4:
 * HADIR=hijau, SAKIT=kuning, IZIN=biru, ALPA=merah; BELUM=netral.
 */

import { cn } from '../../../utils/cn';
import type { PresenceStatus } from '../../../types/kelas';

const STYLES: Record<PresenceStatus, { label: string; icon: string; cls: string }> = {
  HADIR: { label: 'HADIR', icon: 'check_circle', cls: 'bg-success-soft text-success-ink border-success-border' },
  SAKIT: { label: 'SAKIT', icon: 'thermometer', cls: 'bg-warning-soft text-warning-ink border-warning-border' },
  IZIN: { label: 'IZIN', icon: 'description', cls: 'bg-info-soft text-info-ink border-info-border' },
  ALPA: { label: 'ALPA', icon: 'cancel', cls: 'bg-danger-soft text-danger-ink border-danger-border' },
};

const EMPTY = { label: 'BELUM DIISI', icon: 'remove_circle', cls: 'bg-surface-container-high text-on-surface-variant border-outline-variant' };

export function AttendanceStatusBadge({ status, className }: { status: PresenceStatus | null | undefined; className?: string }) {
  const style = status ? STYLES[status] : EMPTY;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-label-sm text-label-sm font-semibold whitespace-nowrap',
        style.cls,
        className
      )}
    >
      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
        {style.icon}
      </span>
      {style.label}
    </span>
  );
}

/** Badge status sesi presensi (OPEN/CLOSED/NOT_OPENED). */
export function SessionStatusPill({ status }: { status: 'OPEN' | 'CLOSED' | 'NOT_OPENED' }) {
  if (status === 'OPEN') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-success-soft px-2.5 py-0.5 font-label-sm text-label-sm font-semibold text-success-ink">
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full rounded-full bg-success-ink opacity-60 animate-ping" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-success-ink" />
        </span>
        Sesi Presensi Aktif
      </span>
    );
  }
  if (status === 'CLOSED') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-high px-2.5 py-0.5 font-label-sm text-label-sm font-semibold text-on-surface-variant">
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">lock</span>
        Sesi Ditutup
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container px-2.5 py-0.5 font-label-sm text-label-sm font-semibold text-on-surface-variant">
      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">lock</span>
      Sesi Belum Dibuka
    </span>
  );
}
