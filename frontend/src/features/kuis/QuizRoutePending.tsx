/**
 * features/kuis/QuizRoutePending.tsx
 *
 * HALAMAN SEMENTARA: rute roster & penilaian kuis (Fase 6) tetap terpasang
 * agar deep-link notifikasi/timeline tidak jatuh ke 404. Komponen ini
 * dihapus saat fase tersebut selesai; editor sudah digantikan
 * QuizEditorPage (Fase 4) dan pengerjaan QuizAttemptPage (Fase 5).
 */
import { Link, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { EmptyState } from '../../components/ui';
import { useLegacyNavigate } from '../../routes/legacy';

export default function QuizRoutePending() {
  const navigate = useLegacyNavigate();
  const params = useParams<{ classId?: string; quizId?: string }>();
  const backPath = `/classes/${params.classId}/quizzes/${params.quizId}`;

  return (
    <AppShell onNavChange={navigate}>
      <div className="py-space-lg">
        <EmptyState
          icon="construction"
          title="Roster penilaian belum tersedia"
          description="Halaman roster & penilaian esai sedang dibangun (Fase 6). Gunakan tombol di bawah untuk kembali ke detail kuis."
          action={
            <Link
              to={backPath}
              className="inline-flex items-center gap-2 rounded-xl bg-primary text-on-primary px-4 py-2 font-label-md text-label-md hover:bg-primary-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_back
              </span>
              Kembali ke Detail Kuis
            </Link>
          }
        />
      </div>
    </AppShell>
  );
}
