/**
 * GradeRecapPage — Rekapitulasi Nilai & Kehadiran Kelas (MVP 5 Fase 4;
 * rute `/classes/:classId/grade-recap`).
 *
 * - `GET /api/classes/:classId/grade-recap` (OpenAPI v1.5.0): komponen
 *   tugas/kuis/presensi/UTS/UAS, nilai akhir, dan eligibility per mahasiswa.
 * - Mahasiswa hanya menerima barisnya sendiri (BR-003; backend menegakkan) →
 *   tampilan kartu nilai pribadi; dosen/Admin melihat tabel kelas + ekspor.
 * - Nilai akhir SELALU dari backend; `null`/`—` berarti belum tersedia dan
 *   frontend tidak menghitung sendiri (Bab 3.3 IMPLEMENTATION_PLAN_MVP5_FRONTEND).
 * - Tahun akademik & semester berasal dari kelas (backend menolak filter
 *   yang tidak cocok dengan 400), sehingga ditampilkan sebagai info, bukan
 *   filter bebas; pencarian mahasiswa difilter di klien.
 */

import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AppShell from '../../components/AppShell';
import { Button, EmptyState, SkeletonTable } from '../../components/ui';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { useGradeRecap } from './hooks/useGradeRecap';
import { formatScore, summarizeGradeRecap } from './gradeMeta';
import GradeRecapTable from './components/GradeRecapTable';
import GradeComponentBreakdown from './components/GradeComponentBreakdown';
import ExportButton from './components/ExportButton';
import type { GradeRecapEligibility } from '../../types/nilai';

export default function GradeRecapPage() {
  const { classId = '' } = useParams<{ classId: string }>();
  const legacyNavigate = useLegacyNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const isStudent = role === 'mahasiswa';

  const query = useGradeRecap(classId);
  const [search, setSearch] = useState('');

  const recap = query.data?.recap ?? null;
  const meta = query.data?.meta ?? null;

  const filteredItems = useMemo(() => {
    const items = recap?.items ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.full_name.toLowerCase().includes(q) || item.nim.toLowerCase().includes(q)
    );
  }, [recap, search]);

  const summary = useMemo(() => summarizeGradeRecap(recap?.items ?? []), [recap]);

  return (
    <AppShell activeNavPath="/classes" onNavChange={legacyNavigate}>
      <div className="flex flex-col w-full pb-16">
        <nav aria-label="Breadcrumb" className="mb-3 text-sm text-on-surface-variant">
          <Link to="/dashboard" className="hover:text-primary">Dasbor</Link>
          <span aria-hidden="true"> / </span>
          <Link to={`/classes/${classId}`} className="hover:text-primary">Ruang Kelas</Link>
          <span aria-hidden="true"> / </span>
          <span className="text-on-surface font-medium">Rekap Nilai</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
          <div>
            <h1 className="font-headline-md text-headline-md text-on-surface font-bold">
              Rekapitulasi Nilai &amp; Kehadiran
            </h1>
            {recap && (
              <p className="text-sm text-on-surface-variant">
                {recap.course.code} — {recap.course.name} · Kelas {recap.class_name} ·{' '}
                Tahun {recap.academic_year} · Semester {recap.semester}
              </p>
            )}
          </div>
          {!isStudent && (
            <ExportButton classId={classId} canExport={!isStudent} />
          )}
        </div>

        {query.isLoading ? (
          <SkeletonTable rows={6} columns={8} />
        ) : query.isError ? (
          <div
            className="rounded-2xl border border-danger-border bg-danger-soft p-6 text-center"
            role="alert"
          >
            <p className="font-semibold text-danger-ink">Gagal memuat rekap nilai</p>
            <Button className="mt-3" onClick={() => void query.refetch()}>
              Coba Lagi
            </Button>
          </div>
        ) : !recap || recap.items.length === 0 ? (
          <EmptyState
            icon="grading"
            title="Belum ada data rekap"
            description="Belum ada mahasiswa terdaftar atau data nilai belum tersedia."
          />
        ) : isStudent ? (
          <StudentRecapView
            eligibility={recap.items[0]?.eligibility ?? { uts: null, uas: null }}
            components={recap.items[0]?.components ?? null}
            weights={recap.weights}
            finalScore={recap.items[0]?.final_score ?? null}
            isComplete={recap.items[0]?.is_complete ?? false}
          />
        ) : (
          <>
            {/* KPI */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
              <Kpi label="Total Mahasiswa" value={formatNumberValue(meta?.total_students ?? summary.total)} />
              <Kpi label="Nilai Akhir Lengkap" value={formatNumberValue(summary.complete)} tone="success" />
              <Kpi label="Menunggu Komponen" value={formatNumberValue(summary.incomplete)} tone="warning" />
              <Kpi
                label="Terakhir Dihitung"
                value={meta?.generated_at ? new Date(meta.generated_at).toLocaleTimeString('id-ID') : '—'}
              />
            </div>

            {/* Pencarian mahasiswa */}
            <div className="relative mb-3">
              <span
                className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[18px]"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari mahasiswa / NIM…"
                aria-label="Cari mahasiswa"
                className="w-full h-10 rounded-lg border border-outline-variant bg-surface pl-9 pr-3 text-sm text-on-surface focus-visible:outline-2 focus-visible:outline-primary"
              />
            </div>

            <GradeRecapTable items={filteredItems} />

            <p className="mt-3 text-xs rounded-xl bg-info-soft text-info-ink border border-info-border p-3">
              Nilai akhir dihitung oleh server dari bobot:{' '}
              Tugas {formatScore(recap.weights.assignment)}% · Kuis {formatScore(recap.weights.quiz)}% ·
              Presensi {formatScore(recap.weights.attendance)}% · UTS {formatScore(recap.weights.uts)}% ·
              UAS {formatScore(recap.weights.uas)}%. Tanda `—` berarti komponen belum tersedia
              (bukan nol); nilai akhir baru terisi bila seluruh komponen tersedia.
            </p>
          </>
        )}
      </div>
    </AppShell>
  );
}

/** Tampilan mahasiswa: kartu nilai sendiri + status kelayakan UTS/UAS. */
function StudentRecapView({
  components,
  weights,
  finalScore,
  isComplete,
  eligibility,
}: {
  components: GradeRecapPageRecap['components'] | null;
  weights: GradeRecapPageRecap['weights'];
  finalScore: number | null;
  isComplete: boolean;
  eligibility: { uts: GradeRecapEligibility | null; uas: GradeRecapEligibility | null };
}) {
  if (!components) {
    return (
      <EmptyState
        icon="grading"
        title="Belum ada data nilai"
        description="Data nilai Anda belum tersedia untuk kelas ini."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="my-grades-heading">
        <h2 id="my-grades-heading" className="font-title-md text-title-md text-on-surface font-semibold mb-2">
          Nilai Saya
        </h2>
        <GradeComponentBreakdown
          components={components}
          weights={weights}
          finalScore={finalScore}
          isComplete={isComplete}
        />
      </section>
      <section aria-labelledby="my-eligibility-heading">
        <h2 id="my-eligibility-heading" className="font-title-md text-title-md text-on-surface font-semibold mb-2">
          Kelayakan Ujian
        </h2>
        <div className="flex flex-col gap-2" aria-live="polite">
          <EligibilityCard type="UTS" eligibility={eligibility.uts} />
          <EligibilityCard type="UAS" eligibility={eligibility.uas} />
        </div>
      </section>
    </div>
  );
}

function EligibilityCard({
  type,
  eligibility,
}: {
  type: 'UTS' | 'UAS';
  eligibility: GradeRecapEligibility | null;
}) {
  if (!eligibility) {
    return (
      <div className="rounded-xl border border-outline-variant/30 bg-surface p-3 text-sm text-on-surface-variant">
        <span className="font-semibold text-on-surface">{type}</span> — ujian belum dibuat
        atau belum terbit.
      </div>
    );
  }
  const attendance = formatScore(eligibility.attendance_percentage);
  const threshold = formatScore(eligibility.threshold_percentage);
  return (
    <div
      className={`rounded-xl border p-3 text-sm ${
        eligibility.eligible
          ? 'border-success-border bg-success-soft text-success-ink'
          : 'border-danger-border bg-danger-soft text-danger-ink'
      }`}
    >
      <p className="font-semibold">
        {type} — {eligibility.eligible ? 'Memenuhi syarat' : 'Belum memenuhi syarat'}
      </p>
      <p>
        Kehadiran {attendance}% (ambang {threshold}%) — hadir{' '}
        {formatScore(eligibility.attended)} dari {formatScore(eligibility.total_sessions)} sesi
        sebelum ujian.
        {!eligibility.eligible && eligibility.sessions_needed > 0 && (
          <> Hadir minimal {formatScore(eligibility.sessions_needed)} sesi lagi.</>
        )}
      </p>
    </div>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: 'success' | 'warning' }) {
  const cls =
    tone === 'success' ? 'text-success-ink' : tone === 'warning' ? 'text-warning-ink' : 'text-on-surface';
  return (
    <div className="rounded-xl border border-outline-variant/30 bg-surface p-3">
      <p className={`font-mono text-lg font-bold ${cls}`}>{value}</p>
      <p className="text-xs text-on-surface-variant mt-0.5">{label}</p>
    </div>
  );
}

function formatNumberValue(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}

/** Bentuk minimal rekap yang dipakai tampilan mahasiswa. */
interface GradeRecapPageRecap {
  components: { assignment: number | null; quiz: number | null; attendance: number | null; uts: number | null; uas: number | null };
  weights: { assignment: number; quiz: number; attendance: number; uts: number; uas: number };
}
