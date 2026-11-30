/**
 * features/kelas/ClassListPage.tsx
 *
 * Daftar Kelas — Fase 1 MVP 2 (Bab 6 Fase 1 IMPLEMENTATION_PLAN_MVP2_FRONTEND).
 *
 * Sumber data TUNGGAL: `GET /classes` (mahasiswa: kelas dienroll; dosen: kelas
 * diampu) atau `GET /admin/classes` (admin: seluruh kelas) via `useClasses()`.
 * Tidak ada fixture/mock pada produksi.
 *
 * Fitur:
 * - Grid kartu kelas (kode, nama MK, SKS, dosen, tahun/semester, jumlah
 *   mahasiswa, kapasitas) dengan navigasi ke `/classes/:classId`.
 * - Pencarian (debounce 300 ms) + filter tahun akademik & semester yang
 *   tersinkron ke query string URL (deep-link).
 * - Pagination memakai `meta` envelope backend.
 * - Skeleton 6 kartu saat loading; error state + retry; empty state per peran
 *   (dosen diarahkan menghubungi admin bila belum ada kelas diampu).
 * - Responsif 375/768/1440 (1/2/3 kolom) dan aksesibel (label, aria).
 */
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import AppShell from '../../components/AppShell';
import { Alert, Button, EmptyState, Input, Pagination, Select, SkeletonCard } from '../../components/ui';
import { useLegacyNavigate } from '../../routes/legacy';
import { useAuthStore } from '../../stores/authStore';
import { useClasses } from './hooks/useClasses';
import ClassCard from './ClassCard';
import type { ClassListParams } from '../../types/kelas';
import type { Role } from '../../types/auth';

/** Jumlah kartu per halaman (grid 3 kolom × 4 baris). */
const PAGE_LIMIT = 12;
/** Jeda ketik sebelum pencarian dikirim (ms). */
const SEARCH_DEBOUNCE_MS = 300;

const PAGE_META: Record<Role, { title: string; subtitle: string; navPath?: string }> = {
  mahasiswa: {
    title: 'Kelas Saya',
    subtitle: 'Kelas perkuliahan yang Anda enroll semester ini.',
    // Harus sama dengan path item menu di features/shell/fixtures.js agar
    // Sidebar menandai menu yang benar sejak klik pertama.
    navPath: '/classes',
  },
  dosen: {
    title: 'Kelas Diampu',
    subtitle: 'Kelas perkuliahan yang Anda ampu beserta kepesertaannya.',
    navPath: '/classes',
  },
  admin: {
    title: 'Daftar Kelas',
    subtitle: 'Seluruh kelas perkuliahan yang telah dibuka (hanya lihat).',
  },
};

const EMPTY_STATE: Record<Role, { title: string; description: string; action?: 'admin-classes' }> = {
  mahasiswa: {
    title: 'Belum ada kelas',
    description:
      'Anda belum ter-enroll pada kelas apa pun untuk filter saat ini. Hubungi admin akademik untuk proses enrollment.',
  },
  dosen: {
    title: 'Belum ada kelas diampu',
    description:
      'Anda belum ditugaskan sebagai dosen pengampu pada kelas apa pun. Hubungi admin akademik untuk pembukaan kelas.',
  },
  admin: {
    title: 'Belum ada kelas',
    description: 'Belum ada kelas perkuliahan yang dibuka. Buat kelas baru melalui menu Pembukaan Kelas.',
    action: 'admin-classes',
  },
};

export default function ClassListPage() {
  const navigate = useLegacyNavigate();
  const role = useAuthStore((s) => s.getCurrentRole());
  const meta = PAGE_META[role];

  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const search = searchParams.get('search') ?? '';
  const academicYear = searchParams.get('academic_year') ?? '';
  const semester = searchParams.get('semester') ?? '';

  // Input lokal didebounce agar tidak men-trigger fetch per ketikan.
  const [searchInput, setSearchInput] = useState(search);
  const [yearInput, setYearInput] = useState(academicYear);

  /** Ubah satu parameter URL; perubahan filter selalu kembali ke halaman 1. */
  const updateParam = (key: string, value: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) {
          next.set(key, value);
        } else {
          next.delete(key);
        }
        if (key !== 'page') {
          next.delete('page');
        }
        return next;
      },
      { replace: true }
    );
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() !== search) {
        updateParam('search', searchInput.trim());
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (yearInput.trim() !== academicYear) {
        updateParam('academic_year', yearInput.trim());
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearInput]);

  const queryParams: ClassListParams = {
    page,
    limit: PAGE_LIMIT,
    search: search || undefined,
    academic_year: academicYear || undefined,
    semester: (semester === 'ganjil' || semester === 'genap' ? semester : undefined) as
      | 'ganjil'
      | 'genap'
      | undefined,
  };

  const { data, isLoading, isError, error, refetch, isFetching } = useClasses(queryParams);
  const items = data?.items ?? [];
  const metaPagination = data?.meta;
  const totalPages = metaPagination?.totalPages ?? 0;

  const hasActiveFilter = Boolean(search || academicYear || semester);
  const emptyState = EMPTY_STATE[role];

  return (
    <AppShell activeNavPath={meta.navPath} onNavChange={navigate}>
      <div className="flex flex-col gap-space-lg w-full py-space-md">
        {/* Header halaman */}
        <header className="flex flex-col gap-1">
          <h1 className="font-headline-lg text-headline-lg text-on-surface font-bold tracking-tight">
            {meta.title}
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant">{meta.subtitle}</p>
        </header>

        {/* Toolbar: pencarian + filter */}
        <section
          aria-label="Pencarian dan filter kelas"
          className="flex flex-col md:flex-row md:items-end gap-space-md rounded-2xl border border-outline-variant/40 bg-surface-container p-space-md"
        >
          <div className="flex-1 min-w-0">
            <Input
              label="Cari kelas"
              placeholder="Kode atau nama mata kuliah…"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              trailing={
                <span className="material-symbols-outlined text-on-surface-variant text-[20px]" aria-hidden="true">
                  search
                </span>
              }
            />
          </div>
          <div className="w-full md:w-44">
            <Input
              label="Tahun akademik"
              placeholder="2026/2027"
              value={yearInput}
              onChange={(event) => setYearInput(event.target.value)}
            />
          </div>
          <div className="w-full md:w-44">
            <Select
              label="Semester"
              placeholder="Semua Semester"
              value={semester}
              onChange={(event) => updateParam('semester', event.target.value)}
              options={[
                { value: 'ganjil', label: 'Ganjil' },
                { value: 'genap', label: 'Genap' },
              ]}
            />
          </div>
        </section>

        {/* Konten: loading / error / empty / grid */}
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
          <EmptyState
            icon="school"
            title={emptyState.title}
            description={
              hasActiveFilter
                ? 'Tidak ada kelas yang cocok dengan pencarian atau filter. Coba ubah kata kunci atau filter.'
                : emptyState.description
            }
            action={
              hasActiveFilter ? (
                <Button variant="outlined" size="sm" onClick={() => setSearchParams({}, { replace: true })}>
                  Bersihkan Filter
                </Button>
              ) : emptyState.action === 'admin-classes' ? (
                <Button variant="filled" size="sm" onClick={() => navigate('/admin/classes')}>
                  Buka Pembukaan Kelas
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-space-md"
              aria-label="Daftar kelas"
              aria-busy={isFetching || undefined}
            >
              {items.map((kelas) => (
                <ClassCard key={kelas.id} kelas={kelas} />
              ))}
            </div>
            <Pagination
              page={metaPagination?.page ?? page}
              totalPages={totalPages}
              total={metaPagination?.total}
              onChange={(nextPage) => updateParam('page', String(nextPage))}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
