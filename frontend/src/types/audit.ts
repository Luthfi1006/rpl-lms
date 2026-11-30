/**
 * types/audit.ts
 *
 * Tipe data Jejak Audit (Fase 5, OpenAPI v1.4.1).
 * - GET /admin/audit-logs
 * - GET /admin/audit-logs/:id
 *
 * Entity disimpan backend dalam bentuk ternormalisasi (plural, snake_case),
 * mis. `users`, `classes`, `enrollments`, `system_config`.
 */

import type { PaginationMeta } from './api';

export interface AuditLogUser {
  id: string;
  username: string;
  email?: string;
  status?: string;
  role?: string;
  profile?: { full_name?: string | null } | null;
}

export interface AuditLogItem {
  id: string;
  user_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  old_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;
  ip_address?: string | null;
  user_agent?: string | null;
  created_at: string;
  user?: AuditLogUser | null;
}

export type AuditLogSortField = 'created_at' | 'waktu' | 'action' | 'entity';

export interface AuditLogListParams {
  page?: number;
  limit?: number;
  action?: string;
  entity?: string;
  userId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  sortBy?: AuditLogSortField;
  sortOrder?: 'asc' | 'desc';
}

export interface AuditLogListResult {
  items: AuditLogItem[];
  meta: PaginationMeta;
}

/** Nama tampilan aktor audit; aksi sistem (`user` null) ditampilkan eksplisit. */
export function resolveAuditActorName(log: Pick<AuditLogItem, 'user'>): string {
  return log.user?.profile?.full_name?.trim() || log.user?.username || 'Sistem';
}
