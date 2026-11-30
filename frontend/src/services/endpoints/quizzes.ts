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
  QuizDetail,
  QuizDetailResult,
  QuizListItem,
  QuizListResult,
  StartQuizAttemptResult,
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
