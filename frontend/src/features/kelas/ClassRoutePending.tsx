/**
 * features/kelas/ClassRoutePending.tsx
 *
 * HALAMAN SEMENTARA (Fase 1): rute deep-link kelas sudah terpasang sejak
 * Fase 1 agar tautan tidak mati, namun kontennya diimplementasikan pada
 * fase berikutnya (Fase 2 ruang kelas, Fase 4/5 presensi & rekap).
 * Komponen ini dihapus saat masing-masing fase selesai.
 */
import { Link, useParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { EmptyState } from '../../components/ui';
import { useLegacyNavigate } from '../../routes/legacy';

const SECTION_COPY: Record<string, { title: string; description: string }> = {
  detail: {
    title: 'Ruang Kelas belum tersedia',
    description:
      'Halaman ruang kelas dengan timeline 16 pertemuan sedang dibangun (Fase 2). Gunakan tombol di bawah untuk kembali ke daftar kelas.',
  },
  pertemuan: {
    title: 'Detail Pertemuan belum tersedia',
    description:
      'Halaman detail pertemuan (materi & presensi) sedang dibangun (Fase 3–4). Gunakan tombol di bawah untuk kembali ke daftar kelas.',
  },
  rekap: {
    title: 'Rekap Kehadiran belum tersedia',
    description: 'Halaman rekapitulasi kehadiran kelas sedang dibangun (Fase 5).',
  },
  presensi: {
    title: 'Status Presensi belum tersedia',
    description: 'Halaman status presensi pribadi sedang dibangun (Fase 5).',
  },
};

export default function ClassRoutePending({ section }: { section: keyof typeof SECTION_COPY }) {
  const navigate = useLegacyNavigate();
  const { classId } = useParams();
  const copy = SECTION_COPY[section] ?? SECTION_COPY.detail;

  return (
    <AppShell onNavChange={navigate}>
      <div className="py-space-lg">
        <EmptyState
          icon="construction"
          title={copy.title}
          description={classId ? `${copy.description} (ID kelas: ${classId})` : copy.description}
          action={
            <Link
              to="/classes"
              className="inline-flex items-center gap-2 rounded-xl bg-primary text-on-primary px-4 py-2 font-label-md text-label-md hover:bg-primary-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
              Kembali ke Daftar Kelas
            </Link>
          }
        />
      </div>
    </AppShell>
  );
}
