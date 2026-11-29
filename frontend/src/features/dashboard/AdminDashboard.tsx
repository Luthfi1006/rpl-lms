/**
 * features/dashboard/AdminDashboard.tsx
 *
 * Dasbor Kontekstual Admin — FASE 3.
 *
 * Sumber data TUNGGAL: `GET /api/dashboard` (role `admin`) via `useDashboard()`.
 * Tidak ada fixture/mock/dummy pada produksi. Menggantikan Dasbor Admin legacy
 * berbasis hardcode.
 *
 * Menampilkan (sesuai PRD/SRS + rencana Fase 3):
 * - Metrik sistem: total mahasiswa, total dosen, total mata kuliah, total kelas,
 *   total enrollment (`metrics.*`).
 * - Informasi sistem (`system_summary.active_users`).
 * - Pintasan (`shortcuts[]` `{ title, path }`) ke halaman Fase 4 (tidak dibangun
 *   di Fase 3; hanya tautan).
 * - Jejak audit terkini (`recent_audit_logs`, 5 entri dari API; audit penuh Fase 5).
 * - Loading skeleton, empty state, error state + retry, responsif.
 *
 * Catatan kontrak: API TIDAK mengembalikan profil admin, total berkas, kelas
 * aktif terpisah, `timeline_preview`, maupun status kelas. Angka tidak tersedia
 * TIDAK ditampilkan & tidak diarang.
 *
 * Mengikuti DESIGN_SYSTEM.md (token, tipografi, spacing, a11y).
 */

import AppShell from '../../components/AppShell';
import { Alert, Badge, Button, EmptyState, Skeleton, SkeletonCard } from '../../components/ui';
import { useDashboard } from '../../hooks/queries/useDashboard';
import { useLegacyNavigate } from '../../routes/legacy';
import { formatNumber, formatDateTime } from '../../lib/format';
import type { AdminShortcut, RecentAuditLog } from '../../types/dashboard';

interface MetricCard {
  key: keyof AdminMetricsShape;
  title: string;
  icon: string;
  hint: string;
}

interface AdminMetricsShape {
  total_students: number;
  total_lecturers: number;
  total_courses: number;
  total_classes: number;
  total_enrollments: number;
}

const METRIC_CARDS: MetricCard[] = [
  { key: 'total_students', title: 'Total Mahasiswa', icon: 'school', hint: 'Akun mahasiswa terdaftar' },
  { key: 'total_lecturers', title: 'Total Dosen', icon: 'co_present', hint: 'Akun dosen pengampu' },
  { key: 'total_courses', title: 'Total Mata Kuliah', icon: 'menu_book', hint: 'Mata kuliah aktif' },
  { key: 'total_classes', title: 'Total Kelas', icon: 'view_module', hint: 'Kelas perkuliahan dibuka' },
  { key: 'total_enrollments', title: 'Total Enrollment', icon: 'how_to_reg', hint: 'Kepesertaan mahasiswa di kelas' },
];

export default function AdminDashboard() {
  const navigate = useLegacyNavigate();
  const { data, isLoading, isError, error, refetch, isFetching } = useDashboard();

  // Discriminated union: hanya render bila payload memang role admin.
  const dashboard = data && data.role === 'admin' ? data : undefined;

  return (
    <AppShell activeNavPath="dasbor-admin" onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full">
        {/* Header administrator */}
        <header className="relative overflow-hidden rounded-2xl bg-surface-container border border-outline-variant/30 p-space-lg shadow-[0px_1px_3px_rgba(15,23,42,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md">
            <div className="flex items-center gap-space-md min-w-0">
              <div className="w-14 h-14 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0" aria-hidden="true">
                <span className="material-symbols-outlined text-3xl">admin_panel_settings</span>
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex flex-wrap items-center gap-space-xs">
                  <span className="px-2.5 py-0.5 rounded-full bg-primary-container/30 text-primary font-caption text-caption uppercase tracking-wider font-bold">
                    Administrator
                  </span>
                  <Badge variant="success">Role Tunggal</Badge>
                </div>
                <h1 className="font-display-hero text-headline-lg text-on-surface tracking-tight font-bold">
                  Dashboard Administrator E-Learning Kampus
                </h1>
                <p className="font-body-md text-body-md text-on-surface-variant">
                  Pengelolaan terpusat master data, direct enrollment, dan pemantauan sistem.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-space-xs shrink-0">
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/30 font-label-sm text-label-sm text-on-surface-variant">
                <span className="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">verified_user</span>
                Portal Resmi
              </span>
            </div>
          </div>
        </header>

        {/* Metrik sistem */}
        <section aria-labelledby="metrik-heading" className="flex flex-col gap-space-md">
          <h2 id="metrik-heading" className="font-title-lg text-title-lg text-on-surface font-semibold">
            Ringkasan Metrik Sistem
          </h2>

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-space-md" aria-hidden="true">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : isError ? (
            <DashboardError message={error instanceof Error ? error.message : undefined} onRetry={() => void refetch()} retrying={isFetching} />
          ) : !dashboard ? (
            <DashboardError onRetry={() => void refetch()} retrying={isFetching} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-space-md">
              {METRIC_CARDS.map((card) => (
                <div
                  key={card.key}
                  className="flex flex-col justify-between p-space-md rounded-xl bg-surface-container border border-outline-variant/30 shadow-[0px_1px_3px_rgba(15,23,42,0.08)]"
                >
                  <div className="flex items-center justify-between mb-space-sm gap-2">
                    <span className="font-label-md text-label-md text-on-surface-variant font-medium">{card.title}</span>
                    <div className="w-9 h-9 rounded-lg bg-primary-container/20 text-primary flex items-center justify-center shrink-0" aria-hidden="true">
                      <span className="material-symbols-outlined text-[20px]">{card.icon}</span>
                    </div>
                  </div>
                  <div className="font-headline-lg text-headline-lg text-on-surface tracking-tight font-bold mb-1">
                    {formatNumber(dashboard.metrics?.[card.key] ?? 0)}
                  </div>
                  <span className="font-caption text-caption text-on-surface-variant">{card.hint}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Informasi sistem + pintasan */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
          {/* Informasi sistem */}
          <section aria-labelledby="sistem-heading" className="lg:col-span-5 flex flex-col gap-space-md">
            <h2 id="sistem-heading" className="font-title-lg text-title-lg text-on-surface font-semibold">
              Informasi Sistem
            </h2>
            <div className="rounded-xl bg-surface-container border border-outline-variant/30 p-space-md shadow-[0px_1px_3px_rgba(15,23,42,0.08)] flex flex-col gap-space-md">
              {isLoading ? (
                <>
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-5 w-1/3" />
                </>
              ) : dashboard ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-body-md text-body-md text-on-surface-variant">Pengguna aktif</span>
                    <Badge variant="success">{formatNumber(dashboard.system_summary?.active_users ?? 0)}</Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-body-md text-body-md text-on-surface-variant">Peran</span>
                    <span className="font-label-md text-label-md text-on-surface">Mahasiswa · Dosen · Admin</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-body-md text-body-md text-on-surface-variant">Struktur pertemuan</span>
                    <span className="font-label-md text-label-md text-on-surface">16 Pertemuan (P-8 UTS · P-16 UAS)</span>
                  </div>
                </>
              ) : (
                <span className="font-body-md text-body-md text-on-surface-variant">Tidak ada data sistem.</span>
              )}
            </div>
          </section>

          {/* Pintasan */}
          <section aria-labelledby="pintasan-heading" className="lg:col-span-7 flex flex-col gap-space-md">
            <h2 id="pintasan-heading" className="font-title-lg text-title-lg text-on-surface font-semibold">
              Pintasan Cepat
            </h2>
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md" aria-hidden="true">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : dashboard && (dashboard.shortcuts?.length ?? 0) > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
                {dashboard.shortcuts.map((shortcut) => (
                  <ShortcutCard key={`${shortcut.path}-${shortcut.title}`} shortcut={shortcut} onOpen={navigate} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon="link"
                title="Belum ada pintasan"
                description="Tidak ada pintasan yang disediakan sistem saat ini."
              />
            )}
          </section>
        </div>

        {/* Jejak audit terkini (data API; audit penuh Fase 5) */}
        <section aria-labelledby="audit-heading" className="flex flex-col gap-space-md">
          <div className="flex items-center justify-between gap-space-sm flex-wrap">
            <h2 id="audit-heading" className="font-title-lg text-title-lg text-on-surface font-semibold">
              Jejak Audit Terkini
            </h2>
            {!isLoading && !isError && (
              <Button
                variant="text"
                size="sm"
                onClick={() => navigate('/admin/audit-logs')}
                icon={<span className="material-symbols-outlined text-[16px]" aria-hidden="true">chevron_right</span>}
              >
                Seluruh Audit
              </Button>
            )}
          </div>

          {isLoading ? (
            <div className="rounded-xl border border-outline-variant/30 p-space-md" aria-hidden="true">
              <Skeleton className="h-5 w-full mb-2" />
              <Skeleton className="h-5 w-5/6 mb-2" />
              <Skeleton className="h-5 w-4/6" />
            </div>
          ) : isError ? null : !dashboard ? null : dashboard.recent_audit_logs?.length ? (
            <div className="w-full bg-surface-container rounded-xl border border-outline-variant/30 overflow-hidden overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-highest text-on-surface font-label-sm text-label-sm">
                    <th className="py-3 px-4 font-semibold tracking-wider whitespace-nowrap">Stempel Waktu</th>
                    <th className="py-3 px-4 font-semibold tracking-wider">Pelaku</th>
                    <th className="py-3 px-4 font-semibold tracking-wider whitespace-nowrap">Jenis Aksi</th>
                    <th className="py-3 px-4 font-semibold tracking-wider">Entitas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/30 font-body-sm text-body-md text-on-surface">
                  {dashboard.recent_audit_logs.map((log) => (
                    <AuditRow key={log.id} log={log} />
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon="history" title="Belum ada jejak audit" description="Aktivitas sistem terbaru akan muncul di sini." />
          )}
        </section>
      </div>
    </AppShell>
  );
}

// ---------------------------------------------------------------------------
// Sub-komponen (lokal; reuse kit, bukan duplikat komponen kit)
// ---------------------------------------------------------------------------

function ShortcutCard({ shortcut, onOpen }: { shortcut: AdminShortcut; onOpen: (route: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(shortcut.path)}
      className="group flex items-center justify-between gap-space-md p-space-md rounded-xl bg-surface-container-high hover:bg-surface-bright border border-outline-variant/30 shadow-sm text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary min-h-[44px]"
    >
      <span className="font-title-md text-title-md text-on-surface font-semibold">{shortcut.title}</span>
      <span className="material-symbols-outlined text-on-surface-variant group-hover:translate-x-0.5 transition-transform" aria-hidden="true">arrow_forward</span>
    </button>
  );
}

function AuditRow({ log }: { log: RecentAuditLog }) {
  const actor = log.user?.profile?.full_name?.trim() || log.user?.username || 'Sistem';
  return (
    <tr className="hover:bg-surface-container-high/60 transition-colors">
      <td className="py-3 px-4 whitespace-nowrap font-mono text-caption text-on-surface-variant">
        {log.created_at ? formatDateTime(log.created_at) : '—'}
      </td>
      <td className="py-3 px-4">
        <div className="flex flex-col">
          <span className="font-semibold text-on-surface">{actor}</span>
          {log.user?.role && <span className="font-caption text-caption text-on-surface-variant">{log.user.role}</span>}
        </div>
      </td>
      <td className="py-3 px-4 whitespace-nowrap">
        <Badge variant="neutral">{log.action}</Badge>
      </td>
      <td className="py-3 px-4 text-on-surface-variant">{log.entity}</td>
    </tr>
  );
}

function DashboardError({ message, onRetry, retrying }: { message?: string; onRetry: () => void; retrying: boolean }) {
  return (
    <Alert variant="error" title="Gagal memuat dasbor">
      <p className="text-body-md">{message || 'Terjadi kesalahan saat mengambil data dasbor. Periksa koneksi Anda lalu coba lagi.'}</p>
      <div className="mt-space-sm">
        <Button size="sm" variant="outlined" loading={retrying} onClick={onRetry} icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">refresh</span>}>
          Coba Lagi
        </Button>
      </div>
    </Alert>
  );
}
