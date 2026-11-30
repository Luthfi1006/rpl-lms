/**
 * types/nilai.schema.ts
 *
 * Skema Zod runtime untuk kontrak respons API Rekap Nilai MVP 5 Fase 4
 * (OpenAPI v1.5.0 `GradeRecap*`; implementasi backend `gradeRecap.service.js`).
 * Level pengujian "Contract" Bab 7 IMPLEMENTATION_PLAN_MVP5_FRONTEND:
 *
 * - `GET /classes/:classId/grade-recap` → `gradeRecapResultSchema`.
 *
 * Validasi dijalankan di `services/endpoints/gradeRecap.ts` setelah
 * normalisasi; pelanggaran kontrak melempar `HttpApiError` berkode
 * `E_CONTRACT` (via `parseContract`).
 */

import { z } from 'zod';

// ---------------------------------------------------------------------------
// Komponen & bobot nilai
// ---------------------------------------------------------------------------

/**
 * Komponen nilai 0–100. `null` berarti data belum tersedia (bukan nol):
 * belum ada tugas terbit, submission belum dinilai, atau ujian belum dibuat.
 */
export const gradeRecapComponentsSchema = z.object({
  assignment: z.number().nullable(),
  quiz: z.number().nullable(),
  attendance: z.number().nullable(),
  uts: z.number().nullable(),
  uas: z.number().nullable(),
});

export const gradeRecapWeightsSchema = z.object({
  assignment: z.number(),
  quiz: z.number(),
  attendance: z.number(),
  uts: z.number(),
  uas: z.number(),
});

// ---------------------------------------------------------------------------
// Kelayakan UTS/UAS per baris
// ---------------------------------------------------------------------------

/** `null` bila ujian belum dibuat (atau belum terbit bagi mahasiswa). */
export const gradeRecapEligibilitySchema = z.object({
  exam_id: z.string(),
  eligible: z.boolean(),
  attendance_percentage: z.number(),
  threshold_percentage: z.number(),
  attended: z.number(),
  total_sessions: z.number(),
  sessions_needed: z.number(),
  shortfall_percentage: z.number(),
  reason: z.string().nullable(),
});

export const gradeRecapEligibilityPairSchema = z.object({
  uts: gradeRecapEligibilitySchema.nullable(),
  uas: gradeRecapEligibilitySchema.nullable(),
});

// ---------------------------------------------------------------------------
// Baris & hasil rekap
// ---------------------------------------------------------------------------

export const gradeRecapItemSchema = z.object({
  student_id: z.string(),
  nim: z.string(),
  full_name: z.string(),
  components: gradeRecapComponentsSchema,
  /** Hanya terisi bila seluruh komponen non-null; selain itu `null` → UI `—`. */
  final_score: z.number().nullable(),
  is_complete: z.boolean(),
  eligibility: gradeRecapEligibilityPairSchema,
});

export const gradeRecapSchema = z.object({
  class_id: z.string(),
  class_name: z.string(),
  course: z.object({
    id: z.string(),
    code: z.string(),
    name: z.string(),
  }),
  academic_year: z.string(),
  semester: z.enum(['ganjil', 'genap']),
  weights: gradeRecapWeightsSchema,
  items: z.array(gradeRecapItemSchema),
});

export const gradeRecapMetaSchema = z.object({
  total_students: z.number(),
  generated_at: z.string(),
  server_time: z.string(),
});

/** Envelope `GET /classes/:classId/grade-recap` setelah data/meta dipisah. */
export const gradeRecapResultSchema = z.object({
  recap: gradeRecapSchema,
  meta: gradeRecapMetaSchema,
});
