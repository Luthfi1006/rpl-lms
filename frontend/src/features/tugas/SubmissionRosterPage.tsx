/**
 * features/tugas/SubmissionRosterPage.tsx
 *
 * Pemeriksaan & Penilaian Tugas — Fase 4 MVP 3 (dosen pengampu/Admin).
 * Data dari `GET /assignments/:assignmentId/submissions` (Bab 4): ringkasan
 * jumlah mahasiswa/terkumpul/terlambat/dinilai + seluruh baris roster.
 *
 * Fitur (Bab 6 Fase 4):
 * - Tabel roster (NIM, nama, waktu kumpul, status, skor, aksi) + pencarian
 *   NIM/nama + filter status + pagination klien (backend mengirim seluruh
 *   baris sekaligus pada OpenAPI v1.4.1).
 * - Unduh berkas jawaban per baris via blob terautentikasi; indikator
 *   "berkas tidak tersedia" bila `download_url` kosong; 403 ditangani.
 * - `GradeSubmissionDialog`: skor 0–100 (2 desimal) + feedback ≤ 2000,
 *   validasi klien & pemetaan error server; simpan → baris + ringkasan
 *   diperbarui via invalidasi query (tanpa reload penuh).
 * - Navigasi antar submission (sebelumnya/berikutnya) di dalam dialog tanpa
 *   kehilangan filter yang aktif.
 */
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import {
  Alert,
  Button,
  EmptyState,
  Pagination,
  Skeleton,
  SkeletonTable,
} from '../../components/ui';
import { formatDateTimeWithZone, formatNumber } from '../../lib/format';
import { saveBlob } from '../../lib/saveBlob';
import { useLegacyNavigate } from '../../routes/legacy';
import { downloadSubmissionFile } from '../../services/endpoints/submissions';
import { useGradeSubmission, useSubmissionRoster } from './hooks/useGrading';
import { useAssignment } from './hooks/useAssignments';
import GradeSubmissionDialog from './components/GradeSubmissionDialog';
import SubmissionRosterTable from './components/SubmissionRosterTable';
import {
  describeGradeError,
  matchesRosterFilter,
  matchesRosterSearch,
  parseApiDate,
  ROSTER_STATUS_FILTER_OPTIONS,
  type RosterStatusFilter,
} from './assignmentMeta';
import type { SubmissionRosterEntry } from '../../types/tugas';

/** Jumlah baris per halaman pagination klien roster. */
const ROSTER_PAGE_SIZE = 10;

export default function SubmissionRosterPage() {
  const { classId, assignmentId } = useParams<{
    classId: string;
    assignmentId: string;
  }>();
  const navigate = useLegacyNavigate();

  const assignmentQuery = useAssignment(assignmentId);
  const rosterQuery = useSubmissionRoster(assignmentId);
  const gradeMutation = useGradeSubmission(assignmentId, classId);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<RosterStatusFilter>('all');
  const [page, setPage] = useState(1);
  const [gradingStudentId, setGradingStudentId] = useState<string | null>(null);
  const [downloadingSubmissionId, setDownloadingSubmissionId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const assignment = assignmentQuery.data?.assignment;
  const roster = rosterQuery.data;

  const filtered = useMemo(() => {
    const rows = roster?.roster ?? [];
    return rows.filter(
      (entry) =>
        matchesRosterFilter(entry.status, statusFilter) &&
        matchesRosterSearch(entry, search)
    );
  }, [roster, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ROSTER_PAGE_SIZE));
  // Reset ke halaman valid bila filter menyusut (tanpa efek samping render).
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(
    () => filtered.slice((safePage - 1) * ROSTER_PAGE_SIZE, safePage * ROSTER_PAGE_SIZE),
    [filtered, safePage]
  );

  const gradingEntry = useMemo(
    () => filtered.find((entry) => entry.student_id === gradingStudentId) ?? null,
    [filtered, gradingStudentId]
  );
  const gradingIndex = gradingEntry
    ? filtered.findIndex((entry) => entry.student_id === gradingEntry.student_id)
    : -1;

  const handleDownload = async (entry: SubmissionRosterEntry) => {
    if (!entry.submission_id) return;
    setDownloadError(null);
    setDownloadingSubmissionId(entry.submission_id);
    try {
      const { blob, filename } = await downloadSubmissionFile(entry.submission_id);
      saveBlob(blob, filename);
    } catch (error) {
      setDownloadError(
        error instanceof Error ? error.message : 'Berkas jawaban gagal diunduh.'
      );
    } finally {
      setDownloadingSubmissionId(null);
    }
  };

  const handleGradeSubmit = (payload: { score: number; feedback: string | null }) => {
    if (!gradingEntry?.submission_id) return;
    gradeMutation.mutate(
      { submissionId: gradingEntry.submission_id, ...payload },
      { onSuccess: () => setGradingStudentId(null) }
    );
  };

  const moveToNeighbor = (direction: -1 | 1) => {
    const next = filtered[gradingIndex + direction];
    if (next) setGradingStudentId(next.student_id);
  };

  const isLoading = assignmentQuery.isLoading || rosterQuery.isLoading;
  const loadError = rosterQuery.isError
    ? rosterQuery.error
    : assignmentQuery.isError
      ? assignmentQuery.error
      : null;

  return (
    <AppShell onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <nav aria-label="Navigasi tugas">
          <Link
            to={`/classes/${classId}/assignments/${assignmentId}`}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            Detail Tugas
          </Link>
        </nav>

        <header className="flex flex-col gap-1">
          <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
            Pemeriksaan Tugas
          </h1>
          {assignment && (
            <p className="font-body-md text-body-md text-on-surface-variant">
              {assignment.title}
              {assignment.roster_summary
                ? ` • Bobot ${formatNumber(assignment.weight_percentage)}%`
                : ''}
              {parseApiDate(assignment.due_date)
                ? ` • Deadline ${formatDateTimeWithZone(parseApiDate(assignment.due_date) as Date)}`
                : ''}
            </p>
          )}
        </header>

        {isLoading ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Memuat roster submission">
            <Skeleton className="h-20 w-full" />
            <SkeletonTable rows={5} columns={6} />
          </div>
        ) : loadError ? (
          <Alert variant="error" title="Roster tidak dapat dimuat">
            <p>
              {loadError instanceof Error
                ? loadError.message
                : 'Terjadi kesalahan tak terduga.'}
            </p>
            <div className="mt-space-sm">
              <Button
                variant="outlined"
                size="sm"
                loading={rosterQuery.isFetching}
                onClick={() => void rosterQuery.refetch()}
              >
                Coba Lagi
              </Button>
            </div>
          </Alert>
        ) : !roster || roster.roster.length === 0 ? (
          <EmptyState
            icon="grading"
            title="Belum ada mahasiswa terdaftar"
            description="Roster penilaian akan tampil setelah kelas memiliki mahasiswa terdaftar."
          />
        ) : (
          <>
            {/* ----------------------------------------- ringkasan penilaian */}
            <section
              aria-label="Ringkasan penilaian"
              className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
            >
              <dl className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: 'Mahasiswa', value: roster.total_students },
                  { label: 'Terkumpul', value: roster.submitted },
                  { label: 'Terlambat', value: roster.late },
                  { label: 'Dinilai', value: roster.graded },
                  { label: 'Belum Kumpul', value: roster.not_submitted },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl bg-surface-container-low px-3 py-2 text-center"
                  >
                    <dt className="font-label-sm text-label-sm text-on-surface-variant">
                      {item.label}
                    </dt>
                    <dd className="font-headline-md text-headline-md text-on-surface font-bold">
                      {formatNumber(item.value)}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 font-body-sm text-body-sm text-on-surface-variant">
                Terdinilai {formatNumber(roster.graded)} dari{' '}
                {formatNumber(roster.total_students)} mahasiswa.
              </p>
            </section>

            {/* ----------------------------------------- pencarian & filter */}
            <div className="flex flex-col sm:flex-row sm:items-end gap-space-md">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="roster-search"
                  className="font-label-md text-label-md text-on-surface-variant"
                >
                  Cari mahasiswa
                </label>
                <input
                  id="roster-search"
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder="NIM atau nama…"
                  className="mt-1.5 w-full h-11 rounded-xl bg-surface-container-low border border-outline-variant hover:border-on-surface-variant px-3.5 font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/60 transition-colors focus:outline-2 focus:outline-offset-0 focus:outline-primary"
                />
              </div>
              <div className="sm:w-64">
                <label
                  htmlFor="roster-status-filter"
                  className="font-label-md text-label-md text-on-surface-variant"
                >
                  Filter status
                </label>
                <select
                  id="roster-status-filter"
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value as RosterStatusFilter);
                    setPage(1);
                  }}
                  className="mt-1.5 w-full h-11 rounded-xl bg-surface-container-low border border-outline-variant hover:border-on-surface-variant px-3.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-offset-0 focus:outline-primary"
                >
                  {ROSTER_STATUS_FILTER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {downloadError && (
              <Alert variant="error" title="Unduhan gagal">
                <p>{downloadError}</p>
              </Alert>
            )}

            {/* ----------------------------------------- tabel roster */}
            {filtered.length === 0 ? (
              <EmptyState
                icon="search_off"
                title="Tidak ada yang cocok"
                description="Coba ubah kata kunci pencarian atau filter status."
                action={
                  <Button
                    variant="outlined"
                    size="sm"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('all');
                      setPage(1);
                    }}
                  >
                    Reset Filter
                  </Button>
                }
              />
            ) : (
              <>
                <SubmissionRosterTable
                  entries={paged}
                  gradingStudentId={gradingStudentId}
                  downloadingSubmissionId={downloadingSubmissionId}
                  onGrade={(entry) => setGradingStudentId(entry.student_id)}
                  onDownload={(entry) => void handleDownload(entry)}
                />
                <Pagination
                  page={safePage}
                  totalPages={totalPages}
                  total={filtered.length}
                  onChange={setPage}
                />
              </>
            )}
          </>
        )}

        <GradeSubmissionDialog
          open={gradingEntry !== null}
          entry={gradingEntry}
          submitting={gradeMutation.isPending}
          error={
            gradeMutation.isError
              ? describeGradeError(gradeMutation.error)
              : null
          }
          onSubmit={handleGradeSubmit}
          onClose={() => setGradingStudentId(null)}
          onPrev={() => moveToNeighbor(-1)}
          onNext={() => moveToNeighbor(1)}
          canPrev={gradingIndex > 0}
          canNext={gradingIndex >= 0 && gradingIndex < filtered.length - 1}
          positionLabel={
            gradingIndex >= 0 ? `${gradingIndex + 1} dari ${filtered.length}` : undefined
          }
        />
      </div>
    </AppShell>
  );
}
