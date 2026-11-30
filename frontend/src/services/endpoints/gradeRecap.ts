/**
 * services/endpoints/gradeRecap.ts
 *
 * Pemanggil endpoint Rekap Nilai & Ekspor MVP 5 Fase 4 (OpenAPI v1.5.0):
 * - `GET /classes/:classId/grade-recap` — rekap komponen tugas/kuis/presensi/
 *   UTS/UAS, nilai akhir, dan eligibility per mahasiswa. Mahasiswa hanya
 *   menerima barisnya sendiri (BR-003; backend menegakkan).
 * - `GET /classes/:classId/grade-recap/export?format=csv|xlsx` — unduhan
 *   berkas via blob terautentikasi (dosen pengampu/Admin). `format=xlsx`
 *   dikembalikan 400 oleh backend selama dependensi `exceljs` belum
 *   disetujui (Keputusan 8); pesan error diekstrak interceptor HTTP.
 *
 * Filter `academic_year`/`semester` opsional dan harus cocok dengan kelas
 * (backend 400 bila tidak sesuai). Nilai `null` komponen berarti data belum
 * tersedia — frontend TIDAK menghitung nilai akhir sendiri (Bab 3.3).
 */
import { http } from '../http';
import { fetchFileBlob } from '../download';
import type { ApiEnvelope } from '../../types/api';
import type {
  GradeRecapExportFormat,
  GradeRecapFilters,
  GradeRecapResult,
} from '../../types/nilai';
import { gradeRecapMetaSchema, gradeRecapSchema } from '../../types/nilai.schema';
import { parseContract } from '../../types/kelas.schema';

/** Query params filter akademik; omit bila tidak diisi. */
function academicFilterParams(filters?: GradeRecapFilters) {
  if (!filters) return undefined;
  const params: Record<string, string> = {};
  if (filters.academic_year) params.academic_year = filters.academic_year;
  if (filters.semester) params.semester = filters.semester;
  return Object.keys(params).length > 0 ? params : undefined;
}

/** Rekap nilai & kelayakan satu kelas (semua peran; mahasiswa hanya dirinya). */
export async function getGradeRecap(
  classId: string,
  filters?: GradeRecapFilters
): Promise<GradeRecapResult> {
  const res = await http.get<ApiEnvelope<GradeRecapResult['recap']>>(
    `/classes/${classId}/grade-recap`,
    { params: academicFilterParams(filters) }
  );
  return {
    recap: parseContract(
      gradeRecapSchema,
      res.data.data,
      'GET /classes/:classId/grade-recap'
    ),
    meta: parseContract(
      gradeRecapMetaSchema,
      res.data.meta ?? {},
      'GET /classes/:classId/grade-recap (meta)'
    ),
  };
}

/**
 * Unduh rekap nilai (`GET /classes/:classId/grade-recap/export`) via jalur
 * blob terautentikasi. Nama berkas diambil dari `Content-Disposition`;
 * `fallbackName` dipakai bila header tidak terbaca.
 */
export function fetchGradeRecapExport(
  classId: string,
  format: GradeRecapExportFormat,
  filters?: GradeRecapFilters
) {
  return fetchFileBlob(
    `/classes/${classId}/grade-recap/export`,
    `rekap-nilai-${classId}.${format}`,
    { params: { format, ...academicFilterParams(filters) } }
  );
}
