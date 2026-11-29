/**
 * features/dashboard/DosenDashboard.tsx
 *
 * Dasbor Kontekstual Dosen — FASE 3.
 *
 * Sumber data TUNGGAL: `GET /api/dashboard` (role `dosen`) via `useDashboard()`.
 * Menggantikan pemanggilan `dosenApi` `/api/dosen/*` (endpoint tidak ada di
 * backend) dan **menghapus fallback data palsu**.
 *
 * Menampilkan (sesuai PRD/SRS + rencana Fase 3):
 * - Informasi profil dosen bergelar (nama, NIDN/NIP, gelar, email, avatar).
 * - Total kelas yang diampu & total mahasiswa.
 * - Daftar kelas yang diampu: kode + nama mata kuliah, semester + tahun
 *   akademik, **kapasitas kelas** (`capacity`), `enrolled_count`, total pertemuan.
 * - Tautan kelola kelas (rute MVP 2; tidak dibangun di Fase 3).
 * - `timeline_preview` disimpan sebagai placeholder MVP 4.
 * - Loading skeleton, empty state, error state + retry, responsif.
 *
 * Mengikuti DESIGN_SYSTEM.md (token, tipografi, spacing, a11y).
 */

import AppShell from '../../components/AppShell';
import { Alert, Badge, Button, EmptyState, Skeleton, SkeletonCard } from '../../components/ui';
import { useDashboard } from '../../hooks/queries/useDashboard';
import { useLegacyNavigate } from '../../routes/legacy';
import { formatNumber } from '../../lib/format';
import type { TeachingClass } from '../../types/dashboard';

const SEMESTER_LABELS: Record<string, string> = {
  ganjil: 'Ganjil',
  genap: 'Genap',
};

function semesterLabel(semester: string | null | undefined): string {
  if (!semester) return '—';
  return SEMESTER_LABELS[semester.toLowerCase()] ?? semester;
}

function displayName(fullName: string | null | undefined, fallback: string): string {
  const trimmed = (fullName ?? '').trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

export default function DosenDashboard() {
  const navigate = useLegacyNavigate();
  const { data, isLoading, isError, error, refetch, isFetching } = useDashboard();

  // Discriminated union: hanya render bila payload memang role dosen.
  const dashboard = data && data.role === 'dosen' ? data : undefined;

  return (
    <AppShell activeNavPath="dasbor-dosen" onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full">
        {/* Header profil dosen bergelar */}
        <header className="relative overflow-hidden rounded-2xl bg-surface-container border border-outline-variant/30 p-space-lg shadow-[0px_1px_3px_rgba(15,23,42,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-space-md">
            <div className="w-14 h-14 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0" aria-hidden="true">
              <span className="material-symbols-outlined text-3xl">account_circle</span>
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex flex-wrap items-center gap-space-xs">
                <span className="px-2.5 py-0.5 rounded-full bg-primary-container/30 text-primary font-caption text-caption uppercase tracking-wider font-bold">
                  Dosen Pengampu
                </span>
                {/* Badge dari data API (total kelas diampu); backend tidak
                    mengirim field "status dosen" kelas. Tidak mengarang. */}
                <Badge variant="success">
                  Mengampu {formatNumber(dashboard?.summary.total_classes ?? 0)} Kelas
                </Badge>
              </div>
              {isLoading ? (
                <Skeleton className="h-7 w-56" />
              ) : (
                <h1 className="font-display-hero text-headline-lg text-on-surface tracking-tight font-bold truncate">
                  {dashboard?.profile.formatted_name ||
                    displayName(dashboard?.profile.full_name, dashboard?.profile.username ?? 'Dosen')}
                </h1>
              )}
              {!isLoading && dashboard && (
                <div className="flex flex-wrap items-center gap-x-space-md gap-y-1 text-on-surface-variant font-body-md text-body-md">
                  {dashboard.profile.nidn && (
                    <span className="inline-flex items-center gap-1 text-on-surface font-semibold font-mono">
                      <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">badge</span>
                      NIDN: {dashboard.profile.nidn}
                    </span>
                  )}
                  {dashboard.profile.nip && (
                    <>
                      {dashboard.profile.nidn && <span className="text-outline" aria-hidden="true">•</span>}
                      <span className="inline-flex items-center gap-1 font-mono">NIP: {dashboard.profile.nip}</span>
                    </>
                  )}
                  {!dashboard.profile.nidn && !dashboard.profile.nip && (
                    <span className="inline-flex items-center gap-1 text-on-surface-variant">NIDN/NIP: —</span>
                  )}
                </div>
              )}
              {!isLoading && dashboard?.profile.email && (
                <span className="font-caption text-caption text-on-surface-variant truncate">{dashboard.profile.email}</span>
              )}
            </div>
          </div>
        </header>

        {/* Ringkasan: total kelas diampu + total mahasiswa */}
        {isLoading ? (
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-space-md" aria-hidden="true">
            <SkeletonCard />
            <SkeletonCard />
          </section>
        ) : dashboard ? (
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-space-md" aria-label="Ringkasan pengajaran">
            <SummaryCard icon="co_present" label="Total Kelas Diampu" value={formatNumber(dashboard.summary.total_classes)} subtitle="Kelas perkuliahan yang diampu" />
            <SummaryCard icon="groups" label="Total Mahasiswa" value={formatNumber(dashboard.summary.total_students)} subtitle="Mahasiswa terdaftar di kelas diampu" />
          </section>
        ) : null}

        {/* Daftar kelas diampu */}
        <section aria-labelledby="kelas-heading" className="flex flex-col gap-space-md">
          <div className="flex items-center justify-between gap-space-sm flex-wrap">
            <div className="flex items-center gap-space-sm">
              <span className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center" aria-hidden="true">
                <span className="material-symbols-outlined text-primary text-[22px]">school</span>
              </span>
              <div>
                <h2 id="kelas-heading" className="font-headline-md text-title-lg text-on-surface font-bold tracking-tight">
                  Kelas Perkuliahan Diampu
                </h2>
                <p className="font-body-sm text-body-md text-on-surface-variant">
                  Kapasitas, kepesertaan, dan semester tiap kelas.
                </p>
              </div>
            </div>
            {!isLoading && !isError && (
              <Button
                variant="outlined"
                size="sm"
                onClick={() => navigate('kelas-diampu')}
                icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>}
              >
                Semua Kelas
              </Button>
            )}
          </div>

          {isLoading ? (
            <div className="flex flex-col gap-space-md" aria-hidden="true">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : isError ? (
            <DashboardError message={error instanceof Error ? error.message : undefined} onRetry={() => void refetch()} retrying={isFetching} />
          ) : !dashboard ? (
            <DashboardError onRetry={() => void refetch()} retrying={isFetching} />
          ) : dashboard.teaching_classes.length === 0 ? (
            <EmptyState
              icon="co_present"
              title="Belum ada kelas yang diampu"
              description="Anda belum ditugaskan sebagai dosen pengampu pada kelas mana pun. Hubungi Admin untuk penugasan kelas."
            />
          ) : (
            <div className="flex flex-col gap-space-md">
              {dashboard.teaching_classes.map((kelas) => (
                <TeachingClassCard key={kelas.id} kelas={kelas} onOpen={navigate} />
              ))}
            </div>
          )}
        </section>

        {/* timeline_preview — placeholder MVP 4; maks 5 data dari API */}
        <TimelinePlaceholder count={Math.min(5, dashboard?.timeline_preview?.length ?? 0)} />
      </div>
    </AppShell>
  );
}

// ---------------------------------------------------------------------------
// Sub-komponen (lokal; reuse kit, bukan duplikat komponen kit)
// ---------------------------------------------------------------------------

function SummaryCard({ icon, label, value, subtitle }: { icon: string; label: string; value: string; subtitle: string }) {
  return (
    <div className="flex items-center gap-space-md p-space-md rounded-xl bg-surface-container border border-outline-variant/30 shadow-[0px_1px_3px_rgba(15,23,42,0.08)]">
      <div className="w-12 h-12 rounded-lg bg-primary-container/20 text-primary flex items-center justify-center shrink-0" aria-hidden="true">
        <span className="material-symbols-outlined text-[28px]">{icon}</span>
      </div>
      <div className="flex flex-col min-w-0">
        <span className="font-caption text-caption text-outline uppercase tracking-wider font-semibold">{label}</span>
        <span className="font-title-lg text-title-lg text-on-surface font-bold truncate">{value}</span>
        <span className="font-body-sm text-body-md text-on-surface-variant truncate">{subtitle}</span>
      </div>
    </div>
  );
}

function TeachingClassCard({ kelas, onOpen }: { kelas: TeachingClass; onOpen: (route: string) => void }) {
  const course = kelas.course;
  const enrolled = kelas.enrolled_count ?? 0;
  const capacity = kelas.capacity ?? 0;
  const pct = capacity > 0 ? Math.min(100, Math.round((enrolled / capacity) * 100)) : 0;
  const full = capacity > 0 && enrolled >= capacity;

  return (
    <article className="rounded-xl bg-surface-container border border-outline-variant/30 p-space-md shadow-[0px_1px_3px_rgba(15,23,42,0.08)] flex flex-col gap-space-sm">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="font-caption text-caption text-secondary font-bold uppercase tracking-wider font-mono">
            {course?.code || '—'} • {formatNumber(course?.credits ?? 0)} SKS
          </span>
          <h3 className="font-title-md text-title-md text-on-surface font-semibold line-clamp-2">{course?.name || kelas.name || '—'}</h3>
          {kelas.name && kelas.name !== course?.name && (
            <p className="font-body-sm text-body-md text-on-surface-variant">Kelas: {kelas.name}</p>
          )}
        </div>
        <Badge variant={full ? 'warning' : 'success'} className="self-start">
          {full ? 'Penuh' : 'Tersedia'}
        </Badge>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 py-2 px-3 bg-surface-container-low rounded-lg text-caption text-on-surface-variant">
        <span className="inline-flex items-center gap-1">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">calendar_month</span>
          Semester {semesterLabel(kelas.semester)}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">event</span>
          TA {kelas.academic_year || '—'}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="material-symbols-outlined text-[16px] text-tertiary" aria-hidden="true">groups</span>
          {formatNumber(enrolled)} / {formatNumber(capacity)} mahasiswa
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">view_week</span>
          {formatNumber(kelas.total_meetings ?? 16)} Pertemuan
        </span>
      </div>

      {/* Kapasitas kelas */}
      <div className="flex flex-col gap-1">
        <div className="flex justify-between text-caption text-on-surface-variant">
          <span>Kapasitas kelas</span>
          <span className="font-semibold text-on-surface">{formatNumber(enrolled)}/{formatNumber(capacity)} ({pct}%)</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Pengisian kapasitas kelas">
          <div className={full ? 'h-full bg-warning-solid rounded-full' : 'h-full bg-primary rounded-full'} style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-outline-variant/30">
        <Button
          size="sm"
          variant="tonal"
          onClick={() => onOpen(`kelas-diampu`)}
          icon={<span className="material-symbols-outlined text-[16px]" aria-hidden="true">settings_applications</span>}
        >
          Kelola Kelas
        </Button>
      </div>
    </article>
  );
}

function TimelinePlaceholder({ count }: { count: number }) {
  return (
    <section
      aria-labelledby="timeline-heading"
      className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low p-space-lg flex flex-col sm:flex-row sm:items-center justify-between gap-space-md"
    >
      <div className="flex items-center gap-space-sm">
        <span className="w-10 h-10 rounded-lg bg-info-soft text-info-ink flex items-center justify-center shrink-0" aria-hidden="true">
          <span className="material-symbols-outlined text-[22px]">calendar_today</span>
        </span>
        <div>
          <h2 id="timeline-heading" className="font-title-md text-title-md text-on-surface font-semibold">
            Timeline Kelas
          </h2>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Pratinjau agenda kelas diampu akan aktif di MVP 4.
          </p>
        </div>
      </div>
      <Badge variant="neutral">Placeholder MVP 4{count > 0 ? ` • ${formatNumber(count)} item` : ''}</Badge>
    </section>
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
