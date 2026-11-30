/**
 * features/kuis/QuizEditorPage.tsx
 *
 * Editor Kuis & Bank Soal — Fase 4 MVP 4 (Bab 3.4, FR-025 & FR-040).
 * Satu komponen dengan dua mode:
 * - `create` (rute `/classes/:classId/meetings/:meetingId/quizzes/new`,
 *   guard dosen/Admin): form kuis baru → `POST /meetings/:meetingId/quizzes`
 *   → navigasi ke halaman sunting kuis yang dibuat. Backend menolak
 *   pertemuan ujian (400) dan kuis baru selalu draft.
 * - `edit` (rute `/classes/:classId/quizzes/:quizId/edit`, guard
 *   dosen/Admin): metadata kuis (`PUT /quizzes/:id`), bank soal
 *   (tambah/ubah/hapus & urutkan via endpoint soal), publikasi
 *   (`PATCH /quizzes/:id/publish` dengan konfirmasi dampak notifikasi),
 *   dan hapus kuis (`DELETE /quizzes/:id`, konfirmasi destruktif).
 *
 * Validasi klien `lib/quizValidation.ts` disamakan DTO backend; error 400
 * per field dipetakan ke input terkait, 409 (sudah ada percobaan mahasiswa)
 * ditampilkan sebagai pesan yang jelas. Waktu jendela memakai acuan server
 * (`serverNow()`), dikirim sebagai ISO ber-offset (`toIsoOffset`).
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Badge, Button, ConfirmDialog, Modal, Skeleton } from '../../components/ui';
import { formatNumber } from '../../lib/format';
import { serverNow } from '../../lib/serverTime';
import { useLegacyNavigate } from '../../routes/legacy';
import type { HttpApiError } from '../../types/api';
import type { QuizDetail, QuizQuestion } from '../../types/quiz';
import QuestionEditor from './components/QuestionEditor';
import QuizWindowBadge from './components/QuizWindowBadge';
import {
  useAddQuestion,
  useCreateQuiz,
  useDeleteQuestion,
  usePublishQuiz,
  useUpdateQuestion,
  useUpdateQuiz,
} from './hooks/useQuizEditor';
import { useDeleteQuiz, useQuiz } from './hooks/useQuizzes';
import { quizWindowStatus } from './quizMeta';
import {
  buildReorderSteps,
  isoToLocalInput,
  localInputToIso,
  validateQuizForm,
  type QuizFormErrors,
  type QuizFormValues,
} from './lib/quizValidation';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/** Peta field error backend → field form kuis. */
const QUIZ_FIELD_MAP: Record<string, keyof QuizFormErrors> = {
  title: 'title',
  instructions: 'instructions',
  duration_minutes: 'duration',
  open_at: 'openAt',
  close_at: 'closeAt',
};

type QuestionModal =
  | { mode: 'create' }
  | { mode: 'edit'; question: QuizQuestion }
  | null;

/** Nilai form kuis default (mode buat): mulai jam penuh berikutnya +7 hari. */
function defaultQuizFormValues(): QuizFormValues {
  const base = serverNow();
  base.setMinutes(0, 0, 0);
  const open = new Date(base.getTime() + 7 * DAY_MS + HOUR_MS);
  const close = new Date(open.getTime() + 2 * HOUR_MS);
  return {
    title: '',
    instructions: '',
    duration: '60',
    openAt: isoToLocalInput(open.toISOString()),
    closeAt: isoToLocalInput(close.toISOString()),
  };
}

/** Nilai form kuis dari detail API (mode sunting). */
function quizFormValuesFromDetail(quiz: QuizDetail): QuizFormValues {
  return {
    title: quiz.title,
    instructions: quiz.instructions ?? '',
    duration: String(quiz.duration_minutes),
    openAt: isoToLocalInput(quiz.open_at),
    closeAt: isoToLocalInput(quiz.close_at),
  };
}

export default function QuizEditorPage({ mode }: { mode: 'create' | 'edit' }) {
  const { classId = '', meetingId = '', quizId = '' } = useParams<{
    classId: string;
    meetingId: string;
    quizId: string;
  }>();
  const navigate = useLegacyNavigate();
  const routerNavigate = useNavigate();

  const detailQuery = useQuiz(mode === 'edit' ? quizId : undefined);
  const quiz = detailQuery.data?.quiz;

  // Status jendela memakai waktu server terkoreksi offset; dihitung ulang
  // saat detail berganti.
  const now = useMemo(() => serverNow(), [detailQuery.data]);

  // ------------------------------------------------------------- form kuis
  const [values, setValues] = useState<QuizFormValues>(() =>
    mode === 'create' ? defaultQuizFormValues() : {
      title: '',
      instructions: '',
      duration: '',
      openAt: '',
      closeAt: '',
    }
  );
  const [errors, setErrors] = useState<QuizFormErrors>({});

  // Mode sunting: isi form setiap kali detail berganti (refetch setelah
  // mutasi soal tidak menimpa suntaan yang belum disimpan — hanya isi awal).
  const [hydratedQuizId, setHydratedQuizId] = useState<string | null>(null);
  useEffect(() => {
    if (mode === 'edit' && quiz && hydratedQuizId !== quiz.id) {
      setValues(quizFormValuesFromDetail(quiz));
      setErrors({});
      setHydratedQuizId(quiz.id);
    }
  }, [mode, quiz, hydratedQuizId]);

  const createMutation = useCreateQuiz();
  const updateMutation = useUpdateQuiz(mode === 'edit' ? quizId : undefined);
  const publishMutation = usePublishQuiz(mode === 'edit' ? quizId : undefined);
  const deleteMutation = useDeleteQuiz(classId);
  const addQuestionMutation = useAddQuestion(mode === 'edit' ? quizId : undefined);
  const updateQuestionMutation = useUpdateQuestion(mode === 'edit' ? quizId : undefined);
  const deleteQuestionMutation = useDeleteQuestion(mode === 'edit' ? quizId : undefined);

  const savingMeta = createMutation.isPending || updateMutation.isPending;

  const patchValues = (changes: Partial<QuizFormValues>) => {
    setValues((prev) => ({ ...prev, ...changes }));
  };

  /** Terapkan error 400 per field dari backend ke form kuis. */
  const applyQuizApiErrors = (error: unknown) => {
    const apiError = error as HttpApiError;
    const next: QuizFormErrors = {};
    for (const fieldError of apiError.errors ?? []) {
      const key = QUIZ_FIELD_MAP[fieldError.field];
      if (key && !next[key]) next[key] = fieldError.message;
    }
    setErrors(next);
  };

  const handleSubmitMeta = () => {
    const nextErrors = validateQuizForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      title: values.title.trim(),
      instructions:
        values.instructions.trim().length > 0 ? values.instructions.trim() : undefined,
      duration_minutes: Number(values.duration),
      open_at: localInputToIso(values.openAt) ?? '',
      close_at: localInputToIso(values.closeAt) ?? '',
    };

    if (mode === 'create') {
      createMutation.mutate(
        { meetingId, payload },
        {
          onSuccess: (result) => {
            routerNavigate(`/classes/${classId}/quizzes/${result.quiz.id}/edit`, {
              replace: true,
            });
          },
          onError: (error) => applyQuizApiErrors(error),
        }
      );
    } else {
      updateMutation.mutate(payload, {
        onError: (error) => applyQuizApiErrors(error),
      });
    }
  };

  // -------------------------------------------------------------- publikasi
  const [confirmPublish, setConfirmPublish] = useState<null | 'publish' | 'unpublish'>(null);
  const [confirmDeleteQuiz, setConfirmDeleteQuiz] = useState(false);

  const handlePublish = () => {
    if (!quiz) return;
    const target = confirmPublish === 'publish';
    publishMutation.mutate(target, {
      onSuccess: () => setConfirmPublish(null),
      onError: () => {
        // Dialog tetap terbuka; pesan error ditampilkan di dalamnya.
      },
    });
  };

  const handleDeleteQuiz = () => {
    if (!quiz) return;
    deleteMutation.mutate(quiz.id, {
      onSuccess: () => {
        setConfirmDeleteQuiz(false);
        routerNavigate(`/classes/${classId}/quizzes`, { replace: true });
      },
      onError: () => {
        // Dialog tetap terbuka; pesan error ditampilkan di dalamnya.
      },
    });
  };

  // ------------------------------------------------------------- bank soal
  const [questionModal, setQuestionModal] = useState<QuestionModal>(null);
  const [questionModalError, setQuestionModalError] = useState<string | null>(null);
  const [questionToDelete, setQuestionToDelete] = useState<QuizQuestion | null>(null);
  const [reorderError, setReorderError] = useState<string | null>(null);

  const questions = useMemo(
    () => (quiz ? [...quiz.questions].sort((a, b) => a.order_index - b.order_index) : []),
    [quiz]
  );
  const totalPoints = useMemo(
    () => questions.reduce((sum, question) => sum + question.points, 0),
    [questions]
  );
  const hasAttempts = (quiz?.attempt_count ?? 0) > 0;

  const closeQuestionModal = () => {
    setQuestionModal(null);
    setQuestionModalError(null);
  };

  const handleSubmitQuestion = (payload: Record<string, unknown>) => {
    setQuestionModalError(null);
    if (questionModal?.mode === 'edit') {
      updateQuestionMutation.mutate(
        { questionId: questionModal.question.id, payload },
        {
          onSuccess: closeQuestionModal,
          onError: (error) => setQuestionModalError(error.message),
        }
      );
    } else {
      addQuestionMutation.mutate(payload as never, {
        onSuccess: closeQuestionModal,
        onError: (error) => setQuestionModalError(error.message),
      });
    }
  };

  const handleDeleteQuestion = () => {
    if (!questionToDelete) return;
    deleteQuestionMutation.mutate(questionToDelete.id, {
      onSuccess: () => setQuestionToDelete(null),
      onError: () => {
        // Dialog tetap terbuka; pesan error ditampilkan di dalamnya.
      },
    });
  };

  /** Urutkan soal: langkah berurutan aman unique constraint `order_index`. */
  const handleMoveQuestion = async (index: number, direction: 'up' | 'down') => {
    setReorderError(null);
    const steps = buildReorderSteps(questions, index, direction);
    try {
      for (const step of steps) {
        await updateQuestionMutation.mutateAsync({
          questionId: step.questionId,
          payload: { order_index: step.order_index },
        });
      }
    } catch (error) {
      setReorderError(error instanceof Error ? error.message : 'Gagal mengurutkan soal.');
    }
  };

  // ------------------------------------------------------------------ render
  const backLink =
    mode === 'edit' && quiz
      ? `/classes/${classId}/quizzes/${quiz.id}`
      : `/classes/${classId}/meetings/${meetingId}`;

  const backLabel = mode === 'edit' ? 'Detail Kuis' : 'Detail Pertemuan';

  const renderMetaForm = () => (
    <section
      aria-label="Form kuis"
      className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="font-title-md text-title-md text-on-surface font-semibold">
          {mode === 'create' ? 'Kuis Baru' : 'Informasi Kuis'}
        </h2>
      </div>

      {(createMutation.isError || updateMutation.isError) && Object.keys(errors).length === 0 && (
        <Alert variant="error" title="Kuis gagal disimpan" className="mb-4">
          <p>
            {(createMutation.error ?? updateMutation.error) instanceof Error
              ? (createMutation.error ?? updateMutation.error)!.message
              : 'Terjadi kesalahan tak terduga.'}
          </p>
        </Alert>
      )}

      <form
        className="flex flex-col gap-space-md"
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmitMeta();
        }}
        noValidate
      >
        <div>
          <label
            htmlFor="quiz-title"
            className="font-label-md text-label-md text-on-surface-variant"
          >
            Judul kuis <span aria-hidden="true" className="text-error ml-0.5">*</span>
          </label>
          <input
            id="quiz-title"
            type="text"
            value={values.title}
            onChange={(event) => patchValues({ title: event.target.value })}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? 'quiz-title-error' : undefined}
            className={`mt-1.5 w-full h-11 rounded-xl bg-surface-container-low border px-3.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-primary ${
              errors.title ? 'border-error' : 'border-outline-variant hover:border-on-surface-variant'
            }`}
          />
          {errors.title ? (
            <p id="quiz-title-error" role="alert" className="font-body-sm text-body-sm text-error mt-1">
              {errors.title}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="quiz-instructions"
            className="font-label-md text-label-md text-on-surface-variant"
          >
            Instruksi <span className="font-normal">(opsional)</span>
          </label>
          <textarea
            id="quiz-instructions"
            value={values.instructions}
            onChange={(event) => patchValues({ instructions: event.target.value })}
            rows={3}
            aria-invalid={errors.instructions ? true : undefined}
            aria-describedby={errors.instructions ? 'quiz-instructions-error' : undefined}
            className={`mt-1.5 w-full rounded-xl bg-surface-container-low border px-3.5 py-2.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-primary ${
              errors.instructions
                ? 'border-error'
                : 'border-outline-variant hover:border-on-surface-variant'
            }`}
          />
          {errors.instructions ? (
            <p
              id="quiz-instructions-error"
              role="alert"
              className="font-body-sm text-body-sm text-error mt-1"
            >
              {errors.instructions}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-md">
          <label htmlFor="quiz-duration" className="flex flex-col gap-1.5">
            <span className="font-label-md text-label-md text-on-surface-variant">
              Durasi (menit) <span aria-hidden="true" className="text-error ml-0.5">*</span>
            </span>
            <input
              id="quiz-duration"
              type="number"
              min={1}
              max={180}
              step={1}
              value={values.duration}
              onChange={(event) => patchValues({ duration: event.target.value })}
              aria-invalid={errors.duration ? true : undefined}
              aria-describedby={errors.duration ? 'quiz-duration-error' : undefined}
              className={`w-full h-11 rounded-xl bg-surface-container-low border px-3.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-primary ${
                errors.duration
                  ? 'border-error'
                  : 'border-outline-variant hover:border-on-surface-variant'
              }`}
            />
            {errors.duration ? (
              <p id="quiz-duration-error" role="alert" className="font-body-sm text-body-sm text-error">
                {errors.duration}
              </p>
            ) : (
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                1–180 menit pengerjaan sejak mulai.
              </span>
            )}
          </label>

          <label htmlFor="quiz-open-at" className="flex flex-col gap-1.5">
            <span className="font-label-md text-label-md text-on-surface-variant">
              Dibuka <span aria-hidden="true" className="text-error ml-0.5">*</span>
            </span>
            <input
              id="quiz-open-at"
              type="datetime-local"
              value={values.openAt}
              onChange={(event) => patchValues({ openAt: event.target.value })}
              aria-invalid={errors.openAt ? true : undefined}
              aria-describedby={errors.openAt ? 'quiz-open-at-error' : undefined}
              className={`w-full h-11 rounded-xl bg-surface-container-low border px-3.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-primary ${
                errors.openAt ? 'border-error' : 'border-outline-variant hover:border-on-surface-variant'
              }`}
            />
            {errors.openAt ? (
              <p id="quiz-open-at-error" role="alert" className="font-body-sm text-body-sm text-error">
                {errors.openAt}
              </p>
            ) : null}
          </label>

          <label htmlFor="quiz-close-at" className="flex flex-col gap-1.5">
            <span className="font-label-md text-label-md text-on-surface-variant">
              Ditutup <span aria-hidden="true" className="text-error ml-0.5">*</span>
            </span>
            <input
              id="quiz-close-at"
              type="datetime-local"
              value={values.closeAt}
              onChange={(event) => patchValues({ closeAt: event.target.value })}
              aria-invalid={errors.closeAt ? true : undefined}
              aria-describedby={errors.closeAt ? 'quiz-close-at-error' : undefined}
              className={`w-full h-11 rounded-xl bg-surface-container-low border px-3.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-primary ${
                errors.closeAt ? 'border-error' : 'border-outline-variant hover:border-on-surface-variant'
              }`}
            />
            {errors.closeAt ? (
              <p id="quiz-close-at-error" role="alert" className="font-body-sm text-body-sm text-error">
                {errors.closeAt}
              </p>
            ) : null}
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" loading={savingMeta}>
            {mode === 'create' ? 'Buat Kuis' : 'Simpan Perubahan'}
          </Button>
          <span className="font-caption text-caption text-on-surface-variant">
            Waktu memakai zona perangkat dan dikirim sebagai offset (mis. WIB).
          </span>
        </div>
      </form>
    </section>
  );

  const renderPublishSection = () => {
    if (mode !== 'edit' || !quiz) return null;
    const canPublishClientSide = questions.length > 0;
    return (
      <section
        aria-label="Publikasi kuis"
        className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
      >
        <h2 className="font-title-md text-title-md text-on-surface font-semibold mb-2">
          Publikasi
        </h2>
        {quiz.is_published ? (
          <p className="font-body-md text-body-md text-on-surface-variant mb-3">
            Kuis sudah diterbitkan dan terlihat oleh mahasiswa ter-enroll.
          </p>
        ) : (
          <p className="font-body-md text-body-md text-on-surface-variant mb-3">
            Kuis masih draft dan belum terlihat oleh mahasiswa. Terbitkan setelah
            butir soal lengkap (minimal satu soal dengan kunci jawaban pilihan ganda).
          </p>
        )}
        {!quiz.is_published && !canPublishClientSide && (
          <p className="font-body-sm text-body-sm text-on-surface-variant mb-3">
            Tambahkan minimal satu soal sebelum menerbitkan kuis.
          </p>
        )}
        <Button
          variant={quiz.is_published ? 'outlined' : 'filled'}
          onClick={() => setConfirmPublish(quiz.is_published ? 'unpublish' : 'publish')}
          disabled={!quiz.is_published && !canPublishClientSide}
          loading={publishMutation.isPending}
          icon={
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {quiz.is_published ? 'unpublish' : 'publish'}
            </span>
          }
        >
          {quiz.is_published ? 'Tarik Publikasi' : 'Terbitkan Kuis'}
        </Button>
      </section>
    );
  };

  const renderQuestionsSection = () => {
    if (mode !== 'edit' || !quiz) return null;
    return (
      <section
        aria-label="Bank soal"
        className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-title-md text-title-md text-on-surface font-semibold">
            Bank Soal
          </h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            {formatNumber(questions.length)} soal • Total {formatNumber(totalPoints, { maximumFractionDigits: 2 })} poin
          </p>
        </div>

        {hasAttempts && (
          <Alert variant="warning" className="mb-3">
            <p>
              Sudah ada mahasiswa yang mengerjakan kuis ini — butir soal tidak dapat
              lagi ditambah, diubah, dihapus, atau diurutkan ulang.
            </p>
          </Alert>
        )}
        {reorderError && (
          <Alert variant="error" title="Gagal mengurutkan soal" className="mb-3">
            <p>{reorderError}</p>
          </Alert>
        )}

        {questions.length === 0 ? (
          <p className="font-body-md text-body-md text-on-surface-variant mb-3">
            Belum ada soal. Tambahkan butir soal pertama.
          </p>
        ) : (
          <ol className="flex flex-col gap-3 mb-3" aria-label="Daftar soal">
            {questions.map((question, index) => {
              const correctOption = question.options.find((option) => option.is_correct);
              return (
                <li
                  key={question.id}
                  className="rounded-xl border border-outline-variant/40 bg-surface-container-low p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="font-label-md text-label-md text-on-surface-variant font-semibold">
                          Soal {formatNumber(question.order_index)}
                        </span>
                        <Badge variant={question.type === 'ESSAY' ? 'info' : 'neutral'}>
                          {question.type === 'ESSAY' ? 'Esai' : 'Pilihan Ganda'}
                        </Badge>
                        <span className="font-label-sm text-label-sm text-on-surface-variant">
                          {formatNumber(question.points, { maximumFractionDigits: 2 })} poin
                        </span>
                      </div>
                      <p className="font-body-md text-body-md text-on-surface whitespace-pre-line">
                        {question.question_text}
                      </p>
                      {question.type === 'MULTIPLE_CHOICE' && correctOption && (
                        <p className="font-body-sm text-body-sm text-success mt-1">
                          Kunci: {correctOption.option_text}
                        </p>
                      )}
                      {question.answer_key && (
                        <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                          {question.type === 'ESSAY' ? 'Pedoman: ' : 'Pembahasan: '}
                          {question.answer_key}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1 shrink-0">
                      <Button
                        variant="text"
                        size="sm"
                        aria-label={`Naikkan soal ${question.order_index}`}
                        disabled={index === 0 || hasAttempts}
                        onClick={() => void handleMoveQuestion(index, 'up')}
                        icon={
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            arrow_upward
                          </span>
                        }
                      />
                      <Button
                        variant="text"
                        size="sm"
                        aria-label={`Turunkan soal ${question.order_index}`}
                        disabled={index === questions.length - 1 || hasAttempts}
                        onClick={() => void handleMoveQuestion(index, 'down')}
                        icon={
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            arrow_downward
                          </span>
                        }
                      />
                      <Button
                        variant="text"
                        size="sm"
                        aria-label={`Sunting soal ${question.order_index}`}
                        disabled={hasAttempts}
                        onClick={() => {
                          setQuestionModalError(null);
                          setQuestionModal({ mode: 'edit', question });
                        }}
                        icon={
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            edit
                          </span>
                        }
                      >
                        Sunting
                      </Button>
                      <Button
                        variant="text"
                        size="sm"
                        aria-label={`Hapus soal ${question.order_index}`}
                        disabled={hasAttempts}
                        onClick={() => setQuestionToDelete(question)}
                        icon={
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            delete
                          </span>
                        }
                      >
                        Hapus
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <Button
          variant="tonal"
          disabled={hasAttempts}
          onClick={() => {
            setQuestionModalError(null);
            setQuestionModal({ mode: 'create' });
          }}
          icon={
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
          }
        >
          Tambah Soal
        </Button>
      </section>
    );
  };

  return (
    <AppShell onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <nav aria-label="Navigasi editor kuis">
          <Link
            to={backLink}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            {backLabel}
          </Link>
        </nav>

        {mode === 'edit' && detailQuery.isLoading ? (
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
        ) : mode === 'edit' && (detailQuery.isError || !quiz) ? (
          <Alert variant="error" title="Kuis tidak dapat dibuka">
            <p>
              {detailQuery.error instanceof Error
                ? detailQuery.error.message
                : 'Terjadi kesalahan tak terduga.'}
            </p>
            <div className="flex gap-2 mt-space-sm">
              <Button
                variant="outlined"
                size="sm"
                loading={detailQuery.isFetching}
                onClick={() => void detailQuery.refetch()}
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
            {mode === 'edit' && quiz && (
              <header className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg shadow-[0px_1px_3px_rgba(15,23,42,0.08)]">
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-space-xs">
                    <span className="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-bold">
                      Pertemuan {quiz.meeting_number}
                    </span>
                    <QuizWindowBadge status={quizWindowStatus(quiz, now)} />
                    {quiz.is_published ? (
                      <Badge variant="success">Terbit</Badge>
                    ) : (
                      <Badge variant="neutral">Draf</Badge>
                    )}
                  </div>
                  <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
                    Sunting Kuis
                  </h1>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    {quiz.course_code} • {quiz.course_name} • {quiz.class_name}
                  </p>
                </div>
              </header>
            )}
            {mode === 'create' && (
              <header>
                <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
                  Buat Kuis
                </h1>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                  Kuis baru dibuat sebagai draft — terbitkan setelah butir soal lengkap.
                </p>
              </header>
            )}

            {renderMetaForm()}
            {renderPublishSection()}
            {renderQuestionsSection()}

            {mode === 'edit' && quiz && (
              <section aria-label="Hapus kuis" className="pb-space-lg">
                <Button
                  variant="danger"
                  onClick={() => setConfirmDeleteQuiz(true)}
                  icon={
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      delete
                    </span>
                  }
                >
                  Hapus Kuis
                </Button>
              </section>
            )}
          </>
        )}

        {/* ----------------------------------------------------- dialog soal */}
        <Modal
          open={questionModal !== null}
          onClose={closeQuestionModal}
          title={
            questionModal?.mode === 'edit'
              ? `Sunting Soal ${questionModal.question.order_index}`
              : 'Tambah Soal'
          }
          className="max-w-2xl"
        >
          {questionModal && (
            <QuestionEditor
              mode={questionModal.mode}
              question={questionModal.mode === 'edit' ? questionModal.question : null}
              pending={addQuestionMutation.isPending || updateQuestionMutation.isPending}
              error={questionModalError}
              onSubmit={handleSubmitQuestion}
              onCancel={closeQuestionModal}
            />
          )}
        </Modal>

        {/* --------------------------------------------- konfirmasi publikasi */}
        <ConfirmDialog
          open={confirmPublish !== null}
          title={confirmPublish === 'publish' ? 'Terbitkan kuis?' : 'Tarik publikasi kuis?'}
          description={
            publishMutation.isError
              ? publishMutation.error instanceof Error
                ? publishMutation.error.message
                : 'Publikasi gagal diperbarui.'
              : confirmPublish === 'publish'
                ? 'Kuis akan terlihat oleh mahasiswa ter-enroll dan mereka menerima notifikasi kuis diterbitkan. Pastikan butir soal telah lengkap.'
                : 'Kuis tidak lagi terlihat oleh mahasiswa; percobaan yang sudah ada tetap tersimpan.'
          }
          confirmLabel={confirmPublish === 'publish' ? 'Ya, terbitkan' : 'Ya, tarik publikasi'}
          confirmVariant={confirmPublish === 'publish' ? 'filled' : 'danger'}
          loading={publishMutation.isPending}
          onConfirm={handlePublish}
          onCancel={() => setConfirmPublish(null)}
        />

        {/* ------------------------------------------------- konfirmasi hapus */}
        <ConfirmDialog
          open={questionToDelete !== null}
          title={`Hapus soal ${questionToDelete?.order_index ?? ''}?`}
          description={
            deleteQuestionMutation.isError
              ? deleteQuestionMutation.error instanceof Error
                ? deleteQuestionMutation.error.message
                : 'Soal gagal dihapus.'
              : 'Soal beserta opsi dan jawaban terkait akan dihapus permanen.'
          }
          confirmLabel="Ya, hapus soal"
          loading={deleteQuestionMutation.isPending}
          onConfirm={handleDeleteQuestion}
          onCancel={() => setQuestionToDelete(null)}
        />
        <ConfirmDialog
          open={confirmDeleteQuiz}
          title="Hapus kuis?"
          description={
            deleteMutation.isError
              ? deleteMutation.error instanceof Error
                ? deleteMutation.error.message
                : 'Kuis gagal dihapus.'
              : `Kuis "${quiz?.title ?? ''}" beserta seluruh soal dan percobaan mahasiswa akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
          }
          confirmLabel="Ya, hapus kuis"
          loading={deleteMutation.isPending}
          onConfirm={handleDeleteQuiz}
          onCancel={() => setConfirmDeleteQuiz(false)}
        />
      </div>
    </AppShell>
  );
}
