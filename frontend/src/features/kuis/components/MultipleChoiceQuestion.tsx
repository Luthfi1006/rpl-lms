/**
 * features/kuis/components/MultipleChoiceQuestion.tsx
 *
 * Soal pilihan ganda pengerjaan kuis (Fase 5, Bab 3.5): radio group native
 * di dalam `<fieldset>`/`<legend>` berlabel, satu pilihan per soal. Setelah
 * submit (`reveal`) kunci opsi & poin per soal ditampilkan (backend baru
 * mengirim `is_correct` setelah pengumpulan — FR-041).
 */
import { cn } from '../../../utils/cn';
import { formatNumber } from '../../../lib/format';
import type { QuizQuestion } from '../../../types/quiz';

export interface MultipleChoiceQuestionProps {
  question: QuizQuestion;
  /** Posisi soal (0-based) untuk label "Soal n". */
  index: number;
  value: string | null;
  onChange: (optionId: string) => void;
  disabled?: boolean;
  /** True setelah submit: tampilkan kunci jawaban & poin. */
  reveal?: boolean;
  isCorrect?: boolean;
  pointsAwarded?: number | null;
}

export default function MultipleChoiceQuestion({
  question,
  index,
  value,
  onChange,
  disabled = false,
  reveal = false,
  isCorrect,
  pointsAwarded,
}: MultipleChoiceQuestionProps) {
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="w-full mb-4">
        <span className="flex flex-wrap items-center gap-2 mb-2">
          <span className="font-caption text-caption uppercase tracking-wider font-bold text-on-surface-variant">
            Soal {index + 1} · Pilihan Ganda
          </span>
          <span className="font-label-sm text-label-sm text-on-surface-variant">
            {formatNumber(question.points, { maximumFractionDigits: 2 })} poin
          </span>
        </span>
        <span className="block font-body-lg text-body-lg text-on-surface whitespace-pre-line">
          {question.question_text}
        </span>
      </legend>

      <div className="flex flex-col gap-2">
        {question.options.map((option, optionIndex) => {
          const checked = value === option.id;
          const showCorrect = reveal && option.is_correct === true;
          const showWrong = reveal && checked && option.is_correct === false;

          return (
            <label
              key={option.id}
              className={cn(
                'flex items-start gap-3 rounded-xl border px-3 py-2.5 cursor-pointer transition-colors',
                'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary',
                checked
                  ? 'border-primary bg-primary/8'
                  : 'border-outline-variant/50 bg-surface-container-low hover:bg-surface-container',
                disabled && 'cursor-not-allowed opacity-90',
                showCorrect && 'border-success-border bg-success-soft',
                showWrong && 'border-danger-border bg-danger-soft'
              )}
            >
              <input
                type="radio"
                name={`quiz-question-${question.id}`}
                value={option.id}
                checked={checked}
                onChange={() => onChange(option.id)}
                disabled={disabled}
                className="mt-1 h-4 w-4 accent-primary"
              />
              <span className="flex-1 font-body-md text-body-md text-on-surface">
                <span className="text-on-surface-variant mr-1.5">
                  {String.fromCharCode(65 + optionIndex)}.
                </span>
                {option.option_text}
              </span>
              {showCorrect && (
                <span
                  className="material-symbols-outlined text-[20px] text-success-ink"
                  aria-label="Kunci jawaban benar"
                >
                  check_circle
                </span>
              )}
              {showWrong && (
                <span
                  className="material-symbols-outlined text-[20px] text-danger-ink"
                  aria-label="Jawaban salah"
                >
                  cancel
                </span>
              )}
            </label>
          );
        })}
      </div>

      {reveal && (
        <p className="mt-3 font-label-sm text-label-sm text-on-surface-variant">
          {isCorrect ? 'Jawaban benar' : value ? 'Jawaban salah' : 'Tidak dijawab'} ·{' '}
          {formatNumber(pointsAwarded ?? 0, { maximumFractionDigits: 2 })}/
          {formatNumber(question.points, { maximumFractionDigits: 2 })} poin
        </p>
      )}
    </fieldset>
  );
}
