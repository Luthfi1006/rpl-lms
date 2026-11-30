/**
 * hooks/queries/useAudit.ts
 *
 * Hooks TanStack Query Jejak Audit (Fase 5).
 * Detail dimuat on-demand saat modal inspeksi dibuka.
 */

import { useQuery } from '@tanstack/react-query';
import { auditApi } from '../../services/endpoints/audit';
import type { AuditLogItem, AuditLogListParams, AuditLogListResult } from '../../types/audit';

export function useAuditLogs(params: AuditLogListParams = {}) {
  return useQuery<AuditLogListResult, Error>({
    queryKey: ['audit-logs', params],
    queryFn: () => auditApi.getAuditLogs(params),
    staleTime: 15_000,
  });
}

export function useAuditLogDetail(id: string | null | undefined) {
  return useQuery<AuditLogItem, Error>({
    queryKey: ['audit-logs', 'detail', id],
    queryFn: () => auditApi.getAuditLogById(id as string),
    enabled: Boolean(id),
    staleTime: 60_000,
  });
}
