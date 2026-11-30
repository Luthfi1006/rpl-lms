/**
 * services/endpoints/monitoring.ts
 *
 * Pemanggil endpoint Monitoring Aktivitas Admin MVP 5 Fase 5 (OpenAPI
 * v1.5.0, FR-051):
 * - `GET /admin/monitoring` — ringkasan metrik lintas kelas, tabel kelas
 *   terpaginasi, dan feed aktivitas terbaru (Admin only; backend 403 bila
 *   bukan Admin).
 *
 * Filter `academic_year`/`semester` opsional; nilai tidak valid ditolak
 * backend dengan 400. Rasio `null` berarti belum ada aktivitas penyebut —
 * frontend TIDAK menghitung metrik sendiri (Bab Fase 5 rencana MVP 5).
 */
import { http } from '../http';
import type { ApiEnvelope } from '../../types/api';
import type {
  AdminMonitoringFilters,
  AdminMonitoringResult,
} from '../../types/monitoring';
import {
  adminMonitoringResultSchema,
} from '../../types/monitoring.schema';
import { parseContract } from '../../types/kelas.schema';

/** Query params filter + paginasi; omit bila tidak diisi. */
function monitoringQueryParams(
  filters?: AdminMonitoringFilters,
  page?: number
): Record<string, string> | undefined {
  const params: Record<string, string> = {};
  if (filters?.academic_year) params.academic_year = filters.academic_year;
  if (filters?.semester) params.semester = filters.semester;
  if (page && page > 1) params.page = String(page);
  return Object.keys(params).length > 0 ? params : undefined;
}

/** Agregat monitoring lintas kelas (Admin only). */
export async function getAdminMonitoring(
  filters?: AdminMonitoringFilters,
  page?: number
): Promise<AdminMonitoringResult> {
  const res = await http.get<ApiEnvelope<unknown>>('/admin/monitoring', {
    params: monitoringQueryParams(filters, page),
  });
  return parseContract(adminMonitoringResultSchema, res.data, 'GET /admin/monitoring');
}
