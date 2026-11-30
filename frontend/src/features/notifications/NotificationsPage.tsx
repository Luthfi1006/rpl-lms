/**
 * features/notifications/NotificationsPage.tsx
 *
 * Halaman /notifications — Fase 2 MVP 4 (Bab 3.1 & 3.6 rencana):
 * - Daftar notifikasi dari `GET /notifications` (paginasi + filter).
 * - Filter `is_read` (Semua/Belum/Sudah) dan `type` tersinkron query string
 *   (`?status=&type=&page=`) agar tampilan terfilter dapat dibagikan.
 * - Tombol "Tandai Semua Dibaca" (`PATCH /notifications/read-all`).
 * - Klik item: tandai dibaca lalu navigasi ke `link`; `link` null → tetap
 *   ditandai dibaca dengan pemberitahuan "Detail tidak tersedia".
 */
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Badge, Button, EmptyState, Pagination, Select, Skeleton } from '../../components/ui';
import { useLegacyNavigate } from '../../routes/legacy';
import NotificationItemRow from './components/NotificationItemRow';
import {
  NOTIFICATIONS_PAGE_LIMIT,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadCount,
} from './hooks/useNotifications';
import {
  NOTIFICATION_TYPE_OPTIONS,
  isNotificationTypeValue,
  resolveNotificationTarget,
} from './notificationMeta';
import type { Notification, NotificationType } from '../../types/notification';

/** Nilai filter status pada query string → parameter `is_read` API. */
type StatusFilter = '' | 'unread' | 'read';

function isStatusFilter(value: string | null): value is StatusFilter {
  return value === '' || value === 'unread' || value === 'read';
}

export default function NotificationsPage() {
  const navigate = useLegacyNavigate();

  // Filter tersimpan pada query string agar dapat dibagikan (deep-link).
  const [searchParams, setSearchParams] = useSearchParams();
  const statusParam = searchParams.get('status') ?? '';
  const status: StatusFilter = isStatusFilter(statusParam) ? statusParam : '';
  const typeParam = searchParams.get('type') ?? '';
  const type: NotificationType | '' = isNotificationTypeValue(typeParam) ? typeParam : '';
  const pageParam = Number.parseInt(searchParams.get('page') ?? '1', 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;

  const setFilter = (patch: { status?: StatusFilter; type?: NotificationType | ''; page?: number }) => {
    const next = new URLSearchParams(searchParams);
    if (patch.status !== undefined) {
      if (patch.status) next.set('status', patch.status);
      else next.delete('status');
    }
    if (patch.type !== undefined) {
      if (patch.type) next.set('type', patch.type);
      else next.delete('type');
    }
    if (patch.page !== undefined) {
      if (patch.page > 1) next.set('page', String(patch.page));
      else next.delete('page');
    }
    setSearchParams(next, { replace: true });
  };

  const params = useMemo(
    () => ({
      page,
      limit: NOTIFICATIONS_PAGE_LIMIT,
      ...(status === 'unread' ? { is_read: false as const } : {}),
      ...(status === 'read' ? { is_read: true as const } : {}),
      ...(type ? { type: type as NotificationType } : {}),
    }),
    [page, status, type]
  );

  const query = useNotifications(params);
  const unreadQuery = useUnreadCount();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const items = query.data?.items ?? [];
  const meta = query.data?.meta;
  const unreadCount = unreadQuery.data ?? 0;

  // Pemberitahuan inline saat notifikasi tanpa `link` dipilih (Bab 3.6).
  const [unavailableTitle, setUnavailableTitle] = useState<string | null>(null);

  const handleSelect = (notification: Notification) => {
    markRead.mutate(notification.id);
    const target = resolveNotificationTarget(notification.link);
    if (target) {
      setUnavailableTitle(null);
      navigate(target);
    } else {
      setUnavailableTitle(notification.title);
    }
  };

  const handleMarkAll = () => {
    markAll.mutate();
  };

  const hasActiveFilters = status !== '' || type !== '';

  return (
    <AppShell onNavChange={navigate} activeNavPath="/notifications">
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <header className="flex flex-col gap-1">
          <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
            Notifikasi
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Pemberitahuan tugas, presensi, nilai, dan kuis pada kelas Anda.
            {unreadCount > 0 ? ` ${unreadCount} belum dibaca.` : ' Semua sudah dibaca.'}
          </p>
        </header>

        {/* Filter status & jenis + aksi tandai semua */}
        <div className="flex flex-wrap items-end gap-space-sm justify-between">
          <div className="flex flex-wrap items-end gap-space-sm">
            <div className="w-44">
              <Select
                label="Status"
                value={status}
                onChange={(event) => setFilter({ status: event.target.value as StatusFilter, page: 1 })}
                options={[
                  { value: '', label: 'Semua' },
                  { value: 'unread', label: 'Belum Dibaca' },
                  { value: 'read', label: 'Sudah Dibaca' },
                ]}
              />
            </div>
            <div className="w-56">
              <Select
                label="Jenis"
                value={type}
                onChange={(event) => setFilter({ type: event.target.value as NotificationType | '', page: 1 })}
                options={[
                  { value: '', label: 'Semua Jenis' },
                  ...NOTIFICATION_TYPE_OPTIONS.map((option) => ({
                    value: option.value,
                    label: option.label,
                  })),
                ]}
              />
            </div>
            {hasActiveFilters && (
              <Button
                variant="text"
                size="sm"
                onClick={() => setFilter({ status: '', type: '', page: 1 })}
              >
                Reset Filter
              </Button>
            )}
          </div>

          <Button
            variant="outlined"
            size="sm"
            loading={markAll.isPending}
            disabled={unreadCount === 0}
            onClick={handleMarkAll}
            icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">done_all</span>}
          >
            Tandai Semua Dibaca
          </Button>
        </div>

        {/* Pemberitahuan fallback `link` null */}
        {unavailableTitle && (
          <Alert variant="info" title="Detail tidak tersedia">
            <p>
              Notifikasi &ldquo;{unavailableTitle}&rdquo; tidak memiliki tautan detail. Notifikasi telah
              ditandai dibaca.
            </p>
            <div className="mt-space-sm">
              <Button variant="outlined" size="sm" onClick={() => setUnavailableTitle(null)}>
                Tutup
              </Button>
            </div>
          </Alert>
        )}

        {query.isLoading ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Memuat notifikasi">
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="rounded-xl border border-outline-variant/40 bg-surface-container p-space-md space-y-2"
              >
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            ))}
          </div>
        ) : query.isError ? (
          <Alert variant="error" title="Notifikasi tidak dapat dimuat">
            <p>
              {query.error instanceof Error
                ? query.error.message
                : 'Terjadi kesalahan tak terduga.'}
            </p>
            <div className="mt-space-sm">
              <Button
                variant="outlined"
                size="sm"
                loading={query.isFetching}
                onClick={() => void query.refetch()}
              >
                Coba Lagi
              </Button>
            </div>
          </Alert>
        ) : items.length === 0 ? (
          <EmptyState
            icon="notifications_off"
            title={hasActiveFilters ? 'Tidak ada notifikasi pada filter ini' : 'Belum ada notifikasi'}
            description={
              hasActiveFilters
                ? 'Coba ubah filter status/jenis atau reset filter.'
                : 'Pemberitahuan tugas, presensi, nilai, dan kuis akan tampil di sini.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="outlined" size="sm" onClick={() => setFilter({ status: '', type: '', page: 1 })}>
                  Reset Filter
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="flex flex-col gap-space-sm" role="list" aria-label="Daftar notifikasi">
              {items.map((notification) => (
                <div key={notification.id} role="listitem">
                  <NotificationItemRow
                    notification={notification}
                    onSelect={handleSelect}
                    variant="page"
                  />
                </div>
              ))}
            </div>

            {meta && (
              <Pagination
                page={meta.page}
                totalPages={meta.total_pages}
                total={meta.total}
                onChange={(next) => setFilter({ page: next })}
              />
            )}
          </>
        )}

        {/* Ringkasan hitung untuk pembaca layar */}
        <p className="sr-only">
          {unreadCount > 0 ? `${unreadCount} notifikasi belum dibaca.` : 'Semua notifikasi sudah dibaca.'}
        </p>
        <Badge variant="neutral" className="sr-only">
          {items.length} notifikasi ditampilkan
        </Badge>
      </div>
    </AppShell>
  );
}
