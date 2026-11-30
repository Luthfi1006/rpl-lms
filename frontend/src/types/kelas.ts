/**
 * types/kelas.ts
 *
 * Kontrak tipe MVP 2 (Ruang Kelas 16 Pertemuan, Materi, Presensi Digital)
 * mengikuti OpenAPI v1.4.1 (backend/docs/openapi.yaml) & IMPLEMENTATION_PLAN_MVP2_FRONTEND.md.
 *
 * Catatan kontrak aktual backend (diverifikasi dari source `backend/src/modules/*`):
 * - `GET /api/classes` hanya untuk Mahasiswa/Dosen; Admin memakai `/api/admin/classes`.
 * - `GET /api/classes/:id` hanya untuk Mahasiswa/Dosen; Admin memakai `/api/admin/classes/:id`.
 * - Meeting `type` = `REGULAR | UTS | UAS`; `is_exam` + `exam_type` (`NONE|UTS|UAS`).
 * - Mahasiswa hanya menerima pertemuan `is_published=true`.
 * - `GET /api/classes/:classId/attendance-recap` adalah nama endpoint rekap aktual
 *   (rekap peran mahasiswa hanya baris sendiri).
 */

// ---------------------------------------------------------------------------
// Kelas
// ---------------------------------------------------------------------------

export type Semester = 'ganjil' | 'genap';

export interface CourseSummary {
  id: string;
  code: string;
  name: string;
  credits: number;
  description?: string | null;
  is_active?: boolean;
}

export interface LecturerSummary {
  id: string;
  nidn?: string | null;
  nip?: string | null;
  gelar_depan?: string | null;
  gelar_belakang?: string | null;
  full_name?: string | null;
  formatted_name?: string | null;
  email?: string | null;
  /** Tersedia pada sebagian respons (meeting/admin); tidak diandalkan. */
  user_id?: string | null;
  user?: { id?: string; email?: string | null; profile?: { full_name?: string | null } | null } | null;
}

export interface ClassSummary {
  id: string;
  name: string;
  academic_year: string;
  semester: Semester;
  capacity: number;
  /** Jumlah mahasiswa terdaftar. */
  enrolled_count: number;
  total_meetings: number;
  course: CourseSummary;
  lecturer: LecturerSummary;
  /** Hanya untuk mahasiswa (GET /api/classes). */
  enrollment_id?: string | null;
  enrolled_at?: string | null;
}

export interface ClassDetail extends ClassSummary {
  meetings?: MeetingSummary[];
}

export interface ClassListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages?: number;
  total_pages?: number;
}

export interface ClassListResult {
  items: ClassSummary[];
  meta: ClassListMeta;
}

// ---------------------------------------------------------------------------
// Pertemuan
// ---------------------------------------------------------------------------

/** Tipe pertemuan kontrak backend. */
export type MeetingType = 'REGULAR' | 'UTS' | 'UAS';
export type ExamType = 'NONE' | 'UTS' | 'UAS';

export type AttendanceSessionStatus = 'OPEN' | 'CLOSED';
/** Status sesi presensi untuk UI (NOT_OPENED = belum ada sesi). */
export type SessionUiStatus = 'OPEN' | 'CLOSED' | 'NOT_OPENED';

export type PresenceStatus = 'HADIR' | 'SAKIT' | 'IZIN' | 'ALPA';
export const PRESENCE_STATUSES: readonly PresenceStatus[] = ['HADIR', 'SAKIT', 'IZIN', 'ALPA'] as const;

export interface AttendanceSession {
  id: string;
  meeting_id?: string;
  status: AttendanceSessionStatus;
  opened_at?: string | null;
  closed_at?: string | null;
  tolerance_minutes: number;
}

/** Bentuk pertemuan ringkas dari GET /api/classes/:classId/meetings. */
export interface MeetingSummary {
  id: string;
  meeting_number: number;
  title: string;
  description?: string | null;
  type: MeetingType;
  is_exam: boolean;
  exam_type: ExamType;
  is_published: boolean;
  scheduled_at?: string | null;
  /** GET meetings pada user-classes memakai `material_count`; meeting service `_count`. */
  material_count?: number;
  _count?: { materials?: number };
  has_attendance_session?: boolean;
  attendance_session?: AttendanceSession | null;
  materials?: Material[];
}

/** Bentuk pertemuan lengkap dari GET /api/meetings/:id. */
export interface Meeting extends MeetingSummary {
  class_id?: string;
  class?: ClassSummary & { id: string };
  materials: Material[];
  updated_at?: string;
  created_at?: string;
}

// ---------------------------------------------------------------------------
// Materi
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
// Presensi
// ---------------------------------------------------------------------------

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
// Rekap kehadiran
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
