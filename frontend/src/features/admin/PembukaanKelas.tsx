/**
 * features/admin/PembukaanKelas.tsx
 *
 * Pembukaan Kelas Master Data Admin (Fase 4, OpenAPI v1.4.1):
 * - Daftar kelas perkuliahan: GET /admin/classes dengan pagination, search, dan filter tahun akademik / semester.
 * - Pembukaan kelas baru: POST /admin/classes (pilih MK & Dosen dari API, tahun akademik, semester, kapasitas).
 * - Ubah kelas: PUT /admin/classes/:id.
 * - Hapus kelas: DELETE /admin/classes/:id (dengan pencegahan 409 jika ada kepesertaan).
 * - Dropdown pilihan MK dan Dosen diambil secara dinamis dari API REST.
 * - Zero fixture: seluruh data bersumber dari REST API backend.
 */

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  useAdminClasses,
  useCreateClass,
  useUpdateClass,
  useDeleteClass,
  useAdminCourses,
  useAdminUsers,
} from '../../hooks/queries/useAdmin';
import { classSchema, type ClassFormValues } from '../../lib/validation';
import {
  Button,
  Input,
  Select,
  Table,
  THead,
  TBody,
  TR,
  TH,
  TD,
  Badge,
  Pagination,
  Modal,
  ConfirmDialog,
  Alert,
  EmptyState,
  Skeleton,
} from '../../components/ui';
import { useToast } from '../hooks/useToast';
import Toast from '../components/Toast';
import { formatLecturerName } from '../../lib/user';
import { useCompactView } from '../../hooks/useMediaQuery';
import { HttpApiError } from '../../types/api';
import type { AdminClassListItem } from '../../types/admin';
import { resolveAdminUserName } from '../../types/admin';

interface PembukaanKelasProps {
  onNavigate?: (path: string) => void;
  onRoleChange?: (role: string) => void;
}

export default function PembukaanKelas({ onNavigate }: PembukaanKelasProps) {
  const [toastMessage, showToast] = useToast(3500) as [string | null, (msg: string | null) => void];
  // < 768px: tabel dirender sebagai kartu.
  const isCompact = useCompactView();

  // Filter & Pagination State
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [academicYearFilter, setAcademicYearFilter] = useState('');
  const [semesterFilter, setSemesterFilter] = useState<string>('');

  // Modals state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<AdminClassListItem | null>(null);
  const [deletingClass, setDeletingClass] = useState<AdminClassListItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Queries
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminClasses({
    page,
    limit: 10,
    search: search || undefined,
    academic_year: academicYearFilter || undefined,
    semester: (semesterFilter as 'ganjil' | 'genap') || undefined,
  });

  // Dropdown data: Active courses & Active lecturers
  // Catatan: limit 100 cukup untuk skala MVP; jika kampus berkembang, ganti
  // dengan dropdown pencarian (search-as-you-type) via endpoint ?search=.
  const { data: coursesData } = useAdminCourses({ limit: 100, is_active: true });
  const { data: lecturersData } = useAdminUsers({ limit: 100, role: 'dosen', status: 'ACTIVE' });

  const createMutation = useCreateClass();
  const updateMutation = useUpdateClass();
  const deleteMutation = useDeleteClass();

  // Form
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ClassFormValues>({
    resolver: zodResolver(classSchema) as any,
    defaultValues: {
      course_id: '',
      lecturer_id: '',
      // Default mengikuti tahun akademik berjalan saat Fase 4 dikerjakan;
      // pengguna dapat mengubahnya di form sebelum menyimpan.
      academic_year: '2026/2027',
      semester: 'ganjil',
      name: '',
      capacity: 40,
    },
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearch('');
    setSearchInput('');
    setAcademicYearFilter('');
    setSemesterFilter('');
    setPage(1);
  };

  // Open Create
  const handleOpenCreate = () => {
    setActionError(null);
    setEditingClass(null);
    reset({
      course_id: coursesData?.items[0]?.id || '',
      lecturer_id: lecturersData?.items[0]?.dosen?.id || '',
      academic_year: '2026/2027',
      semester: 'ganjil',
      name: '',
      capacity: 40,
    });
    setIsFormOpen(true);
  };

  // Open Edit
  const handleOpenEdit = (cls: AdminClassListItem) => {
    setActionError(null);
    setEditingClass(cls);
    reset({
      course_id: cls.course.id,
      lecturer_id: cls.lecturer.id,
      academic_year: cls.academic_year,
      semester: cls.semester,
      name: cls.name,
      capacity: cls.capacity,
    });
    setIsFormOpen(true);
  };

  // Submit form
  const onSubmitForm = handleSubmit(async (values) => {
    setActionError(null);
    try {
      const payload = {
        course_id: values.course_id,
        lecturer_id: values.lecturer_id,
        academic_year: values.academic_year.trim(),
        semester: values.semester,
        name: values.name.trim(),
        capacity: Number(values.capacity),
      };

      if (editingClass) {
        await updateMutation.mutateAsync({
          id: editingClass.id,
          payload,
        });
        showToast(`Kelas ${payload.name} berhasil diperbarui.`);
      } else {
        await createMutation.mutateAsync(payload);
        showToast(`Kelas ${payload.name} berhasil dibuka.`);
      }

      setIsFormOpen(false);
    } catch (err: unknown) {
      if (err instanceof HttpApiError) {
        setActionError(err.message);
      } else if (err instanceof Error) {
        setActionError(err.message);
      } else {
        setActionError('Gagal menyimpan kelas');
      }
    }
  });

  // Confirm delete
  const handleConfirmDelete = async () => {
    if (!deletingClass) return;
    try {
      await deleteMutation.mutateAsync(deletingClass.id);
      showToast(`Kelas ${deletingClass.name} berhasil dihapus.`);
      setDeletingClass(null);
    } catch (err: unknown) {
      if (err instanceof HttpApiError) {
        showToast(`Gagal: ${err.message}`);
      } else if (err instanceof Error) {
        showToast(`Gagal: ${err.message}`);
      } else {
        showToast('Gagal menghapus kelas');
      }
      setDeletingClass(null);
    }
  };

  const classes = data?.items ?? [];
  const meta = data?.meta;
  const totalPages = meta?.totalPages ?? meta?.total_pages ?? 1;
  const isSaving = createMutation.isPending || updateMutation.isPending;

  // Prepare dropdown options
  const courseOptions = (coursesData?.items ?? []).map((c) => ({
    value: c.id,
    label: `${c.code} — ${c.name} (${c.credits} SKS)`,
  }));

  const lecturerOptions = (lecturersData?.items ?? [])
    .filter((u) => u.dosen?.id)
    .map((u) => {
      const lecturerObj = {
        gelar_depan: u.dosen?.gelar_depan,
        gelar_belakang: u.dosen?.gelar_belakang,
        user: { profile: { full_name: resolveAdminUserName(u) } },
      };
      const formatted = formatLecturerName(lecturerObj) || resolveAdminUserName(u);
      const idText = u.dosen?.nidn ? ` (NIDN: ${u.dosen.nidn})` : u.dosen?.nip ? ` (NIP: ${u.dosen.nip})` : '';
      return {
        value: u.dosen!.id!,
        label: `${formatted}${idText}`,
      };
    });

  return (
    <div className="space-y-6">
      <Toast message={toastMessage} onClose={() => showToast(null)} />

      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-on-surface-variant font-label-sm text-label-sm">
        <a
          href="/dashboard"
          onClick={(e) => {
            e.preventDefault();
            onNavigate?.('dasbor-admin');
          }}
          className="hover:text-primary transition-colors flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-[16px]">dashboard</span>
          <span>Dashboard Admin</span>
        </a>
        <span className="material-symbols-outlined text-[14px] text-outline">chevron_right</span>
        <span className="text-on-surface font-semibold">Pembukaan Kelas</span>
      </nav>

      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div>
          <h1 className="font-headline-md text-headline-md font-bold text-on-surface">
            Pembukaan Kelas Perkuliahan
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">
            Buka rombel baru, tentukan dosen pengampu, tahun akademik, dan kapasitas mahasiswa.
          </p>
        </div>
        <Button onClick={handleOpenCreate} className="shrink-0 flex items-center gap-2">
          <span className="material-symbols-outlined text-[20px]">add_box</span>
          Buka Kelas Baru
        </Button>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/30 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <Input
            placeholder="Cari nama kelas atau mata kuliah..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" variant="tonal" className="shrink-0">
            <span className="material-symbols-outlined text-[20px]">search</span>
            Cari
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder="Tahun (2026/2027)"
            value={academicYearFilter}
            onChange={(e) => {
              setAcademicYearFilter(e.target.value);
              setPage(1);
            }}
            className="w-40 h-10"
          />

          <Select
            options={[
              { value: '', label: 'Semua Semester' },
              { value: 'ganjil', label: 'Ganjil' },
              { value: 'genap', label: 'Genap' },
            ]}
            value={semesterFilter}
            onChange={(e) => {
              setSemesterFilter(e.target.value);
              setPage(1);
            }}
            className="w-36 h-10"
          />

          {(search || academicYearFilter || semesterFilter) && (
            <Button variant="text" size="sm" onClick={handleResetFilters}>
              Reset Filter
            </Button>
          )}
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      )}

      {/* Error State */}
      {isError && !isLoading && (
        <Alert variant="error">
          <div className="flex items-center justify-between w-full">
            <span>{error?.message || 'Gagal memuat daftar kelas perkuliahan.'}</span>
            <Button size="sm" variant="outlined" onClick={() => void refetch()}>
              Coba Lagi
            </Button>
          </div>
        </Alert>
      )}

      {/* Table Content */}
      {!isLoading && !isError && (
        <>
          {classes.length === 0 ? (
            <EmptyState
              title="Kelas Perkuliahan Tidak Ditemukan"
              description={
                search || academicYearFilter || semesterFilter
                  ? 'Tidak ada kelas yang cocok dengan filter pencarian.'
                  : 'Belum ada kelas perkuliahan yang dibuka pada semester ini.'
              }
              action={
                search || academicYearFilter || semesterFilter ? (
                  <Button variant="tonal" onClick={handleResetFilters}>
                    Reset Filter
                  </Button>
                ) : (
                  <Button onClick={handleOpenCreate}>Buka Kelas Pertama</Button>
                )
              }
            />
          ) : (
            <div className="space-y-4">
              {isCompact && (
                <ul className="space-y-3" aria-label="Daftar kelas perkuliahan">
                  {classes.map((cls) => {
                    const formattedLecturer =
                      formatLecturerName(cls.lecturer) ||
                      cls.lecturer.user?.profile?.full_name ||
                      cls.lecturer.user?.username ||
                      '—';
                    const enrolledCount = cls._count?.enrollments ?? 0;
                    const isFull = enrolledCount >= cls.capacity;
                    return (
                      <li
                        key={cls.id}
                        className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-bold text-on-surface">{cls.name}</p>
                          <Badge variant={isFull ? 'danger' : 'neutral'}>
                            {enrolledCount} / {cls.capacity}
                          </Badge>
                        </div>
                        <p className="mt-1 font-semibold text-primary text-body-sm">
                          {cls.course.code} • {cls.course.name} ({cls.course.credits} SKS)
                        </p>
                        <dl className="mt-2 space-y-1 font-body-sm text-body-sm text-on-surface-variant">
                          <div className="flex gap-1">
                            <dt className="shrink-0">Dosen:</dt>
                            <dd className="text-on-surface">{formattedLecturer}</dd>
                          </div>
                          <div className="flex gap-1">
                            <dt className="shrink-0">Periode:</dt>
                            <dd className="capitalize">
                              {cls.academic_year} • {cls.semester}
                            </dd>
                          </div>
                          <div className="flex gap-1">
                            <dt className="shrink-0">Kapasitas:</dt>
                            <dd>
                              {enrolledCount} terdaftar dari {cls.capacity} kursi
                              {isFull ? ' (penuh)' : ''}
                            </dd>
                          </div>
                        </dl>
                        <div className="mt-3 flex flex-wrap gap-1 border-t border-outline-variant/30 pt-2">
                          <Button variant="text" size="sm" onClick={() => handleOpenEdit(cls)}>
                            Sunting
                          </Button>
                          <Button
                            variant="text"
                            size="sm"
                            className="text-error hover:bg-error/10"
                            onClick={() => setDeletingClass(cls)}
                          >
                            Hapus
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className={isCompact ? 'hidden' : undefined}>
              <Table>
                <THead>
                  <TR>
                    <TH>Nama Kelas</TH>
                    <TH>Mata Kuliah</TH>
                    <TH>Dosen Pengampu</TH>
                    <TH>Tahun / Semester</TH>
                    <TH>Kapasitas &amp; Terdaftar</TH>
                    <TH className="text-right">Aksi</TH>
                  </TR>
                </THead>
                <TBody>
                  {classes.map((cls) => {
                    const formattedLecturer =
                      formatLecturerName(cls.lecturer) ||
                      cls.lecturer.user?.profile?.full_name ||
                      cls.lecturer.user?.username ||
                      '—';
                    const enrolledCount = cls._count?.enrollments ?? 0;
                    const isFull = enrolledCount >= cls.capacity;

                    return (
                      <TR key={cls.id}>
                        <TD>
                          <span className="font-bold text-on-surface">{cls.name}</span>
                        </TD>
                        <TD>
                          <div className="flex flex-col">
                            <span className="font-semibold text-primary">{cls.course.code}</span>
                            <span className="font-body-sm text-on-surface-variant">
                              {cls.course.name} ({cls.course.credits} SKS)
                            </span>
                          </div>
                        </TD>
                        <TD>
                          <div className="flex flex-col">
                            <span className="font-medium text-on-surface">{formattedLecturer}</span>
                            <span className="font-body-sm text-xs text-on-surface-variant">
                              {cls.lecturer.nidn ? `NIDN: ${cls.lecturer.nidn}` : cls.lecturer.nip ? `NIP: ${cls.lecturer.nip}` : ''}
                            </span>
                          </div>
                        </TD>
                        <TD>
                          <span className="capitalize">
                            {cls.academic_year} • {cls.semester}
                          </span>
                        </TD>
                        <TD>
                          <div className="flex items-center gap-2">
                            <Badge variant={isFull ? 'danger' : 'neutral'}>
                              {enrolledCount} / {cls.capacity} Mahasiswa
                            </Badge>
                          </div>
                        </TD>
                        <TD className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="text"
                              size="sm"
                              onClick={() => handleOpenEdit(cls)}
                            >
                              Sunting
                            </Button>
                            <Button
                              variant="text"
                              size="sm"
                              className="text-error hover:bg-error/10"
                              onClick={() => setDeletingClass(cls)}
                            >
                              Hapus
                            </Button>
                          </div>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
              </div>

              {meta && totalPages > 1 && (
                <Pagination
                  page={meta.page}
                  totalPages={totalPages}
                  total={meta.total}
                  onChange={(newPage) => setPage(newPage)}
                />
              )}
            </div>
          )}
        </>
      )}

      {/* Modal: Buka / Sunting Kelas */}
      <Modal
        open={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingClass ? `Sunting Kelas: ${editingClass.name}` : 'Buka Kelas Perkuliahan Baru'}
        dismissable={!isSaving}
        footer={
          <>
            <Button
              variant="text"
              onClick={() => setIsFormOpen(false)}
              disabled={isSaving}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={onSubmitForm}
              loading={isSaving}
            >
              {editingClass ? 'Simpan Perubahan' : 'Buka Kelas'}
            </Button>
          </>
        }
      >
        <form onSubmit={onSubmitForm} className="space-y-4">
          {actionError && <Alert variant="error">{actionError}</Alert>}

          <Select
            label="Mata Kuliah"
            required
            placeholder="Pilih Mata Kuliah..."
            options={courseOptions}
            error={errors.course_id?.message}
            {...register('course_id')}
          />

          <Select
            label="Dosen Pengampu"
            required
            placeholder="Pilih Dosen Pengampu..."
            options={lecturerOptions}
            error={errors.lecturer_id?.message}
            {...register('lecturer_id')}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input
              label="Tahun Akademik"
              required
              placeholder="Contoh: 2026/2027"
              error={errors.academic_year?.message}
              {...register('academic_year')}
            />
            <Select
              label="Semester"
              required
              options={[
                { value: 'ganjil', label: 'Ganjil' },
                { value: 'genap', label: 'Genap' },
              ]}
              error={errors.semester?.message}
              {...register('semester')}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input
              label="Nama / Rombel Kelas"
              required
              placeholder="Contoh: TI-A, Kelas B"
              error={errors.name?.message}
              {...register('name')}
            />
            <Input
              label="Kapasitas Maksimal"
              type="number"
              required
              placeholder="40"
              error={errors.capacity?.message}
              {...register('capacity', { valueAsNumber: true })}
            />
          </div>
        </form>
      </Modal>

      {/* Confirm Dialog: Hapus Kelas */}
      <ConfirmDialog
        open={Boolean(deletingClass)}
        title="Hapus Kelas Perkuliahan?"
        description={`Anda yakin ingin menghapus kelas "${deletingClass?.name}" (${deletingClass?.course.name})? Penghapusan akan gagal bila masih ada mahasiswa yang terdaftar.`}
        confirmLabel="Hapus Kelas"
        confirmVariant="danger"
        loading={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingClass(null)}
      />
    </div>
  );
}
