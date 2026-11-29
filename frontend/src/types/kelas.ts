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
