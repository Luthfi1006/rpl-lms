/**
 * features/ujian/ExamEligibilityPage.tsx
 *
 * Halaman kelayakan ujian mahasiswa (Fase 3 MVP 5, Bab 3.1/3.2) — rute
 * `/classes/:classId/eligibility`.
 *
 * Menampilkan status kelayakan SETIAP ujian terbit pada kelas, seluruhnya
 * dari backend (`eligibility` pada `GET /classes/:classId/exams`):
 * persentase kehadiran, ambang efektif, status, alasan, serta jumlah sesi yang
 * masih perlu dihadiri. Bila backend tidak mengirim objek eligibility
 * (`null`), panel menyatakan kelayakan belum dapat diverifikasi dan tombol
 * mulai ujian tetap terkunci (fail-closed).
 *
 * Tombol "Perbarui" mengambil ulang data — perubahan ambang oleh Admin
 * tercermin setelah refetch, bukan dari cache lama.
 */
import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Button, EmptyState, Skeleton } from '../../components/ui';
import { serverNow } from '../../lib/serverTime';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import EligibilityGate from './components/EligibilityGate';
import ExamCard from './components/ExamCard';
import { EXAM_ASSESSMENT_META } from './examMeta';
import { useClassExams } from './hooks/useExams';

export default function ExamEligibilityPage() {
  const { classId } = useParams<{ classId: string }>();
  const navigate = useLegacyNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const isStudent = role === 'mahasiswa';

  const query = useClassExams(classId);
  const items = query.data?.items ?? [];
  const now = useMemo(() => serverNow(), [query.data]);

  return (
    <AppShell onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <nav aria-label="Navigasi ujian">
          <Link
            to={`/classes/${classId}/exams`}
            className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            Daftar Ujian
          </Link>
        </nav>

        <header className="flex flex-col gap-1">
          <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
            Kelayakan Ujian
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Syarat kehadiran dihitung server dari presensi sebelum pertemuan ujian. Batas
            kelulusan bersifat inklusif (persentase sama dengan ambang dianggap memenuhi).
          </p>
        </header>

        {!isStudent ? (
          <Alert variant="info" title="Kelayakan per mahasiswa">
            <p>
              Dosen dan Admin dapat melihat kelayakan setiap peserta pada halaman Monitoring
              &amp; Penilaian ujian, atau meminta kelayakan satu mahasiswa lewat
              <code className="mx-1 font-mono text-body-sm">
                GET /classes/:classId/exams/:examId/eligibility?student_id=…
              </code>
              .
            </p>
          </Alert>
        ) : query.isLoading ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Memuat kelayakan ujian">
            {[0, 1].map((index) => (
              <div
                key={index}
                className="rounded-2xl border border-outline-variant/40 bg-surface-container p-space-lg space-y-3"
              >
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ))}
          </div>
        ) : query.isError ? (
          <Alert variant="error" title="Kelayakan tidak dapat dimuat">
            <p>
              {query.error instanceof Error
                ? query.error.message
                : 'Terjadi kesalahan tak terduga.'}
            </p>
            <p className="mt-1 font-body-sm text-body-sm">
              Selama data gagal dimuat, tombol mulai ujian tetap dinonaktifkan (fail-closed).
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
            icon="fact_check"
            title="Belum ada ujian"
            description="Kelayakan akan tampil setelah dosen menerbitkan UTS/UAS pada kelas ini."
          />
        ) : (
          <>
            <div className="flex justify-end">
              <Button
                variant="outlined"
                size="sm"
                loading={query.isFetching}
                onClick={() => void query.refetch()}
                icon={
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    refresh
                  </span>
                }
              >
                Perbarui Kelayakan
              </Button>
            </div>

            <ul aria-label="Daftar kelayakan ujian" className="flex flex-col gap-space-lg">
              {items.map((exam) => (
                <li key={exam.id} className="flex flex-col gap-3">
                  <p className="font-label-lg text-label-lg text-on-surface font-semibold">
                    {EXAM_ASSESSMENT_META[exam.assessment_type].description} • {exam.title}
                  </p>
                  <EligibilityGate
                    eligibility={exam.eligibility ?? null}
                    error={
                      exam.eligibility
                        ? null
                        : new Error(
                            'Server belum mengirimkan data kelayakan untuk ujian ini.'
                          )
                    }
                    onRetry={() => void query.refetch()}
                  />
                  <div>
                    <ExamCard exam={exam} classId={classId ?? ''} role={role} now={now} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </AppShell>
  );
}
