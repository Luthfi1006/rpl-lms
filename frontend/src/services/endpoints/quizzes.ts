/**
 * services/endpoints/quizzes.ts
 *
 * Pemanggil endpoint Kuis MVP 4 (Bab 4 IMPLEMENTATION_PLAN_MVP4_FRONTEND):
 * - `GET /classes/:classId/quizzes` — daftar kuis kelas (mahasiswa hanya
 *   kuis terbit; `attempt_count` hanya dosen pengampu/Admin).
 * - `GET /quizzes/:id` — detail kuis (soal mahasiswa tersanitasi; draft
 *   tersembunyi → 404).
 * - `DELETE /quizzes/:id` — dosen pengampu/Admin (destruktif).
 * - `POST /quizzes/:id/attempts` — mulai/lanjutkan percobaan (mahasiswa):
 *   201 percobaan baru, 200 melanjutkan, 400 di luar jendela, 409 selesai.
 * - Fase 4 (editor & bank soal): `POST /meetings/:meetingId/quizzes`,
 *   `PUT /quizzes/:id`, `PATCH /quizzes/:id/publish`, dan CRUD soal
 *   `POST|PUT|DELETE /quizzes/:id/questions(/:questionId)`.
 *
 * Waktu server diambil dari header `Date` respons (envelope kuis tidak
 * memuat `server_time`) — disinkronkan `lib/serverTime.ts` pada hook agar
 * status jendela buka/tutup memakai waktu server, bukan jam perangkat.
 * Error dinormalisasi interceptor `services/http.ts`.
 */
import { http } from '../http';
import type { AxiosResponse } from 'axios';
import type { ApiEnvelope } from '../../types/api';
import type {
  CreateQuestionPayload,
  CreateQuizPayload,
  QuizAttemptDetail,
  QuizDetail,
  QuizDetailResult,
  QuizListItem,
  QuizListResult,
  QuizMutationResult,
  QuizMutationResultEnvelope,
  QuizQuestion,
  SaveQuizAnswersPayload,
  StartQuizAttemptResult,
  UpdateQuestionPayload,
  UpdateQuizPayload,
} from '../../types/quiz';

/** ISO waktu server dari header `Date` respons; null bila tidak tersedia. */
function extractServerTime(headers: AxiosResponse['headers']): string | null {
  const raw = headers?.date as string | string[] | undefined;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

/** Daftar kuis pada sebuah kelas (semua peran; pembatasan ditegakkan backend). */
export async function getClassQuizzes(classId: string): Promise<QuizListResult> {
  const res = await http.get<ApiEnvelope<QuizListItem[]>>(`/classes/${classId}/quizzes`);
  return { items: res.data.data ?? [], serverTime: extractServerTime(res.headers) };
}

/** Detail kuis (semua peran; draft → 404 bagi mahasiswa). */
export async function getQuiz(quizId: string): Promise<QuizDetailResult> {
  const res = await http.get<ApiEnvelope<QuizDetail>>(`/quizzes/${quizId}`);
  return { quiz: res.data.data, serverTime: extractServerTime(res.headers) };
}

/** Hapus kuis (dosen pengampu/Admin; ikut menghapus soal & percobaan). */
export async function deleteQuiz(quizId: string): Promise<void> {
  await http.delete<ApiEnvelope<unknown>>(`/quizzes/${quizId}`);
}

/**
 * Mulai / lanjutkan percobaan kuis (mahasiswa). Backend mengembalikan
 * 201 (percobaan baru) atau 200 (melanjutkan percobaan berjalan);
 * 409 bila percobaan telah selesai dan tidak dapat dikerjakan ulang.
 */
export async function startQuizAttempt(quizId: string): Promise<StartQuizAttemptResult> {
  const res = await http.post<ApiEnvelope<StartQuizAttemptResult>>(`/quizzes/${quizId}/attempts`);
  return res.data.data;
}

// ---------------------------------------------------------------------------
// Pengerjaan kuis (Fase 5 — FR-040, FR-041)
// ---------------------------------------------------------------------------

/**
 * Detail percobaan (`GET /quiz-attempts/:attemptId`). Mahasiswa pemilik
 * menerima soal tersanitasi; auto-submit lazy dijalankan backend bila
 * deadline sudah lewat sehingga status bisa berubah menjadi `SUBMITTED`.
 */
export async function getQuizAttempt(attemptId: string): Promise<QuizAttemptDetail> {
  const res = await http.get<ApiEnvelope<QuizAttemptDetail>>(`/quiz-attempts/${attemptId}`);
  return res.data.data;
}

/**
 * Simpan jawaban bertahap (parsial, minimal satu). Backend menolak 409 bila
 * percobaan sudah selesai dan 400 bila waktu habis/soal tidak valid.
 */
export async function saveQuizAnswers(
  attemptId: string,
  payload: SaveQuizAnswersPayload
): Promise<QuizAttemptDetail> {
  const res = await http.put<ApiEnvelope<QuizAttemptDetail>>(
    `/quiz-attempts/${attemptId}/answers`,
    payload
  );
  return res.data.data;
}

/**
 * Kumpulkan percobaan (`POST /quiz-attempts/:attemptId/submit`). Penilaian
 * pilihan ganda otomatis; esai membuat status `SUBMITTED` (menunggu
 * penilaian), tanpa esai langsung `GRADED`. Auto-submit terlambat memakai
 * `deadline_at` sebagai stempel waktu.
 */
export async function submitQuizAttempt(attemptId: string): Promise<QuizAttemptDetail> {
  const res = await http.post<ApiEnvelope<QuizAttemptDetail>>(
    `/quiz-attempts/${attemptId}/submit`
  );
  return res.data.data;
}

// ---------------------------------------------------------------------------
// Mutasi editor kuis & bank soal (Fase 4 — FR-025, FR-040)
// ---------------------------------------------------------------------------

/**
 * Buat kuis draft pada pertemuan (dosen pengampu/Admin). Backend menolak
 * pertemuan ujian (400), durasi di luar 1–180, dan jendela waktu tidak
 * valid; kuis baru selalu `is_published: false`.
 */
export async function createQuiz(
  meetingId: string,
  payload: CreateQuizPayload
): Promise<QuizMutationResultEnvelope> {
  const res = await http.post<ApiEnvelope<QuizMutationResult>>(
    `/meetings/${meetingId}/quizzes`,
    payload
  );
  return { quiz: res.data.data, serverTime: extractServerTime(res.headers) };
}

/** Perbarui metadata kuis (dosen pengampu/Admin; payload partial). */
export async function updateQuiz(
  quizId: string,
  payload: UpdateQuizPayload
): Promise<QuizMutationResultEnvelope> {
  const res = await http.put<ApiEnvelope<QuizMutationResult>>(`/quizzes/${quizId}`, payload);
  return { quiz: res.data.data, serverTime: extractServerTime(res.headers) };
}

/**
 * Terbitkan / tarik publikasi kuis. Penerbitkan divalidasi backend:
 * minimal satu soal, total poin > 0, PG tepat satu kunci, `close_at`
 * di masa depan (400 bila belum layak); penerbitan memicu notifikasi.
 */
export async function publishQuiz(
  quizId: string,
  isPublished: boolean
): Promise<QuizMutationResultEnvelope> {
  const res = await http.patch<ApiEnvelope<QuizMutationResult>>(
    `/quizzes/${quizId}/publish`,
    { is_published: isPublished }
  );
  return { quiz: res.data.data, serverTime: extractServerTime(res.headers) };
}

/**
 * Tambah butir soal (dosen pengampu/Admin). PG wajib 2–10 opsi dengan
 * tepat satu kunci; esai tanpa opsi. Ditolak 409 bila sudah ada percobaan
 * mahasiswa (soal tidak dapat diubah setelah dikerjakan).
 */
export async function addQuestion(
  quizId: string,
  payload: CreateQuestionPayload
): Promise<QuizQuestion> {
  const res = await http.post<ApiEnvelope<QuizQuestion>>(`/quizzes/${quizId}/questions`, payload);
  return res.data.data;
}

/**
 * Perbarui butir soal. Bila `options` dikirim, seluruh opsi diganti ulang
 * (kirim `options` penuh untuk PG; jangan kirim untuk esai).
 */
export async function updateQuestion(
  quizId: string,
  questionId: string,
  payload: UpdateQuestionPayload
): Promise<QuizQuestion> {
  const res = await http.put<ApiEnvelope<QuizQuestion>>(
    `/quizzes/${quizId}/questions/${questionId}`,
    payload
  );
  return res.data.data;
}

/** Hapus butir soal beserta opsi & jawaban terkait (cascade). */
export async function deleteQuestion(quizId: string, questionId: string): Promise<void> {
  await http.delete<ApiEnvelope<unknown>>(`/quizzes/${quizId}/questions/${questionId}`);
}
