/**
 * features/notifications/hooks/useNotifications.ts
 *
 * Hook TanStack Query Notifikasi Internal MVP 4 (Bab 3.6 rencana):
 * - `useNotifications`  — daftar (paginasi + filter `is_read`/`type`).
 * - `useUnreadCount`    — lonceng: polling 60 detik + refetch saat tab fokus.
 * - `useMarkNotificationRead` / `useMarkAllNotificationsRead` — mutasi yang
 *   menginvalidasi seluruh cache `['notifications', ...]` (list + unread
 *   count) agar lonceng & halaman tetap konsisten.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../../services/endpoints/notifications';
import type {
  NotificationListResult,
  NotificationQueryParams,
} from '../../../types/notification';

export const NOTIFICATIONS_QUERY_KEY = 'notifications';

/** Kunci daftar notifikasi (prefix `['notifications', 'list', params]`). */
export function notificationsQueryKey(params: NotificationQueryParams) {
  return [NOTIFICATIONS_QUERY_KEY, 'list', params] as const;
}

/** Kunci unread count lonceng (prefix `['notifications', 'unread-count']`). */
export const UNREAD_COUNT_QUERY_KEY = [NOTIFICATIONS_QUERY_KEY, 'unread-count'] as const;

/** Batas dropdown lonceng: 10 notifikasi terbaru (Bab 3.6). */
export const NOTIFICATIONS_DROPDOWN_LIMIT = 10;

/** Batas halaman `/notifications` (backend default 20, maks 100). */
export const NOTIFICATIONS_PAGE_LIMIT = 20;

/** Daftar notifikasi pengguna, terbaru lebih dulu. */
export function useNotifications(
  params: NotificationQueryParams,
  options: { enabled?: boolean } = {}
) {
  return useQuery<NotificationListResult, Error>({
    queryKey: notificationsQueryKey(params),
    queryFn: () => getNotifications(params),
    staleTime: 15_000,
    retry: 1,
    enabled: options.enabled ?? true,
  });
}

/**
 * Jumlah notifikasi belum dibaca untuk lonceng: polling 60 detik dan
 * refetch saat tab kembali fokus (Bab 3.6).
 */
export function useUnreadCount() {
  return useQuery<number, Error>({
    queryKey: UNREAD_COUNT_QUERY_KEY,
    queryFn: async () => (await getUnreadCount()).unread_count,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
    retry: 1,
  });
}

/** Invalidasi seluruh cache notifikasi (semua list + unread count). */
export function useInvalidateNotifications() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({ queryKey: [NOTIFICATIONS_QUERY_KEY] });
}

/** Tandai satu notifikasi dibaca (idempoten di backend). */
export function useMarkNotificationRead() {
  const invalidate = useInvalidateNotifications();
  return useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: () => invalidate(),
  });
}

/** Tandai seluruh notifikasi pengguna dibaca. */
export function useMarkAllNotificationsRead() {
  const invalidate = useInvalidateNotifications();
  return useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => invalidate(),
  });
}
