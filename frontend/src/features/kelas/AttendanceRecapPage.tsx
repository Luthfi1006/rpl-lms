/**
 * AttendanceRecapPage — Rekapitulasi Kehadiran Kelas (MVP 2 Fase 5; rute `/classes/:classId/attendance`).
 *
 * - `GET /api/classes/:classId/attendance-recap`.
 * - Matriks mahasiswa × Pertemuan 1..16; total HADIR/SAKIT/IZIN/ALPA; persentase; filter; sticky; responsif.
 * - Penanda < ambang (informasi saja; gatekeeping resmi MVP 5).
 * - Mahasiswa melihat kartu rekap pribadi (backend memfilter baris; frontend tidak menampilkan matriks penuh).
 */

import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import AppShell from '../../components/AppShell';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { useAttendanceRecap } from './hooks/useAttendance';
import { getSystemConfig } from '../../services/endpoints/config';
import type { PresenceStatus, SystemConfig } from '../../types/kelas';

/** Ambang default; nilai aktual dari `GET /api/admin/config` `attendance.threshold_percentage` (admin-only; fallback 70). */
const DEFAULT_THRESHOLD_PERCENTAGE = 70;
const DEFAULT_TOTAL_MEETINGS = 16;

const STATUS_ICON: Record<PresenceStatus, string> = { HADIR: 'check', SAKIT: 'thermometer', IZIN: 'description', ALPA: 'close' };
const STATUS_BG: Record<PresenceStatus, string> = {
  HADIR: 'bg-success-ink text-white',
  SAKIT: 'bg-warning-ink text-white',
  IZIN: 'bg-info-ink text-white',
  ALPA: 'bg-danger-ink text-white',
};

export default function AttendanceRecapPage() {
  const { classId = '' } = useParams<{ classId: string }>();
  const legacyNavigate = useLegacyNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const canManage = role !== 'mahasiswa';

  const query = useAttendanceRecap(classId, true);

  const [search, setSearch] = useState('');
  const [fromMeeting, setFromMeeting] = useState(1);
  const [toMeeting, setToMeeting] = useState(DEFAULT_TOTAL_MEETINGS);

  const totalSessions = query.data?.total_sessions ?? 0;
  const totalMeetings = query.data?.total_meetings ?? DEFAULT_TOTAL_MEETINGS;

  // Ambang informatif dari konfigurasi admin (GET /api/admin/config; admin-only → fallback 70 untuk dosen).
  const configQuery = useQuery<SystemConfig | null>({
    queryKey: ['system-config'],
    enabled: canManage,
    queryFn: async () => {
      try { return await getSystemConfig(); } catch { return null; }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
  const thresholdPercentage = configQuery.data?.attendance?.threshold_percentage ?? DEFAULT_THRESHOLD_PERCENTAGE;

  const filtered = useMemo(() => {
    const list = query.data?.recap ?? [];
    const q = search.trim().toLowerCase();
    return list.filter((s) => !q || (s.full_name ?? '').toLowerCase().includes(q) || (s.nim ?? '').toLowerCase().includes(q));
  }, [query.data, search]);

  // KPI
  const kpi = useMemo(() => {
    const list = query.data?.recap ?? [];
    const count = list.length || 1;
    const avg = list.reduce((sum, s) => sum + s.percentage, 0) / count;
    const above = list.filter((s) => s.percentage >= thresholdPercentage).length;
    const below = list.filter((s) => s.percentage < thresholdPercentage).length;
    return { avg, above, below };
  }, [query.data, thresholdPercentage]);

  // ===== Mahasiswa: kartu rekap pribadi =====
  if (!canManage) {
    return (
      <AppShell activeNavPath="/classes" onNavChange={legacyNavigate}>
        <div className="flex flex-col w-full pb-16">
          <nav aria-label="Breadcrumb" className="mb-3 text-sm text-on-surface-variant">
            <Link to="/dashboard" className="hover:text-primary">Dasbor</Link><span aria-hidden="true"> / </span>
            <Link to={`/classes/${classId}`} className="hover:text-primary">Ruang Kelas</Link><span aria-hidden="true"> / </span>
            <span className="text-on-surface font-medium">Rekap Kehadiran</span>
          </nav>
          <h1 className="font-headline-md text-headline-md text-on-surface font-bold mb-4">Rekapitulasi Kehadiran Saya</h1>
          {query.isLoading ? <SkeletonTable rows={4} columns={3} /> : query.isError ? (
            <div className="rounded-2xl border border-danger-border bg-danger-soft p-6" role="alert"><p className="text-danger-ink">Gagal memuat rekap.</p><Button className="mt-3" onClick={() => void query.refetch()}>Coba Lagi</Button></div>
          ) : (
            <Link to={`/classes/${classId}/my-attendance`}><Button variant="outlined">Buka Rekap Kehadiran Saya</Button></Link>
          )}
        </div>
      </AppShell>
    );
  }

  const meetingsShown = Array.from({ length: totalMeetings }, (_, i) => i + 1).filter((n) => n >= fromMeeting && n <= toMeeting);

  return (
    <AppShell activeNavPath="/classes" onNavChange={legacyNavigate}>
      <div className="flex flex-col w-full pb-16">
        <nav aria-label="Breadcrumb" className="mb-3 text-sm text-on-surface-variant">
          <Link to="/dashboard" className="hover:text-primary">Dasbor</Link><span aria-hidden="true"> / </span>
          <Link to={`/classes/${classId}`} className="hover:text-primary">Ruang Kelas</Link><span aria-hidden="true"> / </span>
          <span className="text-on-surface font-medium">Rekap Kehadiran</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
          <div>
            <h1 className="font-headline-md text-headline-md text-on-surface font-bold">Rekapitulasi Kehadiran Kelas</h1>
            <p className="text-sm text-on-surface-variant">Pertemuan yang telah diselenggarakan: {totalSessions} dari {totalMeetings}</p>
          </div>
        </div>

        {query.isLoading ? (
          <SkeletonTable rows={6} columns={8} />
        ) : query.isError ? (
          <div className="rounded-2xl border border-danger-border bg-danger-soft p-6 text-center" role="alert">
            <p className="font-semibold text-danger-ink">Gagal memuat rekap kehadiran</p>
            <Button className="mt-3" onClick={() => void query.refetch()}>Coba Lagi</Button>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon="table_chart" title="Belum ada mahasiswa terdaftar" description="Belum ada data kehadiran untuk ditampilkan." />
        ) : (
          <>
            {/* KPI */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
              <Kpi label="Rata-rata Kehadiran Kelas" value={`${kpi.avg.toFixed(1)}%`} />
              <Kpi label={`Mahasiswa ≥ ${thresholdPercentage}%`} value={`${kpi.above} / ${filtered.length}`} tone="success" />
              <Kpi label={`Mahasiswa < ${thresholdPercentage}%`} value={`${kpi.below} / ${filtered.length}`} tone="danger" />
              <Kpi label="Sesi Terlaksana" value={`${totalSessions} / ${totalMeetings}`} />
            </div>

            {/* Filter */}
            <div className="flex flex-col sm:flex-row gap-2 mb-3">
              <div className="relative flex-1">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[18px]" aria-hidden="true">search</span>
                <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari mahasiswa / NIM…" aria-label="Cari mahasiswa" className="w-full h-10 rounded-lg border border-outline-variant bg-surface pl-9 pr-3 text-sm text-on-surface focus-visible:outline-2 focus-visible:outline-primary" />
              </div>
              <label className="inline-flex items-center gap-1 text-xs text-on-surface-variant">Dari P
                <input type="number" min={1} max={16} value={fromMeeting} onChange={(e) => setFromMeeting(Math.min(16, Math.max(1, Number(e.target.value) || 1)))} className="w-16 h-10 rounded-lg border border-outline-variant bg-surface px-2 text-sm" />
              </label>
              <label className="inline-flex items-center gap-1 text-xs text-on-surface-variant">Sampai P
                <input type="number" min={1} max={totalMeetings} value={toMeeting} onChange={(e) => setToMeeting(Math.min(totalMeetings, Math.max(1, Number(e.target.value) || totalMeetings)))} className="w-16 h-10 rounded-lg border border-outline-variant bg-surface px-2 text-sm" />
              </label>
            </div>

            {/* Matrix */}
            <div className="overflow-x-auto rounded-xl border border-outline-variant/30">
              <table className="w-full text-xs border-separate border-spacing-0">
                <thead>
                  <tr className="bg-surface-container-low text-on-surface-variant">
                    <th className="sticky left-0 z-10 bg-surface-container-low px-2 py-2 text-left min-w-[200px]">Mahasiswa</th>
                    <th className="px-2 py-2 text-left">NIM</th>
                    {meetingsShown.map((n) => (
                      <th key={n} className={`px-1 py-2 text-center min-w-[32px] ${n === 8 ? 'bg-warning-soft' : n === 16 ? 'bg-danger-soft' : ''}`} title={n === 8 ? 'UTS' : n === 16 ? 'UAS' : `Pertemuan ${n}`}>P{n}</th>
                    ))}
                    <th className="px-2 py-2 text-center">Hadir</th>
                    <th className="px-2 py-2 text-center">Sakit</th>
                    <th className="px-2 py-2 text-center">Izin</th>
                    <th className="px-2 py-2 text-center">Alpa</th>
                    <th className="px-2 py-2 text-center sticky right-0 z-10 bg-surface-container-low min-w-[88px]">%</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => {
                    const belowThreshold = s.percentage < thresholdPercentage;
                    // Total per status dihitung dari matrix (termasuk di luar rentang filter ditampilkan penuh).
                    const sakit = s.matrix.filter((c) => c.status === 'SAKIT').length;
                    const izin = s.matrix.filter((c) => c.status === 'IZIN').length;
                    const alpa = s.matrix.filter((c) => c.status === 'ALPA').length;
                    return (
                      <tr key={s.student_id} className="hover:bg-surface-container-low">
                        <td className="sticky left-0 z-10 bg-surface px-2 py-1.5 font-medium text-on-surface truncate max-w-[200px]">{s.full_name ?? '—'}</td>
                        <td className="px-2 py-1.5 font-mono text-on-surface-variant">{s.nim ?? '—'}</td>
                        {meetingsShown.map((n) => {
                          const cell = s.matrix.find((c) => c.meeting_number === n);
                          const status = cell?.status ?? null;
                          return (
                            <td key={n} className="px-1 py-1.5 text-center">
                              {status ? (
                                <span className={`inline-flex items-center justify-center w-7 h-7 rounded ${STATUS_BG[status]}`} title={status} aria-label={status}>
                                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">{STATUS_ICON[status]}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center justify-center w-7 h-7 rounded border border-outline-variant text-on-surface-variant" title="Belum diisi" aria-label="Belum diisi">—</span>
                              )}
                            </td>
                          );
                        })}
                        <td className="px-2 py-1.5 text-center font-mono">{s.total_hadir}</td>
                        <td className="px-2 py-1.5 text-center font-mono text-warning-ink">{sakit}</td>
                        <td className="px-2 py-1.5 text-center font-mono text-info-ink">{izin}</td>
                        <td className="px-2 py-1.5 text-center font-mono text-danger-ink">{alpa}</td>
                        <td className={`px-2 py-1.5 text-center font-mono font-bold sticky right-0 z-10 bg-surface ${belowThreshold ? 'text-danger-ink' : 'text-success-ink'}`}>{s.percentage.toFixed(0)}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Legenda */}
            <div className="mt-3 flex flex-wrap gap-3 text-xs text-on-surface-variant">
              <Legend icon="check" cls="bg-success-ink" label="Hadir" />
              <Legend icon="thermometer" cls="bg-warning-ink" label="Sakit" />
              <Legend icon="description" cls="bg-info-ink" label="Izin" />
              <Legend icon="close" cls="bg-danger-ink" label="Alpa" />
              <Legend icon="remove" cls="border border-outline-variant" label="Belum diisi" />
            </div>

            <p className="mt-3 text-xs rounded-xl bg-info-soft text-info-ink border border-info-border p-3">
              Ambang kehadiran {thresholdPercentage}% hanya informasi di MVP 2; penegakan gatekeeping akses ujian aktif di MVP 5.
            </p>
          </>
        )}
      </div>
    </AppShell>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: 'success' | 'danger' }) {
  const cls = tone === 'success' ? 'text-success-ink' : tone === 'danger' ? 'text-danger-ink' : 'text-on-surface';
  return (
    <div className="rounded-xl border border-outline-variant/30 bg-surface p-3">
      <p className={`font-mono text-lg font-bold ${cls}`}>{value}</p>
      <p className="text-xs text-on-surface-variant mt-0.5">{label}</p>
    </div>
  );
}

function Legend({ icon, cls, label }: { icon: string; cls: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`inline-flex items-center justify-center w-5 h-5 rounded text-white ${cls}`}><span className="material-symbols-outlined text-[12px]" aria-hidden="true">{icon}</span></span>
      {label}
    </span>
  );
}
