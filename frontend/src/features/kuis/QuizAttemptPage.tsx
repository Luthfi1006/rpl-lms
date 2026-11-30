/**
 * features/kuis/QuizAttemptPage.tsx
 *
 * Halaman pengerjaan kuis mahasiswa (Fase 5 MVP 4, Bab 3.5) — rute
 * `/quiz-attempts/:attemptId`.
 *
 * - Sumber data `GET /quiz-attempts/:attemptId`: soal tersanitasi + jawaban
 *   tersimpan (resume setelah refresh) + `remaining_seconds`/`server_time`.
 * - Pilihan ganda (radio) & esai (textarea) dengan navigator soal dan
 *   penanda terjawab/belum/ragu-ragu (ragu-ragu hanya state lokal).
 * - Countdown server-side (QuizCountdown) + resinkronisasi tiap 60 detik
 *   dan saat tab kembali aktif. Mencapai nol → input dikunci & submit
 *   otomatis dipanggil satu kali (backend juga auto-submit lazy).
 * - Autosave: debounce 1,5 detik setelah perubahan, saat pindah soal, dan
 *   tiap 20 detik bila masih ada perubahan. Indikator "Menyimpan…",
 *   "Tersimpan HH.mm", "Gagal menyimpan — coba lagi" disertai retry.
 * - Submit memakai dialog konfirmasi berisi jumlah soal belum dijawab;
 *   setelah terkumpul tampil skor (GRADED) atau status menunggu penilaian
 *   esai (SUBMITTED) beserta tinjauan jawaban.
 * - Guard navigasi: `beforeunload` dan intersepsi tautan internal selama
 *   percobaan masih `IN_PROGRESS`.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Badge, Button, Modal, Skeleton } from '../../components/ui';
import { formatDateTimeWithZone, formatNumber, formatTime } from '../../lib/format';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import type { QuizAttemptAnswer } from '../../types/quiz';
import {
  useQuizAttempt,
  useSaveQuizAnswers,
  useSubmitQuizAttempt,
} from './hooks/useQuizAttempt';
import { useQuiz } from './hooks/useQuizzes';
import EssayQuestion from './components/EssayQuestion';
import MultipleChoiceQuestion from './components/MultipleChoiceQuestion';
import QuestionNavigator from './components/QuestionNavigator';
import QuizCountdown from './components/QuizCountdown';
import SubmitQuizDialog from './components/SubmitQuizDialog';
import {
  ATTEMPT_STATUS_META,
  EMPTY_ANSWER,
  buildSavePayload,
  countUnanswered,
  isAttemptSubmitted,
  toLocalAnswers,
  type LocalQuizAnswer,
} from './lib/quizAttempt';

/** Debounce autosave setelah perubahan jawaban (Bab 3.5). */
export const QUIZ_AUTOSAVE_DEBOUNCE_MS = 1_500;
/** Interval simpan berkala selama masih ada perubahan. */
export const QUIZ_AUTOSAVE_INTERVAL_MS = 20_000;
/** Interval resinkronisasi sisa waktu ke server. */
export const QUIZ_TIME_RESYNC_MS = 60_000;

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

function SaveIndicator({
  state,
  savedAt,
  onRetry,
}: {
  state: SaveState;
  savedAt: Date | null;
  onRetry: () => void;
}) {
  if (state === 'saving') {
    return (
      <p className="font-label-sm text-label-sm text-on-surface-variant" role="status">
        Menyimpan…
      </p>
    );
  }
  if (state === 'saved') {
    return (
      <p className="font-label-sm text-label-sm text-success-ink" role="status">
        Tersimpan {savedAt ? formatTime(savedAt) : ''}
      </p>
    );
  }
  if (state === 'error') {
    return (
      <p className="flex flex-wrap items-center gap-2 font-label-sm text-label-sm text-danger-ink" role="alert">
        Gagal menyimpan — coba lagi
        <Button variant="text" size="sm" onClick={onRetry}>
          Coba lagi
        </Button>
      </p>
    );
  }
  return <p className="font-label-sm text-label-sm text-on-surface-variant">Belum ada perubahan</p>;
}

export default function QuizAttemptPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();
  const legacyNavigate = useLegacyNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const isStudent = role === 'mahasiswa';

  const query = useQuizAttempt(attemptId);
  const data = query.data;
  const attempt = data?.attempt;
  const questions = useMemo(() => data?.questions ?? [], [data]);
  const quizQuery = useQuiz(attempt?.quiz_id);
  const quiz = quizQuery.data?.quiz;

  const saveMutation = useSaveQuizAnswers(attemptId);
  const submitMutation = useSubmitQuizAttempt(attemptId);

  const [answers, setAnswers] = useState<Record<string, LocalQuizAnswer>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [guardPath, setGuardPath] = useState<string | null>(null);

  const answersRef = useRef(answers);
  const dirtyRef = useRef<Set<string>>(new Set());
  const hydratedRef = useRef<string | null>(null);
  const autoSubmitRef = useRef(false);

  const inProgress = attempt?.status === 'IN_PROGRESS';

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  // Hidrasi sekali per percobaan (resume): simpan respons berikutnya tidak
  // menimpa input yang sedang diketik.
  useEffect(() => {
    if (!data) return;
    if (hydratedRef.current === data.attempt.id) return;
    hydratedRef.current = data.attempt.id;
    const initial = toLocalAnswers(data.answers);
    answersRef.current = initial;
    dirtyRef.current = new Set();
    setAnswers(initial);
    setCurrentIndex(0);
    setFlagged(new Set());
  }, [data]);

  const flushSave = useCallback(async (): Promise<boolean> => {
    if (!inProgress) return true;
    const dirtyIds = Array.from(dirtyRef.current);
    if (dirtyIds.length === 0) return true;

    const payload = buildSavePayload(questions, answersRef.current, dirtyIds);
    if (payload.length === 0) {
      dirtyRef.current.clear();
      return true;
    }

    setSaveState('saving');
    try {
      await saveMutation.mutateAsync({ answers: payload });
      dirtyIds.forEach((id) => dirtyRef.current.delete(id));
      setSavedAt(new Date());
      setSaveState('saved');
      return true;
    } catch {
      setSaveState('error');
      return false;
    }
  }, [inProgress, questions, saveMutation]);

  // Autosave debounce setelah perubahan jawaban.
  useEffect(() => {
    if (!inProgress) return undefined;
    const timer = window.setTimeout(() => {
      void flushSave();
    }, QUIZ_AUTOSAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [answers, flushSave, inProgress]);

  // Simpan berkala selama masih ada perubahan yang belum terkirim.
  useEffect(() => {
    if (!inProgress) return undefined;
    const timer = window.setInterval(() => {
      if (dirtyRef.current.size > 0) void flushSave();
    }, QUIZ_AUTOSAVE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [flushSave, inProgress]);

  // Resinkronisasi sisa waktu (60 detik & saat tab kembali aktif).
  const refetchAttempt = query.refetch;
  useEffect(() => {
    if (!inProgress) return undefined;
    const resync = () => {
      void refetchAttempt();
    };
    const timer = window.setInterval(resync, QUIZ_TIME_RESYNC_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') resync();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [inProgress, refetchAttempt]);

  // Peringatan meninggalkan halaman (reload/close).
  useEffect(() => {
    if (!inProgress) return undefined;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [inProgress]);

  // Cegah navigasi keluar lewat tautan internal selama masih mengerjakan.
  useEffect(() => {
    if (!inProgress) return undefined;
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href') ?? '';
      if (!href.startsWith('/')) return;
      event.preventDefault();
      setGuardPath(href);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [inProgress]);

  const updateAnswer = (questionId: string, patch: Partial<LocalQuizAnswer>) => {
    setAnswers((prev) => {
      const next = {
        ...prev,
        [questionId]: { ...(prev[questionId] ?? EMPTY_ANSWER), ...patch },
      };
      answersRef.current = next;
      return next;
    });
    dirtyRef.current.add(questionId);
    if (saveState === 'saved' || saveState === 'error') setSaveState('idle');
  };

  const goToQuestion = (index: number) => {
    if (index < 0 || index >= questions.length || index === currentIndex) return;
    if (dirtyRef.current.size > 0) void flushSave();
    setCurrentIndex(index);
  };

  const toggleFlag = (questionId: string) => {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  const handleSubmit = async () => {
    const saved = await flushSave();
    if (!saved) return;
    try {
      await submitMutation.mutateAsync();
      setSubmitOpen(false);
    } catch {
      void query.refetch();
    }
  };

  const handleExpire = useCallback(() => {
    if (autoSubmitRef.current) return;
    if (attempt?.status !== 'IN_PROGRESS') return;
    autoSubmitRef.current = true;
    setTimedOut(true);
    void (async () => {
      await flushSave();
      try {
        await submitMutation.mutateAsync();
      } catch {
        void refetchAttempt();
      }
    })();
  }, [attempt?.status, flushSave, refetchAttempt, submitMutation]);

  const handleGuardConfirm = async () => {
    const target = guardPath;
    await flushSave();
    setGuardPath(null);
    if (target) navigate(target);
  };

  const unanswered = useMemo(
    () => countUnanswered(questions, answers),
    [answers, questions]
  );

  const backToQuizPath = quiz
    ? `/classes/${quiz.class_id}/quizzes/${quiz.id}`
    : '/dashboard';

  const submitted = isAttemptSubmitted(attempt?.status);

  const answerByQuestionId = useMemo(() => {
    const map = new Map<string, QuizAttemptAnswer>();
    for (const answer of data?.answers ?? []) map.set(answer.question_id, answer);
    return map;
  }, [data]);

  const renderResult = () => (
    <div className="flex flex-col gap-space-lg">
      <section
        aria-label="Hasil kuis"
        className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
      >
        <div className="flex flex-wrap items-center gap-space-xs mb-2">
          <h1 className="font-headline-md text-headline-md text-on-surface font-semibold">
            Kuis selesai
          </h1>
          {attempt && (
            <Badge variant={ATTEMPT_STATUS_META[attempt.status].variant}>
              {ATTEMPT_STATUS_META[attempt.status].label}
            </Badge>
          )}
        </div>

        {attempt?.status === 'GRADED' ? (
          <p className="font-body-md text-body-md text-on-surface-variant">
            Skor akhir Anda:{' '}
            <span className="font-headline-md text-headline-md font-bold text-on-surface">
              {formatNumber(attempt.score ?? 0, { maximumFractionDigits: 2 })}
            </span>{' '}
            / 100
          </p>
        ) : (
          <p className="font-body-md text-body-md text-on-surface-variant">
            Jawaban Anda sudah terkumpul. Skor akhir akan tampil setelah dosen selesai
            menilai soal esai (menunggu penilaian esai).
          </p>
        )}

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-space-md">
          <div className="rounded-xl bg-surface-container-low px-3 py-2">
            <dt className="font-label-sm text-label-sm text-on-surface-variant">Dikumpulkan</dt>
            <dd className="font-label-md text-label-md text-on-surface">
              {attempt?.submitted_at ? formatDateTimeWithZone(attempt.submitted_at) : '—'}
            </dd>
          </div>
          <div className="rounded-xl bg-surface-container-low px-3 py-2">
            <dt className="font-label-sm text-label-sm text-on-surface-variant">Batas waktu</dt>
            <dd className="font-label-md text-label-md text-on-surface">
              {attempt?.deadline_at ? formatDateTimeWithZone(attempt.deadline_at) : '—'}
            </dd>
          </div>
        </dl>

        <div className="mt-space-md">
          <Link
            to={backToQuizPath}
            className="inline-flex items-center gap-1.5 rounded-lg border border-outline px-3 py-2 font-label-md text-label-md text-primary hover:bg-primary/8 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            Kembali ke Detail Kuis
          </Link>
        </div>
      </section>

      <section
        aria-label="Tinjauan jawaban"
        className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg flex flex-col gap-space-lg"
      >
        <h2 className="font-title-md text-title-md text-on-surface font-semibold">
          Tinjauan Jawaban
        </h2>
        {questions.map((question, index) => {
          const saved = answerByQuestionId.get(question.id);
          const local = answers[question.id] ?? EMPTY_ANSWER;

          if (question.type === 'MULTIPLE_CHOICE') {
            return (
              <div key={question.id} className="border-t border-outline-variant/30 pt-space-md first:border-t-0 first:pt-0">
                <MultipleChoiceQuestion
                  question={question}
                  index={index}
                  value={local.selected_option_id ?? saved?.selected_option_id ?? null}
                  onChange={() => undefined}
                  disabled
                  reveal
                  isCorrect={saved?.is_correct}
                  pointsAwarded={saved?.points_awarded}
                />
              </div>
            );
          }

          return (
            <div key={question.id} className="border-t border-outline-variant/30 pt-space-md first:border-t-0 first:pt-0">
              <EssayQuestion
                question={question}
                index={index}
                value={local.answer_text ?? saved?.answer_text ?? ''}
                onChange={() => undefined}
                disabled
                reveal
                pointsAwarded={saved?.points_awarded}
                feedback={saved?.feedback}
              />
            </div>
          );
        })}
      </section>
    </div>
  );

  const renderAttempt = () => {
    const question = questions[currentIndex];
    if (!question) {
      return (
        <Alert variant="warning" title="Kuis belum memiliki soal">
          <p>Hubungi dosen pengampu untuk melengkapi bank soal kuis ini.</p>
        </Alert>
      );
    }

    const answer = answers[question.id] ?? EMPTY_ANSWER;
    const last = currentIndex === questions.length - 1;

    return (
      <div className="grid gap-space-lg lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="flex flex-col gap-space-md min-w-0">
          {timedOut && (
            <Alert variant="warning" title="Waktu habis">
              <p>Waktu pengerjaan telah habis — jawaban Anda sedang dikumpulkan otomatis.</p>
            </Alert>
          )}

          <section
            aria-label="Soal kuis"
            className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <p className="font-label-md text-label-md text-on-surface-variant">
                Soal {currentIndex + 1} dari {formatNumber(questions.length)}
              </p>
              <Button
                variant="text"
                size="sm"
                onClick={() => toggleFlag(question.id)}
                disabled={!inProgress}
                icon={
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {flagged.has(question.id) ? 'bookmark_added' : 'bookmark_add'}
                  </span>
                }
              >
                {flagged.has(question.id) ? 'Batalkan ragu-ragu' : 'Tandai ragu-ragu'}
              </Button>
            </div>

            {question.type === 'MULTIPLE_CHOICE' ? (
              <MultipleChoiceQuestion
                question={question}
                index={currentIndex}
                value={answer.selected_option_id}
                onChange={(optionId) =>
                  updateAnswer(question.id, { selected_option_id: optionId })
                }
                disabled={!inProgress}
              />
            ) : (
              <EssayQuestion
                question={question}
                index={currentIndex}
                value={answer.answer_text ?? ''}
                onChange={(text) => updateAnswer(question.id, { answer_text: text })}
                disabled={!inProgress}
              />
            )}

            <div className="flex items-center justify-between gap-2 mt-space-lg border-t border-outline-variant/30 pt-space-md">
              <Button
                variant="outlined"
                size="sm"
                onClick={() => goToQuestion(currentIndex - 1)}
                disabled={currentIndex === 0}
                icon={
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    chevron_left
                  </span>
                }
              >
                Sebelumnya
              </Button>
              {last ? (
                <Button
                  variant="filled"
                  size="sm"
                  onClick={() => setSubmitOpen(true)}
                  disabled={!inProgress}
                >
                  Selesai &amp; Kumpulkan
                </Button>
              ) : (
                <Button
                  variant="outlined"
                  size="sm"
                  onClick={() => goToQuestion(currentIndex + 1)}
                  icon={
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      chevron_right
                    </span>
                  }
                >
                  Berikutnya
                </Button>
              )}
            </div>
          </section>
        </div>

        <aside className="flex flex-col gap-space-md min-w-0">
          <section
            aria-label="Status pengerjaan"
            className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-md flex flex-col gap-2"
          >
            <SaveIndicator
              state={saveState}
              savedAt={savedAt}
              onRetry={() => void flushSave()}
            />
            <p className="font-label-sm text-label-sm text-on-surface-variant">
              {formatNumber(questions.length - unanswered)}/{formatNumber(questions.length)}{' '}
              soal terjawab
            </p>
          </section>

          <section
            aria-label="Navigasi soal"
            className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-md"
          >
            <h2 className="font-label-md text-label-md text-on-surface font-semibold mb-3">
              Navigator Soal
            </h2>
            <QuestionNavigator
              questions={questions}
              answers={answers}
              flagged={flagged}
              currentIndex={currentIndex}
              onSelect={goToQuestion}
              disabled={!inProgress}
            />
          </section>

          <Button
            variant="filled"
            fullWidth
            onClick={() => setSubmitOpen(true)}
            disabled={!inProgress}
            loading={submitMutation.isPending && !submitOpen}
          >
            Kumpulkan Kuis
          </Button>

          {submitMutation.isError && !submitOpen && (
            <Alert variant="error">
              <p>
                {submitMutation.error instanceof Error
                  ? submitMutation.error.message
                  : 'Kuis gagal dikumpulkan.'}
              </p>
            </Alert>
          )}
        </aside>
      </div>
    );
  };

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
                {inProgress && (
                  <QuizCountdown
                    remainingSeconds={attempt.remaining_seconds}
                    serverTime={attempt.server_time}
                    onExpire={handleExpire}
                  />
                )}
              </div>
            </header>

            {submitted ? renderResult() : renderAttempt()}
          </>
        )}

        <SubmitQuizDialog
          open={submitOpen}
          unansweredCount={unanswered}
          questionCount={questions.length}
          loading={submitMutation.isPending}
          error={
            submitMutation.isError
              ? submitMutation.error instanceof Error
                ? submitMutation.error.message
                : 'Kuis gagal dikumpulkan.'
              : saveState === 'error'
                ? 'Sebagian jawaban belum tersimpan. Coba lagi sebelum mengumpulkan.'
                : null
          }
          onConfirm={() => void handleSubmit()}
          onCancel={() => setSubmitOpen(false)}
        />

        {/* Guard navigasi internal selama percobaan berjalan. */}
        <Modal
          open={Boolean(guardPath)}
          onClose={() => setGuardPath(null)}
          title="Tinggalkan pengerjaan kuis?"
          className="max-w-md"
          footer={
            <>
              <Button variant="text" onClick={() => setGuardPath(null)}>
                Tetap di sini
              </Button>
              <Button variant="danger" onClick={() => void handleGuardConfirm()}>
                Tinggalkan halaman
              </Button>
            </>
          }
        >
          <p>
            Percobaan Anda masih berjalan. Timer tetap berjalan di server meskipun Anda
            meninggalkan halaman ini.
          </p>
        </Modal>
      </div>
    </AppShell>
  );
}
