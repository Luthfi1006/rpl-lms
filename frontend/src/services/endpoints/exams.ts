/**
 * services/endpoints/exams.ts
 *
 * Pemanggil endpoint Ujian UTS/UAS MVP 5 (OpenAPI v1.5.0, Bab 4.2):
 * - `GET /classes/:classId/exams` — daftar UTS/UAS kelas; mahasiswa hanya
 *   ujian terbit + ringkasan `eligibility` dari backend.
 * - `GET /exams/:id` — detail ujian; soal mahasiswa tersanitasi (draft → 404).
 * - `GET /classes/:classId/exams/:examId/eligibility` — kelayakan kehadiran
 *   (mahasiswa: diri sendiri; dosen/admin: wajib `student_id`).
 * - `POST /exams/:id/attempts` — mulai/lanjutkan percobaan; backend menegakkan
 *   gatekeeping fail-closed (403 + objek eligibility pada `data`).
 * - `GET|PUT|POST /exam-attempts/...` — detail, autosave, submit, penilaian.
 * - `GET /exams/:id/attempts[/export]` — roster monitoring + ekspor CSV.
 *
 * Waktu server diambil dari header `Date` respons daftar/detail (envelope
 * tidak memuat `server_time`); percobaan membawa `server_time` sendiri.
 * Error dinormalisasi interceptor `services/http.ts`.
 */
import { http } from '../http';
import { fetchFileBlob } from '../download';
import type { AxiosResponse } from 'axios';
import type { ApiEnvelope } from '../../types/api';
import type {
  CreateQuestionPayload,
  CreateQuizPayload,
  QuizQuestion,
  UpdateQuestionPayload,
  UpdateQuizPayload,
} from '../../types/quiz';
import type {
  ExamAttemptDetail,
  ExamDetailResult,
  ExamEligibility,
  ExamGradePayload,
  ExamGradeResult,
  ExamListResult,
  ExamRoster,
} from '../../types/ujian';
import {
  examAttemptDetailSchema,
  examDetailSchema,
  examEligibilitySchema,
  examGradeResultSchema,
  examRosterSchema,
  examSummarySchema,
} from '../../types/ujian.schema';
import { parseContract } from '../../types/kelas.schema';

/** ISO waktu server dari header `Date` respons; null bila tidak tersedia. */
function extractServerTime(headers: AxiosResponse['headers']): string | null {
  const raw = headers?.date as string | string[] | undefined;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

/** Daftar ujian UTS/UAS pada sebuah kelas (semua peran). */
export async function getClassExams(classId: string): Promise<ExamListResult> {
  const res = await http.get<ApiEnvelope<ExamListResult['items']>>(
    `/classes/${classId}/exams`
  );
  return {
    items: parseContract(
      examSummarySchema.array(),
      res.data.data ?? [],
      'GET /classes/:classId/exams'
    ),
    serverTime: extractServerTime(res.headers),
  };
}

/** Detail ujian (semua peran; draft → 404 bagi mahasiswa). */
export async function getExam(examId: string): Promise<ExamDetailResult> {
  const res = await http.get<ApiEnvelope<ExamDetailResult['exam']>>(`/exams/${examId}`);
  return {
    exam: parseContract(examDetailSchema, res.data.data, 'GET /exams/:id'),
    serverTime: extractServerTime(res.headers),
  };
}

/**
 * Status kelayakan satu mahasiswa. `studentId` wajib untuk dosen/Admin;
 * mahasiswa tidak boleh mengirimnya (backend memakai identitas sesi).
 */
export async function getExamEligibility(
  classId: string,
  examId: string,
  studentId?: string
): Promise<ExamEligibility> {
  const res = await http.get<ApiEnvelope<ExamEligibility>>(
    `/classes/${classId}/exams/${examId}/eligibility`,
    { params: studentId ? { student_id: studentId } : undefined }
  );
  return parseContract(
    examEligibilitySchema,
    res.data.data,
    'GET /classes/:classId/exams/:examId/eligibility'
  );
}

/**
 * Mulai / lanjutkan percobaan ujian (mahasiswa). Backend mengembalikan 200
 * (melanjutkan) atau 201 (baru); 403 gatekeeping membawa detail eligibility
 * pada `error.data`, 400 di luar jendela, 409 sudah selesai.
 */
export async function startExamAttempt(examId: string): Promise<ExamAttemptDetail> {
  const res = await http.post<ApiEnvelope<ExamAttemptDetail>>(`/exams/${examId}/attempts`);
  return parseContract(
    examAttemptDetailSchema,
    res.data.data,
    'POST /exams/:id/attempts'
  );
}

/** Detail percobaan ujian (mahasiswa pemilik / dosen pengampu). */
export async function getExamAttempt(attemptId: string): Promise<ExamAttemptDetail> {
  const res = await http.get<ApiEnvelope<ExamAttemptDetail>>(
    `/exam-attempts/${attemptId}`
  );
  return parseContract(
    examAttemptDetailSchema,
    res.data.data,
    'GET /exam-attempts/:attemptId'
  );
}

/** Simpan jawaban bertahap (parsial, minimal satu) — autosave. */
export async function saveExamAnswers(
  attemptId: string,
  payload: { answers: { question_id: string; selected_option_id?: string | null; answer_text?: string | null }[] }
): Promise<ExamAttemptDetail> {
  const res = await http.put<ApiEnvelope<ExamAttemptDetail>>(
    `/exam-attempts/${attemptId}/answers`,
    payload
  );
  return parseContract(
    examAttemptDetailSchema,
    res.data.data,
    'PUT /exam-attempts/:attemptId/answers'
  );
}

/** Kumpulkan percobaan ujian; pilihan ganda dinilai otomatis oleh backend. */
export async function submitExamAttempt(attemptId: string): Promise<ExamAttemptDetail> {
  const res = await http.post<ApiEnvelope<ExamAttemptDetail>>(
    `/exam-attempts/${attemptId}/submit`
  );
  return parseContract(
    examAttemptDetailSchema,
    res.data.data,
    'POST /exam-attempts/:attemptId/submit'
  );
}

/**
 * Roster pelaksanaan ujian (dosen pengampu/Admin): seluruh mahasiswa
 * ter-enroll termasuk `NOT_STARTED`, dengan status eligibility & sisa waktu.
 */
export async function getExamRoster(examId: string): Promise<ExamRoster> {
  const res = await http.get<ApiEnvelope<ExamRoster>>(`/exams/${examId}/attempts`);
  return parseContract(examRosterSchema, res.data.data, 'GET /exams/:id/attempts');
}

/** Unduh roster CSV (`GET /exams/:id/attempts/export`) via jalur blob. */
export function fetchExamRosterCsv(examId: string) {
  return fetchFileBlob(`/exams/${examId}/attempts/export`, `hasil-ujian-${examId}.csv`);
}

/**
 * Nilai jawaban esai (`PUT /exam-attempts/:attemptId/grade`). Backend
 * menghitung ulang skor dari total poin seluruh soal dan menetapkan `GRADED`
 * saat semua esai bernilai.
 */
export async function gradeExamAttempt(
  attemptId: string,
  payload: ExamGradePayload
): Promise<ExamGradeResult> {
  const res = await http.put<ApiEnvelope<ExamGradeResult>>(
    `/exam-attempts/${attemptId}/grade`,
    payload
  );
  return parseContract(
    examGradeResultSchema,
    res.data.data,
    'PUT /exam-attempts/:attemptId/grade'
  );
}

// ---------------------------------------------------------------------------
// Setup ujian (dosen pengampu/Admin) — Fase 3 Bab 3.5
// ---------------------------------------------------------------------------

/** Buat ujian UTS/UAS pada pertemuan ujian (`POST /meetings/:meetingId/exams`). */
export async function createExam(
  meetingId: string,
  payload: CreateQuizPayload
): Promise<ExamDetailResult> {
  const res = await http.post<ApiEnvelope<ExamDetailResult['exam']>>(
    `/meetings/${meetingId}/exams`,
    payload
  );
  return {
    exam: parseContract(
      examDetailSchema,
      res.data.data,
      'POST /meetings/:meetingId/exams'
    ),
    serverTime: extractServerTime(res.headers),
  };
}

/** Perbarui metadata ujian (`PUT /exams/:id`) — 409 bila sudah ada percobaan. */
export async function updateExam(
  examId: string,
  payload: UpdateQuizPayload
): Promise<ExamDetailResult> {
  const res = await http.put<ApiEnvelope<ExamDetailResult['exam']>>(
    `/exams/${examId}`,
    payload
  );
  return {
    exam: parseContract(examDetailSchema, res.data.data, 'PUT /exams/:id'),
    serverTime: extractServerTime(res.headers),
  };
}

/** Hapus ujian yang belum memiliki percobaan (`DELETE /exams/:id`). */
export async function deleteExam(examId: string): Promise<void> {
  await http.delete<ApiEnvelope<null>>(`/exams/${examId}`);
}

/** Terbitkan/tarik publikasi ujian (`PATCH /exams/:id/publish`). */
export async function publishExam(
  examId: string,
  isPublished: boolean
): Promise<ExamDetailResult> {
  const res = await http.patch<ApiEnvelope<ExamDetailResult['exam']>>(
    `/exams/${examId}/publish`,
    { is_published: isPublished }
  );
  return {
    exam: parseContract(examDetailSchema, res.data.data, 'PATCH /exams/:id/publish'),
    serverTime: extractServerTime(res.headers),
  };
}

/** Tambah butir soal ujian (`POST /exams/:id/questions`). */
export async function addExamQuestion(
  examId: string,
  payload: CreateQuestionPayload
): Promise<QuizQuestion> {
  const res = await http.post<ApiEnvelope<QuizQuestion>>(
    `/exams/${examId}/questions`,
    payload
  );
  return res.data.data;
}

/** Perbarui butir soal ujian (`PUT /exams/:id/questions/:questionId`). */
export async function updateExamQuestion(
  examId: string,
  questionId: string,
  payload: UpdateQuestionPayload
): Promise<QuizQuestion> {
  const res = await http.put<ApiEnvelope<QuizQuestion>>(
    `/exams/${examId}/questions/${questionId}`,
    payload
  );
  return res.data.data;
}

/** Hapus butir soal ujian (`DELETE /exams/:id/questions/:questionId`). */
export async function deleteExamQuestion(
  examId: string,
  questionId: string
): Promise<void> {
  await http.delete<ApiEnvelope<null>>(`/exams/${examId}/questions/${questionId}`);
}
