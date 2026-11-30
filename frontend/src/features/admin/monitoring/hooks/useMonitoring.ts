/**
 * features/admin/monitoring/hooks/useMonitoring.ts
 *
 * Query Monitoring Aktivitas Admin MVP 5 Fase 5:
 * - `useAdminMonitoring(filters, page)` — GET /api/admin/monitoring; key
 *   `['admin-monitoring', filters, page]`. `staleTime` 30 detik; refetch
 *   manual tersedia untuk menyegarkan agregat read-only.
 */

import { useQuery } from '@tanstack/react-query';
import { getAdminMonitoring } from '../../../../services/endpoints/monitoring';
import type {
  AdminMonitoringFilters,
  AdminMonitoringResult,
} from '../../../../types/monitoring';

export const ADMIN_MONITORING_QUERY_KEY = 'admin-monitoring';

export function adminMonitoringQueryKey(
  filters?: AdminMonitoringFilters,
  page?: number
): unknown[] {
  return [ADMIN_MONITORING_QUERY_KEY, filters ?? null, page ?? 1];
}

export function useAdminMonitoring(filters?: AdminMonitoringFilters, page?: number) {
  return useQuery<AdminMonitoringResult>({
    queryKey: adminMonitoringQueryKey(filters, page),
    queryFn: () => getAdminMonitoring(filters, page),
    staleTime: 30_000,
    // Saat ganti halaman/filter, tampilkan data halaman sebelumnya selagi
    // memuat (Fase 6) — menghindari skeleton penuh yang membuat layout
    // melompat tiap paginasi.
    placeholderData: (previous) => previous,
  });
}
