/**
 * features/tugas/AssignmentDetailPage.tsx
 *
 * Detail Tugas — Fase 1 MVP 3. Data dari `GET /assignments/:id` (Bab 4):
 * - Mahasiswa: instruksi lengkap, bobot, deadline + countdown berbasis waktu
 *   server (G3-02), berkas soal (unduh, G3-06), aturan keterlambatan, dan
 *   status submission pribadi + skor/feedback bila sudah dinilai.
 * - Dosen pengampu/Admin: ringkasan roster, tombol Sunting, Hapus
 *   (ConfirmDialog destruktif → DELETE /assignments/:id), dan Lihat Submission.
 *
 * Slot unggah jawaban (Fase 3), form sunting (Fase 2), dan roster (Fase 4)
 * ditambahkan pada fase masing-masing.
 */
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Badge, Button, ConfirmDialog, Skeleton } from '../../components/ui';
import { formatDateTimeWithZone, formatNumber } from '../../lib/format';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { downloadAssignmentFile } from '../../services/endpoints/assignments';
import { useAssignment, useDeleteAssignment } from './hooks/useAssignments';
import DeadlineCountdown from './components/DeadlineCountdown';
import SubmissionStatusBadge from './components/SubmissionStatusBadge';
import {
  formatFileSize,
  parseApiDate,
  studentSubmissionStatus,
} from './assignmentMeta';

/** Simpan blob unduhan ke perangkat pengguna (Bab 3.3 poin 8). */
function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function AssignmentDetailPage() {
  const { classId, assignmentId } = useParams<{ classId: string; assignmentId: string }>();
  const navigate = useLegacyNavigate();
  const routerNavigate = useNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const isStudent = role === 'mahasiswa';
  const canManage = role === 'dosen' || role === 'admin';

  const query = useAssignment(assignmentId);
  const deleteMutation = useDeleteAssignment(classId);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const data = query.data?.assignment;
  const serverTime = query.data?.serverTime ?? null;
  const due = data ? parseApiDate(data.due_date) : null;

  // Status mahasiswa memakai detail `my_submission` (memuat submitted_at & is_late).
  const studentStatus =
    isStudent && data ? studentSubmissionStatus({ due_date: data.due_date, my_submission: data.my_submission ?? null }, parseApiDate(serverTime) ?? new Date()) : null;

  const handleDownload = async () => {
    if (!assignmentId) return;
    setDownloadError(null);
    setDownloading(true);
    try {
      const { blob, filename } = await downloadAssignmentFile(assignmentId);
      saveBlob(blob, filename);
    } catch (error) {
      setDownloadError(
        error instanceof Error ? error.message : 'Berkas soal gagal diunduh.'
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleDelete = () => {
    if (!assignmentId) return;
    deleteMutation.mutate(assignmentId, {
      onSuccess: () => {
        setConfirmDeleteOpen(false);
        routerNavigate(`/classes/${classId}/assignments`, { replace: true });
      },
      onError: () => {
        // Dialog tetap terbuka; pesan error ditampilkan di dalamnya.
      },
    });
  };

  return (
    <AppShell onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <nav aria-label="Navigasi tugas">
          <Link
            to={`/classes/${classId}/assignments`}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            Daftar Tugas
          </Link>
        </nav>

        {query.isLoading ? (
          <section
            className="rounded-2xl border border-outline-variant/40 bg-surface-container p-space-lg space-y-3"
            aria-label="Memuat tugas"
          >
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </section>
        ) : query.isError || !data ? (
          <Alert variant="error" title="Tugas tidak dapat dibuka">
            <p>
              {query.error instanceof Error
                ? query.error.message
                : 'Terjadi kesalahan tak terduga.'}
            </p>
            <div className="flex gap-2 mt-space-sm">
              <Button
                variant="outlined"
                size="sm"
                loading={query.isFetching}
                onClick={() => void query.refetch()}
              >
                Coba Lagi
              </Button>
              <Link
                to={`/classes/${classId}/assignments`}
                className="inline-flex items-center h-8 px-3 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Kembali ke Daftar Tugas
              </Link>
            </div>
          </Alert>
        ) : (
          <>
            {/* ------------------------------------------------- header */}
            <header className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg shadow-[0px_1px_3px_rgba(15,23,42,0.08)]">
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-space-xs">
                  <span className="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-bold">
                    Pertemuan {data.meeting_number}
                  </span>
                  <Badge variant="primary">Bobot {formatNumber(data.weight_percentage)}%</Badge>
                  {!data.is_published && canManage && <Badge variant="neutral">Belum dibuka</Badge>}
                  {studentStatus && <SubmissionStatusBadge status={studentStatus} />}
                </div>
                <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
                  {data.title}
                </h1>
                <div className="flex flex-wrap items-center gap-x-space-md gap-y-1 font-body-sm text-body-sm text-on-surface-variant">
                  {due && (
                    <span className="inline-flex items-center gap-1">
                      <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
                        event
                      </span>
                      Deadline: {formatDateTimeWithZone(due)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
                      {data.allow_late ? 'schedule' : 'block'}
                    </span>
                    {data.allow_late
                      ? 'Pengumpulan terlambat diizinkan'
                      : 'Pengumpulan terlambat ditolak'}
                  </span>
                </div>
                {due && (
                  <div>
                    <DeadlineCountdown dueDate={data.due_date} serverTime={serverTime} />
                  </div>
                )}
              </div>

              {canManage && (
                <div className="flex flex-wrap items-center gap-2 mt-space-md">
                  <Link
                    to={`/classes/${classId}/assignments/${data.id}/edit`}
                    className="inline-flex items-center h-8 px-3 gap-1.5 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      edit
                    </span>
                    Sunting
                  </Link>
                  <Link
                    to={`/classes/${classId}/assignments/${data.id}/submissions`}
                    className="inline-flex items-center h-8 px-3 gap-1.5 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      grading
                    </span>
                    Lihat Submission
                  </Link>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setConfirmDeleteOpen(true)}
                    icon={
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        delete
                      </span>
                    }
                  >
                    Hapus
                  </Button>
                </div>
              )}
            </header>

            {/* ------------------------------------------------- instruksi */}
            <section
              aria-label="Instruksi tugas"
              className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
            >
              <h2 className="font-title-md text-title-md text-on-surface font-semibold mb-2">
                Instruksi
              </h2>
              {data.instructions ? (
                <p className="font-body-md text-body-md text-on-surface whitespace-pre-line">
                  {data.instructions}
                </p>
              ) : (
                <p className="font-body-md text-body-md text-on-surface-variant">
                  Tidak ada instruksi tambahan.
                </p>
              )}
            </section>

            {/* ------------------------------------------------- berkas soal */}
            <section
              aria-label="Berkas soal"
              className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
            >
              <h2 className="font-title-md text-title-md text-on-surface font-semibold mb-2">
                Berkas Soal
              </h2>
              {data.soal ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        description
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-label-lg text-label-lg text-on-surface font-medium truncate">
                        {data.soal.original_name}
                      </p>
                      <p className="font-body-sm text-body-sm text-on-surface-variant">
                        {formatFileSize(data.soal.size_bytes)} • {data.soal.mime_type}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outlined"
                    size="sm"
                    loading={downloading}
                    onClick={() => void handleDownload()}
                    icon={
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        download
                      </span>
                    }
                  >
                    Unduh Soal
                  </Button>
                </div>
              ) : (
                <p className="font-body-md text-body-md text-on-surface-variant">
                  Tugas ini tidak menyertakan berkas soal.
                </p>
              )}
              {downloadError && (
                <Alert variant="error" className="mt-3">
                  <p>{downloadError}</p>
                </Alert>
              )}
            </section>

            {/* ------------------------------------------------- mahasiswa: pengumpulan saya */}
            {isStudent && (
              <section
                aria-label="Pengumpulan saya"
                className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
              >
                <h2 className="font-title-md text-title-md text-on-surface font-semibold mb-2">
                  Pengumpulan Saya
                </h2>
                {data.my_submission ? (
                  <div className="flex flex-col gap-2 font-body-md text-body-md text-on-surface">
                    <div className="flex flex-wrap items-center gap-2">
                      <SubmissionStatusBadge status={studentStatus ?? 'submitted'} />
                      <span className="text-on-surface-variant">
                        Dikumpulkan: {formatDateTimeWithZone(data.my_submission.submitted_at)}
                      </span>
                    </div>
                    {data.my_submission.is_late && (
                      <p className="text-warning-ink font-body-sm text-body-sm">
                        Jawaban dikumpulkan setelah deadline.
                      </p>
                    )}
                    {data.my_submission.score != null && (
                      <p className="font-label-lg text-label-lg font-semibold text-on-surface">
                        Skor: {formatNumber(data.my_submission.score)}
                      </p>
                    )}
                    {data.my_submission.feedback && (
                      <div>
                        <p className="font-label-md text-label-md text-on-surface-variant mb-1">
                          Feedback dosen:
                        </p>
                        <p className="font-body-md text-body-md text-on-surface whitespace-pre-line rounded-xl bg-surface-container-low p-3">
                          {data.my_submission.feedback}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 font-body-md text-body-md text-on-surface-variant">
                    <p>Anda belum mengumpulkan jawaban untuk tugas ini.</p>
                    <ul className="list-disc pl-5 space-y-1 font-body-sm text-body-sm">
                      <li>Satu jawaban per tugas; mengunggah ulang sebelum dinilai akan menimpa berkas sebelumnya.</li>
                      <li>
                        {data.allow_late
                          ? 'Pengumpulan setelah deadline diperbolehkan dan akan ditandai terlambat.'
                          : 'Pengumpulan setelah deadline ditolak — pastikan terkumpul sebelum waktu deadline.'}
                      </li>
                    </ul>
                  </div>
                )}
              </section>
            )}

            {/* ------------------------------------------------- dosen/admin: ringkasan roster */}
            {canManage && data.roster_summary && (
              <section
                aria-label="Ringkasan pengumpulan"
                className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
              >
                <h2 className="font-title-md text-title-md text-on-surface font-semibold mb-3">
                  Ringkasan Pengumpulan
                </h2>
                <dl className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {[
                    { label: 'Mahasiswa', value: data.roster_summary.total_students },
                    { label: 'Terkumpul', value: data.roster_summary.submitted },
                    { label: 'Terlambat', value: data.roster_summary.late },
                    { label: 'Dinilai', value: data.roster_summary.graded },
                    { label: 'Belum Kumpul', value: data.roster_summary.not_submitted },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl bg-surface-container-low px-3 py-2 text-center"
                    >
                      <dt className="font-label-sm text-label-sm text-on-surface-variant">
                        {item.label}
                      </dt>
                      <dd className="font-headline-md text-headline-md text-on-surface font-bold">
                        {formatNumber(item.value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </>
        )}

        <ConfirmDialog
          open={confirmDeleteOpen}
          title="Hapus tugas?"
          description={
            deleteMutation.isError
              ? (deleteMutation.error instanceof Error
                  ? deleteMutation.error.message
                  : 'Tugas gagal dihapus.')
              : `Tugas "${data?.title ?? ''}" beserta seluruh submission dan berkasnya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
          }
          confirmLabel="Ya, hapus tugas"
          loading={deleteMutation.isPending}
          onConfirm={handleDelete}
          onCancel={() => setConfirmDeleteOpen(false)}
        />
      </div>
    </AppShell>
  );
}
