/**
 * types/kelas.ts
 *
 * Kontrak data modul Kelas MVP 2 (OpenAPI v1.4.1, Bab 4
 * IMPLEMENTATION_PLAN_MVP2_FRONTEND). Bentuk disamakan dengan respons
 * `GET /classes` (user-classes.service.js); respons `GET /admin/classes`
 * (classes.service.js) dinormalisasi di services/endpoints/classes.ts agar
 * UI memakai satu bentuk data untuk ketiga peran.
 */

import type { PaginationMeta } from './api';

export interface ClassCourse {
  id: string;
  code: string;
  name: string;
  credits: number;
}

export interface ClassLecturer {
  id: string;
  nidn?: string | null;
  nip?: string | null;
  /** Nama lengkap tanpa gelar dari `profile.full_name` (bisa null di backend). */
  full_name?: string | null;
  /** Nama bergelar siap tampil; null bila backend tidak mengirim. */
  formatted_name: string | null;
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

/** Ringkasan sesi presensi pada baris pertemuan (meetingInclude backend). */
export interface MeetingAttendanceSession {
  id: string;
  status: AttendanceSessionStatus;
  opened_at: string | null;
  closed_at: string | null;
  tolerance_minutes: number;
}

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
  is_exam: boolean;
  exam_type: MeetingExamType;
  is_published: boolean;
  scheduled_at: string | null;
  material_count: number;
  attendance_session: MeetingAttendanceSession | null;
  /** Prasyarat kehadiran UTS/UAS (null untuk pertemuan reguler). */
  attendance_required_percentage?: number | null;
}

export interface UpdateMeetingPayload {
  title?: string;
  description?: string | null;
  is_published?: boolean;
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
}
