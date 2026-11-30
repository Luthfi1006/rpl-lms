/**
 * features/admin/MasterMataKuliah.tsx
 *
 * Master Mata Kuliah Admin (Fase 4, OpenAPI v1.4.1):
 * - Daftar mata kuliah: GET /admin/courses dengan pagination, search, dan filter is_active.
 * - Tambah mata kuliah: POST /admin/courses (code unik uppercase, name, credits 1-6, description).
 * - Ubah mata kuliah: PUT /admin/courses/:id.
 * - Nonaktifkan mata kuliah: DELETE /admin/courses/:id dengan konfirmasi dialog.
 * - Zero fixture: seluruh data bersumber dari REST API backend.
 */

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  useAdminCourses,
  useCreateCourse,
  useUpdateCourse,
  useDeleteCourse,
} from '../../hooks/queries/useAdmin';
import {
  courseSchema,
  type CourseFormValues,
} from '../../lib/validation';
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
import { useCompactView } from '../../hooks/useMediaQuery';
import { HttpApiError } from '../../types/api';
import type { AdminCourse } from '../../types/admin';

interface MasterMataKuliahProps {
  onNavigate?: (path: string) => void;
  onRoleChange?: (role: string) => void;
}

export default function MasterMataKuliah({ onNavigate }: MasterMataKuliahProps) {
  const [toastMessage, showToast] = useToast(3500) as [string | null, (msg: string | null) => void];
  // < 768px: tabel dirender sebagai kartu.
  const isCompact = useCompactView();

  // Filter & Pagination State
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  // Modals state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<AdminCourse | null>(null);
  const [deactivatingCourse, setDeactivatingCourse] = useState<AdminCourse | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Queries & Mutations
  const is_active_param = statusFilter === 'true' ? true : statusFilter === 'false' ? false : undefined;

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminCourses({
    page,
    limit: 10,
    search: search || undefined,
    is_active: is_active_param,
  });

  const createMutation = useCreateCourse();
  const updateMutation = useUpdateCourse();
  const deleteMutation = useDeleteCourse();

  // Form
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CourseFormValues>({
    resolver: zodResolver(courseSchema) as any,
    defaultValues: {
      code: '',
      name: '',
      credits: 3,
      description: '',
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
    setStatusFilter('');
    setPage(1);
  };

  // Open Create
  const handleOpenCreate = () => {
    setActionError(null);
    setEditingCourse(null);
    reset({
      code: '',
      name: '',
      credits: 3,
      description: '',
    });
    setIsFormOpen(true);
  };

  // Open Edit
  const handleOpenEdit = (course: AdminCourse) => {
    setActionError(null);
    setEditingCourse(course);
    reset({
      code: course.code,
      name: course.name,
      credits: course.credits,
      description: course.description || '',
    });
    setIsFormOpen(true);
  };

  // Submit form (create or edit)
  const onSubmitForm = handleSubmit(async (values) => {
    setActionError(null);
    try {
      const payload = {
        code: values.code.trim().toUpperCase(),
        name: values.name.trim(),
        credits: Number(values.credits),
        description: values.description?.trim() || null,
      };

      if (editingCourse) {
        await updateMutation.mutateAsync({
          id: editingCourse.id,
          payload,
        });
        showToast(`Mata kuliah ${payload.code} berhasil diperbarui.`);
      } else {
        await createMutation.mutateAsync(payload);
        showToast(`Mata kuliah ${payload.code} berhasil ditambahkan.`);
      }

      setIsFormOpen(false);
    } catch (err: unknown) {
      if (err instanceof HttpApiError) {
        setActionError(err.message);
      } else if (err instanceof Error) {
        setActionError(err.message);
      } else {
        setActionError('Gagal menyimpan mata kuliah');
      }
    }
  });

  // Handle Deactivate Confirm
  const handleConfirmDeactivate = async () => {
    if (!deactivatingCourse) return;
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(deactivatingCourse.id);
      showToast(`Mata kuliah ${deactivatingCourse.code} berhasil dinonaktifkan.`);
      setDeactivatingCourse(null);
    } catch (err: unknown) {
      if (err instanceof HttpApiError) {
        showToast(`Gagal: ${err.message}`);
      } else if (err instanceof Error) {
        showToast(`Gagal: ${err.message}`);
      } else {
        showToast('Gagal menonaktifkan mata kuliah');
      }
      setDeactivatingCourse(null);
    }
  };

  const courses = data?.items ?? [];
  const meta = data?.meta;
  const totalPages = meta?.totalPages ?? meta?.total_pages ?? 1;

  const isSaving = createMutation.isPending || updateMutation.isPending;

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
        <span className="text-on-surface font-semibold">Master Mata Kuliah</span>
      </nav>

      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div>
          <h1 className="font-headline-md text-headline-md font-bold text-on-surface">
            Master Data Mata Kuliah
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">
            Kelola kurikulum, kode mata kuliah, beban SKS, dan status keaktifan akademik.
          </p>
        </div>
        <Button onClick={handleOpenCreate} className="shrink-0 flex items-center gap-2">
          <span className="material-symbols-outlined text-[20px]">add_circle</span>
          Tambah Mata Kuliah
        </Button>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/30 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <Input
            placeholder="Cari kode atau nama mata kuliah..."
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
          <Select
            options={[
              { value: '', label: 'Semua Status' },
              { value: 'true', label: 'Aktif' },
              { value: 'false', label: 'Nonaktif' },
            ]}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-36 h-10"
          />

          {(search || statusFilter) && (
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
            <span>{error?.message || 'Gagal memuat daftar mata kuliah.'}</span>
            <Button size="sm" variant="outlined" onClick={() => void refetch()}>
              Coba Lagi
            </Button>
          </div>
        </Alert>
      )}

      {/* Table Content */}
      {!isLoading && !isError && (
        <>
          {courses.length === 0 ? (
            <EmptyState
              title="Mata Kuliah Tidak Ditemukan"
              description={
                search || statusFilter
                  ? 'Tidak ada mata kuliah yang cocok dengan kriteria pencarian.'
                  : 'Belum ada data mata kuliah yang terdaftar.'
              }
              action={
                search || statusFilter ? (
                  <Button variant="tonal" onClick={handleResetFilters}>
                    Reset Filter
                  </Button>
                ) : (
                  <Button onClick={handleOpenCreate}>Tambah Mata Kuliah Pertama</Button>
                )
              }
            />
          ) : (
            <div className="space-y-4">
              {isCompact && (
                <ul className="space-y-3" aria-label="Daftar mata kuliah">
                  {courses.map((course) => (
                    <li
                      key={course.id}
                      className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono font-bold text-sm bg-surface-container px-2.5 py-1 rounded-md text-primary">
                          {course.code}
                        </span>
                        {course.is_active ? (
                          <Badge variant="success">Aktif</Badge>
                        ) : (
                          <Badge variant="neutral">Nonaktif</Badge>
                        )}
                      </div>
                      <p className="mt-2 font-semibold text-on-surface">{course.name}</p>
                      <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
                        {course.credits} SKS
                      </p>
                      {course.description && (
                        <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant line-clamp-2">
                          {course.description}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-1 border-t border-outline-variant/30 pt-2">
                        <Button variant="text" size="sm" onClick={() => handleOpenEdit(course)}>
                          Sunting
                        </Button>
                        {course.is_active && (
                          <Button
                            variant="text"
                            size="sm"
                            className="text-error hover:bg-error/10"
                            onClick={() => setDeactivatingCourse(course)}
                          >
                            Nonaktifkan
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <div className={isCompact ? 'hidden' : undefined}>
              <Table>
                <THead>
                  <TR>
                    <TH>Kode</TH>
                    <TH>Mata Kuliah</TH>
                    <TH>Beban SKS</TH>
                    <TH>Deskripsi</TH>
                    <TH>Status</TH>
                    <TH className="text-right">Aksi</TH>
                  </TR>
                </THead>
                <TBody>
                  {courses.map((course) => (
                    <TR key={course.id}>
                      <TD>
                        <span className="font-mono font-bold text-sm bg-surface-container px-2.5 py-1 rounded-md text-primary">
                          {course.code}
                        </span>
                      </TD>
                      <TD>
                        <div className="font-semibold text-on-surface">{course.name}</div>
                      </TD>
                      <TD>
                        <Badge variant="primary">{course.credits} SKS</Badge>
                      </TD>
                      <TD className="max-w-xs truncate text-on-surface-variant font-body-sm">
                        {course.description || '—'}
                      </TD>
                      <TD>
                        {course.is_active ? (
                          <Badge variant="success">Aktif</Badge>
                        ) : (
                          <Badge variant="neutral">Nonaktif</Badge>
                        )}
                      </TD>
                      <TD className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="text"
                            size="sm"
                            onClick={() => handleOpenEdit(course)}
                          >
                            Sunting
                          </Button>
                          {course.is_active && (
                            <Button
                              variant="text"
                              size="sm"
                              className="text-error hover:bg-error/10"
                              onClick={() => setDeactivatingCourse(course)}
                            >
                              Nonaktifkan
                            </Button>
                          )}
                        </div>
                      </TD>
                    </TR>
                  ))}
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

      {/* Modal: Tambah / Sunting Mata Kuliah */}
      <Modal
        open={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingCourse ? `Sunting Mata Kuliah: ${editingCourse.code}` : 'Tambah Mata Kuliah Baru'}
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
              {editingCourse ? 'Simpan Perubahan' : 'Tambah Mata Kuliah'}
            </Button>
          </>
        }
      >
        <form onSubmit={onSubmitForm} className="space-y-4">
          {actionError && <Alert variant="error">{actionError}</Alert>}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Input
              label="Kode Mata Kuliah"
              required
              placeholder="Contoh: TIF101"
              error={errors.code?.message}
              {...register('code')}
            />
            <div className="md:col-span-2">
              <Input
                label="Nama Mata Kuliah"
                required
                placeholder="Contoh: Rekayasa Perangkat Lunak"
                error={errors.name?.message}
                {...register('name')}
              />
            </div>
          </div>

          <Select
            label="Beban SKS (1 - 6 SKS)"
            required
            options={[
              { value: '1', label: '1 SKS' },
              { value: '2', label: '2 SKS' },
              { value: '3', label: '3 SKS' },
              { value: '4', label: '4 SKS' },
              { value: '5', label: '5 SKS' },
              { value: '6', label: '6 SKS' },
            ]}
            error={errors.credits?.message}
            {...register('credits', { valueAsNumber: true })}
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="course-desc" className="font-label-md text-label-md text-on-surface-variant">
              Deskripsi Mata Kuliah (Silabus Singkat)
            </label>
            <textarea
              id="course-desc"
              rows={3}
              placeholder="Cakupan materi, kompetensi capaian pembelajaran..."
              className="w-full rounded-xl bg-surface-container-low border border-outline-variant p-3 font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:outline-2 focus:outline-primary"
              {...register('description')}
            />
            {errors.description && (
              <p className="font-body-sm text-body-sm text-error">{errors.description.message}</p>
            )}
          </div>
        </form>
      </Modal>

      {/* Confirm Dialog: Nonaktifkan Mata Kuliah */}
      <ConfirmDialog
        open={Boolean(deactivatingCourse)}
        title="Nonaktifkan Mata Kuliah?"
        description={`Mata kuliah "${deactivatingCourse?.code} - ${deactivatingCourse?.name}" akan dinonaktifkan. Mata kuliah ini tidak akan dapat dipilih lagi saat pembukaan kelas baru.`}
        confirmLabel="Ya, Nonaktifkan"
        confirmVariant="danger"
        loading={deleteMutation.isPending}
        onConfirm={handleConfirmDeactivate}
        onCancel={() => setDeactivatingCourse(null)}
      />
    </div>
  );
}
