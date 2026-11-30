/**
 * features/ujian/ExamListPage.tsx
 *
 * Daftar Ujian UTS/UAS per kelas (Fase 3 MVP 5) — rute
 * `/classes/:classId/exams`. Data dari `GET /classes/:classId/exams`:
 * - Mahasiswa hanya menerima ujian terbit beserta ringkasan `eligibility`
 *   dari backend (sumber kebenaran gatekeeping).
 * - Dosen pengampu/Admin menerima seluruh ujian (termasuk draf) beserta
 *   `attempt_count`, tanpa objek eligibility.
 *
 * Status jendela dihitung dari `open_at`/`close_at` terhadap waktu server
 * (`serverNow()`); keputusan membuka/menutup ujian tetap ditegakkan backend.
 */
import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Button, EmptyState, Skeleton } from '../../components/ui';
import { serverNow } from '../../lib/serverTime';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { useClassExams } from './hooks/useExams';
import ExamCard from './components/ExamCard';

export default function ExamListPage() {
  const { classId } = useParams<{ classId: string }>();
  const navigate = useLegacyNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const isStudent = role === 'mahasiswa';

  const query = useClassExams(classId);
  const items = query.data?.items ?? [];

  // Status jendela memakai waktu server terkoreksi offset (disinkronkan
  // hook dari header `Date` respons); dihitung ulang saat daftar berganti.
  const now = useMemo(() => serverNow(), [query.data]);

  return (
    <AppShell onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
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

        <header className="flex flex-col gap-1">
          <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
            Ujian UTS/UAS
          </h1>
          {!query.isLoading && !query.isError && (
            <p className="font-body-md text-body-md text-on-surface-variant">
              {items.length} ujian
              {isStudent ? ' yang diterbitkan pada kelas ini' : ' (termasuk draf)'}
            </p>
          )}
        </header>

        {isStudent && (
          <nav aria-label="Navigasi kelayakan ujian">
            <Link
              to={`/classes/${classId}/eligibility`}
              className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                fact_check
              </span>
              Lihat Kelayakan Ujian Saya
            </Link>
          </nav>
        )}

        {query.isLoading ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Memuat daftar ujian">
            {[0, 1].map((index) => (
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
          <Alert variant="error" title="Daftar ujian tidak dapat dimuat">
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
            icon="quiz"
            title="Belum ada ujian"
            description={
              isStudent
                ? 'Ujian UTS/UAS yang diterbitkan dosen akan tampil di sini beserta jadwal dan status kelayakan Anda.'
                : 'Ujian UTS pada pertemuan 8 dan UAS pada pertemuan 16 akan tampil di sini setelah disusun.'
            }
          />
        ) : (
          <ul aria-label="Daftar ujian" className="flex flex-col gap-3">
            {items.map((exam) => (
              <li key={exam.id}>
                <ExamCard exam={exam} classId={classId ?? ''} role={role} now={now} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
