/**
 * features/ujian/ExamEditorPage.tsx
 *
 * Setup Ujian UTS/UAS — Fase 3 MVP 5 (Bab 3.5). Satu komponen dua mode:
 * - `create` (rute `/classes/:classId/meetings/:meetingId/exams/new`, guard
 *   dosen/Admin): form ujian baru → `POST /meetings/:meetingId/exams`.
 *   Backend hanya menerima pertemuan UTS/UAS dan membuat ujian sebagai draft.
 * - `edit` (rute `/classes/:classId/exams/:examId/edit`): metadata
 *   (`PUT /exams/:id`), bank soal (`/exams/:id/questions`), publikasi
 *   (`PATCH /exams/:id/publish`), dan hapus (`DELETE /exams/:id`).
 *
 * Validasi klien & editor butir soal memakai aturan kuis MVP 4 yang sama
 * (`lib/quizValidation.ts`, `QuestionEditor`) — DTO backend juga sama.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Badge, Button, ConfirmDialog, Modal, Skeleton } from '../../components/ui';
import { formatNumber } from '../../lib/format';
import { serverNow } from '../../lib/serverTime';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import type { HttpApiError } from '../../types/api';
import type { QuizQuestion } from '../../types/quiz';
import type { ExamDetail } from '../../types/ujian';
import QuestionEditor from '../kuis/components/QuestionEditor';
import QuizWindowBadge from '../kuis/components/QuizWindowBadge';
import { quizWindowStatus } from '../kuis/quizMeta';
import {
  buildReorderSteps,
  isoToLocalInput,
  localInputToIso,
  validateQuizForm,
  type QuizFormErrors,
  type QuizFormValues,
} from '../kuis/lib/quizValidation';
import { EXAM_ASSESSMENT_META } from './examMeta';
import {
  useAddExamQuestion,
  useCreateExam,
  useDeleteExam,
  useDeleteExamQuestion,
  usePublishExam,
  useUpdateExam,
  useUpdateExamQuestion,
} from './hooks/useExamEditor';
import { useExam } from './hooks/useExams';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/** Peta field error backend → field form (DTO ujian = DTO kuis). */
const EXAM_FIELD_MAP: Record<string, keyof QuizFormErrors> = {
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

function defaultExamFormValues(): QuizFormValues {
  const base = serverNow();
  base.setMinutes(0, 0, 0);
  const open = new Date(base.getTime() + 7 * DAY_MS + HOUR_MS);
  const close = new Date(open.getTime() + 2 * HOUR_MS);
  return {
    title: '',
    instructions: '',
    duration: '90',
    openAt: isoToLocalInput(open.toISOString()),
    closeAt: isoToLocalInput(close.toISOString()),
  };
}

function examFormValuesFromDetail(exam: ExamDetail): QuizFormValues {
  return {
    title: exam.title,
    instructions: exam.instructions ?? '',
    duration: String(exam.duration_minutes),
    openAt: isoToLocalInput(exam.open_at),
    closeAt: isoToLocalInput(exam.close_at),
  };
}

export default function ExamEditorPage({ mode }: { mode: 'create' | 'edit' }) {
  const { classId = '', meetingId = '', examId = '' } = useParams<{
    classId: string;
    meetingId: string;
    examId: string;
  }>();
  const navigate = useLegacyNavigate();
  const routerNavigate = useNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());

  const detailQuery = useExam(mode === 'edit' ? examId : undefined);
  const exam = detailQuery.data?.exam;

  const now = useMemo(() => serverNow(), [detailQuery.data]);

  const [values, setValues] = useState<QuizFormValues>(() =>
    mode === 'create'
      ? defaultExamFormValues()
      : { title: '', instructions: '', duration: '', openAt: '', closeAt: '' }
  );
  const [errors, setErrors] = useState<QuizFormErrors>({});

  const [hydratedExamId, setHydratedExamId] = useState<string | null>(null);
  useEffect(() => {
    if (mode === 'edit' && exam && hydratedExamId !== exam.id) {
      setValues(examFormValuesFromDetail(exam));
      setErrors({});
      setHydratedExamId(exam.id);
    }
  }, [mode, exam, hydratedExamId]);

  const createMutation = useCreateExam();
  const updateMutation = useUpdateExam(mode === 'edit' ? examId : undefined);
  const publishMutation = usePublishExam(mode === 'edit' ? examId : undefined);
  const deleteMutation = useDeleteExam(classId);
  const addQuestionMutation = useAddExamQuestion(mode === 'edit' ? examId : undefined);
  const updateQuestionMutation = useUpdateExamQuestion(
    mode === 'edit' ? examId : undefined
  );
  const deleteQuestionMutation = useDeleteExamQuestion(
    mode === 'edit' ? examId : undefined
  );

  const savingMeta = createMutation.isPending || updateMutation.isPending;

  const patchValues = (changes: Partial<QuizFormValues>) => {
    setValues((prev) => ({ ...prev, ...changes }));
  };

  const applyApiErrors = (error: unknown) => {
    const apiError = error as HttpApiError;
    const next: QuizFormErrors = {};
    for (const fieldError of apiError.errors ?? []) {
      const key = EXAM_FIELD_MAP[fieldError.field];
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
            routerNavigate(`/classes/${classId}/exams/${result.exam.id}/edit`, {
              replace: true,
            });
          },
          onError: applyApiErrors,
        }
      );
    } else {
      updateMutation.mutate(payload, { onError: applyApiErrors });
    }
  };

  // --------------------------------------------------------------- publikasi
  const [confirmPublish, setConfirmPublish] = useState<null | 'publish' | 'unpublish'>(
    null
  );
  const [confirmDeleteExam, setConfirmDeleteExam] = useState(false);

  const handlePublish = () => {
    if (!exam) return;
    const target = confirmPublish === 'publish';
    publishMutation.mutate(target, {
      onSuccess: () => setConfirmPublish(null),
    });
  };

  const handleDeleteExam = () => {
    if (!exam) return;
    deleteMutation.mutate(exam.id, {
      onSuccess: () => {
        setConfirmDeleteExam(false);
        routerNavigate(`/classes/${classId}/exams`, { replace: true });
      },
    });
  };

  // ---------------------------------------------------------------- bank soal
  const [questionModal, setQuestionModal] = useState<QuestionModal>(null);
  const [questionModalError, setQuestionModalError] = useState<string | null>(null);
  const [questionToDelete, setQuestionToDelete] = useState<QuizQuestion | null>(null);
  const [reorderError, setReorderError] = useState<string | null>(null);

  const questions = useMemo(
    () => (exam ? [...exam.questions].sort((a, b) => a.order_index - b.order_index) : []),
    [exam]
  );
  const totalPoints = useMemo(
    () => questions.reduce((sum, question) => sum + question.points, 0),
    [questions]
  );
  const hasAttempts = (exam?.attempt_count ?? 0) > 0;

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
    });
  };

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

  const backLink =
    mode === 'edit' && exam
      ? `/classes/${classId}/exams/${exam.id}`
      : `/classes/${classId}/meetings/${meetingId}`;

  const renderMetaForm = () => (
    <section
      aria-label="Form ujian"
      className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
    >
      <h2 className="font-title-md text-title-md text-on-surface font-semibold mb-4">
        {mode === 'create' ? 'Ujian Baru' : 'Informasi Ujian'}
      </h2>

      {(createMutation.isError || updateMutation.isError) && Object.keys(errors).length === 0 && (
        <Alert variant="error" title="Ujian gagal disimpan" className="mb-4">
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
            htmlFor="exam-title"
            className="font-label-md text-label-md text-on-surface-variant"
          >
            Judul ujian <span aria-hidden="true" className="text-error ml-0.5">*</span>
          </label>
          <input
            id="exam-title"
            type="text"
            value={values.title}
            onChange={(event) => patchValues({ title: event.target.value })}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? 'exam-title-error' : undefined}
            className={`mt-1.5 w-full h-11 rounded-xl bg-surface-container-low border px-3.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-primary ${
              errors.title ? 'border-error' : 'border-outline-variant hover:border-on-surface-variant'
            }`}
          />
          {errors.title ? (
            <p id="exam-title-error" role="alert" className="font-body-sm text-body-sm text-error mt-1">
              {errors.title}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="exam-instructions"
            className="font-label-md text-label-md text-on-surface-variant"
          >
            Instruksi <span className="font-normal">(opsional)</span>
          </label>
          <textarea
            id="exam-instructions"
            value={values.instructions}
            onChange={(event) => patchValues({ instructions: event.target.value })}
            rows={3}
            aria-invalid={errors.instructions ? true : undefined}
            aria-describedby={errors.instructions ? 'exam-instructions-error' : undefined}
            className={`mt-1.5 w-full rounded-xl bg-surface-container-low border px-3.5 py-2.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-primary ${
              errors.instructions
                ? 'border-error'
                : 'border-outline-variant hover:border-on-surface-variant'
            }`}
          />
          {errors.instructions ? (
            <p id="exam-instructions-error" role="alert" className="font-body-sm text-body-sm text-error mt-1">
              {errors.instructions}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-md">
          <label htmlFor="exam-duration" className="flex flex-col gap-1.5">
            <span className="font-label-md text-label-md text-on-surface-variant">
              Durasi (menit) <span aria-hidden="true" className="text-error ml-0.5">*</span>
            </span>
            <input
              id="exam-duration"
              type="number"
              min={1}
              max={180}
              step={1}
              value={values.duration}
              onChange={(event) => patchValues({ duration: event.target.value })}
              aria-invalid={errors.duration ? true : undefined}
              aria-describedby={errors.duration ? 'exam-duration-error' : undefined}
              className={`w-full h-11 rounded-xl bg-surface-container-low border px-3.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-primary ${
                errors.duration
                  ? 'border-error'
                  : 'border-outline-variant hover:border-on-surface-variant'
              }`}
            />
            {errors.duration ? (
              <p id="exam-duration-error" role="alert" className="font-body-sm text-body-sm text-error">
                {errors.duration}
              </p>
            ) : null}
          </label>

          <label htmlFor="exam-open-at" className="flex flex-col gap-1.5">
            <span className="font-label-md text-label-md text-on-surface-variant">
              Dibuka <span aria-hidden="true" className="text-error ml-0.5">*</span>
            </span>
            <input
              id="exam-open-at"
              type="datetime-local"
              value={values.openAt}
              onChange={(event) => patchValues({ openAt: event.target.value })}
              aria-invalid={errors.openAt ? true : undefined}
              aria-describedby={errors.openAt ? 'exam-open-at-error' : undefined}
              className={`w-full h-11 rounded-xl bg-surface-container-low border px-3.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-primary ${
                errors.openAt
                  ? 'border-error'
                  : 'border-outline-variant hover:border-on-surface-variant'
              }`}
            />
            {errors.openAt ? (
              <p id="exam-open-at-error" role="alert" className="font-body-sm text-body-sm text-error">
                {errors.openAt}
              </p>
            ) : null}
          </label>

          <label htmlFor="exam-close-at" className="flex flex-col gap-1.5">
            <span className="font-label-md text-label-md text-on-surface-variant">
              Ditutup <span aria-hidden="true" className="text-error ml-0.5">*</span>
            </span>
            <input
              id="exam-close-at"
              type="datetime-local"
              value={values.closeAt}
              onChange={(event) => patchValues({ closeAt: event.target.value })}
              aria-invalid={errors.closeAt ? true : undefined}
              aria-describedby={errors.closeAt ? 'exam-close-at-error' : undefined}
              className={`w-full h-11 rounded-xl bg-surface-container-low border px-3.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-primary ${
                errors.closeAt
                  ? 'border-error'
                  : 'border-outline-variant hover:border-on-surface-variant'
              }`}
            />
            {errors.closeAt ? (
              <p id="exam-close-at-error" role="alert" className="font-body-sm text-body-sm text-error">
                {errors.closeAt}
              </p>
            ) : null}
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" loading={savingMeta}>
            {mode === 'create' ? 'Buat Ujian' : 'Simpan Perubahan'}
          </Button>
          <span className="font-caption text-caption text-on-surface-variant">
            Waktu memakai zona perangkat dan dikirim sebagai offset (mis. WIB).
          </span>
        </div>
      </form>
    </section>
  );

  const renderPublishSection = () => {
    if (mode !== 'edit' || !exam) return null;
    const canPublish = questions.length > 0;
    return (
      <section
        aria-label="Publikasi ujian"
        className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
      >
        <h2 className="font-title-md text-title-md text-on-surface font-semibold mb-2">
          Publikasi
        </h2>
        <p className="font-body-md text-body-md text-on-surface-variant mb-3">
          {exam.is_published
            ? 'Ujian sudah diterbitkan dan terlihat oleh mahasiswa ter-enroll.'
            : 'Ujian masih draft. Terbitkan setelah butir soal lengkap; status kelayakan tetap dihitung backend saat mahasiswa mulai.'}
        </p>
        {!exam.is_published && !canPublish && (
          <p className="font-body-sm text-body-sm text-on-surface-variant mb-3">
            Tambahkan minimal satu soal sebelum menerbitkan ujian.
          </p>
        )}
        <Button
          variant={exam.is_published ? 'outlined' : 'filled'}
          onClick={() => setConfirmPublish(exam.is_published ? 'unpublish' : 'publish')}
          disabled={!exam.is_published && !canPublish}
          loading={publishMutation.isPending}
          icon={
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {exam.is_published ? 'unpublish' : 'publish'}
            </span>
          }
        >
          {exam.is_published ? 'Tarik Publikasi' : 'Terbitkan Ujian'}
        </Button>
      </section>
    );
  };

  const renderQuestionsSection = () => {
    if (mode !== 'edit' || !exam) return null;
    return (
      <section
        aria-label="Bank soal ujian"
        className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-title-md text-title-md text-on-surface font-semibold">
            Bank Soal
          </h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            {formatNumber(questions.length)} soal • Total{' '}
            {formatNumber(totalPoints, { maximumFractionDigits: 2 })} poin
          </p>
        </div>

        {hasAttempts && (
          <Alert variant="warning" className="mb-3">
            <p>
              Sudah ada mahasiswa yang mengerjakan ujian ini — butir soal tidak dapat
              ditambah, diubah, dihapus, atau diurutkan ulang.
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
          <ol className="flex flex-col gap-3 mb-3" aria-label="Daftar soal ujian">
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

  // Guard ganda (defense-in-depth, Bab 3.5): rute sudah dibungkus
  // `RequireRole` dosen/Admin, tetapi halaman tetap menolak render bila
  // guard rute terlewat saat refactor. Diletakkan setelah seluruh hook
  // agar urutan hook tetap konsisten antar-render.
  if (role !== 'dosen' && role !== 'admin') {
    return (
      <AppShell onNavChange={navigate}>
        <Alert variant="error" title="Akses ditolak">
          Halaman ini hanya untuk dosen pengampu atau Admin.
        </Alert>
      </AppShell>
    );
  }

  return (
    <AppShell onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <nav aria-label="Navigasi editor ujian">
          <Link
            to={backLink}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            {mode === 'edit' ? 'Detail Ujian' : 'Detail Pertemuan'}
          </Link>
        </nav>

        {mode === 'edit' && detailQuery.isLoading ? (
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
        ) : mode === 'edit' && (detailQuery.isError || !exam) ? (
          <Alert variant="error" title="Ujian tidak dapat dibuka">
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
                to={`/classes/${classId}/exams`}
                className="inline-flex items-center h-8 px-3 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors"
              >
                Kembali ke Daftar Ujian
              </Link>
            </div>
          </Alert>
        ) : (
          <>
            {mode === 'edit' && exam && (
              <header className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg shadow-[0px_1px_3px_rgba(15,23,42,0.08)]">
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-space-xs">
                    <Badge variant={EXAM_ASSESSMENT_META[exam.assessment_type].variant}>
                      {EXAM_ASSESSMENT_META[exam.assessment_type].label}
                    </Badge>
                    <span className="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-bold">
                      Pertemuan {exam.meeting_number}
                    </span>
                    <QuizWindowBadge status={quizWindowStatus(exam, now)} />
                    {exam.is_published ? (
                      <Badge variant="success">Terbit</Badge>
                    ) : (
                      <Badge variant="neutral">Draf</Badge>
                    )}
                  </div>
                  <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
                    Sunting Ujian
                  </h1>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    {exam.course_code} • {exam.course_name} • {exam.class_name}
                  </p>
                </div>
              </header>
            )}
            {mode === 'create' && (
              <header>
                <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
                  Buat Ujian
                </h1>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                  Ujian baru dibuat sebagai draft — terbitkan setelah butir soal lengkap.
                </p>
              </header>
            )}

            {renderMetaForm()}
            {renderPublishSection()}
            {renderQuestionsSection()}

            {mode === 'edit' && exam && (
              <section aria-label="Hapus ujian" className="pb-space-lg">
                <Button variant="danger" onClick={() => setConfirmDeleteExam(true)}>
                  Hapus Ujian
                </Button>
              </section>
            )}
          </>
        )}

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

        <ConfirmDialog
          open={confirmPublish !== null}
          title={confirmPublish === 'publish' ? 'Terbitkan ujian?' : 'Tarik publikasi ujian?'}
          description={
            publishMutation.isError
              ? publishMutation.error instanceof Error
                ? publishMutation.error.message
                : 'Publikasi gagal diperbarui.'
              : confirmPublish === 'publish'
                ? 'Ujian akan terlihat oleh mahasiswa ter-enroll. Kelayakan kehadiran tetap diperiksa backend saat mahasiswa mulai.'
                : 'Ujian tidak lagi terlihat oleh mahasiswa; percobaan yang sudah ada tetap tersimpan.'
          }
          confirmLabel={confirmPublish === 'publish' ? 'Ya, terbitkan' : 'Ya, tarik publikasi'}
          confirmVariant={confirmPublish === 'publish' ? 'filled' : 'danger'}
          loading={publishMutation.isPending}
          onConfirm={handlePublish}
          onCancel={() => setConfirmPublish(null)}
        />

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
          open={confirmDeleteExam}
          title="Hapus ujian?"
          description={
            deleteMutation.isError
              ? deleteMutation.error instanceof Error
                ? deleteMutation.error.message
                : 'Ujian gagal dihapus.'
              : `Ujian "${exam?.title ?? ''}" beserta seluruh soal akan dihapus permanen. Ujian yang sudah memiliki percobaan tidak dapat dihapus.`
          }
          confirmLabel="Ya, hapus ujian"
          loading={deleteMutation.isPending}
          onConfirm={handleDeleteExam}
          onCancel={() => setConfirmDeleteExam(false)}
        />
      </div>
    </AppShell>
  );
}
