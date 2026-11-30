/**
 * features/kelas/hooks/useMaterials.ts
 *
 * Materi ditarik dari detail pertemuan; kebijakan unggahan dari GET /api/admin/config
 * (fallback default aman untuk non-admin). Query key `['upload-config']` staleTime 5 menit (Bab 3.2 + G2-06).
 */

import { useQuery } from '@tanstack/react-query';
import { getUploadPolicy, DEFAULT_UPLOAD_POLICY } from '../../../services/endpoints/config';
import type { UploadPolicy } from '../../../types/kelas';

export function useUploadPolicy() {
  return useQuery<UploadPolicy>({
    queryKey: ['upload-config'],
    queryFn: () => getUploadPolicy(),
    staleTime: 5 * 60_000,
    placeholderData: DEFAULT_UPLOAD_POLICY,
  });
}
