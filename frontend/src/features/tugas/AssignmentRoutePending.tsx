/**
 * features/tugas/AssignmentRoutePending.tsx
 *
 * HALAMAN SEMENTARA (Fase 1): rute form tugas (Fase 2) dan roster submission
 * (Fase 4) sudah terpasang sejak Fase 1 agar tombol "Sunting", "Lihat
 * Submission", dan deep-link tidak jatuh ke 404. Komponen ini dihapus saat
 * fase masing-masing selesai.
 */
import { Link, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { EmptyState } from '../../components/ui';
import { useLegacyNavigate } from '../../routes/legacy';

const SECTION_COPY = {
  form: {
    title: 'Form tugas belum tersedia',
    description:
      'Halaman pembuatan & penyuntingan tugas sedang dibangun (Fase 2). Gunakan tombol di bawah untuk kembali ke daftar tugas.',
  },
  roster: {
    title: 'Pemeriksaan submission belum tersedia',
    description:
      'Halaman pemeriksaan & penilaian submission sedang dibangun (Fase 4). Gunakan tombol di bawah untuk kembali ke daftar tugas.',
  },
} as const;

export default function AssignmentRoutePending({
  section,
}: {
  section: keyof typeof SECTION_COPY;
}) {
  const navigate = useLegacyNavigate();
  const { classId } = useParams();
  const copy = SECTION_COPY[section];

  return (
    <AppShell onNavChange={navigate}>
      <div className="py-space-lg">
        <EmptyState
          icon="construction"
          title={copy.title}
          description={classId ? `${copy.description} (ID kelas: ${classId})` : copy.description}
          action={
            <Link
              to={`/classes/${classId}/assignments`}
              className="inline-flex items-center gap-2 rounded-xl bg-primary text-on-primary px-4 py-2 font-label-md text-label-md hover:bg-primary-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_back
              </span>
              Kembali ke Daftar Tugas
            </Link>
          }
        />
      </div>
    </AppShell>
  );
}
