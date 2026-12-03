/**
 * features/nilai/RecapLandingPage.tsx
 *
 * Landing "Rekap Nilai & Presensi" (menu Akademik, semua peran).
 *
 * Rekap nilai & presensi bersifat per-kelas di backend (`GET /classes/:classId/
 * grade-recap`, `GET /classes/:classId/attendance-recap`), sehingga menu ini
 * berperan sebagai pemilih kelas: daftar kelas dari `GET /classes` (mahasiswa:
 * ter-enroll; dosen: diampu; admin: seluruh kelas) dengan tautan ke:
 * - Rekap Nilai      → `/classes/:classId/grade-recap` (role-aware di halaman tujuan).
 * - Presensi         → mahasiswa: `/classes/:classId/my-attendance` (rekap sendiri);
 *                      dosen/admin: `/classes/:classId/attendance-recap` (matriks kelas).
 *
 * Menggantikan halaman mock legacy `rekap-nilai-dan-presensi` /
 * `rekap-kehadiran` / `status-presensi` (data hardcoded tanpa API).
 */
import AppShell from '../../components/AppShell';
import { Alert, Button, EmptyState, SkeletonCard } from '../../components/ui';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { useClasses } from '../kelas/hooks/useClasses';
import type { ClassListItem } from '../../types/kelas';
import type { Role } from '../../types/auth';

/** Batas satu kali ambil (landing tanpa pagination; jumlah kelas per pengguna kecil). */
const RECAP_LIMIT = 60;

const PAGE_META: Record<Role, { title: string; subtitle: string }> = {
  mahasiswa: {
    title: 'Rekap Nilai & Presensi',
    subtitle: 'Pilih kelas untuk melihat rekap nilai dan presensi Anda.',
  },
  dosen: {
    title: 'Rekap Nilai & Presensi',
    subtitle: 'Pilih kelas yang Anda ampu untuk membuka rekap nilai dan presensinya.',
  },
  admin: {
    title: 'Rekap Nilai & Presensi',
    subtitle: 'Pilih kelas untuk membuka rekap nilai dan presensinya.',
  },
};

const EMPTY_STATE: Record<Role, { title: string; description: string }> = {
  mahasiswa: {
    title: 'Belum ada kelas',
    description:
      'Anda belum ter-enroll pada kelas apa pun. Hubungi admin akademik untuk proses enrollment.',
  },
  dosen: {
    title: 'Belum ada kelas diampu',
    description:
      'Anda belum ditugaskan sebagai dosen pengampu pada kelas apa pun. Hubungi admin akademik untuk pembukaan kelas.',
  },
  admin: {
    title: 'Belum ada kelas',
    description: 'Belum ada kelas perkuliahan yang dibuka. Buat kelas baru melalui menu Pembukaan Kelas.',
  },
};

function semesterLabel(semester: string): string {
  return semester === 'ganjil' ? 'Ganjil' : semester === 'genap' ? 'Genap' : semester;
}

function RecapClassCard({ kelas, role, onOpen }: { kelas: ClassListItem; role: Role; onOpen: (path: string) => void }) {
  const base = `/classes/${kelas.id}`;
  return (
    <article className="flex flex-col justify-between gap-space-md rounded-xl bg-surface-container border border-outline-variant/30 p-space-md shadow-[0px_1px_3px_rgba(15,23,42,0.08)] transition-shadow hover:shadow-[0px_4px_6px_-1px_rgba(15,23,42,0.1)]">
      <div className="flex flex-col gap-space-sm">
        <div className="flex items-start justify-between gap-space-xs">
          <span className="px-2.5 py-1 rounded-md bg-primary-container/20 text-primary font-label-sm text-label-sm font-bold font-mono">
            {kelas.course.code || '—'}
          </span>
          <span className="font-caption text-caption text-outline shrink-0">
            {kelas.academic_year} • {semesterLabel(kelas.semester)}
          </span>
        </div>
        <div>
          <h3 className="font-title-lg text-title-md text-on-surface font-bold line-clamp-2">
            {kelas.course.name || kelas.name || '—'}
          </h3>
          {kelas.name && kelas.name !== kelas.course.name && (
            <p className="font-body-sm text-body-md text-on-surface-variant mt-1">Kelas: {kelas.name}</p>
          )}
        </div>
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          Dosen Pengampu: {kelas.lecturer?.formatted_name || '—'}
        </p>
      </div>

      <div className="pt-space-sm mt-space-xs border-t border-outline-variant/30 flex flex-wrap items-center gap-2">
        <Button
          variant="tonal"
          size="sm"
          onClick={() => onOpen(`${base}/grade-recap`)}
          icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">grade</span>}
        >
          Rekap Nilai
        </Button>
        {role === 'mahasiswa' ? (
          <Button
            variant="outlined"
            size="sm"
            onClick={() => onOpen(`${base}/my-attendance`)}
            icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">how_to_reg</span>}
          >
            Presensi Saya
          </Button>
        ) : (
          <Button
            variant="outlined"
            size="sm"
            onClick={() => onOpen(`${base}/attendance-recap`)}
            icon={<span className="material-symbols-outlined text-[18px]" aria-hidden="true">fact_check</span>}
          >
            Rekap Presensi
          </Button>
        )}
      </div>
    </article>
  );
}

export default function RecapLandingPage() {
  const navigate = useLegacyNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const meta = PAGE_META[role];
  const emptyState = EMPTY_STATE[role];

  const { data, isLoading, isError, error, refetch, isFetching } = useClasses({
    page: 1,
    limit: RECAP_LIMIT,
  });
  const items = data?.items ?? [];

  return (
    <AppShell activeNavPath="/recap" onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        <header className="flex flex-col gap-1">
          <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
            {meta.title}
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant">{meta.subtitle}</p>
        </header>

        {isLoading ? (
          <div
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-space-md"
            role="status"
            aria-label="Memuat daftar kelas"
          >
            {Array.from({ length: 6 }).map((_, index) => (
              <SkeletonCard key={index} className="min-h-[180px]" />
            ))}
          </div>
        ) : isError ? (
          <Alert variant="error" title="Gagal memuat daftar kelas">
            <p>
              {error instanceof Error ? error.message : 'Terjadi kesalahan tak terduga.'} Periksa koneksi Anda
              lalu coba lagi.
            </p>
            <Button
              variant="outlined"
              size="sm"
              className="mt-space-sm"
              loading={isFetching}
              onClick={() => void refetch()}
            >
              Coba Lagi
            </Button>
          </Alert>
        ) : items.length === 0 ? (
          <EmptyState icon="check_circle" title={emptyState.title} description={emptyState.description} />
        ) : (
          <div
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-space-md"
            aria-label="Daftar kelas untuk rekap"
            aria-busy={isFetching || undefined}
          >
            {items.map((kelas) => (
              <RecapClassCard key={kelas.id} kelas={kelas} role={role} onOpen={navigate} />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
