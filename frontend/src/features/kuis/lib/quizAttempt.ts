/**
 * features/kuis/lib/quizAttempt.ts
 *
 * Helper murni pengerjaan kuis (Fase 5 MVP 4, Bab 3.5) — tanpa efek samping
 * agar mudah diuji unit (Bab 7):
 * - `formatClock`: sisa waktu detik → "mm:ss" / "hh:mm:ss".
 * - `isAnswerAnswered` / `countUnanswered`: status terjawab per soal
 *   (PG = opsi terpilih; esai = teks non-kosong).
 * - `buildSavePayload`: menyusun `answers[]` parsial dari soal yang berubah
 *   saja. Soal PG tanpa pilihan dilewati (backend menolak 400) dan esai
 *   kosong tetap dikirim sebagai string kosong agar bisa mengosongkan
 *   jawaban.
 * - `ATTEMPT_STATUS_META`: label & varian badge status percobaan.
 */
import type { BadgeVariant } from '../../../components/ui';
import type {
  QuizAttemptStatus,
  QuizAttemptAnswer,
  QuizQuestion,
  SaveQuizAnswerInput,
} from '../../../types/quiz';

/** Jawaban lokal satu soal — bentuk sama dengan `answers[]` API. */
export interface LocalQuizAnswer {
  selected_option_id: string | null;
  answer_text: string | null;
}

export const EMPTY_ANSWER: LocalQuizAnswer = {
  selected_option_id: null,
  answer_text: null,
};

/** Format sisa waktu detik → "05:09" atau "1:02:03"; negatif/nol → "00:00". */
export function formatClock(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  return `${pad(minutes)}:${pad(seconds)}`;
}

/** True bila soal sudah dijawab (PG: ada opsi; esai: teks non-kosong). */
export function isAnswerAnswered(
  question: Pick<QuizQuestion, 'type'>,
  answer: LocalQuizAnswer | undefined | null
): boolean {
  if (!answer) return false;
  if (question.type === 'MULTIPLE_CHOICE') return Boolean(answer.selected_option_id);
  return Boolean(answer.answer_text && answer.answer_text.trim().length > 0);
}

/** Jumlah soal yang belum dijawab (dipakai dialog konfirmasi submit). */
export function countUnanswered(
  questions: QuizQuestion[],
  answers: Record<string, LocalQuizAnswer>
): number {
  return questions.reduce(
    (total, question) => (isAnswerAnswered(question, answers[question.id]) ? total : total + 1),
    0
  );
}

/**
 * Susun payload `answers[]` untuk soal yang berubah. Soal PG tanpa pilihan
 * dilewati; esai selalu dikirim (boleh kosong untuk mengosongkan jawaban).
 */
export function buildSavePayload(
  questions: QuizQuestion[],
  answers: Record<string, LocalQuizAnswer>,
  dirtyQuestionIds: Iterable<string>
): SaveQuizAnswerInput[] {
  const byId = new Map(questions.map((question) => [question.id, question]));
  const payload: SaveQuizAnswerInput[] = [];

  for (const questionId of dirtyQuestionIds) {
    const question = byId.get(questionId);
    if (!question) continue;
    const answer = answers[questionId] ?? EMPTY_ANSWER;

    if (question.type === 'MULTIPLE_CHOICE') {
      if (!answer.selected_option_id) continue;
      payload.push({
        question_id: questionId,
        selected_option_id: answer.selected_option_id,
      });
    } else {
      payload.push({
        question_id: questionId,
        answer_text: answer.answer_text ?? '',
      });
    }
  }

  return payload;
}

/** Peta `answers[]` API → state lokal per soal. */
export function toLocalAnswers(
  answers: QuizAttemptAnswer[] = []
): Record<string, LocalQuizAnswer> {
  const map: Record<string, LocalQuizAnswer> = {};
  for (const answer of answers) {
    map[answer.question_id] = {
      selected_option_id: answer.selected_option_id ?? null,
      answer_text: answer.answer_text ?? null,
    };
  }
  return map;
}

export const ATTEMPT_STATUS_META: Record<QuizAttemptStatus, { label: string; variant: BadgeVariant }> = {
  IN_PROGRESS: { label: 'Sedang dikerjakan', variant: 'info' },
  SUBMITTED: { label: 'Menunggu penilaian', variant: 'warning' },
  GRADED: { label: 'Sudah dinilai', variant: 'success' },
};

/** True bila percobaan sudah terkunci (tidak dapat diubah lagi). */
export function isAttemptSubmitted(status: QuizAttemptStatus | undefined): boolean {
  return status === 'SUBMITTED' || status === 'GRADED';
}
