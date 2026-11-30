/**
 * features/kelas/hooks/useClasses.ts
 *
 * Daftar kelas (TanStack Query). Query key `['classes', ...]` (Bab 3.2 MVP 2).
 * staleTime 60 detik. Peran dari sesi (authStore).
 */

import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../stores/authStore';
import { getClasses, type ClassListParams } from '../../../services/endpoints/classes';
import type { ClassListResult } from '../../../types/kelas';

export function useClasses(params: ClassListParams = {}) {
  const role = useAuthStore((s) => s.getCurrentRole());
  return useQuery<ClassListResult>({
    queryKey: ['classes', role, params],
    queryFn: () => getClasses(role, params),
    staleTime: 60_000,
  });
}
