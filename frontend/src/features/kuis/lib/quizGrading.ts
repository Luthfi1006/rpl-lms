/**
 * features/kuis/lib/quizGrading.ts
 *
 * Helper murni roster & penilaian esai (Fase 6 MVP 4, Bab 3.4):
 * - Pemetaan status roster backend → label & varian badge (termasuk
 *   `NOT_STARTED` untuk mahasiswa yang belum memulai).
 * - Pencarian NIM/nama + filter status sisi klien (backend mengirim seluruh
 *   baris sekaligus).
 * - Validasi poin per jawaban (0..poin soal, maksimal 2 desimal) dan
 *   penyusunan payload `PUT /quiz-attempts/:attemptId/grade`.
 * - Pemetaan error 400/403/404 menjadi pesan yang dapat ditindaklanjuti.
 *
 * Semua fungsi murni (tanpa efek samping) agar mudah diuji unit (Bab 7).
 */
import type { BadgeVariant } from '../../../components/ui';
import type {
  QuizGradeAnswerInput,
  QuizGradePayload,
  QuizGraderAttemptDetail,
  QuizQuestion,
  QuizRosterEntry,
  QuizRosterStatus,
} from '../../../types/quiz';

export interface QuizRosterStatusMeta {
  label: string;
  variant: BadgeVariant;
}

/** Status roster → label manusiawi & varian badge. */
export const QUIZ_ROSTER_STATUS_META: Record<QuizRosterStatus, QuizRosterStatusMeta> = {
  NOT_STARTED: { label: 'Belum mengerjakan', variant: 'neutral' },
  IN_PROGRESS: { label: 'Sedang mengerjakan', variant: 'warning' },
  SUBMITTED: { label: 'Menunggu penilaian', variant: 'info' },
  GRADED: { label: 'Dinilai', variant: 'success' },
};

/** Filter status roster (Bab 3.4). */
export type QuizRosterStatusFilter =
  | 'all'
  | 'not_started'
  | 'in_progress'
  | 'submitted'
  | 'graded'
  | 'ungraded';

export const QUIZ_ROSTER_STATUS_FILTER_OPTIONS: {
  value: QuizRosterStatusFilter;
  label: string;
}[] = [
  { value: 'all', label: 'Semua' },
  { value: 'not_started', label: 'Belum mengerjakan' },
  { value: 'in_progress', label: 'Sedang mengerjakan' },
  { value: 'submitted', label: 'Menunggu penilaian' },
  { value: 'graded', label: 'Sudah dinilai' },
  { value: 'ungraded', label: 'Belum dinilai' },
];

/** Cocokkan baris roster dengan filter status yang dipilih dosen. */
export function matchesQuizRosterFilter(
  status: QuizRosterStatus,
  filter: QuizRosterStatusFilter
): boolean {
  switch (filter) {
    case 'not_started':
      return status === 'NOT_STARTED';
    case 'in_progress':
      return status === 'IN_PROGRESS';
    case 'submitted':
      return status === 'SUBMITTED';
    case 'graded':
      return status === 'GRADED';
    case 'ungraded':
      return status !== 'GRADED';
    default:
      return true;
  }
}

/** Pencarian roster: NIM atau nama (case-insensitive, trim). */
export function matchesQuizRosterSearch(
  entry: Pick<QuizRosterEntry, 'nim' | 'full_name'>,
  query: string
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    entry.nim.toLowerCase().includes(q) || (entry.full_name ?? '').toLowerCase().includes(q)
  );
}

/**
 * Baris roster dapat dinilai bila sudah memiliki percobaan yang terkumpul
 * (`SUBMITTED`/`GRADED`). `IN_PROGRESS` & `NOT_STARTED` tidak dapat dinilai
 * (backend menolak 400/404).
 */
export function canGradeRosterEntry(entry: QuizRosterEntry): boolean {
  return (
    entry.attempt_id !== null && (entry.status === 'SUBMITTED' || entry.status === 'GRADED')
  );
}

/** Batas karakter feedback penilaian (`gradeAttemptSchema`). */
export const QUIZ_GRADE_FEEDBACK_MAX = 2000;

/** Satu baris input penilaian esai pada panel dosen. */
export interface EssayGradeRow {
  questionId: string;
  /** `answers[].id` backend; null bila baris jawaban belum tersedia. */
  answerId: string | null;
  /** Poin maksimal soal. */
  maxPoints: number;
  /** Input mentah dosen (string agar desimal & kosong dapat divalidasi). */
  pointsRaw: string;
  feedback: string;
}

/** Hasil validasi panel penilaian. */
export interface EssayGradeValidation {
  /** Pesan error per `questionId` (kosong bila valid). */
  errors: Record<string, string>;
  payload: QuizGradePayload;
  valid: boolean;
}

/**
 * Validasi input poin satu jawaban esai: wajib diisi, numerik, 0..`maxPoints`,
 * maksimal 2 desimal. Mengembalikan pesan error atau null bila valid.
 */
export function essayPointsValidationError(raw: string, maxPoints: number): string | null {
  const value = raw.trim();
  if (!value) return 'Poin wajib diisi.';
  if (!/^\d+([.,]\d+)?$/.test(value)) {
    return 'Poin harus berupa angka, mis. 8.5.';
  }
  const normalized = Number(value.replace(',', '.'));
  if (!Number.isFinite(normalized)) return 'Poin harus berupa angka, mis. 8.5.';
  if (normalized < 0 || normalized > maxPoints) {
    return `Poin harus berada pada rentang 0–${formatPoints(maxPoints)}.`;
  }
  const decimals = (value.split(/[.,]/)[1] ?? '').length;
  if (decimals > 2) return 'Poin maksimal 2 digit desimal.';
  return null;
}

/** Normalisasi input poin valid → number untuk payload API. */
export function parseEssayPointsInput(raw: string): number {
  return Number(raw.trim().replace(',', '.'));
}

/** Format poin tanpa nol desimal berlebih, mis. 10 → "10", 8.5 → "8,5". */
export function formatPoints(value: number): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(value);
}

/**
 * Validasi seluruh baris penilaian dan susun payload `answers[]`.
 * Baris tanpa `answerId` mendapat error khusus karena tidak dapat dikirim.
 */
export function validateEssayGrading(rows: EssayGradeRow[]): EssayGradeValidation {
  const errors: Record<string, string> = {};
  const answers: QuizGradeAnswerInput[] = [];

  for (const row of rows) {
    if (!row.answerId) {
      errors[row.questionId] = 'Jawaban esai belum tersedia untuk dinilai.';
      continue;
    }
    if (row.feedback.trim().length > QUIZ_GRADE_FEEDBACK_MAX) {
      errors[row.questionId] =
        `Feedback maksimal ${QUIZ_GRADE_FEEDBACK_MAX} karakter.`;
      continue;
    }
    const pointsError = essayPointsValidationError(row.pointsRaw, row.maxPoints);
    if (pointsError) {
      errors[row.questionId] = pointsError;
      continue;
    }
    const trimmedFeedback = row.feedback.trim();
    answers.push({
      answer_id: row.answerId,
      points_awarded: parseEssayPointsInput(row.pointsRaw),
      // Kosong → null eksplisit mengosongkan feedback sebelumnya.
      feedback: trimmedFeedback ? trimmedFeedback : null,
    });
  }

  return { errors, payload: { answers }, valid: Object.keys(errors).length === 0 };
}

/**
 * Baris penilaian awal dari detail percobaan versi dosen: hanya soal esai,
 * diprefill poin/feedback yang sudah tersimpan (dinilai ulang).
 */
export function buildEssayGradeRows(detail: QuizGraderAttemptDetail): EssayGradeRow[] {
  const answersByQuestionId = new Map(
    detail.answers.map((answer) => [answer.question_id, answer])
  );

  return detail.questions
    .filter((question) => question.type === 'ESSAY')
    .map((question: QuizQuestion) => {
      const answer = answersByQuestionId.get(question.id);
      return {
        questionId: question.id,
        answerId: answer?.id ?? null,
        maxPoints: question.points,
        pointsRaw:
          answer?.points_awarded != null ? String(answer.points_awarded) : '',
        feedback: answer?.feedback ?? '',
      };
    });
}

/**
 * Petakan error penilaian (Bab 3.4) menjadi pesan yang dapat ditindaklanjuti:
 * 400 poin/percobaan berjalan, 403 bukan pengampu, 404 percobaan hilang.
 * Pesan server dipertahankan sebagai detail.
 */
export function describeQuizGradeError(error: unknown): string {
  const status = (error as { status?: number } | null)?.status;
  const serverMessage =
    error instanceof Error && error.message ? error.message : 'Terjadi kesalahan tak terduga.';

  if (status === 0) {
    return 'Koneksi gagal. Periksa jaringan Anda dan coba lagi.';
  }

  switch (status) {
    case 400:
      return `Penilaian ditolak server: ${serverMessage}`;
    case 403:
      return `Anda tidak berwenang menilai percobaan ini: ${serverMessage}`;
    case 404:
      return `Percobaan kuis tidak ditemukan: ${serverMessage}`;
    default:
      return serverMessage;
  }
}

/** Ringkasan progres penilaian roster (dipakai panel statistik). */
export interface QuizRosterSummary {
  enrolled: number;
  started: number;
  waitingGrading: number;
  graded: number;
  notStarted: number;
}

/** Hitung ringkasan roster dari baris yang diterima backend. */
export function summarizeQuizRoster(
  roster: Pick<QuizRosterEntry, 'status'>[],
  totals: { total_enrolled: number; total_started: number }
): QuizRosterSummary {
  let waitingGrading = 0;
  let graded = 0;
  let notStarted = 0;

  for (const entry of roster) {
    if (entry.status === 'SUBMITTED') waitingGrading += 1;
    else if (entry.status === 'GRADED') graded += 1;
    else if (entry.status === 'NOT_STARTED') notStarted += 1;
  }

  return {
    enrolled: totals.total_enrolled,
    started: totals.total_started,
    waitingGrading,
    graded,
    notStarted,
  };
}
