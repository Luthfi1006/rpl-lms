/**
 * ClassDetailPage — Ruang Kelas (MVP 2 Fase 2; rute `/classes/:classId`).
 *
 * Header kelas (MK, kode, SKS, dosen, tahun/semester, kapasitas, progress).
 * Siklus 16 pertemuan (`MeetingTimeline`), P8 UTS & P16 UAS.
 * Mahasiswa: rekap kehadiran pribadi (progress ring). Dosen/Admin (canManage):
 * tautan rekap kehadiran; kelola per pertemuan di halaman detail.
 * Skeleton; empty state; error + retry; responsif; mahasiswa tidak melihat konten tak terbit.
 */

import { useParams, Link } from 'react-router-dom';
import AppShell from '../../components/AppShell';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { useLegacyNavigate } from '../../routes/legacy';
import { useClassDetail } from './hooks/useClassDetail';
import { useAttendanceRecap } from './hooks/useAttendance';
import { MeetingTimeline, TOTAL_MEETINGS } from './components/MeetingTimeline';
import { ProgressRing } from './components/ProgressRing';
import { semesterLabel } from './components/ClassCard';

export default function ClassDetailPage() {
  const { classId } = useParams<{ classId: string }>();
  const legacyNavigate = useLegacyNavigate();
  const { classQuery, meetingsQuery, role } = useClassDetail(classId);
  const recapQuery = useAttendanceRecap(classId, true);

  const klass = classQuery.data;
  const meetings = meetingsQuery.data ?? klass?.meetings ?? [];
  const canManage = role !== 'mahasiswa';
  const isMahasiswa = role === 'mahasiswa';

  const ownRecap = recapQuery.data?.recap?.[0];
  const ownPct = ownRecap?.percentage ?? 0;

  const loading = classQuery.isLoading || meetingsQuery.isLoading;
  const isError = classQuery.isError || meetingsQuery.isError;

  // Progress pertemuan terbit (untuk mahasiswa = yang terlihat).
  const totalMeetings = klass?.total_meetings ?? TOTAL_MEETINGS;
  const publishedCount = meetings.filter((m) => m.is_published).length;

  return (
    <AppShell activeNavPath="/classes" onNavChange={legacyNavigate}>
      <div className="flex flex-col w-full pb-16">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-3 text-sm text-on-surface-variant">
          <Link to="/dashboard" className="hover:text-primary">Dasbor</Link>
          <span aria-hidden="true"> / </span>
          <Link to="/classes" className="hover:text-primary">{isMahasiswa ? 'Kelas Saya' : canManage ? 'Kelas Diampu' : 'Kelas'}</Link>
          <span aria-hidden="true"> / </span>
          <span className="text-on-surface font-medium">{klass?.course.name ?? '…'}</span>
        </nav>

        {loading ? (
          <div className="grid gap-4"><SkeletonCard className="h-32" /><SkeletonCard className="h-64" /></div>
        ) : isError ? (
          <div className="rounded-2xl border border-danger-border bg-danger-soft p-6 text-center" role="alert">
            <p className="font-semibold text-danger-ink">Gagal memuat ruang kelas</p>
            <p className="text-sm text-danger-ink/80 mt-1">{(classQuery.error as Error)?.message ?? (meetingsQuery.error as Error)?.message ?? 'Terjadi kesalahan.'}</p>
            <Button className="mt-4" onClick={() => { void classQuery.refetch(); void meetingsQuery.refetch(); }}>Coba Lagi</Button>
          </div>
        ) : !klass ? (
          <EmptyState icon="school" title="Kelas tidak ditemukan" description="Kelas tidak tersedia atau Anda tidak memiliki akses." />
        ) : (
          <>
            {/* Header kelas */}
            <section className="rounded-2xl border border-outline-variant/30 bg-surface p-6 mb-6">
              <div className="flex flex-col lg:flex-row justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold px-3 py-1 rounded-full bg-primary-container text-on-primary-container">{klass.name}</span>
                    <span className="font-mono text-xs px-2 py-1 rounded-full bg-surface-container-high text-on-surface-variant">{klass.course.code}</span>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-surface-container-high text-on-surface-variant">{klass.course.credits} SKS</span>
                  </div>
                  <h1 className="font-headline-md text-headline-md text-on-surface font-bold">{klass.course.name}</h1>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-on-surface-variant">
                    <span className="inline-flex items-center gap-1"><span className="material-symbols-outlined text-[16px]" aria-hidden="true">person</span>{klass.lecturer.formatted_name ?? klass.lecturer.full_name ?? '—'}</span>
                    <span className="inline-flex items-center gap-1"><span className="material-symbols-outlined text-[16px]" aria-hidden="true">calendar_today</span>Semester {semesterLabel(klass.semester)} {klass.academic_year}</span>
                    <span className="inline-flex items-center gap-1"><span className="material-symbols-outlined text-[16px]" aria-hidden="true">groups</span>{klass.enrolled_count} / {klass.capacity} terdaftar</span>
                    <span className="inline-flex items-center gap-1"><span className="material-symbols-outlined text-[16px]" aria-hidden="true">event_note</span>{totalMeetings} Pertemuan Terstruktur</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
                  {isMahasiswa ? (
                    <ProgressRing percentage={ownPct} label="Kehadiran Saya" caption={`${ownRecap?.total_hadir ?? 0} dari ${recapQuery.data?.total_sessions ?? 0} sesi`} />
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <Link to={`/classes/${klass.id}/attendance`}>
                        <Button variant="outlined" icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">table_chart</span>}>Rekap Kehadiran</Button>
                      </Link>
                    </div>
                  )}
                  {isMahasiswa && (
                    <Link to={`/classes/${klass.id}/my-attendance`}>
                      <Button variant="outlined" fullWidth>Rekap Kehadiran Saya</Button>
                    </Link>
                  )}
                </div>
              </div>

              {/* Progress */}
              <div className="mt-4 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-on-surface-variant">Progres Kelas</span>
                  <span className="text-on-surface font-mono">{publishedCount} / {totalMeetings} pertemuan terbit</span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden">
                  <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${Math.round((publishedCount / totalMeetings) * 100)}%` }} />
                </div>
              </div>
            </section>

            {/* Timeline */}
            {meetings.length === 0 && !canManage ? (
              <EmptyState icon="event_note" title="Belum ada pertemuan yang dibuka" description="Seluruh pertemuan belum dibuka oleh Dosen Pengampu." />
            ) : (
              <MeetingTimeline meetings={meetings} classId={klass.id} canManage={canManage} synthesizeMissing={isMahasiswa} />
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
