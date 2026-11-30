/**
 * features/ujian/ExamDetailPage.tsx
 *
 * Detail / lembar ujian UTS/UAS (Fase 3 MVP 5) — rute
 * `/classes/:classId/exams/:examId`.
 *
 * - Mahasiswa: instruksi, durasi, jendela waktu (waktu server), prasyarat
 *   kehadiran dari `GET /classes/:classId/exams/:examId/eligibility`, dan
 *   tombol Mulai Ujian. Tombol hanya aktif bila backend menyatakan
 *   `eligible === true` DAN jendela berlangsung — fail-closed bila
 *   eligibility gagal dimuat. `POST /exams/:id/attempts` dapat menolak 403
 *   dengan objek eligibility pada `error.data`; pesan penolakan menjelaskan
 *   cara memenuhi syarat.
 * - Dosen pengampu/Admin: metadata, jumlah soal/percobaan, tautan kelola
 *   (setup ujian) dan monitoring peserta.
 *
 * Pengerjaan memakai halaman `/exam-attempts/:attemptId` yang memakai ulang
 * seluruh komponen attempt kuis MVP 4.
 */
import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Badge, Button, Skeleton } from '../../components/ui';
import { formatDateTimeWithZone, formatNumber } from '../../lib/format';
import { serverNow } from '../../lib/serverTime';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { formatDuration, parseApiDate, quizWindowStatus } from '../kuis/quizMeta';
import QuizWindowBadge from '../kuis/components/QuizWindowBadge';
import EligibilityGate from './components/EligibilityGate';
import {
  describeExamStartError,
  EXAM_ASSESSMENT_META,
  readEligibilityFromError,
} from './examMeta';
import { useExamEligibility } from './hooks/useEligibility';
import { useExam, useStartExamAttempt } from './hooks/useExams';

export default function ExamDetailPage() {
  const { classId, examId } = useParams<{ classId: string; examId: string }>();
  const navigate = useLegacyNavigate();
  const routerNavigate = useNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const isStudent = role === 'mahasiswa';
  const canManage = role === 'dosen' || role === 'admin';

  const query = useExam(examId);
  const data = query.data?.exam;
  const eligibilityQuery = useExamEligibility(
    isStudent ? classId : undefined,
    isStudent ? examId : undefined
  );
  const startMutation = useStartExamAttempt(examId);

  const now = useMemo(() => serverNow(), [query.data]);
  const status = data ? quizWindowStatus(data, now) : null;
  const open = data ? parseApiDate(data.open_at) : null;
  const close = data ? parseApiDate(data.close_at) : null;

  const eligibility = eligibilityQuery.data ?? null;
  const eligibilityReady = isStudent && eligibility?.eligible === true;

  const canStart =
    isStudent && !!data && data.is_published && status === 'berlangsung' && eligibilityReady;

  const startError = startMutation.isError
    ? describeExamStartError(startMutation.error, eligibility)
    : null;
  const startErrorEligibility = readEligibilityFromError(startMutation.error);

  const handleStart = () => {
    if (!examId) return;
    startMutation.mutate(undefined, {
      onSuccess: (result) => {
        routerNavigate(`/exam-attempts/${result.attempt.id}`);
      },
      onError: () => {
        // Segarkan kelayakan agar alasan penolakan terbaru dari backend tampil.
        void eligibilityQuery.refetch();
      },
    });
  };

  const startDisabledReason = !isStudent
    ? null
    : status === 'belum_dibuka'
      ? open
        ? `Ujian belum dibuka. Dapat dikerjakan mulai ${formatDateTimeWithZone(open)}.`
        : 'Ujian belum dibuka.'
      : status === 'ditutup'
        ? 'Ujian telah ditutup. Pengerjaan tidak dapat dimulai lagi.'
        : !eligibility
          ? 'Kelayakan belum dapat diverifikasi.'
          : !eligibility.eligible
            ? 'Anda belum memenuhi syarat kehadiran untuk ujian ini.'
            : null;

  return (
    <AppShell onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <nav aria-label="Navigasi ujian">
          <Link
            to={`/classes/${classId}/exams`}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            Daftar Ujian
          </Link>
        </nav>

        {query.isLoading ? (
          <section
            className="rounded-2xl border border-outline-variant/40 bg-surface-container p-space-lg space-y-3"
            role="status"
            aria-label="Memuat ujian"
          >
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </section>
        ) : query.isError || !data ? (
          <Alert variant="error" title="Ujian tidak dapat dibuka">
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
                to={`/classes/${classId}/exams`}
                className="inline-flex items-center h-8 px-3 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors"
              >
                Kembali ke Daftar Ujian
              </Link>
            </div>
          </Alert>
        ) : (
          <>
            <header className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg shadow-[0px_1px_3px_rgba(15,23,42,0.08)]">
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-space-xs">
                  <Badge variant={EXAM_ASSESSMENT_META[data.assessment_type].variant}>
                    {EXAM_ASSESSMENT_META[data.assessment_type].label}
                  </Badge>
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
                    to={`/classes/${classId}/exams/${data.id}/edit`}
                    className="inline-flex items-center h-8 px-3 gap-1.5 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      edit
                    </span>
                    Kelola Ujian
                  </Link>
                  <Link
                    to={`/classes/${classId}/exams/${data.id}/monitor`}
                    className="inline-flex items-center h-8 px-3 gap-1.5 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      monitor_heart
                    </span>
                    Monitoring &amp; Penilaian
                  </Link>
                </div>
              )}
            </header>

            <section
              aria-label="Informasi ujian"
              className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
            >
              <h2 className="font-title-md text-title-md text-on-surface font-semibold mb-3">
                Informasi Ujian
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

            <section
              aria-label="Instruksi ujian"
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

            {isStudent && (
              <>
                <EligibilityGate
                  eligibility={eligibility}
                  loading={eligibilityQuery.isLoading}
                  error={eligibilityQuery.error}
                  onRetry={() => void eligibilityQuery.refetch()}
                />

                <section
                  aria-label="Mulai pengerjaan ujian"
                  className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
                >
                  <h2 className="font-title-md text-title-md text-on-surface font-semibold mb-2">
                    Mulai Pengerjaan
                  </h2>
                  <ul className="font-body-md text-body-md text-on-surface-variant list-disc pl-5 space-y-1 mb-4">
                    <li>
                      Durasi pengerjaan {formatDuration(data.duration_minutes)} dihitung sejak
                      Anda memulai dan dibatasi waktu tutup ujian.
                    </li>
                    <li>
                      Timer ditegakkan server — jam perangkat tidak memengaruhi sisa waktu Anda.
                    </li>
                    <li>Ujian hanya dapat dikerjakan satu kali.</li>
                  </ul>

                  {startDisabledReason && (
                    <p
                      id="exam-start-reason"
                      aria-live="polite"
                      className="font-body-md text-body-md text-on-surface-variant mb-3"
                    >
                      {startDisabledReason}
                    </p>
                  )}

                  {startError && (
                    <Alert variant="error" title={startError.title} className="mb-3">
                      <p>{startError.message}</p>
                      {startError.guidance && (
                        <p className="mt-1 font-body-sm text-body-sm">{startError.guidance}</p>
                      )}
                    </Alert>
                  )}

                  {startErrorEligibility && (
                    <EligibilityGate
                      eligibility={startErrorEligibility}
                      className="mb-3"
                    />
                  )}

                  <Button
                    variant="filled"
                    onClick={handleStart}
                    disabled={!canStart}
                    loading={startMutation.isPending}
                    aria-describedby={startDisabledReason ? 'exam-start-reason' : undefined}
                    icon={
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        play_arrow
                      </span>
                    }
                  >
                    Mulai Ujian
                  </Button>
                </section>
              </>
            )}

            {canManage && data.is_published && (
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Prasyarat kehadiran dievaluasi backend per mahasiswa saat memulai ujian; ambang
                efektif berasal dari konfigurasi Admin.
              </p>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
