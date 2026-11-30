/**
 * features/kuis/components/EssayQuestion.tsx
 *
 * Soal esai pengerjaan kuis (Fase 5, Bab 3.5): textarea berlabel dengan
 * batas 10.000 karakter (kontrak `answer_text`). Setelah submit (`reveal`)
 * umpan balik & poin dari dosen ditampilkan (Fase 6 mengisi nilainya).
 */
import { useId } from 'react';

import { formatNumber } from '../../../lib/format';
import type { QuizQuestion } from '../../../types/quiz';

/** Batas karakter jawaban esai (SaveQuizAnswersRequest OpenAPI v1.4.1). */
export const ESSAY_MAX_LENGTH = 10_000;

export interface EssayQuestionProps {
  question: QuizQuestion;
  index: number;
  value: string;
  onChange: (text: string) => void;
  disabled?: boolean;
  reveal?: boolean;
  pointsAwarded?: number | null;
  feedback?: string | null;
}

export default function EssayQuestion({
  question,
  index,
  value,
  onChange,
  disabled = false,
  reveal = false,
  pointsAwarded,
  feedback,
}: EssayQuestionProps) {
  const id = useId();
  const helperId = `${id}-helper`;

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <span className="font-caption text-caption uppercase tracking-wider font-bold text-on-surface-variant">
          Soal {index + 1} · Esai
        </span>
        <span className="font-label-sm text-label-sm text-on-surface-variant">
          {formatNumber(question.points, { maximumFractionDigits: 2 })} poin
        </span>
      </div>
      <p className="font-body-lg text-body-lg text-on-surface whitespace-pre-line mb-3">
        {question.question_text}
      </p>

      <label
        htmlFor={id}
        className="font-label-sm text-label-sm text-on-surface-variant mb-1 block"
      >
        Jawaban Anda
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        maxLength={ESSAY_MAX_LENGTH}
        rows={7}
        aria-describedby={helperId}
        placeholder="Tulis jawaban Anda di sini…"
        className="w-full rounded-xl bg-surface-container-low border border-outline-variant/60 px-3.5 py-3 font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:outline-2 focus:outline-offset-0 focus:outline-primary disabled:opacity-60 disabled:bg-surface-container"
      />
      <div
        id={helperId}
        className="flex items-center justify-between gap-2 mt-1 font-label-sm text-label-sm text-on-surface-variant"
      >
        <span>Maksimal {formatNumber(ESSAY_MAX_LENGTH)} karakter</span>
        <span>
          {formatNumber(value.length)}/{formatNumber(ESSAY_MAX_LENGTH)}
        </span>
      </div>

      {reveal && (
        <div className="mt-3 rounded-xl border border-outline-variant/40 bg-surface-container-low px-3 py-2">
          {pointsAwarded == null ? (
            <p className="font-label-sm text-label-sm text-warning-ink" role="status">
              Menunggu penilaian dosen.
            </p>
          ) : (
            <p className="font-label-sm text-label-sm text-on-surface-variant">
              Poin: {formatNumber(pointsAwarded, { maximumFractionDigits: 2 })}/
              {formatNumber(question.points, { maximumFractionDigits: 2 })}
            </p>
          )}
          {feedback ? (
            <p className="font-body-sm text-body-sm text-on-surface mt-1 whitespace-pre-line">
              <span className="font-semibold">Umpan balik dosen: </span>
              {feedback}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
