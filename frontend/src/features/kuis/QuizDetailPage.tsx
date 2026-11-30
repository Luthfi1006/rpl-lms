/**
 * features/kuis/QuizDetailPage.tsx
 *
 * Detail Kuis — Fase 3 MVP 4 (Bab 3.5). Data dari `GET /quizzes/:id`:
 * - Mahasiswa: instruksi, durasi, jendela waktu (waktu server), aturan
 *   pengerjaan (jumlah soal, total poin), dan tombol Mulai Kuis — aktif
 *   hanya saat jendela berlangsung; klik → `POST /quizzes/:id/attempts` →
 *   navigasi ke `/quiz-attempts/:attemptId` (halaman pengerjaan Fase 5).
 *   Error 400/403/404/409 ditampilkan sebagai pesan yang jelas.
 * - Dosen pengampu/Admin: metadata lengkap, jumlah soal & total poin,
 *   jumlah percobaan, status publikasi, aksi Sunting (Fase 4), Roster &
 *   Penilaian (Fase 6), dan Hapus (ConfirmDialog destruktif →
 *   `DELETE /quizzes/:id`).
 *
 * Status jendela dihitung dari `open_at`/`close_at` terhadap waktu server
 * (`serverNow()`); keputusan otoritatif tetap ditegakkan backend.
 */
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Badge, Button, ConfirmDialog, Skeleton } from '../../components/ui';
import { formatDateTimeWithZone, formatNumber } from '../../lib/format';
import { serverNow } from '../../lib/serverTime';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { useDeleteQuiz, useQuiz, useStartQuizAttempt } from './hooks/useQuizzes';
import { formatDuration, parseApiDate, quizWindowStatus } from './quizMeta';
import QuizWindowBadge from './components/QuizWindowBadge';

export default function QuizDetailPage() {
  const { classId, quizId } = useParams<{ classId: string; quizId: string }>();
  const navigate = useLegacyNavigate();
  const routerNavigate = useNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const isStudent = role === 'mahasiswa';
  const canManage = role === 'dosen' || role === 'admin';

  const query = useQuiz(quizId);
  const deleteMutation = useDeleteQuiz(classId);
  const startMutation = useStartQuizAttempt(quizId);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const data = query.data?.quiz;

  // Status jendela memakai waktu server terkoreksi offset (disinkronkan
  // hook dari header `Date` respons); dihitung ulang saat detail berganti.
  const now = useMemo(() => serverNow(), [query.data]);
  const status = data ? quizWindowStatus(data, now) : null;
  const open = data ? parseApiDate(data.open_at) : null;
  const close = data ? parseApiDate(data.close_at) : null;

  const canStart =
    isStudent && !!data && data.is_published && status === 'berlangsung';

  const handleStart = () => {
    if (!quizId) return;
    startMutation.mutate(undefined, {
      onSuccess: (result) => {
        routerNavigate(`/quiz-attempts/${result.attempt.id}`);
      },
      onError: () => {
        // Pesan error ditampilkan pada panel mulai pengerjaan.
      },
    });
  };

  const handleDelete = () => {
    if (!quizId) return;
    deleteMutation.mutate(quizId, {
      onSuccess: () => {
        setConfirmDeleteOpen(false);
        routerNavigate(`/classes/${classId}/quizzes`, { replace: true });
      },
      onError: () => {
        // Dialog tetap terbuka; pesan error ditampilkan di dalamnya.
      },
    });
  };

  const startDisabledReason =
    status === 'belum_dibuka'
      ? open
        ? `Kuis belum dibuka. Dapat dikerjakan mulai ${formatDateTimeWithZone(open)}.`
        : 'Kuis belum dibuka.'
      : status === 'ditutup'
        ? 'Kuis telah ditutup. Pengerjaan tidak dapat dimulai lagi.'
        : null;

  return (
    <AppShell onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <nav aria-label="Navigasi kuis">
          <Link
            to={`/classes/${classId}/quizzes`}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            Daftar Kuis
          </Link>
        </nav>

        {query.isLoading ? (
          <section
            className="rounded-2xl border border-outline-variant/40 bg-surface-container p-space-lg space-y-3"
            role="status"
            aria-label="Memuat kuis"
          >
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </section>
        ) : query.isError || !data ? (
          <Alert variant="error" title="Kuis tidak dapat dibuka">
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
                to={`/classes/${classId}/quizzes`}
                className="inline-flex items-center h-8 px-3 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Kembali ke Daftar Kuis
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
                  {status && <QuizWindowBadge status={status} />}
                  {!data.is_published && canManage && <Badge variant="neutral">Draf</Badge>}
                </div>
                <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
                  {data.title}
                </h1>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  {data.course_code} • {data.course_name} • {data.class_name}
                </p>
              </div>

              {canManage && (
                <div className="flex flex-wrap items-center gap-2 mt-space-md">
                  <Link
                    to={`/classes/${classId}/quizzes/${data.id}/edit`}
                    className="inline-flex items-center h-8 px-3 gap-1.5 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      edit
                    </span>
                    Sunting
                  </Link>
                  <Link
                    to={`/classes/${classId}/quizzes/${data.id}/attempts`}
                    className="inline-flex items-center h-8 px-3 gap-1.5 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      grading
                    </span>
                    Roster &amp; Penilaian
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

            {/* ------------------------------------------------- informasi */}
            <section
              aria-label="Informasi kuis"
              className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
            >
              <h2 className="font-title-md text-title-md text-on-surface font-semibold mb-3">
                Informasi Kuis
              </h2>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-surface-container-low px-3 py-2">
                  <dt className="font-label-sm text-label-sm text-on-surface-variant">Durasi</dt>
                  <dd className="font-title-md text-title-md text-on-surface font-semibold">
                    {formatDuration(data.duration_minutes)}
                  </dd>
                </div>
                <div className="rounded-xl bg-surface-container-low px-3 py-2">
                  <dt className="font-label-sm text-label-sm text-on-surface-variant">Dibuka</dt>
                  <dd className="font-title-md text-title-md text-on-surface font-semibold">
                    {open ? formatDateTimeWithZone(open) : '—'}
                  </dd>
                </div>
                <div className="rounded-xl bg-surface-container-low px-3 py-2">
                  <dt className="font-label-sm text-label-sm text-on-surface-variant">Ditutup</dt>
                  <dd className="font-title-md text-title-md text-on-surface font-semibold">
                    {close ? formatDateTimeWithZone(close) : '—'}
                  </dd>
                </div>
                <div className="rounded-xl bg-surface-container-low px-3 py-2">
                  <dt className="font-label-sm text-label-sm text-on-surface-variant">
                    Jumlah soal
                  </dt>
                  <dd className="font-title-md text-title-md text-on-surface font-semibold">
                    {formatNumber(data.question_count)}
                  </dd>
                </div>
                <div className="rounded-xl bg-surface-container-low px-3 py-2">
                  <dt className="font-label-sm text-label-sm text-on-surface-variant">
                    Total poin
                  </dt>
                  <dd className="font-title-md text-title-md text-on-surface font-semibold">
                    {formatNumber(data.total_points, { maximumFractionDigits: 2 })}
                  </dd>
                </div>
                {canManage && (
                  <div className="rounded-xl bg-surface-container-low px-3 py-2">
                    <dt className="font-label-sm text-label-sm text-on-surface-variant">
                      Jumlah percobaan
                    </dt>
                    <dd className="font-title-md text-title-md text-on-surface font-semibold">
                      {formatNumber(data.attempt_count ?? 0)}
                    </dd>
                  </div>
                )}
              </dl>
            </section>

            {/* ------------------------------------------------- instruksi */}
            <section
              aria-label="Instruksi kuis"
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

            {/* ------------------------------------------------- mahasiswa: mulai pengerjaan */}
            {isStudent && (
              <section
                aria-label="Mulai pengerjaan"
                className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
              >
                <h2 className="font-title-md text-title-md text-on-surface font-semibold mb-2">
                  Mulai Pengerjaan
                </h2>
                <ul className="font-body-md text-body-md text-on-surface-variant list-disc pl-5 space-y-1 mb-4">
                  <li>
                    Durasi pengerjaan {formatDuration(data.duration_minutes)} dihitung sejak Anda
                    memulai dan dibatasi waktu tutup kuis.
                  </li>
                  <li>
                    Timer ditegakkan server — jam perangkat tidak memengaruhi sisa waktu Anda.
                  </li>
                  <li>Kuis hanya dapat dikerjakan satu kali.</li>
                </ul>

                {startDisabledReason ? (
                  <p className="font-body-md text-body-md text-on-surface-variant mb-3">
                    {startDisabledReason}
                  </p>
                ) : null}

                {startMutation.isError && (
                  <Alert variant="error" className="mb-3">
                    <p>
                      {startMutation.error instanceof Error
                        ? startMutation.error.message
                        : 'Kuis gagal dimulai.'}
                    </p>
                  </Alert>
                )}

                <Button
                  variant="filled"
                  onClick={handleStart}
                  disabled={!canStart}
                  loading={startMutation.isPending}
                  icon={
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      play_arrow
                    </span>
                  }
                >
                  Mulai Kuis
                </Button>
              </section>
            )}
          </>
        )}

        <ConfirmDialog
          open={confirmDeleteOpen}
          title="Hapus kuis?"
          description={
            deleteMutation.isError
              ? (deleteMutation.error instanceof Error
                  ? deleteMutation.error.message
                  : 'Kuis gagal dihapus.')
              : `Kuis "${data?.title ?? ''}" beserta seluruh soal dan percobaan mahasiswa akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
          }
          confirmLabel="Ya, hapus kuis"
          loading={deleteMutation.isPending}
          onConfirm={handleDelete}
          onCancel={() => setConfirmDeleteOpen(false)}
        />
      </div>
    </AppShell>
  );
}
