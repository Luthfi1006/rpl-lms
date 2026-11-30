/**
 * features/notifications/components/NotificationItemRow.tsx
 *
 * Baris notifikasi bersama untuk dropdown lonceng & halaman /notifications.
 * Item belum dibaca disorot (latar + penanda titik) sesuai Bab 3.6.
 * Interaksi (tandai dibaca + navigasi) ditangani pemanggil via `onSelect`.
 */
import { cn } from '../../../utils/cn';
import { formatRelative } from '../../../lib/format';
import type { Notification } from '../../../types/notification';
import { notificationTypeIcon, notificationTypeLabel } from '../notificationMeta';

export interface NotificationItemRowProps {
  notification: Notification;
  onSelect: (notification: Notification) => void;
  /** `dropdown` memadatkan baris; `page` memakai kartu penuh. */
  variant?: 'dropdown' | 'page';
}

export default function NotificationItemRow({
  notification,
  onSelect,
  variant = 'page',
}: NotificationItemRowProps) {
  const unread = !notification.is_read;
  const isDropdown = variant === 'dropdown';

  return (
    <button
      type="button"
      onClick={() => onSelect(notification)}
      aria-current={unread ? 'true' : undefined}
      className={cn(
        'w-full text-left rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        isDropdown ? 'px-space-sm py-2 gap-2' : 'p-space-md gap-space-sm',
        'flex items-start',
        unread ? 'bg-primary-container/20 hover:bg-primary-container/30' : 'hover:bg-surface-container-high'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'rounded-lg flex items-center justify-center shrink-0',
          isDropdown ? 'w-8 h-8' : 'w-10 h-10',
          unread ? 'bg-primary/15 text-primary' : 'bg-surface-container-high text-on-surface-variant'
        )}
      >
        <span className={isDropdown ? 'material-symbols-outlined text-[18px]' : 'material-symbols-outlined text-[20px]'}>
          {notificationTypeIcon(notification.type)}
        </span>
      </span>

      <span className="flex flex-col min-w-0 flex-1">
        <span className="flex items-center gap-1.5 min-w-0">
          {unread && (
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-primary shrink-0"
              data-testid="unread-dot"
            />
          )}
          <span
            className={cn(
              'truncate',
              isDropdown ? 'font-label-sm text-label-sm' : 'font-title-md text-title-md',
              unread ? 'text-on-surface font-bold' : 'text-on-surface font-semibold'
            )}
          >
            {notification.title}
          </span>
        </span>
        <span
          className={cn(
            'text-on-surface-variant',
            isDropdown ? 'font-caption text-caption line-clamp-2' : 'font-body-md text-body-md line-clamp-3'
          )}
        >
          {notification.message}
        </span>
        <span className="flex items-center gap-space-xs mt-0.5 font-caption text-caption text-outline">
          <span className="uppercase tracking-wide">{notificationTypeLabel(notification.type)}</span>
          <span aria-hidden="true">&bull;</span>
          <span>{formatRelative(notification.created_at)}</span>
        </span>
      </span>

      {unread && <span className="sr-only">(belum dibaca)</span>}
    </button>
  );
}
