/**
 * ClassListPage — daftar kelas (MVP 2 Fase 1; rute `/classes`).
 *
 * - Mahasiswa: kelas enrolled ("Kelas Saya"); Dosen: kelas diampu ("Kelas Diampu"); Admin: seluruh kelas.
 * - GET /api/classes (mhs/dosen) atau GET /api/admin/classes (admin); search + filter tahun akademik + semester + pagination.
 * - Skeleton 6 kartu saat loading; empty state; error + retry; responsif.
 */

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../../components/AppShell';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { useClasses } from './hooks/useClasses';
import { ClassCard } from './components/ClassCard';
import type { ClassSummary } from '../../types/kelas';
import type { Role } from '../../types/auth';

const PAGE_SIZE = 9;

function pageTitle(role: Role): { title: string; subtitle: string } {
  if (role === 'dosen') return { title: 'Kelas Diampu', subtitle: 'Kelas yang Anda ampu untuk mengelola pertemuan, materi, dan presensi.' };
  if (role === 'admin') return { title: 'Semua Kelas', subtitle: 'Monitoring seluruh kelas, pertemuan, materi, dan rekapitulasi kehadiran.' };
  return { title: 'Kelas Perkuliahan Saya', subtitle: 'Kelas terdaftar berdasarkan direct enrollment akademik.' };
}

export default function ClassListPage() {
  const role = useAuthStore((s) => s.getCurrentRole());
  const navigate = useNavigate();
  const legacyNavigate = useLegacyNavigate();

  const [search, setSearch] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [semester, setSemester] = useState('');
  const [page, setPage] = useState(1);

  const params = useMemo(
    () => ({ page, limit: PAGE_SIZE, search, academic_year: academicYear || undefined, semester: semester || undefined }),
    [page, search, academicYear, semester]
  );

  const query = useClasses(params);
  const meta = query.data?.meta;
  const items = query.data?.items ?? [];

  const { title, subtitle } = pageTitle(role);
  const emptyTitle = role === 'dosen' ? 'Belum ada kelas yang diampu' : role === 'mahasiswa' ? 'Belum ada kelas terdaftar' : 'Belum ada kelas';
  const emptyDesc =
    role === 'dosen'
      ? 'Belum ada kelas yang ditugaskan kepada Anda. Hubungi Admin untuk pembukaan kelas.'
      : role === 'mahasiswa'
        ? 'Administrator belum mendaftarkan Anda ke kelas semester ini.'
        : 'Belum ada kelas. Buka kelas melalui modul Pembukaan Kelas.';

  const academicYears = useMemo(() => {
    const years = new Set(items.map((c) => c.academic_year).filter(Boolean));
    return Array.from(years).sort().reverse();
  }, [items]);

  const resetToFirstPage = () => setPage(1);

  return (
    <AppShell activeNavPath="/classes" onNavChange={legacyNavigate}>
      <div className="flex flex-col w-full pb-16">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div className="flex flex-col gap-1 max-w-xl">
            <h1 className="font-headline-md text-headline-md text-on-surface tracking-tight font-bold">{title}</h1>
            <p className="font-body-md text-body-md text-on-surface-variant">{subtitle}</p>
          </div>

          {/* Toolbar filter */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={semester}
              onChange={(e) => { setSemester(e.target.value); resetToFirstPage(); }}
              aria-label="Filter semester"
              className="h-10 rounded-lg border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface focus-visible:outline-2 focus-visible:outline-primary"
            >
              <option value="">Semua Semester</option>
              <option value="ganjil">Semester Ganjil</option>
              <option value="genap">Semester Genap</option>
            </select>
            <select
              value={academicYear}
              onChange={(e) => { setAcademicYear(e.target.value); resetToFirstPage(); }}
              aria-label="Filter tahun akademik"
              className="h-10 rounded-lg border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface focus-visible:outline-2 focus-visible:outline-primary"
            >
              <option value="">Semua Tahun</option>
              {academicYears.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <div className="relative flex items-center min-w-[200px]">
              <span className="material-symbols-outlined absolute left-3 text-outline text-[18px]" aria-hidden="true">search</span>
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); resetToFirstPage(); }}
                placeholder="Cari kelas, kode, dosen…"
                aria-label="Cari kelas"
                className="w-full h-10 rounded-lg border border-outline-variant bg-surface-container-low pl-9 pr-3 text-sm text-on-surface placeholder-outline focus-visible:outline-2 focus-visible:outline-primary"
              />
            </div>
          </div>
        </div>

        {/* Konten */}
        {query.isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6" aria-label="Memuat kelas">
            {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} className="h-56" />)}
          </div>
        ) : query.isError ? (
          <div className="rounded-2xl border border-danger-border bg-danger-soft p-6 text-center" role="alert">
            <span className="material-symbols-outlined text-[40px] text-danger-ink" aria-hidden="true">error</span>
            <p className="mt-2 font-semibold text-danger-ink">Gagal memuat daftar kelas</p>
            <p className="text-sm text-danger-ink/80 mt-1">{(query.error as Error)?.message ?? 'Terjadi kesalahan.'}</p>
            <Button className="mt-4" onClick={() => void query.refetch()}>Coba Lagi</Button>
          </div>
        ) : items.length === 0 ? (
          <EmptyState icon="school" title={emptyTitle} description={emptyDesc} />
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {items.map((klass: ClassSummary) => (
                <ClassCard key={klass.id} klass={klass} role={role} onOpen={(k) => navigate(`/classes/${k.id}`)} />
              ))}
            </div>
            {meta && (
              <Pagination
                page={meta.page}
                totalPages={meta.totalPages ?? meta.total_pages ?? 1}
                total={meta.total}
                onChange={(p) => setPage(p)}
              />
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
