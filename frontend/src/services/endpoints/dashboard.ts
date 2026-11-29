/**
 * services/endpoints/dashboard.ts
 * Pemanggil endpoint GET /api/dashboard.
 */
import { http } from '../http';
import type { ApiEnvelope } from '../../types/api';
import type { DashboardData } from '../../types/dashboard';

export async function getDashboard(): Promise<DashboardData> {
  const res = await http.get<ApiEnvelope<DashboardData>>('/dashboard');
  return res.data.data;
}
