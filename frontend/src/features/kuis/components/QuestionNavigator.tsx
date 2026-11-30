/**
 * features/kuis/components/QuestionNavigator.tsx
 *
 * Navigator soal pengerjaan kuis (Fase 5, Bab 3.5): grid nomor soal dengan
 * penanda terjawab / belum / ragu-ragu (state lokal). Tombol memakai
 * `aria-current` untuk soal aktif dan label status agar terbaca pembaca
 * layar. Target sentuh 44px di layar sempit.
 */
import { cn } from '../../../utils/cn';
import type { QuizQuestion } from '../../../types/quiz';
import { isAnswerAnswered, type LocalQuizAnswer } from '../lib/quizAttempt';

export interface QuestionNavigatorProps {
  questions: QuizQuestion[];
  answers: Record<string, LocalQuizAnswer>;
  flagged: Set<string>;
  currentIndex: number;
  onSelect: (index: number) => void;
  disabled?: boolean;
}

export default function QuestionNavigator({
  questions,
  answers,
  flagged,
  currentIndex,
  onSelect,
  disabled = false,
}: QuestionNavigatorProps) {
  return (
    <nav aria-label="Navigator soal">
      <ul className="grid grid-cols-5 sm:grid-cols-6 gap-2">
        {questions.map((question, index) => {
          const answered = isAnswerAnswered(question, answers[question.id]);
          const isFlagged = flagged.has(question.id);
          const active = index === currentIndex;
          const status = isFlagged
            ? 'ragu-ragu'
            : answered
              ? 'terjawab'
              : 'belum dijawab';

          return (
            <li key={question.id}>
              <button
                type="button"
                onClick={() => onSelect(index)}
                disabled={disabled}
                aria-current={active ? 'true' : undefined}
                aria-label={`Soal ${index + 1}, ${status}`}
                className={cn(
                  'relative flex h-11 w-full items-center justify-center rounded-lg border font-label-md text-label-md transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                  active
                    ? 'border-primary bg-primary text-on-primary'
                    : answered
                      ? 'border-success-border bg-success-soft text-success-ink hover:brightness-95'
                      : 'border-outline-variant/60 bg-surface-container-low text-on-surface hover:bg-surface-container',
                  isFlagged && !active && 'border-warning-border bg-warning-soft text-warning-ink',
                  disabled && 'opacity-60 cursor-not-allowed'
                )}
              >
                {index + 1}
                {isFlagged && (
                  <span
                    className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-warning-ink"
                    aria-hidden="true"
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <ul className="flex flex-wrap gap-x-3 gap-y-1 mt-3 font-label-sm text-label-sm text-on-surface-variant">
        <li className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-success-ink" aria-hidden="true" />
          Terjawab
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full border border-outline bg-surface-container-low"
            aria-hidden="true"
          />
          Belum
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-warning-ink" aria-hidden="true" />
          Ragu-ragu
        </li>
      </ul>
    </nav>
  );
}
