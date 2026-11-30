/**
 * types/quiz.ts
 *
 * Kontrak data modul Kuis MVP 4 (OpenAPI v1.4.1, schema `Quiz`,
 * `QuizDetail`, `QuizQuestion`, `QuizAttempt`; Bab 4
 * IMPLEMENTATION_PLAN_MVP4_FRONTEND). Bentuk disamakan dengan serialisasi
 * backend `quiz.service.js` & `quizAttempt.service.js`: mahasiswa menerima
 * soal tersanitasi (tanpa `answer_key`/`is_correct`) dan tanpa
 * `attempt_count`.
 */

/** Jenis soal kuis (FR-040). */
export type QuizQuestionType = 'MULTIPLE_CHOICE' | 'ESSAY';

/** Status percobaan kuis (schema `QuizAttempt` OpenAPI v1.4.1). */
export type QuizAttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED';

/**
 * Opsi pilihan ganda. `is_correct` hanya dikirim ke dosen pengampu/Admin —
 * kunci jawaban tidak pernah dibocorkan ke mahasiswa (FR-041).
 */
export interface QuizOption {
  id: string;
  option_text: string;
  is_correct?: boolean;
  order_index: number;
}

export interface QuizQuestion {
  id: string;
  question_text: string;
  type: QuizQuestionType;
  /** Bobot soal 0.01–100. */
  points: number;
  /** Kunci/pedoman penilaian; tidak pernah dikirim ke mahasiswa. */
  answer_key?: string | null;
  order_index: number;
  options: QuizOption[];
}

/** Baris daftar kuis (`GET /classes/:classId/quizzes`). */
export interface QuizListItem {
  id: string;
  meeting_id: string;
  meeting_number: number;
  title: string;
  /** Durasi pengerjaan 1–180 menit. */
  duration_minutes: number;
  open_at: string;
  close_at: string;
  is_published: boolean;
  question_count: number;
  /** Hanya dosen pengampu/Admin (`undefined` untuk mahasiswa). */
  attempt_count?: number;
}

/** Detail kuis (`GET /quizzes/:id`). */
export interface QuizDetail {
  id: string;
  meeting_id: string;
  meeting_number: number;
  class_id: string;
  class_name: string;
  course_code: string;
  course_name: string;
  title: string;
  instructions: string | null;
  duration_minutes: number;
  open_at: string;
  close_at: string;
  is_published: boolean;
  /** Jumlah poin seluruh soal (skor akhir kuis adalah persentase 0–100). */
  total_points: number;
  question_count: number;
  /** Hanya dosen pengampu/Admin (`undefined` untuk mahasiswa). */
  attempt_count?: number;
  questions: QuizQuestion[];
}

/** Percobaan kuis (schema `QuizAttempt` OpenAPI v1.4.1). */
export interface QuizAttempt {
  id: string;
  quiz_id: string;
  status: QuizAttemptStatus;
  started_at: string;
  /** Batas akhir pengerjaan = `started_at` + durasi (dibatasi `close_at`). */
  deadline_at: string;
  submitted_at: string | null;
  /** Skor persentase 0–100 (2 desimal); null bila belum dinilai penuh. */
  score: number | null;
  /** Sisa waktu (detik) menurut server; klien hanya merender. */
  remaining_seconds: number;
  /** Stempel waktu server saat respons dibuat — acuan countdown. */
  server_time: string;
}

/**
 * Hasil `GET /classes/:classId/quizzes`. `serverTime` berasal dari header
 * `Date` respons API (dinormalisasi services/endpoints/quizzes.ts) sebagai
 * acuan status jendela buka/tutup — bukan jam perangkat.
 */
export interface QuizListResult {
  items: QuizListItem[];
  /** ISO waktu server; null bila header tidak tersedia (fallback jam perangkat). */
  serverTime: string | null;
}

/** Hasil `GET /quizzes/:id` + waktu server (header `Date` respons). */
export interface QuizDetailResult {
  quiz: QuizDetail;
  serverTime: string | null;
}

/**
 * Jawaban tersimpan pada sebuah percobaan (`answers[]` respons
 * `GET|PUT|POST /quiz-attempts/...`). Setelah dikumpulkan backend juga
 * mengirim `is_correct` (PG), `points_awarded`, dan `feedback` (esai).
 * Selama `IN_PROGRESS` hanya `selected_option_id`/`answer_text` yang ada.
 */
export interface QuizAttemptAnswer {
  question_id: string;
  selected_option_id: string | null;
  answer_text: string | null;
  is_correct?: boolean;
  points_awarded?: number | null;
  feedback?: string | null;
}

/**
 * Respons detail percobaan (`GET /quiz-attempts/:attemptId`,
 * `PUT .../answers`, `POST .../submit`): `QuizAttemptResponse` OpenAPI
 * v1.4.1. Soal mahasiswa tersanitasi sebelum submit; sesudah submit memuat
 * `is_correct` opsi PG agar hasil dapat ditinjau.
 */
export interface QuizAttemptDetail {
  attempt: QuizAttempt;
  questions: QuizQuestion[];
  answers: QuizAttemptAnswer[];
}

/**
 * Respons `POST /quizzes/:id/attempts` (mulai/lanjutkan percobaan):
 * backend mengembalikan 201 (percobaan baru) atau 200 (melanjutkan
 * percobaan `IN_PROGRESS`); 409 bila percobaan telah selesai.
 */
export interface StartQuizAttemptResult extends QuizAttemptDetail {
  created: boolean;
}

/** Satu entri payload simpan jawaban (parsial, minimal satu). */
export interface SaveQuizAnswerInput {
  question_id: string;
  /** PG: opsi terpilih; esai tidak mengirim field ini. */
  selected_option_id?: string | null;
  /** Esai: teks jawaban (≤ 10.000 karakter); PG tidak mengirim field ini. */
  answer_text?: string | null;
}

/** Payload `PUT /quiz-attempts/:attemptId/answers` (`SaveQuizAnswersRequest`). */
export interface SaveQuizAnswersPayload {
  answers: SaveQuizAnswerInput[];
}

// ---------------------------------------------------------------------------
// Payload mutasi editor kuis & bank soal (Fase 4 — FR-025, FR-040)
// ---------------------------------------------------------------------------

/**
 * Payload `POST /meetings/:meetingId/quizzes` (CreateQuizRequest OpenAPI
 * v1.4.1). Kuis baru selalu draft (`is_published: false` di backend).
 */
export interface CreateQuizPayload {
  title: string;
  instructions?: string;
  /** Durasi pengerjaan 1–180 menit. */
  duration_minutes: number;
  /** ISO 8601 ber-offset (`open_at < close_at` ditengahkan backend). */
  open_at: string;
  close_at: string;
}

/** Payload `PUT /quizzes/:id` (UpdateQuizRequest, partial). */
export type UpdateQuizPayload = Partial<CreateQuizPayload>;

/**
 * Opsi pilihan ganda pada payload soal — tanpa `id` karena backend
 * mengganti ulang seluruh opsi saat `options` dikirim (Bab 4.2).
 */
export interface QuizOptionInput {
  option_text: string;
  is_correct: boolean;
  order_index?: number;
}

/** Payload `POST /quizzes/:id/questions` (CreateQuizQuestionRequest). */
export interface CreateQuestionPayload {
  question_text: string;
  type: QuizQuestionType;
  /** 0.01–100; backend default 1 bila dikosongkan. */
  points?: number;
  answer_key?: string | null;
  options?: QuizOptionInput[];
}

/**
 * Payload `PUT /quizzes/:id/questions/:questionId` (UpdateQuestionRequest,
 * partial & strict — tipe soal tidak dapat diubah setelah dibuat).
 */
export interface UpdateQuestionPayload {
  question_text?: string;
  points?: number;
  answer_key?: string | null;
  order_index?: number;
  options?: QuizOptionInput[];
}

/**
 * Baris kuis mentah hasil mutasi (`POST /meetings/:meetingId/quizzes`,
 * `PUT /quizzes/:id`, `PATCH /quizzes/:id/publish`): backend mengembalikan
 * baris Prisma tanpa soal/total poin — cukup untuk navigasi & invalidasi.
 */
export interface QuizMutationResult {
  id: string;
  meeting_id: string;
  title: string;
  instructions: string | null;
  duration_minutes: number;
  open_at: string;
  close_at: string;
  is_published: boolean;
}

/** Hasil endpoint mutasi kuis + waktu server dari header `Date`. */
export interface QuizMutationResultEnvelope {
  quiz: QuizMutationResult;
  serverTime: string | null;
}
