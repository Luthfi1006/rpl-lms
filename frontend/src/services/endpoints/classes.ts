/**
 * services/endpoints/classes.ts
 *
 * Pemanggil endpoint daftar kelas MVP 2 (Bab 4 IMPLEMENTATION_PLAN_MVP2_FRONTEND):
 * - Mahasiswa & Dosen: `GET /classes` (kontekstual peran di backend;
 *   Admin menerima 403 — backend user-classes.routes.js fail-closed).
 * - Admin: `GET /admin/classes` (seluruh kelas) lalu dinormalisasi ke
 *   bentuk `ClassListItem` yang sama agar UI tidak bercabang per peran.
 *
 * Kedua endpoint mengemas daftar pada `data` (array) dengan pagination di
 * `meta` akar envelope (lihat user-classes.controller.js / classes.controller.js).
 */
import { http } from '../http';
import type { ApiEnvelope } from '../../types/api';
import type { ClassDetail, ClassListItem, ClassListParams, ClassListResult } from '../../types/kelas';
import { classDetailSchema, classListResultSchema, parseContract } from '../../types/kelas.schema';
import { useAuthStore } from '../../stores/authStore';
import { formatLecturerName } from '../../lib/user';

const TOTAL_MEETINGS = 16;

/** Respons mentah `GET /admin/classes` & `GET /admin/classes/:id` (baris Prisma, classes.service.js). */
interface AdminClassRow {
  id: string;
  name: string;
  academic_year: string;
  semester: string;
  capacity: number;
  course: { id: string; code: string; name: string; credits: number; description?: string | null };
  lecturer: {
    id: string;
    nidn?: string | null;
    nip?: string | null;
    gelar_depan?: string | null;
    gelar_belakang?: string | null;
    user?: { profile?: { full_name?: string | null } | null; email?: string } | null;
  };
  _count?: { enrollments?: number };
}

function normalizeAdminClass(row: AdminClassRow): ClassListItem {
  return {
    id: row.id,
    name: row.name,
    academic_year: row.academic_year,
    semester: row.semester,
    capacity: row.capacity,
    enrolled_count: row._count?.enrollments ?? 0,
    total_meetings: TOTAL_MEETINGS,
    course: row.course,
    lecturer: {
      id: row.lecturer.id,
      nidn: row.lecturer.nidn,
      nip: row.lecturer.nip,
      full_name: row.lecturer.user?.profile?.full_name ?? null,
      formatted_name: formatLecturerName(row.lecturer),
    },
  };
}

/** Bersihkan parameter kosong agar URL tidak membawa `search=` dsb. */
function buildParams(params: ClassListParams): Record<string, string> {
  const entries: Record<string, string> = {};
  if (params.page != null) entries.page = String(params.page);
  if (params.limit != null) entries.limit = String(params.limit);
  if (params.search) entries.search = params.search;
  if (params.academic_year) entries.academic_year = params.academic_year;
  if (params.semester) entries.semester = params.semester;
  return entries;
}

export async function getClasses(params: ClassListParams = {}): Promise<ClassListResult> {
  const query = buildParams(params);
  const role = useAuthStore.getState().getCurrentRole();

  if (role === 'admin') {
    const res = await http.get<ApiEnvelope<ClassListItem[]>>('/admin/classes', { params: query });
    return parseContract(
      classListResultSchema,
      {
        items: (res.data.data ?? []).map(normalizeAdminClass),
        meta: res.data.meta ?? { page: 1, limit: 0, total: 0, totalPages: 0 },
      },
      'GET /admin/classes',
    );
  }

  const res = await http.get<ApiEnvelope<ClassListItem[]>>('/classes', { params: query });
  return parseContract(
    classListResultSchema,
    {
      items: res.data.data ?? [],
      meta: res.data.meta ?? { page: 1, limit: 0, total: 0, totalPages: 0 },
    },
    'GET /classes',
  );
}

/**
 * Detail ruang kelas (Fase 2):
 * - Mahasiswa/Dosen: `GET /classes/:id` (memuat course, lecturer, meetings[]).
 * - Admin: `GET /admin/classes/:id` (router `/classes/:id` fail-closed 403
 *   untuk admin di backend); baris Prisma dinormalisasi ke `ClassDetail`.
 * Daftar pertemuan untuk timeline diambil terpisah via `getMeetings()`.
 */
export async function getClassDetail(classId: string): Promise<ClassDetail> {
  const role = useAuthStore.getState().getCurrentRole();

  if (role === 'admin') {
    const res = await http.get<ApiEnvelope<AdminClassRow>>(`/admin/classes/${classId}`);
    const row = res.data.data;
    return parseContract(
      classDetailSchema,
      {
        id: row.id,
        name: row.name,
        academic_year: row.academic_year,
        semester: row.semester,
        capacity: row.capacity,
        enrolled_count: row._count?.enrollments ?? 0,
        total_meetings: TOTAL_MEETINGS,
        course: row.course,
        lecturer: {
          id: row.lecturer.id,
          nidn: row.lecturer.nidn,
          nip: row.lecturer.nip,
          full_name: row.lecturer.user?.profile?.full_name ?? null,
          formatted_name: formatLecturerName(row.lecturer),
          email: row.lecturer.user?.email ?? null,
        },
      },
      'GET /admin/classes/:id',
    );
  }

  const res = await http.get<ApiEnvelope<ClassDetail>>(`/classes/${classId}`);
  return parseContract(classDetailSchema, res.data.data, 'GET /classes/:id');
}
