/**
 * hooks/queries/useDashboard.ts
 * Hook TanStack Query untuk data dasbor kontekstual.
 */
import { useQuery } from '@tanstack/react-query';
import { getDashboard } from '../../services/endpoints/dashboard';
import type { DashboardData } from '../../types/dashboard';

export const DASHBOARD_QUERY_KEY = ['dashboard'] as const;

export function useDashboard() {
  return useQuery<DashboardData, Error>({
    queryKey: DASHBOARD_QUERY_KEY,
    queryFn: getDashboard,
    staleTime: 10_000,
    retry: 1,
  });
}
