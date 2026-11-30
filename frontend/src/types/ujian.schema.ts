/**
 * types/ujian.schema.ts
 *
 * Skema Zod runtime untuk kontrak respons API Ujian UTS/UAS MVP 5 (OpenAPI
 * v1.5.0, Bab 4 & 7 IMPLEMENTATION_PLAN_MVP5_FRONTEND — level pengujian
 * "Contract"). Skema mencerminkan tipe statis `types/ujian.ts` terhadap bentuk
 * aktual backend (`exam.service.js`, `examAttempt.service.js`,
 * `examEligibility.service.js`):
 *
 * - `GET /classes/:classId/exams` → `examSummarySchema[]`.
 * - `GET /exams/:id` → `examDetailSchema`.
 * - `GET /classes/:classId/exams/:examId/eligibility` → `examEligibilitySchema`.
 * - `POST /exams/:id/attempts`, `GET|PUT|POST /exam-attempts/...` →
 *   `examAttemptDetailSchema` (soal mahasiswa tersanitasi: `answer_key` dan
 *   `is_correct` opsional/tidak ada).
 * - `GET /exams/:id/attempts` → `examRosterSchema`.
 * - `PUT /exam-attempts/:attemptId/grade` → `examGradeResultSchema`.
 *
 * Validasi dijalankan di `services/endpoints/exams.ts` setelah normalisasi;
 * pelanggaran kontrak melempar `HttpApiError` berkode `E_CONTRACT`.
 */

import { z } from 'zod';

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

const isoDateTime = z.string();

/** Jenis evaluasi ujian: UTS pada pertemuan 8, UAS pada pertemuan 16. */
export const examAssessmentTypeSchema = z.enum(['UTS', 'UAS']);

/** Jenis soal memakai enum kuis MVP 4 (ujian berbagi tabel `quizzes`). */
export const examQuestionTypeSchema = z.enum(['MULTIPLE_CHOICE', 'ESSAY']);

/** Status percobaan ujian. */
export const examAttemptStatusSchema = z.enum(['IN_PROGRESS', 'SUBMITTED', 'GRADED']);

/** Status baris roster: termasuk mahasiswa ter-enroll yang belum memulai. */
export const examRosterStatusSchema = z.enum([
  'NOT_STARTED',
  'IN_PROGRESS',
  'SUBMITTED',
  'GRADED',
]);

// ---------------------------------------------------------------------------
// Eligibility (FR-050 / BR-012)
// ---------------------------------------------------------------------------

/** Ringkasan kelayakan ujian — SELALU berasal dari backend (Bab 3.2). */
export const examEligibilitySchema = z.object({
  exam_id: z.string(),
  assessment_type: examAssessmentTypeSchema,
  student_id: z.string(),
  attended: z.number(),
  total_sessions: z.number(),
  attendance_percentage: z.number(),
  threshold_percentage: z.number(),
  eligible: z.boolean(),
  reason: z.string().nullable(),
  sessions_needed: z.number(),
  shortfall_percentage: z.number(),
});

// ---------------------------------------------------------------------------
// Soal & jawaban (bentuk bersama modul kuis)
// ---------------------------------------------------------------------------

/**
 * Opsi pilihan ganda. `is_correct` hanya dikirim pada respons dosen/Admin;
 * respons mahasiswa tidak pernah memuat kunci jawaban.
 */
export const examOptionSchema = z.object({
  id: z.string(),
  option_text: z.string(),
  is_correct: z.boolean().optional(),
  order_index: z.number(),
});

export const examQuestionSchema = z.object({
  id: z.string(),
  question_text: z.string(),
  type: examQuestionTypeSchema,
  points: z.number(),
  answer_key: z.string().nullish(),
  order_index: z.number(),
  options: z.array(examOptionSchema),
});

/** Jawaban percobaan; `id` hanya dikirim pada respons dosen/Admin. */
export const examAttemptAnswerSchema = z.object({
  id: z.string().nullish(),
  question_id: z.string(),
  selected_option_id: z.string().nullable(),
  answer_text: z.string().nullable(),
  is_correct: z.boolean().optional(),
  points_awarded: z.number().nullable().optional(),
  feedback: z.string().nullable().optional(),
});

// ---------------------------------------------------------------------------
// Daftar & detail ujian
// ---------------------------------------------------------------------------

/**
 * Baris daftar ujian. `attempt_count` hanya untuk dosen/Admin; `eligibility`
 * hanya untuk mahasiswa dan boleh `null` (UI fail-closed).
 */
export const examSummarySchema = z.object({
  id: z.string(),
  meeting_id: z.string(),
  meeting_number: z.number(),
  assessment_type: examAssessmentTypeSchema,
  title: z.string(),
  instructions: z.string().nullable(),
  duration_minutes: z.number(),
  open_at: isoDateTime,
  close_at: isoDateTime,
  is_published: z.boolean(),
  question_count: z.number(),
  attempt_count: z.number().optional(),
  eligibility: examEligibilitySchema.nullable().optional(),
});

export const examDetailSchema = z.object({
  id: z.string(),
  meeting_id: z.string(),
  meeting_number: z.number(),
  class_id: z.string(),
  class_name: z.string(),
  course_code: z.string(),
  course_name: z.string(),
  assessment_type: examAssessmentTypeSchema,
  title: z.string(),
  instructions: z.string().nullable(),
  duration_minutes: z.number(),
  open_at: isoDateTime,
  close_at: isoDateTime,
  is_published: z.boolean(),
  total_points: z.number(),
  question_count: z.number(),
  attempt_count: z.number().optional(),
  questions: z.array(examQuestionSchema),
});

// ---------------------------------------------------------------------------
// Percobaan ujian
// ---------------------------------------------------------------------------

export const examAttemptSchema = z.object({
  id: z.string(),
  exam_id: z.string(),
  quiz_id: z.string(),
  assessment_type: examAssessmentTypeSchema,
  status: examAttemptStatusSchema,
  started_at: isoDateTime,
  deadline_at: isoDateTime,
  submitted_at: isoDateTime.nullable(),
  graded_at: isoDateTime.nullable(),
  score: z.number().nullable(),
  remaining_seconds: z.number(),
  server_time: isoDateTime,
  student: z
    .object({ id: z.string(), nim: z.string(), full_name: z.string() })
    .nullable()
    .optional(),
});

export const examAttemptDetailSchema = z.object({
  attempt: examAttemptSchema,
  questions: z.array(examQuestionSchema),
  answers: z.array(examAttemptAnswerSchema),
});

// ---------------------------------------------------------------------------
// Roster monitoring & penilaian
// ---------------------------------------------------------------------------

export const examRosterEntrySchema = z.object({
  attempt_id: z.string().nullable(),
  student_id: z.string(),
  nim: z.string(),
  full_name: z.string(),
  status: examRosterStatusSchema,
  score: z.number().nullable(),
  started_at: isoDateTime.nullable(),
  deadline_at: isoDateTime.nullable(),
  submitted_at: isoDateTime.nullable(),
  graded_at: isoDateTime.nullable(),
  remaining_seconds: z.number(),
  eligible: z.boolean(),
  attendance_percentage: z.number(),
});

export const examRosterSchema = z.object({
  exam: z.object({
    id: z.string(),
    title: z.string(),
    assessment_type: examAssessmentTypeSchema,
    total_points: z.number(),
    question_count: z.number(),
    is_published: z.boolean(),
  }),
  threshold_percentage: z.number(),
  total_students: z.number(),
  total_started: z.number(),
  total_enrolled: z.number(),
  server_time: isoDateTime,
  roster: z.array(examRosterEntrySchema),
});

/** Respons `PUT /exam-attempts/:attemptId/grade`. */
export const examGradeResultSchema = z.object({
  attempt_id: z.string(),
  status: examAttemptStatusSchema,
  score: z.number().nullable(),
  fully_graded: z.boolean(),
});
