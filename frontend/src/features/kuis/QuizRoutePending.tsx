/**
 * features/kuis/QuizRoutePending.tsx
 *
 * HALAMAN SEMENTARA: rute editor kuis (Fase 4), pengerjaan kuis (Fase 5),
 * dan roster & penilaian (Fase 6) sudah terpasang sejak Fase 3 agar tombol
 * aksi dan deep-link notifikasi/timeline tidak jatuh ke 404. Komponen ini
 * dihapus bertahap saat fase terkait selesai.
 */
import { Link, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { EmptyState } from '../../components/ui';
import { useLegacyNavigate } from '../../routes/legacy';

const SECTION_COPY = {
  editor: {
    title: 'Editor kuis belum tersedia',
    description:
      'Halaman penyuntingan kuis & bank soal sedang dibangun (Fase 4). Gunakan tombol di bawah untuk kembali ke daftar kuis.',
    backLabel: 'Kembali ke Daftar Kuis',
    backPath: (params: Record<string, string | undefined>) =>
      `/classes/${params.classId}/quizzes`,
  },
  roster: {
    title: 'Roster penilaian belum tersedia',
    description:
      'Halaman roster & penilaian esai sedang dibangun (Fase 6). Gunakan tombol di bawah untuk kembali ke detail kuis.',
    backLabel: 'Kembali ke Detail Kuis',
    backPath: (params: Record<string, string | undefined>) =>
      `/classes/${params.classId}/quizzes/${params.quizId}`,
  },
  attempt: {
    title: 'Halaman pengerjaan kuis belum tersedia',
    description:
      'Halaman pengerjaan kuis (timer, navigator soal, autosave) sedang dibangun (Fase 5). Percobaan Anda tetap tersimpan di server dan dapat dilanjutkan setelah halaman tersedia.',
    backLabel: 'Kembali ke Beranda',
    backPath: () => '/dashboard',
  },
} as const;

export default function QuizRoutePending({
  section,
}: {
  section: keyof typeof SECTION_COPY;
}) {
  const navigate = useLegacyNavigate();
  const params = useParams<{ classId?: string; quizId?: string; attemptId?: string }>();
  const copy = SECTION_COPY[section];

  return (
    <AppShell onNavChange={navigate}>
      <div className="py-space-lg">
        <EmptyState
          icon="construction"
          title={copy.title}
          description={copy.description}
          action={
            <Link
              to={copy.backPath(params)}
              className="inline-flex items-center gap-2 rounded-xl bg-primary text-on-primary px-4 py-2 font-label-md text-label-md hover:bg-primary-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_back
              </span>
              {copy.backLabel}
            </Link>
          }
        />
      </div>
    </AppShell>
  );
}
