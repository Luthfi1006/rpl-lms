/**
 * features/kuis/QuizListPage.tsx
 *
 * Daftar Kuis per kelas — Fase 3 MVP 4 (Bab 3.5). Data dari
 * `GET /classes/:classId/quizzes`: mahasiswa hanya menerima kuis terbit
 * tanpa `attempt_count`; dosen pengampu/Admin menerima seluruh kuis
 * (termasuk draft) beserta jumlah percobaan. Status jendela (Belum
 * dibuka/Berlangsung/Ditutup) dihitung dari `open_at`/`close_at` terhadap
 * waktu server (`serverNow()`), bukan jam perangkat.
 */
import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Button, EmptyState, Skeleton } from '../../components/ui';
import { serverNow } from '../../lib/serverTime';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { useClassQuizzes } from './hooks/useQuizzes';
import QuizCard from './components/QuizCard';

export default function QuizListPage() {
  const { classId } = useParams<{ classId: string }>();
  const navigate = useLegacyNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const isStudent = role === 'mahasiswa';

  const query = useClassQuizzes(classId);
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
            Daftar Kuis
          </h1>
          {!query.isLoading && !query.isError && (
            <p className="font-body-md text-body-md text-on-surface-variant">
              {items.length} kuis
              {isStudent ? ' yang diterbitkan pada kelas ini' : ' (termasuk draft)'}
            </p>
          )}
        </header>

        {query.isLoading ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Memuat daftar kuis">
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
          <Alert variant="error" title="Daftar kuis tidak dapat dimuat">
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
            title="Belum ada kuis"
            description={
              isStudent
                ? 'Kuis yang diterbitkan dosen akan tampil di sini beserta jadwal pengerjaannya.'
                : 'Kuis disusun dari halaman detail pertemuan; setelah diterbitkan akan tampil di sini.'
            }
          />
        ) : (
          <ul aria-label="Daftar kuis" className="flex flex-col gap-3">
            {items.map((quiz) => (
              <li key={quiz.id}>
                <QuizCard quiz={quiz} classId={classId ?? ''} role={role} now={now} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
