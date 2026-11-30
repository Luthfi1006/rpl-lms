/**
 * features/kelas/MeetingDetailPage.tsx
 *
 * Detail Pertemuan — Fase 2 MVP 2. Menampilkan metadata pertemuan dari
 * `GET /meetings/:id` (judul, tipe, deskripsi, status publikasi, jumlah
 * materi, status sesi presensi) dengan navigasi "Pertemuan sebelumnya/
 * berikutnya" berbasis daftar pertemuan kelas (`GET /classes/:classId/meetings`).
 *
 * Slot section Materi (Fase 3), Presensi (Fase 4), dan Tugas/Kuis (MVP 3/4)
 * ditambahkan pada fase masing-masing di halaman ini.
 */
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Badge, Button, Skeleton } from '../../components/ui';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { useMeeting } from './hooks/useMeeting';
import { useMeetings } from './hooks/useMeetings';
import MeetingEditDialog from './components/MeetingEditDialog';
import { meetingType, meetingTypeLabel, meetingTypeBadgeVariant, sessionStatusLabel, sessionStatusBadgeVariant } from './meetingMeta';

export default function MeetingDetailPage() {
  const navigate = useLegacyNavigate();
  const routerNavigate = useNavigate();
  const { classId, meetingId } = useParams<{ classId: string; meetingId: string }>();
  const role = useAuthStore((s) => s.getCurrentRole());
  const canManage = role === 'dosen' || role === 'admin';

  const meeting = useMeeting(meetingId);
  const meetings = useMeetings(classId);

  const [editOpen, setEditOpen] = useState(false);

  const data = meeting.data;
  const meetingList = meetings.data ?? [];

  // Navigasi prev/next berdasar urutan meeting_number pada daftar pertemuan
  // yang terlihat oleh peran saat ini (mahasiswa hanya punya pertemuan
  // yang dipublikasikan).
  const currentIndex = data ? meetingList.findIndex((m) => m.id === data.id) : -1;
  const prevMeeting = currentIndex > 0 ? meetingList[currentIndex - 1] : null;
  const nextMeeting = currentIndex >= 0 && currentIndex < meetingList.length - 1 ? meetingList[currentIndex + 1] : null;

  const goToMeeting = (target: { id: string }) => {
    routerNavigate(`/classes/${classId}/meetings/${target.id}`);
  };

  return (
    <AppShell onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <nav aria-label="Navigasi pertemuan">
          <Link
            to={`/classes/${classId}`}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
            Ruang Kelas
          </Link>
        </nav>

        {meeting.isLoading ? (
          <section className="rounded-2xl border border-outline-variant/40 bg-surface-container p-space-lg space-y-3" aria-label="Memuat pertemuan">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </section>
        ) : meeting.isError || !data ? (
          <Alert variant="error" title="Pertemuan tidak dapat dibuka">
            <p>
              {meeting.error instanceof Error
                ? meeting.error.message
                : 'Terjadi kesalahan tak terduga.'}
            </p>
            <div className="flex gap-2 mt-space-sm">
              <Button variant="outlined" size="sm" loading={meeting.isFetching} onClick={() => void meeting.refetch()}>
                Coba Lagi
              </Button>
              <Link
                to={`/classes/${classId}`}
                className="inline-flex items-center h-8 px-3 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Kembali ke Ruang Kelas
              </Link>
            </div>
          </Alert>
        ) : (
          <>
            <header className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg shadow-[0px_1px_3px_rgba(15,23,42,0.08)]">
              <div className="flex flex-col lg:flex-row lg:items-start gap-space-md">
                <div
                  className="w-14 h-14 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 font-headline-md text-headline-md font-bold"
                  aria-hidden="true"
                >
                  {data.meeting_number}
                </div>
                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-space-xs">
                    <span className="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-bold">
                      Pertemuan {data.meeting_number}
                    </span>
                    <Badge variant={meetingTypeBadgeVariant(meetingType(data))}>
                      {meetingTypeLabel(meetingType(data))}
                    </Badge>
                    {!data.is_published && <Badge variant="neutral">Belum dibuka</Badge>}
                    {data.attendance_session && (
                      <Badge variant={sessionStatusBadgeVariant(data.attendance_session.status)}>
                        {sessionStatusLabel(data.attendance_session.status)}
                      </Badge>
                    )}
                  </div>
                  <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
                    {data.title}
                  </h1>
                  {data.description && (
                    <p className="font-body-md text-body-md text-on-surface-variant whitespace-pre-line">
                      {data.description}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-space-md gap-y-1 font-body-sm text-body-sm text-on-surface-variant mt-1">
                    <span className="inline-flex items-center gap-1">
                      <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">folder_open</span>
                      {data.material_count} materi
                    </span>
                    <span className="text-outline" aria-hidden="true">•</span>
                    <Link
                      to={`/classes/${classId}/assignments`}
                      className="inline-flex items-center gap-1 text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">assignment</span>
                      Daftar Tugas
                    </Link>
                    {data.is_exam && data.attendance_required_percentage != null && (
                      <>
                        <span className="text-outline" aria-hidden="true">•</span>
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">fact_check</span>
                          Prasyarat kehadiran {data.attendance_required_percentage}%
                        </span>
                      </>
                    )}
                  </div>
                </div>
                {canManage && (
                  <Button
                    variant="outlined"
                    size="sm"
                    onClick={() => setEditOpen(true)}
                    icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span>}
                  >
                    Sunting
                  </Button>
                )}
              </div>
            </header>

            {/* Navigasi pertemuan sebelumnya/berikutnya */}
            <nav
              aria-label="Navigasi pertemuan sebelumnya dan berikutnya"
              className="flex items-center justify-between gap-space-sm"
            >
              {prevMeeting ? (
                <Button
                  variant="outlined"
                  size="sm"
                  onClick={() => goToMeeting(prevMeeting)}
                  icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_left</span>}
                >
                  Pertemuan {prevMeeting.meeting_number}
                </Button>
              ) : (
                <span />
              )}
              {nextMeeting ? (
                <Button
                  variant="outlined"
                  size="sm"
                  onClick={() => goToMeeting(nextMeeting)}
                >
                  Pertemuan {nextMeeting.meeting_number}
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
                </Button>
              ) : (
                <span />
              )}
            </nav>
          </>
        )}

        <MeetingEditDialog meeting={data ?? null} open={editOpen} onClose={() => setEditOpen(false)} />
      </div>
    </AppShell>
  );
}
