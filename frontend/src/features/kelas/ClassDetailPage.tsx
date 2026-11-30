/**
 * features/kelas/ClassDetailPage.tsx
 *
 * Ruang Kelas — Fase 2 MVP 2. Header kelas (MK, dosen, tahun/semester,
 * kapasitas, progress pertemuan) dari `GET /classes/:id` (admin via
 * `GET /admin/classes/:id`) + timeline 16 pertemuan dari
 * `GET /classes/:classId/meetings` via `useMeetings()`.
 *
 * Dosen pengampu/Admin dapat menyunting metadata pertemuan (judul ≤150,
 * deskripsi ≤2000, status publikasi) melalui MeetingEditDialog.
 * Tidak ada fixture/mock pada produksi.
 */
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Button, Skeleton } from '../../components/ui';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { useClassDetail } from './hooks/useClassDetail';
import { useMeetings } from './hooks/useMeetings';
import MeetingTimeline from './MeetingTimeline';
import MeetingEditDialog from './components/MeetingEditDialog';
import { semesterLabel } from './ClassCard';
import type { Meeting } from '../../types/kelas';

export default function ClassDetailPage() {
  const navigate = useLegacyNavigate();
  const { classId } = useParams<{ classId: string }>();
  const role = useAuthStore((s) => s.getCurrentRole());
  const canManage = role === 'dosen' || role === 'admin';

  // Dosen pengampu & admin melihat seluruh 16 pertemuan; mahasiswa hanya
  // yang dipublikasikan (backend memfilter). Aksi sunting hanya dosen/admin.
  const canManageThisClass = canManage;

  const classDetail = useClassDetail(classId);
  const meetings = useMeetings(classId);

  const [editingMeeting, setEditingMeeting] = useState<Meeting | null>(null);

  const detail = classDetail.data;
  const meetingList = meetings.data ?? [];
  const totalMeetings = detail?.total_meetings ?? 16;
  const availableMeetings = meetings.isSuccess ? meetingList.length : null;

  return (
    <AppShell activeNavPath={role === 'dosen' ? 'kelas-diampu' : role === 'mahasiswa' ? 'kelas-saya-mahasiswa' : undefined} onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        {/* Navigasi kembali */}
        <nav aria-label="Navigasi kelas">
          <Link
            to="/classes"
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
            Daftar Kelas
          </Link>
        </nav>

        {/* Header kelas */}
        {classDetail.isLoading ? (
          <section className="rounded-2xl border border-outline-variant/40 bg-surface-container p-space-lg space-y-3" aria-label="Memuat detail kelas">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-2 w-full" />
          </section>
        ) : classDetail.isError || !detail ? (
          <Alert variant="error" title="Gagal memuat ruang kelas">
            <p>
              {classDetail.error instanceof Error ? classDetail.error.message : 'Terjadi kesalahan tak terduga.'}
            </p>
            <div className="flex gap-2 mt-space-sm">
              <Button variant="outlined" size="sm" loading={classDetail.isFetching} onClick={() => void classDetail.refetch()}>
                Coba Lagi
              </Button>
              <Link
                to="/classes"
                className="inline-flex items-center h-8 px-3 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Kembali ke Daftar Kelas
              </Link>
            </div>
          </Alert>
        ) : (
          <header className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg shadow-[0px_1px_3px_rgba(15,23,42,0.08)]">
            <div className="flex flex-col lg:flex-row lg:items-start gap-space-md">
              <div
                className="w-14 h-14 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <span className="material-symbols-outlined text-3xl">school</span>
              </div>
              <div className="flex flex-col gap-1 flex-1 min-w-0">
                <span className="self-start px-2.5 py-0.5 rounded-full bg-primary-container/40 text-primary font-caption text-caption font-bold font-mono uppercase tracking-wider">
                  {detail.course?.code ?? '—'}
                </span>
                <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
                  {detail.course?.name ?? detail.name}
                </h1>
                <p className="font-body-md text-body-md text-on-surface-variant">
                  {detail.name} • {detail.course?.credits ?? 0} SKS
                </p>
                <div className="flex flex-wrap items-center gap-x-space-md gap-y-1 font-body-sm text-body-sm text-on-surface-variant mt-1">
                  <span className="inline-flex items-center gap-1">
                    <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">co_present</span>
                    Dosen Pengampu: {detail.lecturer?.formatted_name ?? detail.lecturer?.full_name ?? '—'}
                  </span>
                  <span className="text-outline" aria-hidden="true">•</span>
                  <span className="inline-flex items-center gap-1">
                    <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">calendar_month</span>
                    {detail.academic_year ?? '—'} • Semester {semesterLabel(detail.semester)}
                  </span>
                  <span className="text-outline" aria-hidden="true">•</span>
                  <span className="inline-flex items-center gap-1">
                    <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">group</span>
                    {detail.enrolled_count}/{detail.capacity} mahasiswa
                  </span>
                </div>
              </div>
            </div>

            {/* Progress pertemuan */}
            <div className="mt-space-md" role="status" aria-label={`Progress pertemuan: ${availableMeetings ?? 0} dari ${totalMeetings} tersedia`}>
              <div className="flex items-center justify-between font-caption text-caption text-on-surface-variant mb-1">
                <span>Progress pertemuan</span>
                <span>
                  {availableMeetings ?? '…'} dari {totalMeetings} pertemuan tersedia
                </span>
              </div>
              <div
                className="h-2 rounded-full bg-surface-container-highest overflow-hidden"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={totalMeetings}
                aria-valuenow={availableMeetings ?? 0}
              >
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${Math.min(100, ((availableMeetings ?? 0) / totalMeetings) * 100)}%` }}
                />
              </div>
            </div>
          </header>
        )}

        {/* Navigasi cepat kelas — tugas & kuis (MVP 3/4) */}
        <nav aria-label="Navigasi cepat kelas" className="flex flex-wrap items-center gap-x-space-md gap-y-1">
          <Link
            to={`/classes/${classId}/assignments`}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">assignment</span>
            Daftar Tugas
          </Link>
          <span className="text-outline" aria-hidden="true">•</span>
          <Link
            to={`/classes/${classId}/quizzes`}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">quiz</span>
            Daftar Kuis
          </Link>
          <span className="text-outline" aria-hidden="true">•</span>
          <Link
            to={`/classes/${classId}/exams`}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">school</span>
            Ujian UTS/UAS
          </Link>
          <span className="text-outline" aria-hidden="true">•</span>
          <Link
            to={`/classes/${classId}/grade-recap`}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">grading</span>
            Rekap Nilai
          </Link>
        </nav>

        {/* Timeline 16 pertemuan */}
        <section aria-labelledby="meetings-heading" className="flex flex-col gap-space-md">
          <div className="flex items-center justify-between gap-space-sm flex-wrap">
            <div className="flex items-center gap-space-sm">
              <span className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center" aria-hidden="true">
                <span className="material-symbols-outlined text-primary text-[22px]">timeline</span>
              </span>
              <div>
                <h2 id="meetings-heading" className="font-headline-md text-title-lg text-on-surface font-bold tracking-tight">
                  Pertemuan
                </h2>
                <p className="font-body-sm text-body-md text-on-surface-variant">
                  Siklus 16 pertemuan: materi, presensi, dan ujian.
                </p>
              </div>
            </div>
            {canManageThisClass && (
              <span className="font-caption text-caption text-on-surface-variant">
                Gunakan tombol Sunting untuk mengubah topik & publikasi pertemuan.
              </span>
            )}
          </div>

          {meetings.isLoading ? (
            <div className="flex flex-col gap-space-sm" role="status" aria-label="Memuat pertemuan">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="flex items-center gap-space-md rounded-2xl border border-outline-variant/40 bg-surface-container p-space-md">
                  <Skeleton className="w-11 h-11 rounded-xl shrink-0" />
                  <div className="flex flex-col gap-2 flex-1">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                  <Skeleton className="h-8 w-20 rounded-lg" />
                </div>
              ))}
            </div>
          ) : meetings.isError ? (
            <Alert variant="error" title="Gagal memuat daftar pertemuan">
              <p>{meetings.error instanceof Error ? meetings.error.message : 'Terjadi kesalahan tak terduga.'}</p>
              <Button variant="outlined" size="sm" className="mt-space-sm" loading={meetings.isFetching} onClick={() => void meetings.refetch()}>
                Coba Lagi
              </Button>
            </Alert>
          ) : (
            <MeetingTimeline
              classId={classId ?? ''}
              meetings={meetingList}
              canManage={canManageThisClass}
              onEdit={setEditingMeeting}
            />
          )}
        </section>

        {/* Dialog sunting pertemuan (dosen pengampu/admin) */}
        <MeetingEditDialog meeting={editingMeeting} open={editingMeeting !== null} onClose={() => setEditingMeeting(null)} />
      </div>
    </AppShell>
  );
}
