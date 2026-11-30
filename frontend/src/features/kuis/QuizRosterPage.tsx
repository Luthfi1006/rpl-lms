/**
 * features/kuis/QuizRosterPage.tsx
 *
 * Roster & Penilaian Esai — Fase 6 MVP 4 (Bab 3.4) — rute
 * `/classes/:classId/quizzes/:quizId/attempts` (dosen pengampu/Admin).
 *
 * - Roster dari `GET /quizzes/:id/attempts`: seluruh mahasiswa ter-enroll
 *   (termasuk `NOT_STARTED`), status, skor, waktu mulai/submit.
 * - Ringkasan progres (ter-enroll, sudah mulai, menunggu penilaian, dinilai,
 *   belum mengerjakan) + pencarian NIM/nama + filter status + pagination
 *   klien (backend mengirim seluruh baris sekaligus).
 * - Ekspor CSV via `GET /quizzes/:id/attempts/export` (blob terautentikasi,
 *   `saveBlob`), status mengunduh + error 403/404 ditampilkan.
 * - Aksi Nilai membuka `EssayGradingPanel` (detail percobaan versi dosen);
 *   simpan → roster/skor diperbarui via invalidasi query tanpa reload.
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
import { formatNumber } from '../../lib/format';
import { useLegacyNavigate } from '../../routes/legacy';
import { triggerBrowserDownload } from '../../services/download';
import { fetchQuizRosterCsv } from '../../services/endpoints/quizzes';
import type { QuizGradePayload, QuizRosterEntry } from '../../types/quiz';
import AttemptRosterTable from './components/AttemptRosterTable';
import EssayGradingPanel from './components/EssayGradingPanel';
import {
  useGradeQuizAttempt,
  useQuizGraderAttempt,
  useQuizRoster,
} from './hooks/useQuizGrading';
import {
  QUIZ_ROSTER_STATUS_FILTER_OPTIONS,
  describeQuizGradeError,
  matchesQuizRosterFilter,
  matchesQuizRosterSearch,
  summarizeQuizRoster,
  type QuizRosterStatusFilter,
} from './lib/quizGrading';

/** Jumlah baris roster per halaman pagination klien. */
const ROSTER_PAGE_SIZE = 10;

export default function QuizRosterPage() {
  const { classId, quizId } = useParams<{ classId: string; quizId: string }>();
  const navigate = useLegacyNavigate();

  const rosterQuery = useQuizRoster(quizId);
  const gradeMutation = useGradeQuizAttempt(quizId);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<QuizRosterStatusFilter>('all');
  const [page, setPage] = useState(1);
  const [gradingStudentId, setGradingStudentId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const roster = rosterQuery.data;
  const quiz = roster?.quiz;

  const filtered = useMemo(() => {
    const rows = roster?.roster ?? [];
    return rows.filter(
      (entry) =>
        matchesQuizRosterFilter(entry.status, statusFilter) &&
        matchesQuizRosterSearch(entry, search)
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
    () => (roster?.roster ?? []).find((entry) => entry.student_id === gradingStudentId) ?? null,
    [roster, gradingStudentId]
  );

  const graderQuery = useQuizGraderAttempt(gradingEntry?.attempt_id);

  const summary = useMemo(
    () =>
      summarizeQuizRoster(roster?.roster ?? [], {
        total_enrolled: roster?.total_enrolled ?? 0,
        total_started: roster?.total_started ?? 0,
      }),
    [roster]
  );

  const handleExport = async () => {
    if (!quizId) return;
    setExportError(null);
    setExporting(true);
    try {
      const { blob, filename } = await fetchQuizRosterCsv(quizId);
      triggerBrowserDownload(blob, filename);
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : 'Roster gagal diunduh.'
      );
    } finally {
      setExporting(false);
    }
  };

  const openGrading = (entry: QuizRosterEntry) => {
    setSaveNotice(null);
    gradeMutation.reset();
    setGradingStudentId(entry.student_id);
  };

  const handleGradeSubmit = (payload: QuizGradePayload) => {
    if (!gradingEntry?.attempt_id) return;
    gradeMutation.mutate(
      { attemptId: gradingEntry.attempt_id, ...payload },
      {
        onSuccess: (result) => {
          setGradingStudentId(null);
          setSaveNotice(
            result.fully_graded
              ? 'Penilaian tersimpan. Seluruh esai dinilai dan skor akhir diperbarui.'
              : 'Penilaian parsial tersimpan. Masih ada esai yang belum dinilai.'
          );
        },
      }
    );
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPage(1);
  };

  return (
    <AppShell onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <nav aria-label="Navigasi kuis">
          <Link
            to={`/classes/${classId}/quizzes/${quizId}`}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            Detail Kuis
          </Link>
        </nav>

        <header className="flex flex-col gap-1">
          <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
            Roster &amp; Penilaian
          </h1>
          {quiz && (
            <p className="font-body-md text-body-md text-on-surface-variant">
              {quiz.title} • {formatNumber(quiz.question_count)} soal • Total{' '}
              {formatNumber(quiz.total_points, { maximumFractionDigits: 2 })} poin
              {!quiz.is_published ? ' • Draf' : ''}
            </p>
          )}
        </header>

        {rosterQuery.isLoading ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Memuat roster kuis">
            <Skeleton className="h-20 w-full" />
            <SkeletonTable rows={5} columns={6} />
          </div>
        ) : rosterQuery.isError || !roster ? (
          <Alert variant="error" title="Roster tidak dapat dimuat">
            <p>
              {rosterQuery.error instanceof Error
                ? rosterQuery.error.message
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
        ) : roster.roster.length === 0 ? (
          <EmptyState
            icon="groups"
            title="Belum ada mahasiswa terdaftar"
            description="Roster penilaian akan tampil setelah kelas memiliki mahasiswa terdaftar."
          />
        ) : (
          <>
            {/* ----------------------------------------- ringkasan roster */}
            <section
              aria-label="Ringkasan roster"
              className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg"
            >
              <dl className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: 'Mahasiswa', value: summary.enrolled },
                  { label: 'Sudah mulai', value: summary.started },
                  { label: 'Menunggu penilaian', value: summary.waitingGrading },
                  { label: 'Dinilai', value: summary.graded },
                  { label: 'Belum mengerjakan', value: summary.notStarted },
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
                {formatNumber(summary.graded)} dari {formatNumber(summary.enrolled)} mahasiswa
                telah dinilai.
              </p>
            </section>

            {saveNotice && (
              <Alert variant="success" title="Penilaian tersimpan">
                <p>{saveNotice}</p>
              </Alert>
            )}

            {/* ----------------------------------------- pencarian & filter */}
            <div className="flex flex-col sm:flex-row sm:items-end gap-space-md">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="quiz-roster-search"
                  className="font-label-md text-label-md text-on-surface-variant"
                >
                  Cari mahasiswa
                </label>
                <input
                  id="quiz-roster-search"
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
                  htmlFor="quiz-roster-status-filter"
                  className="font-label-md text-label-md text-on-surface-variant"
                >
                  Filter status
                </label>
                <select
                  id="quiz-roster-status-filter"
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value as QuizRosterStatusFilter);
                    setPage(1);
                  }}
                  className="mt-1.5 w-full h-11 rounded-xl bg-surface-container-low border border-outline-variant hover:border-on-surface-variant px-3.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-offset-0 focus:outline-primary"
                >
                  {QUIZ_ROSTER_STATUS_FILTER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                variant="outlined"
                onClick={() => void handleExport()}
                loading={exporting}
                icon={
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    download
                  </span>
                }
                className="sm:mb-0.5"
              >
                Ekspor CSV
              </Button>
            </div>

            {exportError && (
              <Alert variant="error" title="Ekspor gagal">
                <p>{exportError}</p>
              </Alert>
            )}

            {/* ----------------------------------------- tabel roster */}
            {filtered.length === 0 ? (
              <EmptyState
                icon="search_off"
                title="Tidak ada yang cocok"
                description="Coba ubah kata kunci pencarian atau filter status."
                action={
                  <Button variant="outlined" size="sm" onClick={resetFilters}>
                    Reset Filter
                  </Button>
                }
              />
            ) : (
              <>
                <AttemptRosterTable
                  entries={paged}
                  gradingAttemptId={gradingEntry?.attempt_id ?? null}
                  onGrade={openGrading}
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

        <EssayGradingPanel
          open={gradingEntry !== null}
          entry={gradingEntry}
          detail={graderQuery.data}
          loading={graderQuery.isLoading}
          loadError={
            graderQuery.isError
              ? graderQuery.error instanceof Error
                ? graderQuery.error.message
                : 'Jawaban esai gagal dimuat.'
              : null
          }
          onRetry={() => void graderQuery.refetch()}
          submitting={gradeMutation.isPending}
          error={gradeMutation.isError ? describeQuizGradeError(gradeMutation.error) : null}
          onSubmit={handleGradeSubmit}
          onClose={() => setGradingStudentId(null)}
        />
      </div>
    </AppShell>
  );
}
