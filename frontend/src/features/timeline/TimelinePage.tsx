/**
 * features/timeline/TimelinePage.tsx
 *
 * Central Timeline Terintegrasi — Fase 1 MVP 4 (Bab 3.2). Seluruh item
 * berasal dari `GET /timeline` (tanpa data statis); filter preset rentang,
 * jenis multi-select, dan kelas; pengelompokan per tanggal; badge status
 * dari server; deep-link `link` backend dengan fallback halaman kelas.
 *
 * Filter disinkronkan ke query string (`?range=&types=&class=`) agar
 * tampilan terfilter dapat dibagikan. Waktu memakai `serverNow()`.
 */
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Button, EmptyState, Skeleton } from '../../components/ui';
import { formatTime } from '../../lib/format';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { useClasses } from '../kelas/hooks/useClasses';
import TimelineFilterBar from './components/TimelineFilterBar';
import TimelineGroup from './components/TimelineGroup';
import { useTimeline } from './hooks/useTimeline';
import {
  TIMELINE_DEFAULT_LIMIT,
  TIMELINE_DEFAULT_PRESET,
  TIMELINE_TYPE_OPTIONS,
  groupTimelineItems,
  isTimelinePreset,
  presetRange,
  type TimelinePreset,
} from './timelineMeta';
import type { TimelineQueryParams, TimelineType } from '../../types/timeline';

export default function TimelinePage() {
  const navigate = useLegacyNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());

  // Filter tersimpan pada query string agar dapat dibagikan (deep-link).
  const [searchParams, setSearchParams] = useSearchParams();
  const presetParam = searchParams.get('range');
  const preset: TimelinePreset = isTimelinePreset(presetParam) ? presetParam : TIMELINE_DEFAULT_PRESET;
  const typesParam = searchParams.get('types') ?? '';
  const selectedTypes = useMemo(
    () =>
      TIMELINE_TYPE_OPTIONS.map((option) => option.value).filter((type) =>
        typesParam.split(',').includes(type)
      ),
    [typesParam]
  );
  const classId = searchParams.get('class') ?? '';

  const setFilter = (patch: { range?: TimelinePreset; types?: TimelineType[]; class?: string }) => {
    const next = new URLSearchParams(searchParams);
    if (patch.range !== undefined) {
      if (patch.range === TIMELINE_DEFAULT_PRESET) next.delete('range');
      else next.set('range', patch.range);
    }
    if (patch.types !== undefined) {
      if (patch.types.length === 0) next.delete('types');
      else next.set('types', patch.types.join(','));
    }
    if (patch.class !== undefined) {
      if (patch.class) next.set('class', patch.class);
      else next.delete('class');
    }
    setSearchParams(next, { replace: true });
  };

  // Rentang dihitung sekali per perubahan preset (waktu server terkoreksi).
  const range = useMemo(() => presetRange(preset), [preset]);

  const params = useMemo<TimelineQueryParams>(
    () => ({
      from: range.from,
      to: range.to,
      class_id: classId || undefined,
      types: selectedTypes.length > 0 ? selectedTypes : undefined,
      limit: TIMELINE_DEFAULT_LIMIT,
    }),
    [range, classId, selectedTypes]
  );

  const query = useTimeline(params);
  const items = query.data?.items ?? [];

  // Dropdown kelas dari GET /classes (mahasiswa & dosen; admin 403 di timeline).
  const classesQuery = useClasses({ page: 1, limit: 100 });
  const classOptions = useMemo(
    () =>
      (classesQuery.data?.items ?? []).map((item) => ({
        id: item.id,
        label: `${item.course.code} • ${item.name}`,
      })),
    [classesQuery.data]
  );

  const groups = useMemo(() => groupTimelineItems(items), [items]);

  const hasActiveFilters = preset !== TIMELINE_DEFAULT_PRESET || selectedTypes.length > 0 || classId !== '';

  const serverTimeLabel = useMemo(() => {
    const iso = query.data?.window.server_time;
    if (!iso) return null;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return null;
    return formatTime(date);
  }, [query.data?.window.server_time]);

  return (
    <AppShell onNavChange={navigate} activeNavPath="/timeline">
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <nav aria-label="Navigasi utama">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            Beranda
          </Link>
        </nav>

        <header className="flex flex-col gap-1">
          <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
            Central Timeline &amp; Agenda Akademik
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Kronologi tugas, kuis, pertemuan, dan ujian pada kelas Anda —
            {serverTimeLabel
              ? ` waktu server ${serverTimeLabel}.`
              : ' diurutkan berdasarkan waktu server.'}
          </p>
        </header>

        <TimelineFilterBar
          preset={preset}
          onPresetChange={(value) => setFilter({ range: value })}
          selectedTypes={selectedTypes}
          onToggleType={(type) =>
            setFilter({
              types: selectedTypes.includes(type)
                ? selectedTypes.filter((item) => item !== type)
                : [...selectedTypes, type],
            })
          }
          classes={classOptions}
          classId={classId}
          onClassChange={(value) => setFilter({ class: value })}
          resultCount={items.length}
          isLoading={query.isLoading}
        />

        {query.isLoading ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Memuat timeline">
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="rounded-2xl border border-outline-variant/40 bg-surface-container p-space-md space-y-3"
              >
                <Skeleton className="h-3 w-40" />
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </div>
        ) : query.isError ? (
          <Alert
            variant="error"
            title={
              role === 'admin'
                ? 'Central Timeline tidak tersedia untuk Admin'
                : 'Timeline tidak dapat dimuat'
            }
          >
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
            icon="event_busy"
            title="Tidak ada agenda pada rentang ini"
            description={
              hasActiveFilters
                ? 'Coba perluas rentang waktu, hapus filter jenis/kelas, atau pilih preset "Semua".'
                : 'Tugas, kuis, pertemuan, dan ujian yang akan datang akan tampil di sini.'
            }
            action={
              hasActiveFilters ? (
                <Button
                  variant="outlined"
                  size="sm"
                  onClick={() => setFilter({ range: TIMELINE_DEFAULT_PRESET, types: [], class: '' })}
                >
                  Reset Filter
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="flex flex-col gap-space-lg">
            {groups.map((group) => (
              <TimelineGroup key={group.key} group={group} />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
