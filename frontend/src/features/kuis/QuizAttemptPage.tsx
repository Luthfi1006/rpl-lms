/**
 * features/kuis/QuizAttemptPage.tsx
 *
 * Halaman pengerjaan kuis mahasiswa (Fase 5 MVP 4, Bab 3.5) — rute
 * `/quiz-attempts/:attemptId`.
 *
 * Sejak MVP 5 Fase 3, seluruh mesin pengerjaan (timer server-side,
 * navigator soal, autosave, dialog submit, guard navigasi) berada di
 * `components/AttemptWorkspace` agar modul Ujian UTS/UAS memakai logika yang
 * sama. Halaman ini hanya menangani sumber data, header, dan status
 * loading/error:
 * - Sumber data `GET /quiz-attempts/:attemptId`: soal tersanitasi + jawaban
 *   tersimpan (resume setelah refresh) + `remaining_seconds`/`server_time`.
 * - Submit memakai dialog konfirmasi; setelah terkumpul tampil skor (GRADED)
 *   atau status menunggu penilaian esai (SUBMITTED) beserta tinjauan jawaban.
 */
import { Link, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Badge, Button, Skeleton } from '../../components/ui';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import {
  useQuizAttempt,
  useSaveQuizAnswers,
  useSubmitQuizAttempt,
} from './hooks/useQuizAttempt';
import { useQuiz } from './hooks/useQuizzes';
import { ATTEMPT_STATUS_META } from './lib/quizAttempt';
import AttemptWorkspace from './components/AttemptWorkspace';

export {
  ATTEMPT_AUTOSAVE_DEBOUNCE_MS as QUIZ_AUTOSAVE_DEBOUNCE_MS,
  ATTEMPT_AUTOSAVE_INTERVAL_MS as QUIZ_AUTOSAVE_INTERVAL_MS,
  ATTEMPT_TIME_RESYNC_MS as QUIZ_TIME_RESYNC_MS,
} from './components/AttemptWorkspace';

export default function QuizAttemptPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const legacyNavigate = useLegacyNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const isStudent = role === 'mahasiswa';

  const query = useQuizAttempt(attemptId);
  const data = query.data;
  const attempt = data?.attempt;
  const questions = data?.questions ?? [];
  const quizQuery = useQuiz(attempt?.quiz_id);
  const quiz = quizQuery.data?.quiz;

  const saveMutation = useSaveQuizAnswers(attemptId);
  const submitMutation = useSubmitQuizAttempt(attemptId);

  const backToQuizPath = quiz
    ? `/classes/${quiz.class_id}/quizzes/${quiz.id}`
    : '/dashboard';

  return (
    <AppShell onNavChange={legacyNavigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <nav aria-label="Navigasi kuis">
          <Link
            to={backToQuizPath}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            Detail Kuis
          </Link>
        </nav>

        {!isStudent ? (
          <Alert variant="info" title="Halaman pengerjaan khusus mahasiswa">
            <p>
              Dosen dan Admin memantau percobaan melalui halaman Roster &amp; Penilaian kuis.
            </p>
          </Alert>
        ) : query.isLoading ? (
          <div
            className="grid gap-space-lg lg:grid-cols-[minmax(0,1fr)_20rem]"
            role="status"
            aria-label="Memuat percobaan kuis"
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
          <Alert variant="error" title="Percobaan kuis tidak dapat dibuka">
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
                className="inline-flex items-center h-8 px-3 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
                    <span className="font-caption text-caption uppercase tracking-wider font-bold text-on-surface-variant">
                      Pengerjaan Kuis
                    </span>
                    <Badge variant={ATTEMPT_STATUS_META[attempt.status].variant}>
                      {ATTEMPT_STATUS_META[attempt.status].label}
                    </Badge>
                  </div>
                  <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
                    {quiz?.title ?? 'Kuis'}
                  </h1>
                  {quiz && (
                    <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                      {quiz.course_code} • {quiz.course_name} • {quiz.class_name}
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
              backPath={backToQuizPath}
              assessmentLabel="kuis"
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
