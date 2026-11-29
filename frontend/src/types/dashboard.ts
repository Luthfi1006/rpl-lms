/**
 * types/dashboard.ts
 * Tipe data respons GET /api/dashboard per peran.
 */

export interface DashboardAvatarFile {
  id: string;
  original_name: string;
}

export interface DashboardCourse {
  id: string;
  code: string;
  name: string;
  credits: number;
}

/**
 * Item pratinjau timeline (maks 5) dari backend `TimelineService`.
 *
 * Catatan Fase 3: `timeline_preview` HANYA disimpan & diberikan sebagai
 * placeholder; rendering Central Timeline penuh adalah MVP 4.
 * Bentuk mengikuti keluaran `TimelineService.getTimeline` (lihat
 * `backend/src/modules/timeline/timeline.service.js`): `starts_at`/`ends_at`,
 * bukan `due_at`.
 */
export interface TimelinePreviewItem {
  id: string;
  type: string;
  title: string;
  starts_at?: string;
  ends_at?: string | null;
  class_id?: string;
  class_name?: string;
  course_code?: string;
  course_name?: string;
  meeting_number?: number;
  link?: string;
  status?: string;
  meta?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface StudentProfile {
  id: string;
  user_id: string;
  username: string;
  email: string;
  full_name: string | null;
  nim: string;
  prodi: string;
  angkatan: number;
  status: string;
  avatar: DashboardAvatarFile | null;
}

export interface StudentSummary {
  total_enrolled_classes: number;
  total_credits: number;
}

export interface EnrolledClassLecturer {
  id: string;
  nidn: string | null;
  nip: string | null;
  gelar_depan: string | null;
  gelar_belakang: string | null;
  full_name: string | null;
  /** Backend `formatLecturerName` mengembalikan `null` bila nama kosong. */
  formatted_name: string | null;
}

export interface EnrolledClass {
  enrollment_id: string;
  id: string;
  class_id: string;
  name: string;
  academic_year: string;
  semester: string;
  enrolled_at: string;
  total_meetings: number;
  course: DashboardCourse;
  lecturer: EnrolledClassLecturer;
  /**
   * Status kelas/enrollment. Backend MVP 1 (`GET /api/dashboard`) TIDAK
   * mengirim field ini pada kelas enrolled; dibuat opsional agar bila
   * backend kelak mengirimnya UI bisa memetakan label — TIDAK diarang.
   * Keanggotaan yang selalu benar: kelas ini ada di `enrolled_classes`.
   */
  status?: string | null;
  class_status?: string | null;
  enrollment_status?: string | null;
}

export interface StudentDashboardData {
  role: 'mahasiswa';
  profile: StudentProfile;
  summary: StudentSummary;
  enrolled_classes: EnrolledClass[];
  timeline_preview: TimelinePreviewItem[];
}

export interface LecturerProfile {
  id: string;
  user_id: string;
  username: string;
  email: string;
  full_name: string | null;
  nidn: string | null;
  nip: string | null;
  gelar_depan: string | null;
  gelar_belakang: string | null;
  /** Backend `formatLecturerName` mengembalikan `null` bila nama kosong. */
  formatted_name: string | null;
  avatar: DashboardAvatarFile | null;
}

export interface LecturerSummary {
  total_classes: number;
  total_students: number;
}

export interface TeachingClass {
  id: string;
  name: string;
  academic_year: string;
  semester: string;
  capacity: number;
  enrolled_count: number;
  total_meetings: number;
  course: DashboardCourse;
}

export interface LecturerDashboardData {
  role: 'dosen';
  profile: LecturerProfile;
  summary: LecturerSummary;
  teaching_classes: TeachingClass[];
  timeline_preview: TimelinePreviewItem[];
}

export interface AdminMetrics {
  total_students: number;
  total_lecturers: number;
  total_courses: number;
  total_classes: number;
  total_enrollments: number;
}

export interface AdminSystemSummary {
  active_users: number;
}

export interface AdminShortcut {
  title: string;
  path: string;
}

export interface RecentAuditLog {
  id: string;
  /** Prisma `AuditLog.user_id` nullable (aksi sistem / pengguna dihapus). */
  user_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  created_at: string;
  user: {
    username: string;
    role: string;
    profile: { full_name: string | null } | null;
  } | null;
}

export interface AdminDashboardData {
  role: 'admin';
  metrics: AdminMetrics;
  system_summary: AdminSystemSummary;
  shortcuts: AdminShortcut[];
  recent_audit_logs: RecentAuditLog[];
}

export type DashboardData = StudentDashboardData | LecturerDashboardData | AdminDashboardData;
