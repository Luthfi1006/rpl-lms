/**
 * features/notifications/components/NotificationBell.tsx
 *
 * Lonceng notifikasi Header — Fase 2 MVP 4 (Bab 3.6 rencana), menggantikan
 * lonceng statis `Header.jsx` (gap G4-03):
 * - Unread count dari `GET /notifications/unread-count` dengan polling
 *   60 detik + refetch saat tab fokus (`useUnreadCount`).
 * - Dropdown 10 notifikasi terbaru (`GET /notifications?limit=10`);
 *   item belum dibaca disorot.
 * - Tandai satu dibaca (`PATCH /notifications/:id/read`) lalu navigasi ke
 *   `link`; `link` tidak dapat dinavigasi → fallback `/notifications`.
 * - Tandai semua dibaca (`PATCH /notifications/read-all`) dari dropdown.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { useLegacyNavigate } from '../../../routes/legacy';
import { Skeleton } from '../../../components/ui';
import NotificationItemRow from './NotificationItemRow';
import {
  NOTIFICATIONS_DROPDOWN_LIMIT,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadCount,
} from '../hooks/useNotifications';
import {
  NOTIFICATIONS_FALLBACK_PATH,
  resolveNotificationTarget,
} from '../notificationMeta';
import type { Notification } from '../../../types/notification';

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useLegacyNavigate();

  const unreadQuery = useUnreadCount();
  // Daftar dropdown hanya diambil saat dropdown terbuka (hemat request).
  const listQuery = useNotifications(
    { page: 1, limit: NOTIFICATIONS_DROPDOWN_LIMIT },
    { enabled: open }
  );
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const unreadCount = unreadQuery.data ?? 0;
  const items = listQuery.data?.items ?? [];

  // Tutup dropdown saat klik di luar atau Escape.
  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (notification: Notification) => {
    // Tandai dibaca lebih dulu (Bab 3.6), lalu navigasi.
    markRead.mutate(notification.id);
    setOpen(false);
    const target = resolveNotificationTarget(notification.link);
    navigate(target ?? NOTIFICATIONS_FALLBACK_PATH);
  };

  const handleMarkAll = () => {
    markAll.mutate();
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-label={`Notifikasi${unreadCount > 0 ? ` (${unreadCount} belum dibaca)` : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        className="relative p-space-xs rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="material-symbols-outlined text-[22px]">notifications</span>
        {unreadCount > 0 && (
          <span
            data-testid="notif-unread-badge"
            className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-error text-on-error font-caption text-[10px] font-bold flex items-center justify-center border-2 border-surface-container"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Notifikasi Terbaru"
          className="absolute right-0 top-11 mt-space-xs w-80 sm:w-96 rounded-xl bg-surface-container-lowest shadow-2xl z-50 border border-outline-variant/30 animate-fadeIn overflow-hidden"
        >
          <div className="flex items-center justify-between px-space-md py-space-sm border-b border-outline-variant/30">
            <p className="font-title-md text-title-md text-on-surface font-bold">Notifikasi</p>
            <button
              type="button"
              role="menuitem"
              onClick={handleMarkAll}
              disabled={markAll.isPending || unreadCount === 0}
              className="font-label-sm text-label-sm text-primary hover:underline disabled:opacity-50 disabled:no-underline disabled:cursor-not-allowed"
            >
              Tandai Semua Dibaca
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto flex flex-col p-space-xs gap-0.5">
            {listQuery.isLoading ? (
              <div className="p-space-sm space-y-2" role="status" aria-label="Memuat notifikasi">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ) : listQuery.isError ? (
              <p className="p-space-sm font-body-sm text-body-sm text-error" role="alert">
                {listQuery.error instanceof Error
                  ? listQuery.error.message
                  : 'Notifikasi tidak dapat dimuat.'}
              </p>
            ) : items.length === 0 ? (
              <p className="p-space-md font-body-sm text-body-sm text-on-surface-variant text-center">
                Belum ada notifikasi.
              </p>
            ) : (
              items.map((notification) => (
                <NotificationItemRow
                  key={notification.id}
                  notification={notification}
                  onSelect={handleSelect}
                  variant="dropdown"
                />
              ))
            )}
          </div>

          <div className="border-t border-outline-variant/30 px-space-md py-space-sm text-center">
            <Link
              to={NOTIFICATIONS_FALLBACK_PATH}
              onClick={() => setOpen(false)}
              className="font-label-sm text-label-sm text-primary hover:underline inline-flex items-center gap-1"
            >
              Lihat Semua Notifikasi
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
