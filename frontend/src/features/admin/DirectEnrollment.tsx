/**
 * features/admin/DirectEnrollment.tsx
 *
 * Direct Enrollment Mahasiswa — BR-002 (Fase 5, OpenAPI v1.4.1).
 *
 * - Pilih kelas dari GET /admin/classes (kapasitas & jumlah enrolled).
 * - Panel terdaftar: GET /admin/classes/:classId/enrollments (search + pagination).
 * - Panel tersedia: GET /admin/classes/:classId/available-students
 *   (multi-select lintas halaman, pencarian, pilih semua hasil).
 * - Batch enroll: POST /admin/enrollments `{ class_id, student_ids }`.
 * - Unenroll: DELETE /admin/enrollments/:id dengan konfirmasi destruktif.
 *
 * Seluruh data berasal dari API; tidak ada fixture. Penanganan 409
 * (kapasitas penuh / duplikat) dan 404 (enrollment sudah tidak ada)
 * ditampilkan apa adanya dari backend.
 */

import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  Pagination,
  Select,
  SkeletonTable,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '../../components/ui';
import { useToast } from '../hooks/useToast';
import Toast from '../components/Toast';
import { useAdminClasses } from '../../hooks/queries/useAdmin';
import {
  enrollmentKeys,
  useAvailableStudents,
  useClassEnrollments,
  useEnrollStudents,
  useUnenrollStudent,
} from '../../hooks/queries/useEnrollments';
import { enrollmentsApi } from '../../services/endpoints/enrollments';
import type { EnrollmentItem } from '../../types/enrollment';
import { resolveStudentName } from '../../types/enrollment';
import { formatDateTime } from '../../lib/format';
import { useCompactView } from '../../hooks/useMediaQuery';
import { getErrorMessage } from '../../lib/errors';

interface DirectEnrollmentProps {
  onNavigate?: (path: string) => void;
  onRoleChange?: (role: string) => void;
}

const ENROLLED_PAGE_SIZE = 6;
const AVAILABLE_PAGE_SIZE = 8;

function StudentIdentity({ student }: { student: EnrollmentItem['student'] }) {
  return (
    <div className="flex flex-col">
      <span className="font-medium text-on-surface">{resolveStudentName(student)}</span>
      <span className="font-caption text-caption text-outline">{student.user?.email}</span>
    </div>
  );
}

export default function DirectEnrollment({ onNavigate }: DirectEnrollmentProps) {
  const [toastMessage, showToast] = useToast(3500) as [
    string | null,
    (message: string | null) => void,
  ];
  const queryClient = useQueryClient();
  // < 768px: tabel panel dirender sebagai kartu.
  const isCompact = useCompactView();

  // -------------------------------------------------------------------------
  // State: kelas terpilih, pencarian, pagination, multi-select
  // -------------------------------------------------------------------------
  const [selectedClassId, setSelectedClassId] = useState('');
  const [enrolledSearchInput, setEnrolledSearchInput] = useState('');
  const [enrolledSearch, setEnrolledSearch] = useState('');
  const [enrolledPage, setEnrolledPage] = useState(1);
  const [availableSearchInput, setAvailableSearchInput] = useState('');
  const [availableSearch, setAvailableSearch] = useState('');
  const [availablePage, setAvailablePage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [unenrollTarget, setUnenrollTarget] = useState<EnrollmentItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [selectingAll, setSelectingAll] = useState(false);

  // -------------------------------------------------------------------------
  // Query: daftar kelas (dropdown) + kedua panel
  // -------------------------------------------------------------------------
  const classesQuery = useAdminClasses({ page: 1, limit: 100 });
  const classes = classesQuery.data?.items ?? [];

  // Kelas efektif dihitung tanpa useEffect: pilihan eksplisit → kelas pertama.
  const effectiveClass = useMemo(
    () => classes.find((cls) => cls.id === selectedClassId) ?? classes[0],
    [classes, selectedClassId]
  );
  const effectiveClassId = effectiveClass?.id ?? '';

  const enrolledQuery = useClassEnrollments(effectiveClassId || undefined, {
    page: enrolledPage,
    limit: ENROLLED_PAGE_SIZE,
    search: enrolledSearch || undefined,
  });
  const availableQuery = useAvailableStudents(effectiveClassId || undefined, {
    page: availablePage,
    limit: AVAILABLE_PAGE_SIZE,
    search: availableSearch || undefined,
  });

  const enrollMutation = useEnrollStudents();
  const unenrollMutation = useUnenrollStudent();

  const enrolledItems = enrolledQuery.data?.items ?? [];
  const availableItems = availableQuery.data?.items ?? [];
  const enrolledFilteredTotal = enrolledQuery.data?.meta.total ?? 0;
  const availableTotal = availableQuery.data?.meta.total ?? 0;

  /**
   * Jumlah terdaftar untuk perhitungan kapasitas TIDAK boleh memakai `meta.total`
   * panel enrolled saat pencarian aktif (nilai itu terfilter). Saat tidak ada
   * pencarian, `meta.total` paling akurat; saat mencari, pakai `_count` dari
   * daftar kelas yang diinvalidasi setiap mutasi.
   */
  const enrolledTotal = enrolledSearch
    ? (effectiveClass?._count?.enrollments ?? 0)
    : (enrolledQuery.data?.meta.total ?? effectiveClass?._count?.enrollments ?? 0);

  const capacity =
    enrolledQuery.data?.class?.capacity ??
    availableQuery.data?.class?.capacity ??
    effectiveClass?.capacity ??
    0;
  const enrolledCount = enrolledTotal;
  const availableSeats = Math.max(0, capacity - enrolledCount);
  const capacityPct = capacity > 0 ? Math.min(100, Math.round((enrolledCount / capacity) * 100)) : 0;

  const visibleIds = availableItems.map((student) => student.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  // -------------------------------------------------------------------------
  // Handlers
  // -------------------------------------------------------------------------
  const resetSelection = () => {
    setSelectedIds([]);
    setActionError(null);
  };

  const handleSelectClass = (classId: string) => {
    setSelectedClassId(classId);
    setEnrolledPage(1);
    setAvailablePage(1);
    setEnrolledSearch('');
    setEnrolledSearchInput('');
    setAvailableSearch('');
    setAvailableSearchInput('');
    resetSelection();
  };

  const toggleStudent = (studentId: string) => {
    setActionError(null);
    setSelectedIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const toggleVisibleStudents = () => {
    setActionError(null);
    setSelectedIds((prev) => {
      if (allVisibleSelected) {
        return prev.filter((id) => !visibleIds.includes(id));
      }
      return Array.from(new Set([...prev, ...visibleIds]));
    });
  };

  /**
   * Pilih seluruh mahasiswa yang cocok dengan pencarian saat ini, bukan hanya
   * halaman aktif. Backend membatasi `limit` maksimum 100; kelas normal berada
   * di bawah batas tersebut sehingga satu permintaan cukup.
   */
  const handleSelectAllResults = async () => {
    if (!effectiveClassId) return;
    setSelectingAll(true);
    setActionError(null);
    try {
      const params = {
        page: 1,
        limit: 100,
        search: availableSearch || undefined,
      };
      const result = await queryClient.fetchQuery({
        queryKey: enrollmentKeys(effectiveClassId).available(params),
        queryFn: () => enrollmentsApi.getAvailableStudents(effectiveClassId, params),
        staleTime: 0,
      });
      setSelectedIds((prev) => Array.from(new Set([...prev, ...result.items.map((student) => student.id)])));
      showToast(
        `${result.items.length} mahasiswa tersedia dipilih. Periksa sisa kapasitas sebelum mendaftarkan.`
      );
    } catch (err) {
      setActionError(getErrorMessage(err, 'Gagal memuat seluruh mahasiswa tersedia'));
    } finally {
      setSelectingAll(false);
    }
  };

  const handleBatchEnroll = async () => {
    if (!effectiveClassId || selectedIds.length === 0) return;
    setActionError(null);
    try {
      const created = await enrollMutation.mutateAsync({
        class_id: effectiveClassId,
        student_ids: selectedIds,
      });
      showToast(
        `Sukses: ${created.length || selectedIds.length} mahasiswa berhasil didaftarkan ke ${effectiveClass?.name ?? 'kelas'}.`
      );
      setSelectedIds([]);
    } catch (err) {
      // 409 kapasitas penuh / duplikat & 404 mahasiswa tidak ditemukan tetap
      // ditampilkan dari pesan backend; pilihan TIDAK dibersihkan agar admin
      // dapat menyesuaikan tanpa memilih ulang.
      setActionError(getErrorMessage(err, 'Gagal mendaftarkan mahasiswa'));
    }
  };

  const handleConfirmUnenroll = async () => {
    if (!unenrollTarget) return;
    setActionError(null);
    try {
      await unenrollMutation.mutateAsync(unenrollTarget.id);
      showToast(
        `Kepesertaan ${resolveStudentName(unenrollTarget.student)} (${unenrollTarget.student.nim}) berhasil dicabut.`
      );
      setUnenrollTarget(null);
      setSelectedIds((prev) => prev.filter((id) => id !== unenrollTarget.student.id));
    } catch (err) {
      const message = getErrorMessage(err, 'Gagal mencabut kepesertaan mahasiswa');
      setActionError(message);
      showToast(`Gagal: ${message}`);
      setUnenrollTarget(null);
    }
  };

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------
  const classOptions = classes.map((cls) => ({
    value: cls.id,
    label: `${cls.name} — ${cls.course?.code ?? 'MK'} • ${cls.course?.name ?? ''} (${cls._count?.enrollments ?? 0}/${cls.capacity})`,
  }));

  const classesLoading = classesQuery.isLoading;
  const classesError = classesQuery.isError;

  return (
    <div className="flex flex-col gap-space-lg pb-16">
      <Toast message={toastMessage} onClose={() => showToast(null)} />

      {/* Breadcrumb & Judul */}
      <div className="flex flex-col gap-space-xs pt-space-md">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-space-xs font-label-sm text-label-sm text-on-surface-variant"
        >
          <a
            href="/dashboard"
            onClick={(e) => {
              e.preventDefault();
              onNavigate?.('dasbor-admin');
            }}
            className="flex items-center gap-1 hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">home</span>
            Beranda
          </a>
          <span className="material-symbols-outlined text-[14px] text-outline">chevron_right</span>
          <span>Administrasi</span>
          <span className="material-symbols-outlined text-[14px] text-outline">chevron_right</span>
          <span className="text-secondary font-semibold">Direct Enrollment</span>
        </nav>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
          <div>
            <div className="flex flex-wrap items-center gap-space-sm">
              <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight font-bold">
                Direct Enrollment Mahasiswa
              </h1>
              <Badge variant="info">
                <span className="material-symbols-outlined text-[15px]">verified_user</span>
                BR-002
              </Badge>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant mt-1 max-w-3xl">
              Penempatan mahasiswa ke rombel kelas dikelola terpusat oleh Admin tanpa alur KRS.
              Pendaftaran dan pencabutan langsung berlaku pada akses LMS kelas.
            </p>
          </div>
        </div>
      </div>

      {actionError && (
        <Alert variant="error" title="Aksi tidak dapat diproses">
          {actionError}
        </Alert>
      )}

      {/* Pemilih kelas + ringkasan kapasitas */}
      <section className="rounded-xl border border-outline-variant/30 bg-surface-container p-space-md shadow-sm">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-space-lg items-end">
          <div className="xl:col-span-7 flex flex-col gap-space-sm">
            <Select
              label="Rombongan Belajar (Rombel)"
              options={classOptions}
              placeholder={classesLoading ? 'Memuat kelas...' : 'Pilih kelas'}
              value={effectiveClassId}
              onChange={(e) => handleSelectClass(e.target.value)}
              disabled={classesLoading || classes.length === 0}
              helperText={
                effectiveClass
                  ? `${effectiveClass.course?.code ?? ''} • ${effectiveClass.academic_year} • Semester ${effectiveClass.semester}`
                  : undefined
              }
            />
            {classesError && (
              <Alert variant="error" title="Gagal memuat daftar kelas">
                <Button variant="text" size="sm" onClick={() => void classesQuery.refetch()}>
                  Coba lagi
                </Button>
              </Alert>
            )}
            {!classesLoading && !classesError && classes.length === 0 && (
              <Alert variant="info">
                Belum ada kelas. Buka kelas terlebih dahulu pada menu Pembukaan Kelas.
              </Alert>
            )}
          </div>

          <div className="xl:col-span-5 rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-space-md">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-label-sm text-label-sm uppercase tracking-wide text-on-surface-variant">
                  Kapasitas Rombel
                </p>
                <p className="font-headline-md text-headline-md font-bold text-on-surface">
                  {enrolledCount}
                  <span className="font-title-md text-title-md text-outline"> / {capacity} mahasiswa</span>
                </p>
              </div>
              <Badge variant={availableSeats === 0 ? 'danger' : 'success'}>
                <span className="material-symbols-outlined text-[14px]">event_seat</span>
                {availableSeats === 0 ? 'Kelas penuh' : `Sisa ${availableSeats} kursi`}
              </Badge>
            </div>
            <div
              className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-surface-container-high"
              role="progressbar"
              aria-label="Persentase kapasitas kelas terisi"
              aria-valuenow={capacityPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`h-full rounded-full transition-all ${
                  capacityPct >= 100 ? 'bg-error' : 'bg-primary'
                }`}
                style={{ width: `${capacityPct}%` }}
              />
            </div>
            <p className="mt-2 font-caption text-caption text-on-surface-variant">
              {capacityPct}% terisi • {availableSeats} kursi tersedia
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-space-lg items-start">
        {/* ---------------------------------------------------------------- */}
        {/* Panel kiri: mahasiswa terdaftar                                   */}
        {/* ---------------------------------------------------------------- */}
        <section className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest shadow-sm overflow-hidden">
          <header className="flex items-start justify-between gap-2 border-b border-outline-variant/20 bg-surface-container p-space-md">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-title-lg text-title-lg font-bold text-on-surface">
                  Mahasiswa Terdaftar
                </h2>
                <Badge variant="primary">{enrolledTotal}</Badge>
              </div>
              <p className="font-caption text-caption text-on-surface-variant">
                Memiliki akses LMS pada kelas ini.
              </p>
            </div>
          </header>

          <form
            className="flex gap-2 border-b border-outline-variant/20 bg-surface-container-low p-space-md"
            onSubmit={(e) => {
              e.preventDefault();
              setEnrolledSearch(enrolledSearchInput.trim());
              setEnrolledPage(1);
            }}
          >
            <Input
              placeholder="Cari nama, NIM, atau email..."
              value={enrolledSearchInput}
              onChange={(e) => setEnrolledSearchInput(e.target.value)}
              aria-label="Cari mahasiswa terdaftar"
              className="flex-1"
            />
            <Button type="submit" variant="tonal">
              <span className="material-symbols-outlined text-[18px]">search</span>
              Cari
            </Button>
            {enrolledSearch && (
              <Button
                variant="text"
                onClick={() => {
                  setEnrolledSearch('');
                  setEnrolledSearchInput('');
                  setEnrolledPage(1);
                }}
              >
                Reset
              </Button>
            )}
          </form>

          <div className="min-h-[360px]">
            {enrolledQuery.isLoading && (
              <div className="p-space-md">
                <SkeletonTable rows={5} columns={4} />
              </div>
            )}

            {enrolledQuery.isError && (
              <div className="p-space-md">
                <Alert variant="error" title="Gagal memuat mahasiswa terdaftar">
                  {getErrorMessage(enrolledQuery.error, 'Terjadi kesalahan jaringan')}
                  <div className="mt-2">
                    <Button variant="text" size="sm" onClick={() => void enrolledQuery.refetch()}>
                      Coba lagi
                    </Button>
                  </div>
                </Alert>
              </div>
            )}

            {!enrolledQuery.isLoading && !enrolledQuery.isError && enrolledItems.length === 0 && (
              <EmptyState
                icon="how_to_reg"
                title={enrolledSearch ? 'Tidak ada hasil pencarian' : 'Belum ada mahasiswa terdaftar'}
                description={
                  enrolledSearch
                    ? 'Coba kata kunci NIM, nama, atau email lain.'
                    : 'Pilih mahasiswa pada panel kanan untuk mendaftarkan ke kelas ini.'
                }
              />
            )}

            {!enrolledQuery.isLoading && !enrolledQuery.isError && enrolledItems.length > 0 && (
              <>
                {isCompact && (
                  <ul className="divide-y divide-outline-variant/30" aria-label="Mahasiswa terdaftar">
                    {enrolledItems.map((enrollment) => (
                      <li key={enrollment.id} className="p-space-md space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <StudentIdentity student={enrollment.student} />
                          <span className="font-mono text-caption text-secondary shrink-0">
                            {enrollment.student.nim}
                          </span>
                        </div>
                        <p className="font-body-sm text-body-sm text-on-surface-variant">
                          {enrollment.student.prodi || '—'}
                          {enrollment.student.angkatan ? ` • Angkatan ${enrollment.student.angkatan}` : ''}
                        </p>
                        <p className="font-caption text-caption text-outline">
                          Terdaftar: {enrollment.enrolled_at ? formatDateTime(enrollment.enrolled_at) : '—'}
                        </p>
                        <Button
                          variant="text"
                          size="sm"
                          className="text-error"
                          onClick={() => setUnenrollTarget(enrollment)}
                          aria-label={`Cabut kepesertaan ${resolveStudentName(enrollment.student)}`}
                        >
                          <span className="material-symbols-outlined text-[18px]">person_remove</span>
                          Unenroll
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className={isCompact ? 'hidden' : undefined}>
              <Table>
                <THead>
                  <TR className="hover:bg-transparent">
                    <TH>NIM</TH>
                    <TH>Nama</TH>
                    <TH>Prodi / Angkatan</TH>
                    <TH>Terdaftar</TH>
                    <TH className="text-right">Aksi</TH>
                  </TR>
                </THead>
                <TBody>
                  {enrolledItems.map((enrollment) => (
                    <TR key={enrollment.id}>
                      <TD className="font-mono text-secondary">{enrollment.student.nim}</TD>
                      <TD>
                        <StudentIdentity student={enrollment.student} />
                      </TD>
                      <TD className="text-on-surface-variant">
                        <div>{enrollment.student.prodi || '—'}</div>
                        <div className="font-caption text-caption text-outline">
                          {enrollment.student.angkatan ? `Angkatan ${enrollment.student.angkatan}` : '—'}
                        </div>
                      </TD>
                      <TD className="font-caption text-caption text-on-surface-variant">
                        {enrollment.enrolled_at ? formatDateTime(enrollment.enrolled_at) : '—'}
                      </TD>
                      <TD className="text-right">
                        <Button
                          variant="text"
                          size="sm"
                          className="text-error"
                          onClick={() => setUnenrollTarget(enrollment)}
                          aria-label={`Cabut kepesertaan ${resolveStudentName(enrollment.student)}`}
                        >
                          <span className="material-symbols-outlined text-[18px]">person_remove</span>
                          Unenroll
                        </Button>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
                </div>
              </>
            )}
          </div>

          <div className="border-t border-outline-variant/20 bg-surface-container px-space-md">
            <Pagination
              page={enrolledQuery.data?.meta.page ?? enrolledPage}
              totalPages={enrolledQuery.data?.meta.totalPages ?? 0}
              total={enrolledFilteredTotal}
              onChange={setEnrolledPage}
            />
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Panel kanan: mahasiswa tersedia                                   */}
        {/* ---------------------------------------------------------------- */}
        <section className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest shadow-sm overflow-hidden">
          <header className="flex flex-wrap items-start justify-between gap-2 border-b border-outline-variant/20 bg-surface-container p-space-md">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-title-lg text-title-lg font-bold text-on-surface">
                  Mahasiswa Tersedia
                </h2>
                <Badge variant="info">{availableTotal}</Badge>
              </div>
              <p className="font-caption text-caption text-on-surface-variant">
                Akun aktif yang belum terdaftar di kelas ini.
              </p>
            </div>
            <Button
              variant="text"
              size="sm"
              onClick={() => void handleSelectAllResults()}
              loading={selectingAll}
              disabled={availableTotal === 0}
            >
              <span className="material-symbols-outlined text-[18px]">done_all</span>
              Pilih semua hasil
            </Button>
          </header>

          <form
            className="flex gap-2 border-b border-outline-variant/20 bg-surface-container-low p-space-md"
            onSubmit={(e) => {
              e.preventDefault();
              setAvailableSearch(availableSearchInput.trim());
              setAvailablePage(1);
            }}
          >
            <Input
              placeholder="Cari nama, NIM, prodi, atau email..."
              value={availableSearchInput}
              onChange={(e) => setAvailableSearchInput(e.target.value)}
              aria-label="Cari mahasiswa tersedia"
              className="flex-1"
            />
            <Button type="submit" variant="tonal">
              <span className="material-symbols-outlined text-[18px]">search</span>
              Cari
            </Button>
            {availableSearch && (
              <Button
                variant="text"
                onClick={() => {
                  setAvailableSearch('');
                  setAvailableSearchInput('');
                  setAvailablePage(1);
                }}
              >
                Reset
              </Button>
            )}
          </form>

          <div className="min-h-[360px]">
            {availableQuery.isLoading && (
              <div className="p-space-md">
                <SkeletonTable rows={6} columns={4} />
              </div>
            )}

            {availableQuery.isError && (
              <div className="p-space-md">
                <Alert variant="error" title="Gagal memuat mahasiswa tersedia">
                  {getErrorMessage(availableQuery.error, 'Terjadi kesalahan jaringan')}
                  <div className="mt-2">
                    <Button variant="text" size="sm" onClick={() => void availableQuery.refetch()}>
                      Coba lagi
                    </Button>
                  </div>
                </Alert>
              </div>
            )}

            {!availableQuery.isLoading && !availableQuery.isError && availableItems.length === 0 && (
              <EmptyState
                icon="group_off"
                title={
                  availableSearch
                    ? 'Tidak ada mahasiswa yang cocok'
                    : 'Semua mahasiswa aktif sudah terdaftar'
                }
                description={
                  availableSearch
                    ? 'Ubah kata kunci pencarian untuk melihat kandidat lain.'
                    : 'Tidak ada kandidat baru pada kelas ini.'
                }
              />
            )}

            {!availableQuery.isLoading && !availableQuery.isError && availableItems.length > 0 && (
              <>
                {isCompact && (
                  <ul className="divide-y divide-outline-variant/30" aria-label="Mahasiswa tersedia">
                    {availableItems.map((student) => {
                      const checked = selectedIds.includes(student.id);
                      return (
                        <li
                          key={student.id}
                          className={`flex items-start gap-3 p-space-md ${checked ? 'bg-primary-container/10' : ''}`}
                        >
                          <input
                            type="checkbox"
                            aria-label={`Pilih ${resolveStudentName(student)}`}
                            checked={checked}
                            onChange={() => toggleStudent(student.id)}
                            className="mt-1 h-5 w-5 accent-primary"
                          />
                          <button
                            type="button"
                            onClick={() => toggleStudent(student.id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <StudentIdentity student={student} />
                            <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
                              {student.nim} • {student.prodi || '—'}
                              {student.angkatan ? ` • Angkatan ${student.angkatan}` : ''}
                            </p>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <div className={isCompact ? 'hidden' : undefined}>
              <Table>
                <THead>
                  <TR className="hover:bg-transparent">
                    <TH className="w-10 text-center">
                      <input
                        type="checkbox"
                        aria-label="Pilih semua mahasiswa pada halaman ini"
                        checked={allVisibleSelected}
                        onChange={toggleVisibleStudents}
                        className="h-4 w-4 accent-primary"
                      />
                    </TH>
                    <TH>NIM</TH>
                    <TH>Nama</TH>
                    <TH>Prodi / Angkatan</TH>
                  </TR>
                </THead>
                <TBody>
                  {availableItems.map((student) => {
                    const checked = selectedIds.includes(student.id);
                    return (
                      <TR
                        key={student.id}
                        className={checked ? 'bg-primary-container/10' : undefined}
                        onClick={() => toggleStudent(student.id)}
                      >
                        <TD className="text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Pilih ${resolveStudentName(student)}`}
                            checked={checked}
                            onChange={() => toggleStudent(student.id)}
                            className="h-4 w-4 accent-primary"
                          />
                        </TD>
                        <TD className="font-mono text-outline">{student.nim}</TD>
                        <TD>
                          <StudentIdentity student={student} />
                        </TD>
                        <TD className="text-on-surface-variant">
                          <div>{student.prodi || '—'}</div>
                          <div className="font-caption text-caption text-outline">
                            {student.angkatan ? `Angkatan ${student.angkatan}` : '—'}
                          </div>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
                </div>
              </>
            )}
          </div>

          <div className="border-t border-outline-variant/20 bg-surface-container px-space-md">
            <Pagination
              page={availableQuery.data?.meta.page ?? availablePage}
              totalPages={availableQuery.data?.meta.totalPages ?? 0}
              total={availableTotal}
              onChange={setAvailablePage}
            />
          </div>

          {/* Sticky action bar */}
          <div className="sticky bottom-0 border-t border-outline-variant/30 bg-surface-container-high/95 px-space-md py-space-sm backdrop-blur">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-title-md text-title-md font-bold text-secondary">
                  Terpilih: {selectedIds.length} mahasiswa
                </p>
                <p className="font-caption text-caption text-on-surface-variant">
                  {selectedIds.length > availableSeats ? (
                    <span className="font-semibold text-error">
                      Pilihan melebihi sisa kursi ({availableSeats}).
                    </span>
                  ) : (
                    <>Sisa kursi setelah pendaftaran: {Math.max(0, availableSeats - selectedIds.length)}</>
                  )}
                </p>
              </div>
              <Button
                onClick={() => void handleBatchEnroll()}
                loading={enrollMutation.isPending}
                disabled={
                  !effectiveClassId ||
                  selectedIds.length === 0 ||
                  selectedIds.length > availableSeats
                }
                className="shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]">how_to_reg</span>
                Daftarkan Terpilih ({selectedIds.length})
              </Button>
            </div>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(unenrollTarget)}
        title="Cabut Kepesertaan Mahasiswa"
        description={
          unenrollTarget
            ? `Cabut ${resolveStudentName(unenrollTarget.student)} (NIM ${unenrollTarget.student.nim}) dari kelas ${effectiveClass?.name ?? ''}? Mahasiswa akan kehilangan akses materi, tugas, kuis, dan presensi kelas ini.`
            : ''
        }
        confirmLabel="Ya, cabut kepesertaan"
        confirmVariant="danger"
        loading={unenrollMutation.isPending}
        onConfirm={() => void handleConfirmUnenroll()}
        onCancel={() => setUnenrollTarget(null)}
      />
    </div>
  );
}
