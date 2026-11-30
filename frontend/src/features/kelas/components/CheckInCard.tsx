/**
 * CheckInCard — kartu presensi mahasiswa (MVP 2 Fase 4, Layar 7 desain).
 *
 * 3+1 state eksplisit:
 * - NOT_OPENED: tombol Isi Kehadiran DISABLED + ikon gembok + teks penjelas.
 * - OPEN: badge hijau "Sesi Presensi Aktif" + tombol Isi Kehadiran Sekarang; tangani 400/409.
 * - SUDAH MENGISI: status kehadiran pribadi + tombol disabled "Kehadiran Sudah Tercatat".
 * - CLOSED tanpa record: ALPA + info koreksi ke dosen (tanpa form).
 *
 * Polling ringan ditangani oleh `useAttendanceRecords` di pemanggil.
 */

import { Button } from '../../../components/ui/Button';
import type { AttendanceSession, PresenceStatus } from '../../../types/kelas';
import { SessionStatusPill, AttendanceStatusBadge } from './AttendanceStatusBadge';
import { formatDateTime } from '../../../lib/format';

export interface CheckInCardProps {
  meetingNumber: number;
  session: AttendanceSession | null;
  ownStatus: PresenceStatus | null;
  busy?: boolean;
  onCheckIn?: () => void | Promise<void>;
  /** Pesan error terakhir dari API check-in (400/409) untuk ditampilkan. */
  errorMessage?: string | null;
  ariaLiveLabel?: string;
}

export function CheckInCard({ meetingNumber, session, ownStatus, busy = false, onCheckIn, errorMessage, ariaLiveLabel }: CheckInCardProps) {
  const sessionStatus = session?.status === 'OPEN' ? 'OPEN' : session ? 'CLOSED' : 'NOT_OPENED';
  const alreadyCheckedIn = ownStatus != null;

  return (
    <section aria-label={ariaLiveLabel ?? `Presensi Pertemuan ${meetingNumber}`} className="rounded-2xl border border-outline-variant/30 bg-surface p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-title-md text-sm font-semibold text-on-surface flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">calendar_check</span>
          Presensi Pertemuan {meetingNumber}
        </h3>
        <SessionStatusPill status={sessionStatus} />
      </div>

      {sessionStatus === 'NOT_OPENED' && (
        <>
          <p className="text-xs text-on-surface-variant">
            Dosen Pengampu belum membuka sesi presensi untuk pertemuan ini. Tombol kehadiran akan aktif secara otomatis saat sesi dibuka.
          </p>
          <Button fullWidth disabled icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">lock</span>}>Isi Kehadiran</Button>
        </>
      )}

      {sessionStatus === 'OPEN' && !alreadyCheckedIn && (
        <>
          <p className="text-xs text-on-surface-variant">
            {session?.opened_at ? `Dibuka ${formatDateTime(session.opened_at)} • ` : ''}
            Toleransi {session?.tolerance_minutes ?? 15} menit • Sesi ditutup otomatis setelah batas toleransi.
          </p>
          <Button
            fullWidth
            size="lg"
            loading={busy}
            onClick={() => void onCheckIn?.()}
            icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">check</span>}
          >
            Isi Kehadiran Sekarang
          </Button>
          {errorMessage && (
            <p role="alert" className="text-xs text-danger-ink flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">error</span>
              {errorMessage}
            </p>
          )}
        </>
      )}

      {sessionStatus === 'OPEN' && alreadyCheckedIn && (
        <>
          <div className="flex items-center gap-2">
            <AttendanceStatusBadge status={ownStatus} />
          </div>
          <Button fullWidth disabled variant="outlined" icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>}>
            Kehadiran Sudah Tercatat
          </Button>
        </>
      )}

      {sessionStatus === 'CLOSED' && (
        <>
          {alreadyCheckedIn ? (
            <AttendanceStatusBadge status={ownStatus} />
          ) : (
            <>
              <p className="text-xs text-on-surface-variant">
                Sesi presensi telah ditutup. Anda tercatat{' '}
                <AttendanceStatusBadge status="ALPA" className="mx-1" /> jika belum check-in. Hubungi Dosen Pengampu jika terdapat kekeliruan.
              </p>
            </>
          )}
          <Button variant="text" disabled icon={<span className="material-symbols-outlined text-[16px]" aria-hidden="true">info</span>}>
            {alreadyCheckedIn ? 'Kehadiran Tercatat' : 'Ajukan Koreksi ke Dosen'}
          </Button>
        </>
      )}

      <span aria-live="polite" className="sr-only">{ariaLiveLabel ?? ''}</span>
    </section>
  );
}
