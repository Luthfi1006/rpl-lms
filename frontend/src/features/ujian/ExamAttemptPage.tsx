/**
 * features/ujian/ExamAttemptPage.tsx
 *
 * Halaman pengerjaan ujian mahasiswa (Fase 3 MVP 5) — rute
 * `/exam-attempts/:attemptId`.
 *
 * Seluruh mesin pengerjaan (timer server-side, navigator soal, autosave,
 * dialog submit, guard navigasi, tinjauan hasil) berasal dari
 * `features/kuis/components/AttemptWorkspace` milik MVP 4 — modul ujian hanya
 * menyediakan sumber data dan label. Backend tetap menjadi otoritas jendela,
 * deadline, gatekeeping, dan penilaian PG otomatis.
 */
import { Link, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Badge, Button, Skeleton } from '../../components/ui';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import AttemptWorkspace from '../kuis/components/AttemptWorkspace';
import { ATTEMPT_STATUS_META } from '../kuis/lib/quizAttempt';
import { EXAM_ASSESSMENT_META } from './examMeta';
import {
  useExamAttempt,
  useSaveExamAnswers,
  useSubmitExamAttempt,
} from './hooks/useExamAttempt';
import { useExam } from './hooks/useExams';

export default function ExamAttemptPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const legacyNavigate = useLegacyNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const isStudent = role === 'mahasiswa';

  // Query attempt hanya untuk mahasiswa (pemilik attempt); dosen/Admin tidak
  // menyentuh endpoint attempt mahasiswa — pemantauan lewat halaman Monitoring.
  const query = useExamAttempt(isStudent ? attemptId : undefined);
  const data = query.data;
  const attempt = data?.attempt;
  const questions = data?.questions ?? [];
  const examQuery = useExam(attempt?.exam_id);
  const exam = examQuery.data?.exam;

  const saveMutation = useSaveExamAnswers(attemptId);
  const submitMutation = useSubmitExamAttempt(attemptId);

  const backToExamPath = exam
    ? `/classes/${exam.class_id}/exams/${exam.id}`
    : '/dashboard';

  return (
    <AppShell onNavChange={legacyNavigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <nav aria-label="Navigasi ujian">
          <Link
            to={backToExamPath}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            Detail Ujian
          </Link>
        </nav>

        {!isStudent ? (
          <Alert variant="info" title="Halaman pengerjaan khusus mahasiswa">
            <p>
              Dosen dan Admin memantau percobaan melalui halaman Monitoring &amp; Penilaian
              ujian.
            </p>
          </Alert>
        ) : query.isLoading ? (
          <div
            className="grid gap-space-lg lg:grid-cols-[minmax(0,1fr)_20rem]"
            role="status"
            aria-label="Memuat percobaan ujian"
          >
            <div className="rounded-2xl border border-outline-variant/40 bg-surface-container p-space-lg space-y-3">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-24 w-full" />
            </div>
            <div className="rounded-2xl border border-outline-variant/40 bg-surface-container p-space-lg space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          </div>
        ) : query.isError || !attempt ? (
          <Alert variant="error" title="Percobaan ujian tidak dapat dibuka">
            <p>
              {query.error instanceof Error
                ? query.error.message
                : 'Terjadi kesalahan tak terduga.'}
            </p>
            <div className="flex flex-wrap gap-2 mt-space-sm">
              <Button
                variant="outlined"
                size="sm"
                loading={query.isFetching}
                onClick={() => void query.refetch()}
              >
                Coba Lagi
              </Button>
              <Link
                to="/dashboard"
                className="inline-flex items-center h-8 px-3 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors"
              >
                Kembali ke Beranda
              </Link>
            </div>
          </Alert>
        ) : (
          <>
            <header className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg shadow-[0px_1px_3px_rgba(15,23,42,0.08)]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <Badge variant={EXAM_ASSESSMENT_META[attempt.assessment_type].variant}>
                      {EXAM_ASSESSMENT_META[attempt.assessment_type].label}
                    </Badge>
                    <Badge variant={ATTEMPT_STATUS_META[attempt.status].variant}>
                      {ATTEMPT_STATUS_META[attempt.status].label}
                    </Badge>
                  </div>
                  <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
                    {exam?.title ?? `Ujian ${attempt.assessment_type}`}
                  </h1>
                  {exam && (
                    <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                      {exam.course_code} • {exam.course_name} • {exam.class_name}
                    </p>
                  )}
                </div>
              </div>
            </header>

            <AttemptWorkspace
              attemptId={attempt.id}
              status={attempt.status}
              remainingSeconds={attempt.remaining_seconds}
              serverTime={attempt.server_time}
              submittedAt={attempt.submitted_at}
              deadlineAt={attempt.deadline_at}
              score={attempt.score}
              questions={questions}
              answers={data?.answers ?? []}
              onSave={(payload) => saveMutation.mutateAsync(payload)}
              onSubmit={() => submitMutation.mutateAsync()}
              onRefetch={() => void query.refetch()}
              backPath={backToExamPath}
              assessmentLabel="ujian"
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
