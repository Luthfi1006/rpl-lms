/**
 * services/endpoints/audit.ts
 *
 * Pemanggil endpoint Jejak Audit (Fase 5, OpenAPI v1.4.1, Admin only).
 * Filter daftar & detail memakai kontrak `/admin/audit-logs`.
 */

import { http } from '../http';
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
};
