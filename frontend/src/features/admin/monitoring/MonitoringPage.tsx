/**
 * features/admin/monitoring/MonitoringPage.tsx
 *
 * Monitoring Aktivitas Pembelajaran Lintas Kelas (MVP 5 Fase 5; rute
 * `/admin/monitoring`, Admin only — FR-051).
 *
 * - `GET /api/admin/monitoring` (OpenAPI v1.5.0): ringkasan metrik lintas
 *   kelas, tabel kelas terpaginasi, dan feed aktivitas terbaru (audit log).
 * - Filter akademik: tahun akademik (format `YYYY/YYYY`) & semester; invalid
 *   ditolak backend dengan 400 sehingga klien memvalidasi lebih dulu.
 * - Metrik rasio `null` berarti belum ada aktivitas penyebut — ditampilkan
 *   `—` (BUKAN 0); frontend tidak menghitung metrik sendiri.
 * - Tautan cepat: Jejak Audit (`/admin/audit-logs`) dan detail kelas
 *   (`/classes/:classId`) dari setiap baris tabel.
 */

import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Pagination,
  Select,
  Skeleton,
  SkeletonTable,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/errors';
import { useCompactView } from '../../../hooks/useMediaQuery';
import {
  formatAuditActionLabel,
  formatAuditEntityLabel,
  auditActionTone,
} from '../../../lib/audit';
import { formatDateTimeWithZone } from '../../../lib/format';
import { useAdminMonitoring } from './hooks/useMonitoring';
import {
  formatRate,
  normalizeAcademicYearInput,
  validateMonitoringFilters,
  type MonitoringFilterError,
} from './monitoringMeta';
import type {
  AdminMonitoringActivity,
  AdminMonitoringClass,
  AdminMonitoringFilters,
  AdminMonitoringSummary,
} from '../../../types/monitoring';

interface MonitoringPageProps {
  onNavigate?: (path: string) => void;
}

const SEMESTER_OPTIONS = [
  { value: '', label: 'Semua semester' },
  { value: 'ganjil', label: 'Ganjil' },
  { value: 'genap', label: 'Genap' },
];

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  dosen: 'Dosen',
  mahasiswa: 'Mahasiswa',
};

export default function MonitoringPage(_props: MonitoringPageProps) {
  // Nilai form filter; `applied` menjadi sumber query agar perubahan belum
  // diterapkan tidak langsung memicu request.
  const [yearInput, setYearInput] = useState('');
  const [semesterInput, setSemesterInput] = useState('');
  const [applied, setApplied] = useState<AdminMonitoringFilters>({});
  const [filterErrors, setFilterErrors] = useState<MonitoringFilterError>({});
  const [page, setPage] = useState(1);

  const query = useAdminMonitoring(applied, page);
  const data = query.data?.data ?? null;
  const meta = query.data?.meta ?? null;

  function handleApplyFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const academic_year = normalizeAcademicYearInput(yearInput);
    const errors = validateMonitoringFilters({ academic_year });
    if (Object.keys(errors).length > 0) {
      setFilterErrors(errors);
      return;
    }
    setFilterErrors({});
    setPage(1);
    setApplied({
      academic_year,
      semester: semesterInput === '' ? undefined : (semesterInput as 'ganjil' | 'genap'),
    });
  }

  function handleResetFilter() {
    setYearInput('');
    setSemesterInput('');
    setFilterErrors({});
    setPage(1);
    setApplied({});
  }

  return (
    <div className="flex flex-col w-full pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
        <div>
          <h1 className="font-headline-md text-headline-md text-on-surface font-bold">
            Monitoring Aktivitas
          </h1>
          <p className="text-sm text-on-surface-variant">
            Pantau aktivitas pembelajaran lintas kelas:{' '}
            {meta ? (
              <>
                ambang kehadiran aktif {formatRate(meta.threshold_percentage)} · data per{' '}
                {formatDateTimeWithZone(meta.server_time)}
              </>
            ) : (
              'ringkasan, tabel kelas, dan aktivitas terbaru.'
            )}
          </p>
        </div>
        <Link
          to="/admin/audit-logs"
          className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-4 py-2 text-sm font-medium text-on-surface hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            security
          </span>
          Buka Jejak Audit
        </Link>
      </div>

      {/* Filter akademik */}
      <form
        onSubmit={handleApplyFilter}
        className="flex flex-col sm:flex-row sm:items-end gap-3 mb-4 rounded-2xl border border-outline-variant/30 bg-surface-container-low p-4"
        aria-label="Filter monitoring"
      >
        <div className="sm:w-56">
          <Input
            label="Tahun Akademik"
            placeholder="2026/2027"
            value={yearInput}
            onChange={(e) => setYearInput(e.target.value)}
            error={filterErrors.academic_year}
          />
        </div>
        <div className="sm:w-48">
          <Select
            label="Semester"
            options={SEMESTER_OPTIONS}
            value={semesterInput}
            onChange={(e) => setSemesterInput(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit">Terapkan</Button>
          <Button type="button" variant="text" onClick={handleResetFilter}>
            Reset
          </Button>
        </div>
      </form>

      {query.isLoading ? (
        <div className="flex flex-col gap-4" aria-busy="true" aria-label="Memuat monitoring">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {Array.from({ length: 11 }).map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-xl" />
            ))}
          </div>
          <SkeletonTable rows={4} columns={6} />
        </div>
      ) : query.isError ? (
        <div
          className="rounded-2xl border border-danger-border bg-danger-soft p-6 text-center"
          role="alert"
        >
          <p className="font-semibold text-danger-ink">Gagal memuat monitoring</p>
          <p className="mt-1 text-sm text-danger-ink">{getErrorMessage(query.error)}</p>
          <Button className="mt-3" onClick={() => void query.refetch()}>
            Coba Lagi
          </Button>
        </div>
      ) : !data ? null : (
        <>
          <MonitoringSummary summary={data.summary} />
          <ClassesSection classes={data.classes} meta={meta} onPageChange={setPage} />
          <RecentActivitySection activities={data.recent_activity} />
        </>
      )}
    </div>
  );
}

/** Kartu KPI ringkasan; rasio `null` → `—` (bukan 0 palsu). */
function MonitoringSummary({ summary }: { summary: AdminMonitoringSummary }) {
  return (
    <section aria-labelledby="monitoring-summary-heading" className="mb-6">
      <h2 id="monitoring-summary-heading" className="sr-only">
        Ringkasan Lintas Kelas
      </h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="Kelas Aktif" value={formatCount(summary.total_classes)} />
        <Kpi label="Mahasiswa" value={formatCount(summary.total_students)} />
        <Kpi label="Dosen" value={formatCount(summary.total_lecturers)} />
        <Kpi
          label="Mahasiswa Berisiko"
          value={formatCount(summary.at_risk_students)}
          tone={summary.at_risk_students > 0 ? 'warning' : undefined}
        />
        <Kpi label="Tugas Terbit" value={formatCount(summary.active_assignments)} />
        <Kpi label="Kuis Terbit" value={formatCount(summary.published_quizzes)} />
        <Kpi label="Ujian Terbit (UTS/UAS)" value={formatCount(summary.published_exams)} />
        <Kpi
          label="Rata-rata Kehadiran"
          value={formatRate(summary.average_attendance_percentage)}
        />
        <Kpi label="Rasio Submission Tugas" value={formatRate(summary.submission_rate)} />
        <Kpi label="Rasio Penyelesaian Kuis" value={formatRate(summary.quiz_completion_rate)} />
        <Kpi label="Rasio Penyelesaian Ujian" value={formatRate(summary.exam_completion_rate)} />
      </div>
    </section>
  );
}

/** Tabel kelas terpaginasi; nama kelas menaut ke detail kelas. Layar < 768px dirender sebagai kartu (Fase 6). */
function ClassesSection({
  classes,
  meta,
  onPageChange,
}: {
  classes: AdminMonitoringClass[];
  meta: { page: number; total_pages: number; total: number } | null;
  onPageChange: (page: number) => void;
}) {
  const isCompact = useCompactView();

  return (
    <section aria-labelledby="monitoring-classes-heading" className="mb-6">
      <h2
        id="monitoring-classes-heading"
        className="font-title-md text-title-md text-on-surface font-semibold mb-2"
      >
        Kelas
      </h2>
      {classes.length === 0 ? (
        <EmptyState
          icon="school"
          title="Belum ada kelas"
          description="Belum ada kelas yang cocok dengan filter akademik yang dipilih."
        />
      ) : (
        <>
          {isCompact ? (
            <ul aria-label="Daftar kelas" className="flex flex-col gap-3">
              {classes.map((row) => (
                <li
                  key={row.class_id}
                  className="rounded-xl border border-outline-variant/40 bg-surface-container p-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Link
                      to={`/classes/${row.class_id}`}
                      className="font-label-lg text-label-lg font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      {row.course} — {row.course_name}
                    </Link>
                    <span className="font-body-sm text-body-sm text-on-surface-variant">
                      {row.class_name}
                    </span>
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                    {row.academic_year} · {row.semester === 'ganjil' ? 'Ganjil' : 'Genap'} ·{' '}
                    {row.lecturer ?? '—'}
                  </p>
                  <dl className="mt-2 grid grid-cols-3 gap-2 font-body-sm text-body-sm">
                    <div>
                      <dt className="text-on-surface-variant">Terdaftar</dt>
                      <dd className="text-on-surface">{formatCount(row.enrolled)}</dd>
                    </div>
                    <div>
                      <dt className="text-on-surface-variant">Kehadiran</dt>
                      <dd className="text-on-surface">{formatRate(row.average_attendance)}</dd>
                    </div>
                    <div>
                      <dt className="text-on-surface-variant">Berisiko</dt>
                      <dd className="text-on-surface">
                        {row.at_risk > 0 ? (
                          <Badge variant="warning">{formatCount(row.at_risk)}</Badge>
                        ) : (
                          '0'
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-on-surface-variant">Submission</dt>
                      <dd className="text-on-surface">{formatRate(row.submission_rate)}</dd>
                    </div>
                    <div>
                      <dt className="text-on-surface-variant">Kuis</dt>
                      <dd className="text-on-surface">{formatRate(row.quiz_completion_rate)}</dd>
                    </div>
                    <div>
                      <dt className="text-on-surface-variant">Ujian</dt>
                      <dd className="text-on-surface">{formatRate(row.exam_completion_rate)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-outline-variant/30">
              <Table>
                <THead>
                  <TR>
                    <TH scope="col">Mata Kuliah</TH>
                    <TH scope="col">Kelas</TH>
                    <TH scope="col">Periode</TH>
                    <TH scope="col">Dosen</TH>
                    <TH scope="col" className="text-right">Terdaftar</TH>
                    <TH scope="col" className="text-right">Submission</TH>
                    <TH scope="col" className="text-right">Kuis</TH>
                    <TH scope="col" className="text-right">Ujian</TH>
                    <TH scope="col" className="text-right">Kehadiran</TH>
                    <TH scope="col" className="text-right">Berisiko</TH>
                  </TR>
                </THead>
                <TBody>
                  {classes.map((row) => (
                    <TR key={row.class_id}>
                      <TD>
                        <Link
                          to={`/classes/${row.class_id}`}
                          className="font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          {row.course} — {row.course_name}
                        </Link>
                      </TD>
                      <TD>{row.class_name}</TD>
                      <TD>
                        {row.academic_year} · {row.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
                      </TD>
                      <TD>{row.lecturer ?? '—'}</TD>
                      <TD className="text-right">{formatCount(row.enrolled)}</TD>
                      <TD className="text-right">{formatRate(row.submission_rate)}</TD>
                      <TD className="text-right">{formatRate(row.quiz_completion_rate)}</TD>
                      <TD className="text-right">{formatRate(row.exam_completion_rate)}</TD>
                      <TD className="text-right">{formatRate(row.average_attendance)}</TD>
                      <TD className="text-right">
                        {row.at_risk > 0 ? (
                          <Badge variant="warning">{formatCount(row.at_risk)}</Badge>
                        ) : (
                          <span className="text-on-surface-variant">0</span>
                        )}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
          )}
          {meta && (
            <Pagination
              page={meta.page}
              totalPages={meta.total_pages}
              total={meta.total}
              onChange={onPageChange}
            />
          )}
        </>
      )}
    </section>
  );
}

/** Feed aktivitas terbaru dari audit log + tautan cepat ke Jejak Audit. */
function RecentActivitySection({ activities }: { activities: AdminMonitoringActivity[] }) {
  return (
    <section aria-labelledby="monitoring-activity-heading">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h2
          id="monitoring-activity-heading"
          className="font-title-md text-title-md text-on-surface font-semibold"
        >
          Aktivitas Terbaru
        </h2>
        <Link
          to="/admin/audit-logs"
          className="text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          Lihat semua di Jejak Audit
        </Link>
      </div>
      {activities.length === 0 ? (
        <p className="rounded-xl border border-outline-variant/30 bg-surface p-3 text-sm text-on-surface-variant">
          Belum ada aktivitas tercatat.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-outline-variant/30 rounded-2xl border border-outline-variant/30 bg-surface">
          {activities.map((activity) => (
            <li key={activity.id} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 p-3">
              <Badge variant={auditActionTone(activity.action)}>
                {formatAuditActionLabel(activity.action)}
              </Badge>
              <span className="text-sm text-on-surface">
                {formatAuditEntityLabel(activity.entity)}
              </span>
              <span className="text-sm text-on-surface-variant">
                {activity.user
                  ? `${activity.user.full_name ?? activity.user.username} (${ROLE_LABELS[activity.user.role] ?? activity.user.role})`
                  : 'Sistem'}
              </span>
              <span className="text-xs text-on-surface-variant sm:ml-auto">
                {formatDateTimeWithZone(activity.created_at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: 'warning' }) {
  const cls = tone === 'warning' ? 'text-warning-ink' : 'text-on-surface';
  return (
    <div className="rounded-xl border border-outline-variant/30 bg-surface p-3">
      <p className={`font-mono text-lg font-bold ${cls}`}>{value}</p>
      <p className="text-xs text-on-surface-variant mt-0.5">{label}</p>
    </div>
  );
}

function formatCount(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}
