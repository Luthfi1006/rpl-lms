/**
 * features/kuis/components/QuestionEditor.tsx
 *
 * Form tambah/ubah butir soal kuis (Fase 4 MVP 4, Bab 3.4 — FR-040):
 * - Tipe soal (pilihan ganda/esai) — terkunci saat menyunting karena DTO
 *   pembaruan backend strict (tipe tidak dapat diubah).
 * - Pilihan ganda: 2–10 opsi dengan tepat satu kunci (radio), tambah/hapus
 *   opsi; esai: tanpa opsi.
 * - Poin 0.01–100; kunci jawaban/pedoman penilaian opsional.
 * - Validasi klien `validateQuestionForm` (disamakan DTO backend); error
 *   400 per field dari backend dipetakan ke input terkait.
 *
 * Komponen ini dirender di dalam Modal oleh QuizEditorPage; seluruh state
 * dikendalikan dari dalam dan dilaporkan via `onSubmit`/`onCancel`.
 */
import { useEffect, useState } from 'react';

import { Alert, Button, Input, Select } from '../../../components/ui';
import type { QuizQuestion, QuizQuestionType } from '../../../types/quiz';
import {
  QUIZ_QUESTION_LIMITS,
  toCreateQuestionPayload,
  toUpdateQuestionPayload,
  validateQuestionForm,
  type QuestionFormErrors,
  type QuestionFormValues,
  type QuestionOptionDraft,
} from '../lib/quizValidation';

export interface QuestionEditorProps {
  mode: 'create' | 'edit';
  /** Soal awal saat mode `edit`. */
  question?: QuizQuestion | null;
  pending: boolean;
  /** Pesan error umum dari backend (mis. 409 sudah ada percobaan). */
  error?: string | null;
  onSubmit: (payload: Record<string, unknown>) => void;
  onCancel: () => void;
}

const EMPTY_OPTION: QuestionOptionDraft = { text: '', isCorrect: false };

/** Nilai form awal sesuai mode. */
function initialValues(question?: QuizQuestion | null): QuestionFormValues {
  if (question) {
    return {
      question_text: question.question_text,
      type: question.type,
      points: String(question.points),
      answer_key: question.answer_key ?? '',
      options: question.options.map((option) => ({
        text: option.option_text,
        isCorrect: Boolean(option.is_correct),
      })),
    };
  }
  return {
    question_text: '',
    type: 'MULTIPLE_CHOICE',
    points: '1',
    answer_key: '',
    options: [
      { text: '', isCorrect: true },
      { text: '', isCorrect: false },
    ],
  };
}

export default function QuestionEditor({
  mode,
  question,
  pending,
  error,
  onSubmit,
  onCancel,
}: QuestionEditorProps) {
  const [values, setValues] = useState<QuestionFormValues>(() => initialValues(question));
  const [errors, setErrors] = useState<QuestionFormErrors>({});

  // Sinkronkan form hanya saat soal yang disunting berganti id — refetch
  // detail (identitas objek baru) tidak menimpa suntaan yang berlangsung.
  const questionId = question?.id ?? null;
  const [initializedFor, setInitializedFor] = useState<string | null>(questionId);
  useEffect(() => {
    if (initializedFor !== questionId) {
      setValues(initialValues(question));
      setErrors({});
      setInitializedFor(questionId);
    }
    // `question` sengaja tidak masuk deps: nilai awal dibaca saat id berganti.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionId, initializedFor]);

  const isMultipleChoice = values.type === 'MULTIPLE_CHOICE';
  const isEdit = mode === 'edit';

  const patch = (changes: Partial<QuestionFormValues>) => {
    setValues((prev) => ({ ...prev, ...changes }));
  };

  const setOption = (index: number, changes: Partial<QuestionOptionDraft>) => {
    setValues((prev) => ({
      ...prev,
      options: prev.options.map((option, i) => (i === index ? { ...option, ...changes } : option)),
    }));
  };

  const addOption = () => {
    setValues((prev) => {
      if (prev.options.length >= QUIZ_QUESTION_LIMITS.OPTIONS_MAX) return prev;
      return { ...prev, options: [...prev.options, { ...EMPTY_OPTION }] };
    });
  };

  const removeOption = (index: number) => {
    setValues((prev) => {
      if (prev.options.length <= QUIZ_QUESTION_LIMITS.OPTIONS_MIN) return prev;
      return { ...prev, options: prev.options.filter((_, i) => i !== index) };
    });
  };

  const handleSubmit = () => {
    const nextErrors = validateQuestionForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    if (isEdit && question) {
      onSubmit(toUpdateQuestionPayload(values) as unknown as Record<string, unknown>);
    } else {
      onSubmit(toCreateQuestionPayload(values) as unknown as Record<string, unknown>);
    }
  };

  return (
    <form
      className="flex flex-col gap-space-md"
      onSubmit={(event) => {
        event.preventDefault();
        handleSubmit();
      }}
      noValidate
    >
      {error ? (
        <Alert variant="error" title="Soal gagal disimpan">
          <p>{error}</p>
        </Alert>
      ) : null}

      <Select
        label="Tipe soal"
        disabled={isEdit}
        value={values.type}
        error={undefined}
        helperText={isEdit ? 'Tipe soal tidak dapat diubah setelah dibuat' : undefined}
        onChange={(event) => {
          const type = event.target.value as QuizQuestionType;
          patch({
            type,
            // Esai tidak membawa opsi; kembali ke PG diisi ulang minimal.
            options:
              type === 'ESSAY'
                ? []
                : values.options.length >= QUIZ_QUESTION_LIMITS.OPTIONS_MIN
                  ? values.options
                  : initialValues().options,
          });
        }}
        options={[
          { value: 'MULTIPLE_CHOICE', label: 'Pilihan Ganda' },
          { value: 'ESSAY', label: 'Esai' },
        ]}
      />

      <div>
        <label
          htmlFor="question-text"
          className="font-label-md text-label-md text-on-surface-variant"
        >
          Teks soal <span aria-hidden="true" className="text-error ml-0.5">*</span>
        </label>
        <textarea
          id="question-text"
          value={values.question_text}
          onChange={(event) => patch({ question_text: event.target.value })}
          rows={3}
          required
          aria-invalid={errors.question_text ? true : undefined}
          aria-describedby={errors.question_text ? 'question-text-error' : undefined}
          className={`mt-1.5 w-full rounded-xl bg-surface-container-low border px-3.5 py-2.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-primary ${
            errors.question_text
              ? 'border-error'
              : 'border-outline-variant hover:border-on-surface-variant'
          }`}
        />
        {errors.question_text ? (
          <p id="question-text-error" role="alert" className="font-body-sm text-body-sm text-error mt-1">
            {errors.question_text}
          </p>
        ) : (
          <p className="font-caption text-caption text-on-surface-variant text-right mt-1">
            {values.question_text.trim().length}/{QUIZ_QUESTION_LIMITS.TEXT_MAX}
          </p>
        )}
      </div>

      <Input
        label={`Poin (${QUIZ_QUESTION_LIMITS.POINTS_MIN}–${QUIZ_QUESTION_LIMITS.POINTS_MAX})`}
        required
        type="number"
        min={QUIZ_QUESTION_LIMITS.POINTS_MIN}
        max={QUIZ_QUESTION_LIMITS.POINTS_MAX}
        step="0.01"
        value={values.points}
        error={errors.points}
        onChange={(event) => patch({ points: event.target.value })}
      />

      {isMultipleChoice && (
        <fieldset className="flex flex-col gap-2">
          <legend className="font-label-md text-label-md text-on-surface-variant mb-1">
            Opsi jawaban <span aria-hidden="true" className="text-error ml-0.5">*</span>
          </legend>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Pilih satu opsi sebagai kunci jawaban ({QUIZ_QUESTION_LIMITS.OPTIONS_MIN}–
            {QUIZ_QUESTION_LIMITS.OPTIONS_MAX} opsi).
          </p>
          {values.options.map((option, index) => (
            <div key={index} className="flex items-center gap-2">
              <input
                type="radio"
                name="quiz-question-answer-key"
                aria-label={`Kunci jawaban opsi ${index + 1}`}
                checked={option.isCorrect}
                onChange={() =>
                  setValues((prev) => ({
                    ...prev,
                    options: prev.options.map((opt, i) => ({
                      ...opt,
                      isCorrect: i === index,
                    })),
                  }))
                }
                className="w-4 h-4 shrink-0 accent-[rgb(var(--primary))]"
              />
              <Input
                aria-label={`Teks opsi ${index + 1}`}
                value={option.text}
                onChange={(event) => setOption(index, { text: event.target.value })}
                maxLength={QUIZ_QUESTION_LIMITS.OPTION_TEXT_MAX + 50}
                className="flex-1 min-w-0"
              />
              <Button
                type="button"
                variant="text"
                size="sm"
                aria-label={`Hapus opsi ${index + 1}`}
                disabled={values.options.length <= QUIZ_QUESTION_LIMITS.OPTIONS_MIN}
                onClick={() => removeOption(index)}
                icon={
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    delete
                  </span>
                }
              />
            </div>
          ))}
          <div>
            <Button
              type="button"
              variant="outlined"
              size="sm"
              disabled={values.options.length >= QUIZ_QUESTION_LIMITS.OPTIONS_MAX}
              onClick={addOption}
              icon={
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add
                </span>
              }
            >
              Tambah Opsi
            </Button>
          </div>
          {errors.options ? (
            <p role="alert" className="font-body-sm text-body-sm text-error">
              {errors.options}
            </p>
          ) : null}
        </fieldset>
      )}

      <div>
        <label
          htmlFor="question-answer-key"
          className="font-label-md text-label-md text-on-surface-variant"
        >
          {isMultipleChoice ? 'Kunci jawaban / pembahasan' : 'Pedoman penilaian'}{' '}
          <span className="font-normal">(opsional)</span>
        </label>
        <textarea
          id="question-answer-key"
          value={values.answer_key}
          onChange={(event) => patch({ answer_key: event.target.value })}
          rows={2}
          aria-invalid={errors.answer_key ? true : undefined}
          aria-describedby={errors.answer_key ? 'question-answer-key-error' : undefined}
          className={`mt-1.5 w-full rounded-xl bg-surface-container-low border px-3.5 py-2.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-primary ${
            errors.answer_key
              ? 'border-error'
              : 'border-outline-variant hover:border-on-surface-variant'
          }`}
        />
        {errors.answer_key ? (
          <p id="question-answer-key-error" role="alert" className="font-body-sm text-body-sm text-error mt-1">
            {errors.answer_key}
          </p>
        ) : (
          <p className="font-caption text-caption text-on-surface-variant text-right mt-1">
            {values.answer_key.trim().length}/{QUIZ_QUESTION_LIMITS.ANSWER_KEY_MAX}
          </p>
        )}
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="text" onClick={onCancel} disabled={pending}>
          Batal
        </Button>
        <Button type="submit" loading={pending}>
          {isEdit ? 'Simpan Perubahan' : 'Tambah Soal'}
        </Button>
      </div>
    </form>
  );
}
