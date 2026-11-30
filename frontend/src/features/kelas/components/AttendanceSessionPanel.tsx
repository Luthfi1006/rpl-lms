/**
 * AttendanceSessionPanel — kontrol sesi presensi (Dosen/Admin; MVP 2 Fase 4, Layar 3 desain).
 *
 * State machine strict: NOT_OPENED -> OPEN -> CLOSED (+ Buka Ulang).
 * - NOT_OPENED: input toleransi 1–180 (default 15 / sesi sebelumnya) + "Buka Sesi Presensi".
 * - OPEN: badge hijau + live counter + "Tutup Sesi Presensi" (konfirmasi ALPA otomatis).
 * - CLOSED: ringkasan + "Buka Ulang Sesi" (peringatan ALPA otomatis dibersihkan) + "Koreksi Kehadiran".
 */

import { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import type { AttendanceSession, AttendanceSummary } from '../../../types/kelas';
import { SessionStatusPill } from './AttendanceStatusBadge';
import { formatDateTime } from '../../../lib/format';

export interface AttendanceSessionPanelProps {
  meetingNumber: number;
  session: AttendanceSession | null;
  canManage: boolean;
  summary?: AttendanceSummary | null;
  busy?: boolean;
  onOpen: (toleranceMinutes: number) => void | Promise<void>;
  onClose: () => void | Promise<void>;
  onShowRecords?: () => void;
}

export function AttendanceSessionPanel({
  meetingNumber,
  session,
  canManage,
  summary,
  busy = false,
  onOpen,
  onClose,
  onShowRecords,
}: AttendanceSessionPanelProps) {
  const [tolerance, setTolerance] = useState(session?.tolerance_minutes ?? 15);
  const [confirmClose, setConfirmClose] = useState(false);
  const [confirmReopen, setConfirmReopen] = useState(false);

  const status = session?.status === 'OPEN' ? 'OPEN' : session ? 'CLOSED' : 'NOT_OPENED';

  if (!canManage) return null;

  return (
    <section aria-label={`Kontrol Presensi Pertemuan ${meetingNumber}`} className="rounded-2xl border border-outline-variant/30 bg-surface p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-title-md text-sm font-semibold text-on-surface">Kontrol Presensi — Pertemuan {meetingNumber}</h3>
        <SessionStatusPill status={status} />
      </div>

      {status === 'OPEN' && session && (
        <p className="text-xs text-on-surface-variant" aria-live="polite">
          Dibuka {formatDateTime(session.opened_at ?? '')} • Toleransi {session.tolerance_minutes} menit
          {summary ? ` • ${summary.recorded_count} / ${summary.total_students} mahasiswa sudah mengisi` : ''}
        </p>
      )}

      {status === 'NOT_OPENED' && (
        <>
          <div className="flex items-center gap-2">
            <label htmlFor={`tolerance-${meetingNumber}`} className="text-xs font-medium text-on-surface-variant">Batas toleransi (menit)</label>
            <input
              id={`tolerance-${meetingNumber}`}
              type="number"
              min={1}
              max={180}
              value={tolerance}
              disabled={busy}
              onChange={(e) => {
                const next = Number(e.target.value);
                setTolerance(Number.isFinite(next) ? Math.min(180, Math.max(1, next)) : 15);
              }}
              className="w-24 h-9 rounded-lg border border-outline-variant bg-surface px-2 text-sm text-on-surface focus-visible:outline-2 focus-visible:outline-primary"
            />
          </div>
          <Button
            fullWidth
            loading={busy}
            onClick={() => void onOpen(tolerance)}
            icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">lock_open</span>}
          >
            Buka Sesi Presensi
          </Button>
        </>
      )}

      {status === 'OPEN' && (
        <>
          <Button
            fullWidth
            variant="danger"
            loading={busy}
            onClick={() => setConfirmClose(true)}
            icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">lock</span>}
          >
            Tutup Sesi Presensi
          </Button>
          {onShowRecords && (
            <Button variant="outlined" size="sm" onClick={onShowRecords}>Lihat Daftar Kehadiran</Button>
          )}
        </>
      )}

      {status === 'CLOSED' && (
        <>
          {summary && (
            <p className="text-xs text-on-surface-variant">
              {summary.hadir} Hadir • {summary.sakit} Sakit • {summary.izin} Izin • {summary.alpa} Alpa
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="outlined" size="sm" loading={busy} onClick={() => setConfirmReopen(true)}>Buka Ulang Sesi</Button>
            {onShowRecords && <Button variant="outlined" size="sm" onClick={onShowRecords}>Koreksi Kehadiran</Button>}
          </div>
          {session?.closed_at && <p className="text-xs text-on-surface-variant">Ditutup {formatDateTime(session.closed_at)}</p>}
        </>
      )}

      <ConfirmDialog
        open={confirmClose}
        title="Tutup Sesi Presensi?"
        description="Mahasiswa yang belum check-in akan dicatat ALPA otomatis. Anda tetap dapat mengoreksi status setelah sesi ditutup."
        confirmLabel="Ya, Tutup Sesi"
        confirmVariant="danger"
        loading={busy}
        onConfirm={() => { setConfirmClose(false); void onClose(); }}
        onCancel={() => setConfirmClose(false)}
      />

      <ConfirmDialog
        open={confirmReopen}
        title="Buka Ulang Sesi Presensi?"
        description="Sesi yang sudah CLOSED dapat dibuka ulang. Penanda ALPA otomatis akan dibersihkan agar mahasiswa dapat check-in lagi; koreksi dosen tidak dihapus."
        confirmLabel="Buka Ulang"
        confirmVariant="filled"
        loading={busy}
        onConfirm={() => { setConfirmReopen(false); void onOpen(session?.tolerance_minutes ?? tolerance); }}
        onCancel={() => setConfirmReopen(false)}
      />
    </section>
  );
}
