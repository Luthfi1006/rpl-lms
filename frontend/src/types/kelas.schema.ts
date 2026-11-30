/**
 * types/kelas.schema.ts
 *
 * Skema Zod runtime untuk kontrak respons API modul Kelas MVP 2 (Bab 4 & 7
 * IMPLEMENTATION_PLAN_MVP2_FRONTEND — level pengujian "Contract"). Skema
 * mencerminkan tipe statis `types/kelas.ts` terhadap bentuk aktual backend
 * (OpenAPI v1.4.1 + `backend/src/modules/*`):
 *
 * - `GET /classes` & `GET /admin/classes` (setelah normalisasi admin) → `classListItemSchema`.
 * - `GET /classes/:id` (mahasiswa/dosen) → `classDetailSchema`; `meetings[]`
 *   memakai `legacyMeetingShapeSchema` karena endpoint lama mengirim bentuk
 *   `toLegacyMeetingShape` (tanpa `class_id`/`scheduled_at`/`attendance_session`).
 * - `GET /classes/:classId/meetings`, `GET /meetings/:id`, `PUT /meetings/:id`
 *   → `meetingSchema` (baris Prisma penuh + `_count` yang dinormalisasi).
 * - Materi (`POST/PUT /…materials`, `PUT /materials/:id`) → `materialSchema`.
 * - Presensi (open/close/records/check-in/koreksi/rekap) → `attendance*Schema`.
 *
 * Validasi dijalankan di `services/endpoints/*` setelah normalisasi; pelanggaran
 * kontrak melempar `HttpApiError` berkode `E_CONTRACT` agar terlihat jelas di
 * test dan log, bukan gagal senyap di UI.
 */

import { z } from 'zod';
import { HttpApiError } from './api';

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

/** String ISO 8601 (timestamp backend). Format detail tidak dibatasi di sini. */
const isoDateTime = z.string();

/**
 * Validasi payload terhadap skema kontrak; gagal → `HttpApiError` berkode
 * `E_CONTRACT` (detail issue dicatat ke konsol pada mode dev/test).
 */
export function parseContract<S extends z.ZodType>(schema: S, payload: unknown, context: string): z.output<S> {
  const result = schema.safeParse(payload);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join('.') || '(akar)'}: ${issue.message}`)
      .join('; ');
    if (import.meta.env.DEV) {
      console.error(`[kontrak API] ${context} tidak sesuai skema → ${issues}`);
    }
    throw new HttpApiError({
      status: 0,
      code: 'E_CONTRACT',
      message: `Respons API tidak sesuai kontrak (${context}): ${issues}`,
    });
  }
  return result.data;
}

// ---------------------------------------------------------------------------
// Envelope & pagination (types/api.ts)
// ---------------------------------------------------------------------------

export const paginationMetaSchema = z.object({
  page: z.number(),
  limit: z.number(),
  total: z.number(),
  totalPages: z.number().optional(),
  total_pages: z.number().optional(),
});

// ---------------------------------------------------------------------------
// Kelas (Fase 1–2)
// ---------------------------------------------------------------------------

export const classCourseSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  credits: z.number(),
  description: z.string().nullish(),
});

export const classLecturerSchema = z.object({
  id: z.string(),
  nidn: z.string().nullish(),
  nip: z.string().nullish(),
  full_name: z.string().nullish(),
  formatted_name: z.string().nullable(),
  email: z.string().nullish(),
});

export const classListItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  academic_year: z.string(),
  semester: z.string(),
  capacity: z.number(),
  enrolled_count: z.number(),
  total_meetings: z.number(),
  course: classCourseSchema,
  lecturer: classLecturerSchema,
  enrolled_at: isoDateTime.optional(),
});

export const classListResultSchema = z.object({
  items: z.array(classListItemSchema),
  meta: paginationMetaSchema,
});

/**
 * Baris pertemuan pada `GET /classes/:id` — bentuk legacy `toLegacyMeetingShape`
 * (user-classes.service.js): tanpa `class_id`, `scheduled_at`, dan objek
 * `attendance_session` (hanya flag `has_attendance_session`).
 */
export const legacyMeetingShapeSchema = z.object({
  id: z.string(),
  meeting_number: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  type: z.enum(['REGULAR', 'UTS', 'UAS']),
  is_exam: z.boolean(),
  exam_type: z.enum(['NONE', 'UTS', 'UAS']),
  is_published: z.boolean(),
  attendance_required_percentage: z.number().nullable(),
  material_count: z.number(),
  has_attendance_session: z.boolean(),
});

export const classDetailSchema = z.object({
  id: z.string(),
  name: z.string(),
  academic_year: z.string(),
  semester: z.string(),
  capacity: z.number(),
  enrolled_count: z.number(),
  total_meetings: z.number(),
  course: classCourseSchema,
  lecturer: classLecturerSchema,
  meetings: z.array(legacyMeetingShapeSchema).optional(),
});

// ---------------------------------------------------------------------------
// Materi (Fase 3) — didefinisikan sebelum pertemuan agar `meetingSchema`
// dapat mereferensikan `materialSchema` tanpa referensi melingkar.
// ---------------------------------------------------------------------------

export const materialFileSchema = z.object({
  id: z.string(),
  original_name: z.string(),
  mime_type: z.string(),
  size_bytes: z.number(),
  created_at: isoDateTime.nullish(),
});

export const materialSchema = z.object({
  id: z.string(),
  meeting_id: z.string().optional(),
  title: z.string(),
  description: z.string().nullish(),
  created_at: isoDateTime,
  updated_at: isoDateTime.optional(),
  file: materialFileSchema,
  /** TIDAK dikirim backend pada kontrak saat ini (lihat §10.3 poin 6). */
  uploader_name: z.string().nullish(),
});

// ---------------------------------------------------------------------------
// Pertemuan (Fase 2) — baris Prisma penuh dari modul meetings
// ---------------------------------------------------------------------------

export const attendanceSessionStatusSchema = z.enum(['OPEN', 'CLOSED']);

export const meetingAttendanceSessionSchema = z.object({
  id: z.string(),
  meeting_id: z.string().optional(),
  status: attendanceSessionStatusSchema,
  opened_at: isoDateTime.nullable(),
  closed_at: isoDateTime.nullable(),
  tolerance_minutes: z.number(),
});

export const meetingSchema = z.object({
  id: z.string(),
  class_id: z.string(),
  meeting_number: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  type: z.enum(['REGULAR', 'UTS', 'UAS']).optional(),
  is_exam: z.boolean(),
  exam_type: z.enum(['NONE', 'UTS', 'UAS']),
  is_published: z.boolean(),
  scheduled_at: isoDateTime.nullable(),
  material_count: z.number(),
  has_attendance_session: z.boolean().optional(),
  attendance_session: meetingAttendanceSessionSchema.nullable(),
  attendance_required_percentage: z.number().nullable().optional(),
  materials: z.array(materialSchema).optional(),
  created_at: isoDateTime.optional(),
  updated_at: isoDateTime.optional(),
});

/** Daftar pertemuan (`GET /classes/:classId/meetings`). */
export const meetingListSchema = z.array(meetingSchema);

// ---------------------------------------------------------------------------
// Konfigurasi unggahan (GET /api/admin/config)
// ---------------------------------------------------------------------------

export const uploadPolicySchema = z.object({
  allowed_extensions: z.array(z.string()),
  max_size_mb: z.number(),
  max_size_bytes: z.number().optional(),
});

export const systemConfigSchema = z.object({
  file: uploadPolicySchema,
  attendance: z.object({ threshold_percentage: z.number() }).optional(),
  updated_at: isoDateTime.nullish(),
  updated_by: z.object({ id: z.string(), username: z.string() }).nullish(),
});

// ---------------------------------------------------------------------------
// Presensi (Fase 4–5)
// ---------------------------------------------------------------------------

export const presenceStatusSchema = z.enum(['HADIR', 'SAKIT', 'IZIN', 'ALPA']);

export const attendanceRecordSchema = z.object({
  /** null bila mahasiswa belum memiliki rekaman. */
  id: z.string().nullable(),
  student_id: z.string(),
  nim: z.string().nullable(),
  full_name: z.string().nullable(),
  status: presenceStatusSchema.nullable(),
  recorded_at: isoDateTime.nullable(),
  notes: z.string().nullable(),
  /** Backend belum mengirim flag ini (lihat §10.3 poin 4). */
  is_auto_generated: z.boolean().optional(),
});

export const attendanceSummarySchema = z.object({
  total_students: z.number(),
  recorded_count: z.number(),
  hadir: z.number(),
  sakit: z.number(),
  izin: z.number(),
  alpa: z.number(),
  not_recorded: z.number(),
});

export const attendanceRecordsResultSchema = z.object({
  session: meetingAttendanceSessionSchema,
  summary: attendanceSummarySchema,
  records: z.array(attendanceRecordSchema),
});

export const attendanceMatrixCellSchema = z.object({
  meeting_number: z.number(),
  status: presenceStatusSchema.nullable(),
});

export const attendanceRecapStudentSchema = z.object({
  student_id: z.string(),
  nim: z.string().nullable(),
  full_name: z.string().nullable(),
  total_hadir: z.number(),
  percentage: z.number(),
  matrix: z.array(attendanceMatrixCellSchema),
});

export const attendanceRecapSchema = z.object({
  total_sessions: z.number(),
  total_meetings: z.number(),
  recap: z.array(attendanceRecapStudentSchema),
});
