/**
 * services/endpoints/audit.ts
 *
 * Pemanggil endpoint Jejak Audit (Admin only):
 * - `GET /admin/audit-logs` (daftar + filter + pagination server-side)
 * - `GET /admin/audit-logs/:id` (detail diff old/new values)
 * - `GET /admin/audit-logs/export` (ekspor CSV, FR-058, OpenAPI v1.5.0)
 */

import { http } from '../http';
import { fetchFileBlob } from '../download';
import type { ApiEnvelope } from '../../types/api';
import type { AuditLogItem, AuditLogListParams, AuditLogListResult } from '../../types/audit';

function cleanParams(params: Record<string, unknown>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== '') {
      result[key] = String(val);
    }
  }
  return result;
}

export const auditApi = {
  async getAuditLogs(params: AuditLogListParams = {}): Promise<AuditLogListResult> {
    const query = cleanParams(params as Record<string, unknown>);
    const res = await http.get<ApiEnvelope<AuditLogItem[]>>('/admin/audit-logs', {
      params: query,
    });
    return {
      items: res.data.data ?? [],
      meta: res.data.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
    };
  },

  async getAuditLogById(id: string): Promise<AuditLogItem> {
    const res = await http.get<ApiEnvelope<AuditLogItem>>(`/admin/audit-logs/${id}`);
    return res.data.data;
  },

  /**
   * Unduh ekspor CSV jejak audit (FR-058, OpenAPI v1.5.0).
   * Filter sama dengan daftar; respons blob dengan `Content-Disposition`
   * diekstrak oleh `fetchFileBlob`. Backend membatasi maksimal baris ekspor.
   */
  async fetchAuditLogsCsv(
    params: Pick<AuditLogListParams, 'action' | 'entity' | 'userId' | 'startDate' | 'endDate' | 'search' | 'sortBy' | 'sortOrder'> = {}
  ): Promise<{ blob: Blob; filename: string }> {
    const query = cleanParams(params as Record<string, unknown>);
    const qs = new URLSearchParams(query).toString();
    return fetchFileBlob(`/admin/audit-logs/export${qs ? `?${qs}` : ''}`, 'jejak-audit.csv');
  },
};
