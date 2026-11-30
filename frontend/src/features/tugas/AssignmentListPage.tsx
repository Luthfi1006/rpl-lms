/**
 * features/tugas/AssignmentListPage.tsx
 *
 * Daftar Tugas per kelas — Fase 1 MVP 3. Data dari
 * `GET /classes/:classId/assignments` (Bab 4): mahasiswa menerima tugas
 * terpublikasi + `my_submission`; dosen pengampu/Admin menerima seluruh tugas
 * + `_count.submissions` (termasuk draft).
 *
 * Fitur: filter status (mahasiswa), urutan deadline, skeleton, empty state,
 * dan error state. Status keterlambatan memakai waktu server dari header
 * `Date` respons API (G3-02), bukan jam perangkat.
 */
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Button, EmptyState, Skeleton } from '../../components/ui';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { useAssignments } from './hooks/useAssignments';
import { useAssignmentNotice } from './hooks/useAssignmentNotice';
import { NoticeStack } from '../kelas/hooks/useKelasToast';
import AssignmentCard from './components/AssignmentCard';
import {
  matchesStatusFilter,
  parseApiDate,
  sortByDueDate,
  STATUS_FILTER_OPTIONS,
  studentSubmissionStatus,
  type AssignmentStatusFilter,
} from './assignmentMeta';

export default function AssignmentListPage() {
  const { classId } = useParams<{ classId: string }>();
  const navigate = useLegacyNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const isStudent = role === 'mahasiswa';

  const [statusFilter, setStatusFilter] = useState<AssignmentStatusFilter>('all');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const query = useAssignments(classId);
  const notices = useAssignmentNotice();
  const items = query.data?.items ?? [];

  // Acuan waktu: server (header Date respons) bila tersedia, fallback perangkat.
  const now = useMemo(() => {
    const server = parseApiDate(query.data?.serverTime ?? null);
    return server ?? new Date();
  }, [query.data?.serverTime]);

  const visibleItems = useMemo(() => {
    const filtered = isStudent
      ? items.filter((item) =>
          matchesStatusFilter(studentSubmissionStatus(item, now), statusFilter)
        )
      : items;
    return sortByDueDate(filtered, sortDirection);
  }, [items, isStudent, now, statusFilter, sortDirection]);

  return (
    <AppShell onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <NoticeStack notices={notices.notices} onDismiss={notices.dismiss} />
        <nav aria-label="Navigasi kelas">
          <Link
            to={`/classes/${classId}`}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            Ruang Kelas
          </Link>
        </nav>

        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
              Daftar Tugas
            </h1>
            {!query.isLoading && !query.isError && (
              <p className="font-body-md text-body-md text-on-surface-variant">
                {visibleItems.length} tugas
                {isStudent ? ' pada kelas ini' : ' (termasuk draft)'}
              </p>
            )}
          </div>
        </header>

        {/* Filter status (mahasiswa) & urutan deadline */}
        {!query.isLoading && !query.isError && items.length > 0 && (
          <div className="flex flex-wrap items-center gap-space-md">
            {isStudent && (
              <div
                role="group"
                aria-label="Filter status pengumpulan"
                className="flex flex-wrap items-center gap-2"
              >
                {STATUS_FILTER_OPTIONS.map((option) => {
                  const active = statusFilter === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStatusFilter(option.value)}
                      className={
                        active
                          ? 'inline-flex items-center h-8 px-3 rounded-full bg-primary text-on-primary font-label-sm text-label-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
                          : 'inline-flex items-center h-8 px-3 rounded-full border border-outline text-on-surface-variant font-label-sm text-label-sm hover:bg-primary/8 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
                      }
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="inline-flex items-center gap-2 ml-auto">
              <label
                htmlFor="assignment-sort"
                className="font-label-sm text-label-sm text-on-surface-variant"
              >
                Urutkan
              </label>
              <select
                id="assignment-sort"
                value={sortDirection}
                onChange={(event) =>
                  setSortDirection(event.target.value === 'desc' ? 'desc' : 'asc')
                }
                className="h-8 rounded-lg border border-outline-variant bg-surface-container-low px-2 font-label-sm text-label-sm text-on-surface focus:outline-2 focus:outline-primary"
              >
                <option value="asc">Terdekat deadline</option>
                <option value="desc">Terjauh deadline</option>
              </select>
            </div>
          </div>
        )}

        {query.isLoading ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Memuat daftar tugas">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="rounded-2xl border border-outline-variant/40 bg-surface-container p-space-md space-y-3"
              >
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))}
          </div>
        ) : query.isError ? (
          <Alert variant="error" title="Daftar tugas tidak dapat dimuat">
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
        ) : visibleItems.length === 0 ? (
          <EmptyState
            icon="assignment"
            title={items.length === 0 ? 'Belum ada tugas' : 'Tidak ada tugas pada filter ini'}
            description={
              items.length === 0
                ? 'Tugas yang diterbitkan dosen akan tampil di sini beserta deadline dan status pengumpulan.'
                : 'Coba pilih filter status lain untuk melihat tugas yang tersedia.'
            }
            action={
              items.length > 0 ? (
                <Button variant="outlined" size="sm" onClick={() => setStatusFilter('all')}>
                  Tampilkan Semua
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul aria-label="Daftar tugas" className="flex flex-col gap-3">
            {visibleItems.map((assignment) => (
              <li key={assignment.id}>
                <AssignmentCard
                  assignment={assignment}
                  classId={classId ?? ''}
                  role={role}
                  now={now}
                  serverTime={query.data?.serverTime ?? null}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
