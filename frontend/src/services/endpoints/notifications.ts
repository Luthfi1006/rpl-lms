/**
 * services/endpoints/notifications.ts
 *
 * Pemanggil endpoint Notifikasi Internal MVP 4 (Bab 4.1 rencana):
 * - `GET    /notifications?page&limit&is_read&type` — daftar (paginasi + filter).
 * - `GET    /notifications/unread-count`            — jumlah belum dibaca.
 * - `PATCH  /notifications/:id/read`                — tandai satu dibaca (idempoten).
 * - `PATCH  /notifications/read-all`                — tandai semua dibaca.
 *
 * Error dinormalisasi interceptor `services/http.ts`.
 */
import { http } from '../http';
import type { ApiEnvelope } from '../../types/api';
import type {
  Notification,
  NotificationListResult,
  NotificationQueryParams,
  UnreadCountResult,
} from '../../types/notification';

/** Bersihkan parameter kosong agar URL tidak membawa filter mati. */
function buildParams(params: NotificationQueryParams): Record<string, string> {
  const entries: Record<string, string> = {};
  if (params.page != null) entries.page = String(params.page);
  if (params.limit != null) entries.limit = String(params.limit);
  if (params.is_read !== undefined) entries.is_read = String(params.is_read);
  if (params.type) entries.type = params.type;
  return entries;
}

/** Daftar notifikasi pengguna, terbaru lebih dulu (`created_at` desc). */
export async function getNotifications(
  params: NotificationQueryParams = {}
): Promise<NotificationListResult> {
  const res = await http.get<ApiEnvelope<Notification[]>>('/notifications', {
    params: buildParams(params),
  });

  const meta = (res.data.meta as NotificationListResult['meta'] | undefined) ?? {
    page: params.page ?? 1,
    limit: params.limit ?? 20,
    total: res.data.data?.length ?? 0,
    total_pages: 1,
  };

  return { items: res.data.data ?? [], meta };
}

/** Jumlah notifikasi belum dibaca (dipakai lonceng, polling 60 detik). */
export async function getUnreadCount(): Promise<UnreadCountResult> {
  const res = await http.get<ApiEnvelope<UnreadCountResult>>('/notifications/unread-count');
  return res.data.data ?? { unread_count: 0 };
}

/** Tandai satu notifikasi milik pengguna sebagai dibaca (idempoten). */
export async function markNotificationRead(id: string): Promise<{ id: string; is_read: boolean }> {
  const res = await http.patch<ApiEnvelope<{ id: string; is_read: boolean }>>(
    `/notifications/${id}/read`
  );
  return res.data.data ?? { id, is_read: true };
}

/** Tandai seluruh notifikasi pengguna sebagai dibaca. */
export async function markAllNotificationsRead(): Promise<{ updated: number }> {
  const res = await http.patch<ApiEnvelope<{ updated: number }>>('/notifications/read-all');
  return res.data.data ?? { updated: 0 };
}
