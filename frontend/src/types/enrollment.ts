/**
 * types/enrollment.ts
 *
 * Tipe data Direct Enrollment / BR-002 (Fase 5, OpenAPI v1.4.1).
 * Kontrak backend:
 * - GET  /admin/classes/:classId/enrollments
 * - GET  /admin/classes/:classId/available-students
 * - POST /admin/enrollments
 * - DEL  /admin/enrollments/:id
 *
 * `meta.class` dikirim backend pada kedua endpoint list (kapasitas & nama kelas),
 * sedangkan pagination berada pada `meta` yang sama.
 */

import type { PaginationMeta } from './api';

export interface EnrollmentStudentProfile {
  full_name?: string | null;
  avatar_file_id?: string | null;
}

export interface EnrollmentStudentUser {
  id: string;
  username: string;
  email: string;
  status?: string;
  profile?: EnrollmentStudentProfile | null;
}

/** Record `mahasiswa` (bukan `user`) — id inilah yang dipakai sebagai `student_ids`. */
export interface EnrollmentStudent {
  id: string;
  nim: string;
  prodi?: string | null;
  angkatan?: number | null;
  user: EnrollmentStudentUser;
}

export interface EnrollmentClassInfo {
  id: string;
  name: string;
  capacity: number;
}

export interface EnrollmentItem {
  id: string;
  class_id: string;
  student_id: string;
  enrolled_by?: string | null;
  enrolled_at?: string;
  student: EnrollmentStudent;
  class?: {
    id: string;
    name: string;
    academic_year?: string;
    semester?: string;
    course?: { id: string; code: string; name: string };
  };
}

export interface EnrollmentListParams {
  page?: number;
  limit?: number;
  search?: string;
}

export interface EnrollmentListResult {
  items: EnrollmentItem[];
  class?: EnrollmentClassInfo;
  meta: PaginationMeta;
}

export interface AvailableStudentListResult {
  items: EnrollmentStudent[];
  class?: EnrollmentClassInfo;
  meta: PaginationMeta;
}

export interface CreateEnrollmentPayload {
  class_id: string;
  student_ids: string[];
}

/** Nama tampilan mahasiswa dari profil atau username. */
export function resolveStudentName(student: EnrollmentStudent): string {
  return student.user?.profile?.full_name?.trim() || student.user?.username || student.nim;
}
