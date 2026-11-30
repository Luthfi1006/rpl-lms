/**
 * features/kuis/components/AttemptWorkspace.tsx
 *
 * Ruang pengerjaan ujian/kuis bersama (diekstrak dari QuizAttemptPage pada
 * MVP 5 Fase 3) agar modul Ujian TIDAK menduplikasi logika timer, autosave,
 * navigator soal, dan dialog submit milik kuis MVP 4:
 *
 * - Autosave: debounce 1,5 detik setelah perubahan, saat pindah soal, dan
 *   tiap 20 detik bila masih ada perubahan. Indikator status simpan + retry.
 * - Countdown server-side (`QuizCountdown`) dengan resinkronisasi 60 detik
 *   dan saat tab kembali aktif. Mencapai nol → input dikunci & submit
 *   otomatis sekali (backend juga auto-submit lazy).
 * - Submit memakai dialog konfirmasi berisi jumlah soal belum dijawab;
 *   hasil menampilkan skor (GRADED) atau status menunggu penilaian esai.
 * - Guard navigasi `beforeunload` + intersepsi tautan internal selama
 *   percobaan `IN_PROGRESS`.
 *
 * Komponen ini murni presentasional + state klien; seluruh keputusan
 * buka/tutup/deadline tetap ditegakkan backend.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { Alert, Badge, Button, Modal } from '../../../components/ui';
import { formatDateTimeWithZone, formatNumber, formatTime } from '../../../lib/format';
import type {
  QuizAttemptAnswer,
  QuizAttemptStatus,
  QuizQuestion,
  SaveQuizAnswersPayload,
} from '../../../types/quiz';
import {
  ATTEMPT_STATUS_META,
  EMPTY_ANSWER,
  buildSavePayload,
  countUnanswered,
  isAttemptSubmitted,
  toLocalAnswers,
  type LocalQuizAnswer,
} from '../lib/quizAttempt';
import EssayQuestion from './EssayQuestion';
import MultipleChoiceQuestion from './MultipleChoiceQuestion';
import QuestionNavigator from './QuestionNavigator';
import QuizCountdown from './QuizCountdown';
import SubmitQuizDialog from './SubmitQuizDialog';

/** Debounce autosave setelah perubahan jawaban. */
export const ATTEMPT_AUTOSAVE_DEBOUNCE_MS = 1_500;
/** Interval simpan berkala selama masih ada perubahan. */
export const ATTEMPT_AUTOSAVE_INTERVAL_MS = 20_000;
/** Interval resinkronisasi sisa waktu ke server. */
export const ATTEMPT_TIME_RESYNC_MS = 60_000;

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export interface AttemptWorkspaceProps {
  attemptId: string;
  status: QuizAttemptStatus;
  remainingSeconds: number;
  serverTime: string | null;
  submittedAt: string | null;
  deadlineAt: string | null;
  score: number | null;
  questions: QuizQuestion[];
  answers: QuizAttemptAnswer[];
  /** Simpan jawaban parsial (dilempar bila gagal agar indikator retry aktif). */
  onSave: (payload: SaveQuizAnswersPayload) => Promise<unknown>;
  /** Kumpulkan percobaan (dilempar bila gagal). */
  onSubmit: () => Promise<unknown>;
  /** Muat ulang detail percobaan (resinkronisasi timer / setelah error). */
  onRefetch: () => void;
  /** Tautan kembali dari tampilan hasil. */
  backPath: string;
  /** Label aktivitas: memengaruhi judul dialog/heading. */
  assessmentLabel: 'kuis' | 'ujian';
}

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
      <p
        className="flex flex-wrap items-center gap-2 font-label-sm text-label-sm text-danger-ink"
        role="alert"
      >
        Gagal menyimpan — coba lagi
        <Button variant="text" size="sm" onClick={onRetry}>
          Coba lagi
        </Button>
      </p>
    );
  }
  return <p className="font-label-sm text-label-sm text-on-surface-variant">Belum ada perubahan</p>;
}

export default function AttemptWorkspace({
  attemptId,
  status,
  remainingSeconds,
  serverTime,
  submittedAt,
  deadlineAt,
  score,
  questions,
  answers: serverAnswers,
  onSave,
  onSubmit,
  onRefetch,
  backPath,
  assessmentLabel,
}: AttemptWorkspaceProps) {
  const navigate = useNavigate();
  const assessmentTitle = assessmentLabel === 'ujian' ? 'Ujian' : 'Kuis';

  const [answers, setAnswers] = useState<Record<string, LocalQuizAnswer>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [guardPath, setGuardPath] = useState<string | null>(null);

  const answersRef = useRef(answers);
  const dirtyRef = useRef<Set<string>>(new Set());
  const hydratedRef = useRef<string | null>(null);
  const autoSubmitRef = useRef(false);

  const inProgress = status === 'IN_PROGRESS';

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  // Hidrasi sekali per percobaan (resume): respons simpan berikutnya tidak
  // menimpa input yang sedang diketik.
  useEffect(() => {
    if (hydratedRef.current === attemptId) return;
    hydratedRef.current = attemptId;
    const initial = toLocalAnswers(serverAnswers);
    answersRef.current = initial;
    dirtyRef.current = new Set();
    setAnswers(initial);
    setCurrentIndex(0);
    setFlagged(new Set());
  }, [attemptId, serverAnswers]);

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
      await onSave({ answers: payload });
      dirtyIds.forEach((id) => dirtyRef.current.delete(id));
      setSavedAt(new Date());
      setSaveState('saved');
      return true;
    } catch {
      setSaveState('error');
      return false;
    }
  }, [inProgress, questions, onSave]);

  // Autosave debounce setelah perubahan jawaban.
  useEffect(() => {
    if (!inProgress) return undefined;
    const timer = window.setTimeout(() => {
      void flushSave();
    }, ATTEMPT_AUTOSAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [answers, flushSave, inProgress]);

  // Simpan berkala selama masih ada perubahan yang belum terkirim.
  useEffect(() => {
    if (!inProgress) return undefined;
    const timer = window.setInterval(() => {
      if (dirtyRef.current.size > 0) void flushSave();
    }, ATTEMPT_AUTOSAVE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [flushSave, inProgress]);

  // Resinkronisasi sisa waktu (60 detik & saat tab kembali aktif).
  useEffect(() => {
    if (!inProgress) return undefined;
    const resync = () => onRefetch();
    const timer = window.setInterval(resync, ATTEMPT_TIME_RESYNC_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') resync();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [inProgress, onRefetch]);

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

  const runSubmit = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onSubmit();
      setSubmitOpen(false);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : `${assessmentTitle} gagal dikumpulkan.`
      );
      onRefetch();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    const saved = await flushSave();
    if (!saved) {
      setSubmitError('Sebagian jawaban belum tersimpan. Coba lagi sebelum mengumpulkan.');
      return;
    }
    await runSubmit();
  };

  const handleExpire = useCallback(() => {
    if (autoSubmitRef.current) return;
    if (status !== 'IN_PROGRESS') return;
    autoSubmitRef.current = true;
    setTimedOut(true);
    void (async () => {
      await flushSave();
      setSubmitting(true);
      try {
        await onSubmit();
      } catch {
        onRefetch();
      } finally {
        setSubmitting(false);
      }
    })();
  }, [flushSave, onRefetch, onSubmit, status]);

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

  const submitted = isAttemptSubmitted(status);

  const answerByQuestionId = useMemo(() => {
    const map = new Map<string, QuizAttemptAnswer>();
    for (const answer of serverAnswers) map.set(answer.question_id, answer);
    return map;
  }, [serverAnswers]);

  const renderResult = () => (
    <div className="flex flex-col gap-space-lg">
      <section
        aria-label={`Hasil ${assessmentLabel}`}
        className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
      >
        <div className="flex flex-wrap items-center gap-space-xs mb-2">
          <h1 className="font-headline-md text-headline-md text-on-surface font-semibold">
            {assessmentTitle} selesai
          </h1>
          <Badge variant={ATTEMPT_STATUS_META[status].variant}>
            {ATTEMPT_STATUS_META[status].label}
          </Badge>
        </div>

        {status === 'GRADED' ? (
          <p className="font-body-md text-body-md text-on-surface-variant">
            Skor akhir Anda:{' '}
            <span className="font-headline-md text-headline-md font-bold text-on-surface">
              {formatNumber(score ?? 0, { maximumFractionDigits: 2 })}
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
              {submittedAt ? formatDateTimeWithZone(submittedAt) : '—'}
            </dd>
          </div>
          <div className="rounded-xl bg-surface-container-low px-3 py-2">
            <dt className="font-label-sm text-label-sm text-on-surface-variant">Batas waktu</dt>
            <dd className="font-label-md text-label-md text-on-surface">
              {deadlineAt ? formatDateTimeWithZone(deadlineAt) : '—'}
            </dd>
          </div>
        </dl>

        <div className="mt-space-md">
          <Link
            to={backPath}
            className="inline-flex items-center gap-1.5 rounded-lg border border-outline px-3 py-2 font-label-md text-label-md text-primary hover:bg-primary/8 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            Kembali ke Detail {assessmentTitle}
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
              <div
                key={question.id}
                className="border-t border-outline-variant/30 pt-space-md first:border-t-0 first:pt-0"
              >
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
            <div
              key={question.id}
              className="border-t border-outline-variant/30 pt-space-md first:border-t-0 first:pt-0"
            >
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
        <Alert variant="warning" title={`${assessmentTitle} belum memiliki soal`}>
          <p>Hubungi dosen pengampu untuk melengkapi bank soal {assessmentLabel} ini.</p>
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
            aria-label={`Soal ${assessmentLabel}`}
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
            {inProgress && (
              <QuizCountdown
                remainingSeconds={remainingSeconds}
                serverTime={serverTime}
                onExpire={handleExpire}
              />
            )}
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
            loading={submitting && !submitOpen}
          >
            Kumpulkan {assessmentTitle}
          </Button>

          {submitError && !submitOpen && (
            <Alert variant="error">
              <p>{submitError}</p>
            </Alert>
          )}
        </aside>
      </div>
    );
  };

  return (
    <>
      {submitted ? renderResult() : renderAttempt()}

      <SubmitQuizDialog
        open={submitOpen}
        assessmentLabel={assessmentLabel}
        unansweredCount={unanswered}
        questionCount={questions.length}
        loading={submitting}
        error={
          submitError ??
          (saveState === 'error'
            ? 'Sebagian jawaban belum tersimpan. Coba lagi sebelum mengumpulkan.'
            : null)
        }
        onConfirm={() => void handleSubmit()}
        onCancel={() => setSubmitOpen(false)}
      />

      {/* Guard navigasi internal selama percobaan berjalan. */}
      <Modal
        open={Boolean(guardPath)}
        onClose={() => setGuardPath(null)}
        title={`Tinggalkan pengerjaan ${assessmentLabel}?`}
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
    </>
  );
}
