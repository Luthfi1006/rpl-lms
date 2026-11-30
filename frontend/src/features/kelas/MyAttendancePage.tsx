/**
 * MyAttendancePage — status presensi pribadi mahasiswa (MVP 2 Fase 4/5; rute `/classes/:classId/my-attendance`).
 *
 * `GET /api/classes/:classId/attendance-recap`; backend memfilter hanya baris mahasiswa.
 * Progress ring + breakdown + riwayat per pertemuan; informatif (gatekeeping MVP 5).
 */

import { Link, useParams } from 'react-router-dom';
import AppShell from '../../components/AppShell';
import { Button } from '../../components/ui/Button';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAttendanceRecap } from './hooks/useAttendance';
import { AttendanceStatusBadge } from './components/AttendanceStatusBadge';
import { ProgressRing } from './components/ProgressRing';

export default function MyAttendancePage() {
  const { classId = '' } = useParams<{ classId: string }>();
  const legacyNavigate = useLegacyNavigate();
  const query = useAttendanceRecap(classId, true);

  const own = query.data?.recap?.[0];
  const totalSessions = query.data?.total_sessions ?? 0;
  const totalMeetings = query.data?.total_meetings ?? 16;

  const breakdown = own
    ? {
        HADIR: own.matrix.filter((c) => c.status === 'HADIR').length,
        SAKIT: own.matrix.filter((c) => c.status === 'SAKIT').length,
        IZIN: own.matrix.filter((c) => c.status === 'IZIN').length,
        ALPA: own.matrix.filter((c) => c.status === 'ALPA').length,
      }
    : { HADIR: 0, SAKIT: 0, IZIN: 0, ALPA: 0 };

  return (
    <AppShell activeNavPath="/classes" onNavChange={legacyNavigate}>
      <div className="flex flex-col w-full pb-16 max-w-4xl">
        <nav aria-label="Breadcrumb" className="mb-3 text-sm text-on-surface-variant">
          <Link to="/dashboard" className="hover:text-primary">Dasbor</Link><span aria-hidden="true"> / </span>
          <Link to={`/classes/${classId}`} className="hover:text-primary">Ruang Kelas</Link><span aria-hidden="true"> / </span>
          <span className="text-on-surface font-medium">Rekap Kehadiran Saya</span>
        </nav>

        <h1 className="font-headline-md text-headline-md text-on-surface font-bold mb-1">Rekap Kehadiran Saya</h1>
        <p className="text-sm text-on-surface-variant mb-4">Pertemuan yang telah diselenggarakan: {totalSessions} dari {totalMeetings}. Rekap bersifat informatif dan diperbarui otomatis setelah dosen menutup sesi.</p>

        {query.isLoading ? (
          <SkeletonTable rows={4} columns={3} />
        ) : query.isError ? (
          <div className="rounded-2xl border border-danger-border bg-danger-soft p-6" role="alert">
            <p className="text-danger-ink font-semibold">Gagal memuat rekap kehadiran</p>
            <Button className="mt-3" onClick={() => void query.refetch()}>Coba Lagi</Button>
          </div>
        ) : !own ? (
          <div className="rounded-2xl border border-outline-variant/30 bg-surface p-6 text-center text-on-surface-variant">
            Belum ada data kehadiran.
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-outline-variant/30 bg-surface p-5 flex flex-col sm:flex-row items-center gap-5">
              <ProgressRing percentage={own.percentage} label="Kehadiran" caption={`${own.total_hadir} dari ${totalSessions} sesi`} size={104} />
              <div className="grid grid-cols-2 gap-2 text-sm w-full">
                <Breakdown icon="check_circle" label="Hadir" value={breakdown.HADIR} cls="text-success-ink" />
                <Breakdown icon="thermometer" label="Sakit" value={breakdown.SAKIT} cls="text-warning-ink" />
                <Breakdown icon="description" label="Izin" value={breakdown.IZIN} cls="text-info-ink" />
                <Breakdown icon="cancel" label="Alpa" value={breakdown.ALPA} cls="text-danger-ink" />
              </div>
            </div>

            <div className="rounded-2xl border border-outline-variant/30 bg-surface p-5">
              <h2 className="font-title-md text-sm font-semibold text-on-surface mb-3">Riwayat Pertemuan</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {own.matrix.map((cell) => (
                  <div key={cell.meeting_number} className="flex items-center justify-between rounded-lg border border-outline-variant/30 p-2 text-xs">
                    <span className="font-mono font-semibold text-on-surface">P{cell.meeting_number}</span>
                    <AttendanceStatusBadge status={cell.status} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

function Breakdown({ icon, label, value, cls }: { icon: string; label: string; value: number; cls: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-surface-container-low p-2">
      <span className={`material-symbols-outlined text-[18px] ${cls}`} aria-hidden="true">{icon}</span>
      <span className="text-on-surface-variant">{label}</span>
      <span className={`ml-auto font-mono font-bold ${cls}`}>{value}</span>
    </div>
  );
}
