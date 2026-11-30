/**
 * services/endpoints/classes.ts
 *
 * Kelas perkuliahan (MVP 2):
 * - `GET /api/classes`                    — Mahasiswa (enrolled) / Dosen (diampu); paginasi + filter
 * - `GET /api/classes/:id`                — detail + 16 pertemuan; Mahasiswa/Dosen
 * - `GET /api/classes/:classId/meetings`  — 16 pertemuan; semua peran
 * - `GET /api/admin/classes`              — daftar seluruh kelas; Admin
 * - `GET /api/admin/classes/:id`          — detail kelas; Admin
 *
 * Catatan kontrak backend: `GET /api/classes*` menolak role Admin (403);
 * UI Admin memakai `/api/admin/classes`, sementara pertemuan tetap lewat
 * `/api/classes/:classId/meetings` (Admin diizinkan di sana).
 */

import { requestData } from '../http';
import type { ClassDetail, ClassListResult, ClassSummary, MeetingSummary } from '../../types/kelas';
import type { Role } from '../../types/auth';

export interface ClassListParams {
  page?: number;
  limit?: number;
  search?: string;
  academic_year?: string;
  semester?: string;
}

interface RawClassRecord {
  id: string;
  name: string;
  academic_year: string;
  semester: ClassSummary['semester'];
  capacity: number;
  enrolled_count?: number;
  _count?: { enrollments?: number };
  total_meetings?: number;
  course?: ClassSummary['course'];
  lecturer?: ClassSummary['lecturer'];
  enrollment_id?: string | null;
  enrolled_at?: string | null;
}

const TOTAL_MEETINGS = 16;

function normalizeClass(raw: RawClassRecord): ClassSummary {
  return {
    id: raw.id,
    name: raw.name,
    academic_year: raw.academic_year,
    semester: raw.semester,
    capacity: raw.capacity ?? 0,
    enrolled_count: raw.enrolled_count ?? raw._count?.enrollments ?? 0,
    total_meetings: raw.total_meetings ?? TOTAL_MEETINGS,
    course: raw.course ?? { id: '', code: '', name: '', credits: 0 },
    lecturer: raw.lecturer ?? { id: '', formatted_name: null, full_name: null },
    enrollment_id: raw.enrollment_id ?? null,
    enrolled_at: raw.enrolled_at ?? null,
  };
}

/** Daftar kelas sesuai peran. */
export async function getClasses(role: Role, params: ClassListParams = {}): Promise<ClassListResult> {
  const query: Record<string, string | number> = {};
  if (params.page) query.page = params.page;
  if (params.limit) query.limit = params.limit;
  if (params.search?.trim()) query.search = params.search.trim();
  if (params.academic_year?.trim()) query.academic_year = params.academic_year.trim();
  if (params.semester?.trim()) query.semester = params.semester.trim();

  // Admin tidak boleh memakai GET /api/classes (backend 403) — pakai endpoint admin.
  const url = role === 'admin' ? '/admin/classes' : '/classes';

  const { data, meta } = await requestData<{ items: RawClassRecord[]; meta?: ClassListResult['meta'] }>({
    method: 'GET',
    url,
    params: query,
  });

  // Beberapa bentuk respons: `{ items, meta }` di dalam `data`.
  const items = (data?.items ?? []) as RawClassRecord[];
  const rawMeta = (data?.meta ?? meta ?? {}) as Partial<ClassListResult['meta']>;

  return {
    items: items.map(normalizeClass),
    meta: {
      page: rawMeta.page ?? params.page ?? 1,
      limit: rawMeta.limit ?? params.limit ?? 20,
      total: rawMeta.total ?? items.length,
      totalPages: rawMeta.totalPages ?? rawMeta.total_pages ?? Math.max(1, Math.ceil((rawMeta.total ?? items.length) / (rawMeta.limit ?? params.limit ?? 20))),
    },
  };
}

/** Detail kelas + 16 pertemuan (peran kelas di-filter backend). */
export async function getClassDetail(classId: string, role: Role): Promise<ClassDetail> {
  // Admin memakai endpoint admin karena GET /api/classes/:id menolak role admin.
  const url = role === 'admin' ? `/admin/classes/${classId}` : `/classes/${classId}`;
  const { data } = await requestData<RawClassRecord & { meetings?: MeetingSummary[] }>({
    method: 'GET',
    url,
  });
  return { ...normalizeClass(data), meetings: data.meetings ?? [] };
}

/** 16 pertemuan terstruktur kelas. */
export async function getClassMeetings(classId: string): Promise<MeetingSummary[]> {
  const { data } = await requestData<MeetingSummary[]>({
    method: 'GET',
    url: `/classes/${classId}/meetings`,
  });
  return Array.isArray(data) ? data : [];
}
