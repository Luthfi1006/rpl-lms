/**
 * types/kelas.ts
 *
 * Kontrak data modul Kelas MVP 2 (OpenAPI v1.4.1, Bab 4
 * IMPLEMENTATION_PLAN_MVP2_FRONTEND). Bentuk disamakan dengan respons
 * `GET /classes` (user-classes.service.js); respons `GET /admin/classes`
 * (classes.service.js) dinormalisasi di services/endpoints/classes.ts agar
 * UI memakai satu bentuk data untuk ketiga peran.
 *
 * Catatan kontrak aktual backend (diverifikasi dari source `backend/src/modules/*`):
 * - `GET /api/classes` hanya untuk Mahasiswa/Dosen; Admin memakai `/api/admin/classes`.
 * - `GET /api/classes/:id` hanya untuk Mahasiswa/Dosen; Admin memakai `/api/admin/classes/:id`.
 * - Meeting `type` = `REGULAR | UTS | UAS`; `is_exam` + `exam_type` (`NONE|UTS|UAS`).
 * - Mahasiswa hanya menerima pertemuan `is_published=true`.
 * - `GET /api/classes/:classId/attendance-recap` adalah nama endpoint rekap aktual
 *   (rekap peran mahasiswa hanya baris sendiri).
 */

import type { PaginationMeta } from './api';

// ---------------------------------------------------------------------------
// Kelas (Fase 1–2)
// ---------------------------------------------------------------------------

export interface ClassCourse {
  id: string;
  code: string;
  name: string;
  credits: number;
  description?: string | null;
}

export interface ClassLecturer {
  id: string;
  nidn?: string | null;
  nip?: string | null;
  /** Nama lengkap tanpa gelar dari `profile.full_name` (bisa null di backend). */
  full_name?: string | null;
  /** Nama bergelar siap tampil; null bila backend tidak mengirim. */
  formatted_name: string | null;
  email?: string | null;
}

/** Satu baris kelas pada daftar kelas (mahasiswa/dosen/admin). */
export interface ClassListItem {
  id: string;
  /** Nama kelas, mis. "Kelas 3A". */
  name: string;
  academic_year: string;
  semester: string;
  capacity: number;
  enrolled_count: number;
  total_meetings: number;
  course: ClassCourse;
  lecturer: ClassLecturer;
  /** Hanya ada pada respons mahasiswa (waktu enrollment). */
  enrolled_at?: string;
}

/** Alias nama tipe untuk modul baru (materi/presensi) yang memakai `ClassSummary`. */
export type ClassSummary = ClassListItem;

export interface ClassListResult {
  items: ClassListItem[];
  meta: PaginationMeta;
}

/** Query `GET /classes` & `GET /admin/classes` (classes.validation.js). */
export interface ClassListParams {
  page?: number;
  limit?: number;
  search?: string;
  academic_year?: string;
  semester?: 'ganjil' | 'genap';
}

// ---------------------------------------------------------------------------
// Pertemuan (Fase 2)
// ---------------------------------------------------------------------------

export type MeetingExamType = 'NONE' | 'UTS' | 'UAS';
/** Tipe tampilan: `is_exam ? exam_type : 'REGULAR'` (toLegacyMeetingShape backend). */
export type MeetingType = 'REGULAR' | 'UTS' | 'UAS';
export type AttendanceSessionStatus = 'OPEN' | 'CLOSED';
/** Status sesi presensi untuk UI (NOT_OPENED = belum ada sesi). */
export type SessionUiStatus = 'OPEN' | 'CLOSED' | 'NOT_OPENED';

/** Ringkasan sesi presensi pada baris pertemuan (meetingInclude backend). */
export interface MeetingAttendanceSession {
  id: string;
  meeting_id?: string;
  status: AttendanceSessionStatus;
  opened_at: string | null;
  closed_at: string | null;
  tolerance_minutes: number;
}

/** Alias nama tipe untuk modul presensi. */
export type AttendanceSession = MeetingAttendanceSession;

/**
 * Baris pertemuan dari `GET /classes/:classId/meetings`, `GET /meetings/:id`,
 * dan `PUT /meetings/:id` (baris Prisma; `_count.materials` dinormalisasi
 * menjadi `material_count` di services/endpoints/meetings.ts).
 */
export interface Meeting {
  id: string;
  class_id: string;
  meeting_number: number;
  title: string;
  description: string | null;
  type?: MeetingType;
  is_exam: boolean;
  exam_type: MeetingExamType;
  is_published: boolean;
  scheduled_at: string | null;
  material_count: number;
  has_attendance_session?: boolean;
  attendance_session: MeetingAttendanceSession | null;
  /** Prasyarat kehadiran UTS/UAS (null untuk pertemuan reguler). */
  attendance_required_percentage?: number | null;
  /** Hanya pada `GET /meetings/:id` (dinormalisasi di services/endpoints/meetings.ts). */
  materials?: Material[];
  class?: ClassListItem | null;
  created_at?: string;
  updated_at?: string;
}

/** Alias nama tipe untuk komponen presensi/materi. */
export type MeetingSummary = Meeting;

export interface UpdateMeetingPayload {
  title?: string;
  description?: string | null;
  is_published?: boolean;
  scheduled_at?: string | null;
}

/** Bentuk legacy pertemuan pada `GET /classes/:id` (toLegacyMeetingShape backend):
 *  tanpa `class_id`, `scheduled_at`, dan objek `attendance_session` (hanya flag). */
export interface LegacyMeetingShape {
  id: string;
  meeting_number: number;
  title: string;
  description: string | null;
  type: MeetingType;
  is_exam: boolean;
  exam_type: MeetingExamType;
  is_published: boolean;
  attendance_required_percentage: number | null;
  material_count: number;
  has_attendance_session: boolean;
}

/** Detail ruang kelas (`GET /classes/:id`; admin via `GET /admin/classes/:id`). */
export interface ClassDetail {
  id: string;
  name: string;
  academic_year: string;
  semester: string;
  capacity: number;
  enrolled_count: number;
  total_meetings: number;
  course: ClassCourse & { description?: string | null };
  lecturer: ClassLecturer & { email?: string | null };
  /** Respons detail menyertakan 16 pertemuan bentuk legacy (timeline memakai
   *  `GET /classes/:classId/meetings` terpisah yang mengirim baris penuh). */
  meetings?: LegacyMeetingShape[];
}

// ---------------------------------------------------------------------------
// Materi (Fase 3)
// ---------------------------------------------------------------------------

export interface MaterialFile {
  id: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  created_at?: string | null;
}

export interface Material {
  id: string;
  meeting_id?: string;
  title: string;
  description?: string | null;
  created_at: string;
  updated_at?: string;
  file: MaterialFile;
  /** Nama pengunggah — TIDAK dikirim backend pada kontrak saat ini. */
  uploader_name?: string | null;
}

// ---------------------------------------------------------------------------
// Presensi (Fase 4)
// ---------------------------------------------------------------------------

export type PresenceStatus = 'HADIR' | 'SAKIT' | 'IZIN' | 'ALPA';
export const PRESENCE_STATUSES: readonly PresenceStatus[] = ['HADIR', 'SAKIT', 'IZIN', 'ALPA'] as const;

export interface AttendanceRecord {
  /** null bila mahasiswa belum memiliki rekaman. */
  id: string | null;
  student_id: string;
  nim: string | null;
  full_name: string | null;
  status: PresenceStatus | null;
  recorded_at: string | null;
  notes: string | null;
  /** Backend tidak mengirim flag ini di respons records; disiapkan untuk kontrak. */
  is_auto_generated?: boolean;
}

export interface AttendanceSummary {
  total_students: number;
  recorded_count: number;
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  not_recorded: number;
}

export interface AttendanceRecordsResult {
  session: AttendanceSession;
  summary: AttendanceSummary;
  records: AttendanceRecord[];
}

// ---------------------------------------------------------------------------
// Rekap kehadiran (Fase 5)
// ---------------------------------------------------------------------------

export interface AttendanceMatrixCell {
  meeting_number: number;
  status: PresenceStatus | null;
}

export interface AttendanceRecapStudent {
  student_id: string;
  nim: string | null;
  full_name: string | null;
  total_hadir: number;
  percentage: number;
  matrix: AttendanceMatrixCell[];
}

export interface AttendanceRecap {
  total_sessions: number;
  total_meetings: number;
  recap: AttendanceRecapStudent[];
}

// ---------------------------------------------------------------------------
// Konfigurasi unggahan (GET /api/admin/config)
// ---------------------------------------------------------------------------

export interface UploadPolicy {
  allowed_extensions: string[];
  max_size_mb: number;
  max_size_bytes?: number;
}

export interface SystemConfig {
  file: UploadPolicy;
  attendance?: { threshold_percentage: number };
  updated_at?: string | null;
  updated_by?: { id: string; username: string } | null;
}
