/**
 * features/dashboard/MahasiswaDashboard.tsx
 *
 * Dasbor Kontekstual Mahasiswa — FASE 3.
 *
 * Sumber data TUNGGAL: `GET /api/dashboard` (role `mahasiswa`) via
 * `useDashboard()`. Tidak ada fixture/mock/dummy pada produksi.
 *
 * Menampilkan (sesuai PRD/SRS + rencana Fase 3):
 * - Informasi profil mahasiswa (nama, NIM, prodi, angkatan, email, status, avatar).
 * - Total SKS (`summary.total_credits`) & total kelas enrolled.
 * - Daftar kelas enrolled: kode + nama mata kuliah, nama dosen pengampu,
 *   semester + tahun akademik, status, total pertemuan (16).
 * - Tautan ke ruang kelas (rute MVP 2; tidak dibangun di Fase 3).
 * - `timeline_preview` disimpan sebagai placeholder MVP 4 (Central Timeline).
 * - Loading skeleton, empty state, error state + retry, responsif.
 *
 * Mengikuti DESIGN_SYSTEM.md (token, tipografi, spacing, a11y).
 */

import AppShell from '../../components/AppShell';
import { Alert, Badge, Button, EmptyState, Skeleton, SkeletonCard } from '../../components/ui';
import { useDashboard } from '../../hooks/queries/useDashboard';
import { useLegacyNavigate } from '../../routes/legacy';
import { formatNumber } from '../../lib/format';
import { classStatusLabel, classStatusVariant, userStatusLabel, userStatusVariant } from './statusLabels';
import type { EnrolledClass } from '../../types/dashboard';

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

export default function MahasiswaDashboard() {
  const navigate = useLegacyNavigate();
  const { data, isLoading, isError, error, refetch, isFetching } = useDashboard();

  // Discriminated union: hanya render bila payload memang role mahasiswa.
  const dashboard = data && data.role === 'mahasiswa' ? data : undefined;

  return (
    <AppShell activeNavPath="dasbor-mahasiswa" onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full">
        {/* Header profil ringkas */}
        <header className="relative overflow-hidden rounded-2xl bg-surface-container border border-outline-variant/30 p-space-lg shadow-[0px_1px_3px_rgba(15,23,42,0.08)]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-space-md">
            <div
              className="w-14 h-14 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-3xl">account_circle</span>
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex flex-wrap items-center gap-space-xs">
                <span className="px-2.5 py-0.5 rounded-full bg-primary-container/30 text-primary font-caption text-caption uppercase tracking-wider font-bold">
                  Mahasiswa
                </span>
                {/* Status akun dari API (`profile.status`); tidak diarang. */}
                <Badge variant={userStatusVariant(dashboard?.profile?.status)}>
                  {userStatusLabel(dashboard?.profile?.status)}
                </Badge>
              </div>
              {isLoading ? (
                <Skeleton className="h-7 w-48" />
              ) : (
                <h1 className="font-display-hero text-headline-lg text-on-surface tracking-tight font-bold truncate">
                  Selamat Datang, {displayName(dashboard?.profile?.full_name, dashboard?.profile?.username ?? 'Mahasiswa')}
                </h1>
              )}
              {!isLoading && dashboard && (
                <div className="flex flex-wrap items-center gap-x-space-md gap-y-1 text-on-surface-variant font-body-md text-body-md">
                  <span className="inline-flex items-center gap-1 text-on-surface font-semibold font-mono">
                    <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">badge</span>
                    NIM: {dashboard.profile?.nim || '—'}
                  </span>
                  {dashboard.profile?.prodi && (
                    <>
                      <span className="text-outline" aria-hidden="true">•</span>
                      <span className="inline-flex items-center gap-1">
                        <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">school</span>
                        {dashboard.profile?.prodi}
                      </span>
                    </>
                  )}
                  {dashboard.profile?.angkatan != null && (
                    <>
                      <span className="text-outline" aria-hidden="true">•</span>
                      <span>Angkatan {dashboard.profile?.angkatan}</span>
                    </>
                  )}
                </div>
              )}
              {!isLoading && dashboard?.profile?.email && (
                <span className="font-caption text-caption text-on-surface-variant truncate">{dashboard.profile?.email}</span>
              )}
            </div>
          </div>
        </header>

        {/* Ringkasan: total kelas enrolled + total SKS */}
        {isLoading ? (
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-space-md" aria-hidden="true">
            <SkeletonCard />
            <SkeletonCard />
          </section>
        ) : dashboard ? (
          <section
            className="grid grid-cols-1 sm:grid-cols-2 gap-space-md"
            aria-label="Ringkasan akademik"
          >
            <SummaryCard
              icon="school"
              label="Total Kelas Enrolled"
              value={formatNumber(dashboard.summary?.total_enrolled_classes ?? 0)}
              subtitle="Kelas terdaftar via Direct Enrollment"
            />
            <SummaryCard
              icon="verified"
              label="Total SKS"
              value={formatNumber(dashboard.summary?.total_credits ?? 0)}
              subtitle="Akumulasi SKS kelas enrolled"
            />
          </section>
        ) : null}

        {/* Katalog kelas */}
        <section aria-labelledby="kelas-heading" className="flex flex-col gap-space-md">
          <div className="flex items-center justify-between gap-space-sm flex-wrap">
            <div className="flex items-center gap-space-sm">
              <span className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center" aria-hidden="true">
                <span className="material-symbols-outlined text-primary text-[22px]">auto_stories</span>
              </span>
              <div>
                <h2 id="kelas-heading" className="font-headline-md text-title-lg text-on-surface font-bold tracking-tight">
                  Kelas Enrolled
                </h2>
                <p className="font-body-sm text-body-md text-on-surface-variant">
                  Kelas perkuliahan yang telah di-enroll oleh Admin.
                </p>
              </div>
            </div>
            {!isLoading && !isError && (
              <Button
                variant="outlined"
                size="sm"
                onClick={() => navigate('kelas-saya-mahasiswa')}
                icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>}
              >
                Lihat Semua Kelas
              </Button>
            )}
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-space-md" aria-hidden="true">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : isError ? (
            <DashboardError
              message={error instanceof Error ? error.message : undefined}
              onRetry={() => void refetch()}
              retrying={isFetching}
            />
          ) : !dashboard ? (
            <DashboardError onRetry={() => void refetch()} retrying={isFetching} />
          ) : (dashboard.enrolled_classes?.length ?? 0) === 0 ? (
            <EmptyState
              icon="school"
              title="Belum ada kelas enrolled"
              description="Anda belum terdaftar pada kelas perkuliahan mana pun. Hubungi Admin untuk proses Direct Enrollment."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-space-md">
              {(dashboard.enrolled_classes ?? []).map((kelas) => (
                <EnrolledClassCard key={kelas.id || kelas.class_id || kelas.enrollment_id} kelas={kelas} onOpen={navigate} />
              ))}
            </div>
          )}
        </section>

        {/* timeline_preview — placeholder MVP 4 (Central Timeline); maks 5 data dari API */}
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

function EnrolledClassCard({ kelas, onOpen }: { kelas: EnrolledClass; onOpen: (route: string) => void }) {
  const course = kelas.course;
  const lecturer = kelas.lecturer;
  const classId = kelas.class_id || kelas.id;

  return (
    <article className="flex flex-col justify-between rounded-xl bg-surface-container border border-outline-variant/30 p-space-md shadow-[0px_1px_3px_rgba(15,23,42,0.08)] hover:shadow-[0px_4px_6px_-1px_rgba(15,23,42,0.1)] transition-shadow gap-space-sm">
      <div className="flex flex-col gap-space-sm">
        <div className="flex items-start justify-between gap-space-xs">
          <span className="px-2.5 py-1 rounded-md bg-primary-container/20 text-primary font-label-sm text-label-sm font-bold font-mono">
            {course?.code || '—'} • {formatNumber(course?.credits ?? 0)} SKS
          </span>
          {/* Status kelas: hanya nilai yang benar-benar dikirim API.
              Backend MVP 1 tidak mengirim `status` kelas; kelas ini ada di
              `enrolled_classes` ⇒ keanggotaan "Terdaftar". Tidak mengarang. */}
          <ClassStatus kelas={kelas} />
        </div>

        <div>
          <h3 className="font-title-lg text-title-md text-on-surface font-bold line-clamp-2">{course?.name || kelas.name || '—'}</h3>
          {kelas.name && kelas.name !== course?.name && (
            <p className="font-body-sm text-body-md text-on-surface-variant mt-1">Kelas: {kelas.name}</p>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-body-md text-on-surface-variant">
          <span className="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">person</span>
          <span>Dosen Pengampu: {lecturer?.formatted_name || '—'}</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-space-md gap-y-1 font-caption text-caption text-on-surface-variant">
          <span className="inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">calendar_month</span>
            Semester {semesterLabel(kelas.semester)}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">event</span>
            TA {kelas.academic_year || '—'}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">view_week</span>
            {formatNumber(kelas.total_meetings ?? 16)} Pertemuan
          </span>
        </div>
      </div>

      <div className="pt-space-sm mt-space-xs border-t border-outline-variant/30">
        <Button
          fullWidth
          variant="tonal"
          onClick={() => onOpen(`/ruang-kelas?course=${encodeURIComponent(classId)}`)}
          icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>}
        >
          Buka Ruang Kelas
        </Button>
      </div>
    </article>
  );
}

/**
 * Status kelas. HANYA memetakan nilai status yang benar-benar dikirim API
 * (`status`/`class_status`/`enrollment_status`, bila ada). Backend MVP 1
 * tidak mengirim field status kelas; kelas ini ada di `enrolled_classes`
 * (data API) sehingga keanggotaan "Terdaftar" benar; TIDAK mengarang status
 * seperti "Aktif"/"Ditutup". Bila status kelas tidak tersedia, tampilkan
 * keterangan sesuai.
 */
function ClassStatus({ kelas }: { kelas: EnrolledClass }) {
  const raw = kelas.status ?? kelas.class_status ?? kelas.enrollment_status ?? null;
  const apiLabel = classStatusLabel(raw);
  return (
    <span className="inline-flex flex-col items-end gap-0.5 shrink-0">
      <Badge variant={apiLabel ? classStatusVariant(apiLabel) : 'success'}>
        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">check_circle</span>
        {apiLabel ?? 'Terdaftar'}
      </Badge>
      <span className="font-caption text-caption text-on-surface-variant">
        {apiLabel ? 'Status kelas' : 'Status kelas tidak dari API'}
      </span>
    </span>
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
            Central Timeline
          </h2>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Pratinjau agenda (deadline tugas, kuis, pertemuan) akan aktif di MVP 4.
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
