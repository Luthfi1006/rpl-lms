/**
 * features/kuis/lib/quizValidation.ts
 *
 * Validasi & helper murni editor kuis dan bank soal (Fase 4 MVP 4, Bab 3.4).
 * Aturan disamakan dengan DTO backend (`quiz.dto.js`, Zod) agar error yang
 * sama tertangkap di sisi klien sebagai UX — validasi final tetap backend:
 * - Kuis: judul wajib ≤150, instruksi ≤2000, durasi 1–180 menit bulat,
 *   `open_at < close_at` (ISO ber-offset).
 * - Soal: teks wajib ≤5000, poin 0.01–100, pilihan ganda 2–10 opsi dengan
 *   tepat satu kunci, esai tanpa opsi, kunci/pedoman ≤5000.
 * - Urutan soal: langkah penyusunan ulang aman terhadap unique constraint
 *   `(quiz_id, order_index)` backend (R-12) — soal yang dipindah dikirim ke
 *   slot sementara lebih dulu.
 * - Konversi `datetime-local` ↔ ISO 8601 ber-offset (`toIsoOffset`).
 *
 * Semua fungsi murni (tanpa efek samping) agar mudah diuji unit (Bab 7).
 */
import { isValid, parseISO } from 'date-fns';

import { toIsoOffset } from '../../../lib/format';
import type {
  QuizOptionInput,
  QuizQuestionType,
} from '../../../types/quiz';

// ---------------------------------------------------------------------------
// Batas (disamakan backend quiz.dto.js & constants/quiz.js)
// ---------------------------------------------------------------------------

export const QUIZ_FORM_LIMITS = Object.freeze({
  TITLE_MAX: 150,
  INSTRUCTIONS_MAX: 2000,
  DURATION_MIN: 1,
  DURATION_MAX: 180,
});

export const QUIZ_QUESTION_LIMITS = Object.freeze({
  TEXT_MAX: 5000,
  POINTS_MIN: 0.01,
  POINTS_MAX: 100,
  OPTIONS_MIN: 2,
  OPTIONS_MAX: 10,
  OPTION_TEXT_MAX: 500,
  ANSWER_KEY_MAX: 5000,
});

// ---------------------------------------------------------------------------
// Validasi form kuis
// ---------------------------------------------------------------------------

/** Nilai form kuis (input mentah, sebelum dinormalisasi). */
export interface QuizFormValues {
  title: string;
  instructions: string;
  /** Input durasi mentah (string dari `<input type="number">`). */
  duration: string;
  /** Nilai `datetime-local`, mis. `2026-12-01T09:00`; kosong bila belum diisi. */
  openAt: string;
  closeAt: string;
}

export interface QuizFormErrors {
  title?: string;
  instructions?: string;
  duration?: string;
  openAt?: string;
  closeAt?: string;
}

/** Parse nilai `datetime-local` → Date lokal; null bila kosong/invalid. */
export function parseLocalInput(value: string): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Validasi form kuis; mengembalikan peta error per field (kosong = valid). */
export function validateQuizForm(values: QuizFormValues): QuizFormErrors {
  const errors: QuizFormErrors = {};

  const title = values.title.trim();
  if (title.length === 0) {
    errors.title = 'Judul kuis tidak boleh kosong';
  } else if (title.length > QUIZ_FORM_LIMITS.TITLE_MAX) {
    errors.title = `Judul kuis maksimal ${QUIZ_FORM_LIMITS.TITLE_MAX} karakter`;
  }

  if (values.instructions.trim().length > QUIZ_FORM_LIMITS.INSTRUCTIONS_MAX) {
    errors.instructions = `Instruksi maksimal ${QUIZ_FORM_LIMITS.INSTRUCTIONS_MAX} karakter`;
  }

  const duration = Number(values.duration);
  if (values.duration.trim() === '' || !Number.isFinite(duration)) {
    errors.duration = 'Durasi kuis harus berupa angka';
  } else if (!Number.isInteger(duration)) {
    errors.duration = 'Durasi kuis harus bilangan bulat menit';
  } else if (
    duration < QUIZ_FORM_LIMITS.DURATION_MIN ||
    duration > QUIZ_FORM_LIMITS.DURATION_MAX
  ) {
    errors.duration = `Durasi kuis harus antara ${QUIZ_FORM_LIMITS.DURATION_MIN}–${QUIZ_FORM_LIMITS.DURATION_MAX} menit`;
  }

  const open = parseLocalInput(values.openAt);
  const close = parseLocalInput(values.closeAt);
  if (!open) {
    errors.openAt = 'Waktu buka kuis wajib diisi';
  }
  if (!close) {
    errors.closeAt = 'Waktu tutup kuis wajib diisi';
  }
  if (open && close && open.getTime() >= close.getTime()) {
    errors.openAt = 'Waktu buka kuis harus lebih awal daripada waktu tutup kuis';
  }

  return errors;
}

// ---------------------------------------------------------------------------
// Validasi form butir soal
// ---------------------------------------------------------------------------

/** Opsi pada form editor (state lokal, belum payload API). */
export interface QuestionOptionDraft {
  text: string;
  isCorrect: boolean;
}

/** Nilai form butir soal. */
export interface QuestionFormValues {
  question_text: string;
  type: QuizQuestionType;
  /** Input poin mentah (string). */
  points: string;
  answer_key: string;
  options: QuestionOptionDraft[];
}

export interface QuestionFormErrors {
  question_text?: string;
  points?: string;
  answer_key?: string;
  options?: string;
}

/** Validasi form butir soal; peta error per field (kosong = valid). */
export function validateQuestionForm(values: QuestionFormValues): QuestionFormErrors {
  const errors: QuestionFormErrors = {};

  const text = values.question_text.trim();
  if (text.length === 0) {
    errors.question_text = 'Teks soal tidak boleh kosong';
  } else if (text.length > QUIZ_QUESTION_LIMITS.TEXT_MAX) {
    errors.question_text = `Teks soal maksimal ${QUIZ_QUESTION_LIMITS.TEXT_MAX} karakter`;
  }

  const points = Number(values.points);
  if (values.points.trim() === '' || !Number.isFinite(points)) {
    errors.points = 'Poin soal harus berupa angka';
  } else if (
    points < QUIZ_QUESTION_LIMITS.POINTS_MIN ||
    points > QUIZ_QUESTION_LIMITS.POINTS_MAX
  ) {
    errors.points = `Poin soal harus antara ${QUIZ_QUESTION_LIMITS.POINTS_MIN}–${QUIZ_QUESTION_LIMITS.POINTS_MAX}`;
  }

  if (values.answer_key.trim().length > QUIZ_QUESTION_LIMITS.ANSWER_KEY_MAX) {
    errors.answer_key = `Kunci jawaban maksimal ${QUIZ_QUESTION_LIMITS.ANSWER_KEY_MAX} karakter`;
  }

  if (values.type === 'MULTIPLE_CHOICE') {
    const { options } = values;
    if (
      options.length < QUIZ_QUESTION_LIMITS.OPTIONS_MIN ||
      options.length > QUIZ_QUESTION_LIMITS.OPTIONS_MAX
    ) {
      errors.options = `Pilihan ganda wajib memiliki ${QUIZ_QUESTION_LIMITS.OPTIONS_MIN}–${QUIZ_QUESTION_LIMITS.OPTIONS_MAX} opsi dengan tepat satu kunci jawaban`;
    } else if (options.some((option) => option.text.trim().length === 0)) {
      errors.options = 'Teks opsi tidak boleh kosong';
    } else if (
      options.some((option) => option.text.trim().length > QUIZ_QUESTION_LIMITS.OPTION_TEXT_MAX)
    ) {
      errors.options = `Teks opsi maksimal ${QUIZ_QUESTION_LIMITS.OPTION_TEXT_MAX} karakter`;
    } else {
      const correctCount = options.filter((option) => option.isCorrect).length;
      if (correctCount !== 1) {
        errors.options = 'Pilih tepat satu opsi sebagai kunci jawaban';
      }
    }
  }

  return errors;
}

/** Normalisasi form soal → payload `POST /quizzes/:id/questions`. */
export function toCreateQuestionPayload(
  values: QuestionFormValues
): {
  question_text: string;
  type: QuizQuestionType;
  points: number;
  answer_key: string | null;
  options?: QuizOptionInput[];
} {
  const isMultipleChoice = values.type === 'MULTIPLE_CHOICE';
  return {
    question_text: values.question_text.trim(),
    type: values.type,
    points: Number(values.points),
    answer_key: values.answer_key.trim().length > 0 ? values.answer_key.trim() : null,
    ...(isMultipleChoice
      ? {
          options: values.options.map((option, index) => ({
            option_text: option.text.trim(),
            is_correct: option.isCorrect,
            order_index: index + 1,
          })),
        }
      : {}),
  };
}

/** Normalisasi form soal → payload `PUT /quizzes/:id/questions/:questionId`. */
export function toUpdateQuestionPayload(
  values: QuestionFormValues
): {
  question_text: string;
  points: number;
  answer_key: string | null;
  options?: QuizOptionInput[];
} {
  const isMultipleChoice = values.type === 'MULTIPLE_CHOICE';
  return {
    question_text: values.question_text.trim(),
    points: Number(values.points),
    answer_key: values.answer_key.trim().length > 0 ? values.answer_key.trim() : null,
    // Opsi PG dikirim penuh (backend mengganti ulang seluruh opsi); esai
    // tidak boleh membawa opsi (DTO strict → 400 bila dikirim).
    ...(isMultipleChoice
      ? {
          options: values.options.map((option, index) => ({
            option_text: option.text.trim(),
            is_correct: option.isCorrect,
            order_index: index + 1,
          })),
        }
      : {}),
  };
}

// ---------------------------------------------------------------------------
// Total poin & urutan soal
// ---------------------------------------------------------------------------

/** Total poin kuis (jumlah poin soal, dibulatkan 2 desimal). */
export function computeTotalPoints(points: number[]): number {
  const total = points.reduce((sum, value) => sum + value, 0);
  return Math.round(total * 100) / 100;
}

/** Soal minimal untuk identitas urutan (id + posisi saat ini). */
export interface OrderedQuestionRef {
  id: string;
  order_index: number;
}

export interface ReorderStep {
  questionId: string;
  order_index: number;
}

/**
 * Langkah penyusunan ulang soal yang aman terhadap unique constraint
 * `(quiz_id, order_index)` backend (R-12): soal yang dipindah dikirim ke
 * slot sementara `n+1` lebih dulu, lalu soal yang bergeser ditulis dari
 * yang terdekat dengan posisi awal, dan terakhir soal yang dipindah
 * ditulis pada posisi tujuannya.
 *
 * @param questions Soal terurut `order_index` menaik.
 * @param fromIndex Posisi saat ini (0-based).
 * @param direction Arah pergeseran satu posisi.
 */
export function buildReorderSteps(
  questions: OrderedQuestionRef[],
  fromIndex: number,
  direction: 'up' | 'down'
): ReorderStep[] {
  const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
  if (toIndex < 0 || toIndex >= questions.length || fromIndex === toIndex) {
    return [];
  }

  const steps: ReorderStep[] = [];
  const moved = questions[fromIndex];

  // 1) Slot sementara di luar rentang agar posisi lama bebas.
  steps.push({ questionId: moved.id, order_index: questions.length + 1 });

  // 2) Soal yang bergeser satu posisi, dari yang terdekat dengan posisi
  //    awal — slot tujuan setiap langkah baru saja dikosongkan.
  if (direction === 'up') {
    for (let index = fromIndex - 1; index >= toIndex; index -= 1) {
      steps.push({ questionId: questions[index].id, order_index: index + 2 });
    }
  } else {
    for (let index = fromIndex + 1; index <= toIndex; index += 1) {
      steps.push({ questionId: questions[index].id, order_index: index });
    }
  }

  // 3) Posisi final soal yang dipindah.
  steps.push({ questionId: moved.id, order_index: toIndex + 1 });
  return steps;
}

// ---------------------------------------------------------------------------
// Konversi `datetime-local` ↔ ISO 8601 ber-offset
// ---------------------------------------------------------------------------

/** ISO dari API → nilai `datetime-local` lokal; '' bila invalid. */
export function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = parseISO(iso);
  if (!isValid(date)) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/** Nilai `datetime-local` → ISO 8601 ber-offset zona perangkat; null bila invalid. */
export function localInputToIso(value: string): string | null {
  const date = parseLocalInput(value);
  return date ? toIsoOffset(date) : null;
}
