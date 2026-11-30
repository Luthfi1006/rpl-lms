/**
 * types/admin.ts
 *
 * Tipe data untuk Master Data Admin & Konfigurasi Sistem (Fase 4, OpenAPI v1.4.1).
 */

import type { PaginationMeta } from './api';

export type UserRole = 'admin' | 'dosen' | 'mahasiswa';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';

export interface AdminUserProfile {
  full_name?: string | null;
  phone?: string | null;
  bio?: string | null;
  avatar_file?: { id: string } | null;
}

export interface AdminMahasiswaProfile {
  nim?: string | null;
  prodi?: string | null;
  angkatan?: number | null;
}

export interface AdminDosenProfile {
  id?: string;
  nidn?: string | null;
  nip?: string | null;
  gelar_depan?: string | null;
  gelar_belakang?: string | null;
}

export interface AdminUserListItem {
  id: string;
  username: string;
  email: string;
  status: UserStatus;
  role: UserRole;
  /** `GET /admin/users` mengirim `created_at`; beberapa respons memakai `createdAt`. */
  created_at?: string;
  createdAt?: string;
  /**
   * `GET /admin/users` (list) backend menaruh nama lengkap di `full_name`
   * top-level, sedangkan respons detail/create menaruh objek `profile`.
   * Keduanya didukung agar tampilan konsisten.
   */
  full_name?: string | null;
  profile?: AdminUserProfile | null;
  mahasiswa?: AdminMahasiswaProfile | null;
  dosen?: AdminDosenProfile | null;
}

/** Nama tampilan pengguna dari respons list/detail mana pun. */
export function resolveAdminUserName(user: Pick<AdminUserListItem, 'profile' | 'full_name' | 'username'>): string {
  return user.profile?.full_name?.trim() || user.full_name?.trim() || user.username;
}

export interface AdminUserListParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: UserRole;
  status?: UserStatus;
}

export interface AdminUserListResult {
  items: AdminUserListItem[];
  meta: PaginationMeta;
}

export interface CreateUserPayload {
  username: string;
  email: string;
  password: string;
  role: UserRole;
  full_name?: string;
  status?: UserStatus;
  nim?: string;
  prodi?: string;
  angkatan?: number;
  nidn?: string;
  nip?: string;
  gelar_depan?: string;
  gelar_belakang?: string;
}

export interface UpdateUserPayload {
  email?: string;
  role?: UserRole;
}

export interface UpdateUserStatusPayload {
  status: UserStatus;
  reason?: string;
}

export interface ResetUserPasswordPayload {
  newPassword: string;
}

export interface AdminCourse {
  id: string;
  code: string;
  name: string;
  credits: number;
  description?: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AdminCourseListParams {
  page?: number;
  limit?: number;
  search?: string;
  is_active?: boolean;
}

export interface AdminCourseListResult {
  items: AdminCourse[];
  meta: PaginationMeta;
}

export interface CreateCoursePayload {
  code: string;
  name: string;
  credits: number;
  description?: string | null;
}

export interface UpdateCoursePayload {
  code?: string;
  name?: string;
  credits?: number;
  description?: string | null;
}

export interface AdminClassListItem {
  id: string;
  name: string;
  academic_year: string;
  semester: 'ganjil' | 'genap';
  capacity: number;
  course_id?: string;
  lecturer_id?: string;
  course: {
    id: string;
    code: string;
    name: string;
    credits: number;
    is_active?: boolean;
  };
  lecturer: {
    id: string;
    nidn?: string | null;
    nip?: string | null;
    gelar_depan?: string | null;
    gelar_belakang?: string | null;
    user?: {
      id: string;
      username: string;
      email: string;
      profile?: { full_name?: string | null } | null;
    } | null;
  };
  _count?: {
    enrollments?: number;
  };
}

export interface AdminClassListParams {
  page?: number;
  limit?: number;
  search?: string;
  academic_year?: string;
  semester?: 'ganjil' | 'genap';
  course_id?: string;
  lecturer_id?: string;
}

export interface AdminClassListResult {
  items: AdminClassListItem[];
  meta: PaginationMeta;
}

export interface CreateClassPayload {
  course_id: string;
  lecturer_id: string;
  academic_year: string;
  semester: 'ganjil' | 'genap';
  name: string;
  capacity: number;
}

export interface UpdateClassPayload {
  course_id?: string;
  lecturer_id?: string;
  academic_year?: string;
  semester?: 'ganjil' | 'genap';
  name?: string;
  capacity?: number;
}

export interface SystemConfigFile {
  allowed_extensions: string[];
  max_size_mb: number;
  max_size_bytes?: number;
}

export interface SystemConfigAttendance {
  threshold_percentage: number;
}

export interface SystemConfig {
  file: SystemConfigFile;
  attendance: SystemConfigAttendance;
  updated_at?: string | null;
  updated_by?: {
    id: string;
    username: string;
  } | null;
}

export interface UpdateSystemConfigPayload {
  file?: {
    allowed_extensions?: string[];
    max_size_mb?: number;
  };
  attendance?: {
    threshold_percentage?: number;
  };
}
