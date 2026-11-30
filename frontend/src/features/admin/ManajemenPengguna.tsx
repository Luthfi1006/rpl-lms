/**
 * features/admin/ManajemenPengguna.tsx
 *
 * Manajemen Pengguna Master Data Admin (Fase 4, FR-044 s/d FR-048):
 * - Daftar pengguna berbasis API: GET /admin/users dengan search, filter role/status, dan pagination.
 * - Pembuatan akun baru dinamis per role (mahasiswa: NIM, prodi, angkatan; dosen: NIDN/NIP; admin) via POST /admin/users.
 * - Pembaruan data akun (email, role) via PUT /admin/users/:id.
 * - Pengubahan status akun (ACTIVE, INACTIVE, SUSPENDED) via PATCH /admin/users/:id/status.
 * - Reset kata sandi pengguna oleh admin via PUT /admin/users/:id/reset-password.
 * - Zero fixture: seluruh data bersumber langsung dari backend.
 */

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  useAdminUsers,
  useCreateUser,
  useUpdateUser,
  useUpdateUserStatus,
  useResetUserPassword,
} from '../../hooks/queries/useAdmin';
import {
  adminCreateUserSchema,
  adminUpdateUserSchema,
  adminResetPasswordSchema,
  passwordStrength,
  type AdminCreateUserFormValues,
  type AdminUpdateUserFormValues,
  type AdminResetPasswordFormValues,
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
  Alert,
  EmptyState,
  Skeleton,
} from '../../components/ui';
import { useToast } from '../hooks/useToast';
import Toast from '../components/Toast';
import { useCompactView } from '../../hooks/useMediaQuery';
import { HttpApiError } from '../../types/api';
import type { AdminUserListItem, UserRole, UserStatus } from '../../types/admin';
import { resolveAdminUserName } from '../../types/admin';

interface ManajemenPenggunaProps {
  onNavigate?: (path: string) => void;
  onRoleChange?: (role: string) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function ManajemenPengguna({ onNavigate }: ManajemenPenggunaProps) {
  const [toastMessage, showToast] = useToast(3500) as [string | null, (msg: string | null) => void];
  // < 768px: tabel dirender sebagai kartu agar tidak perlu scroll horizontal.
  const isCompact = useCompactView();

  // Filter & Pagination State
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUserListItem | null>(null);
  const [statusTargetUser, setStatusTargetUser] = useState<AdminUserListItem | null>(null);
  const [newStatusValue, setNewStatusValue] = useState<UserStatus>('ACTIVE');
  const [statusReason, setStatusReason] = useState('');
  const [resetPasswordTarget, setResetPasswordTarget] = useState<AdminUserListItem | null>(null);

  // Modal Error state
  const [actionError, setActionError] = useState<string | null>(null);

  // Queries & Mutations
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminUsers({
    page,
    limit: 10,
    search: search || undefined,
    role: (roleFilter as UserRole) || undefined,
    status: (statusFilter as UserStatus) || undefined,
  });

  const createUserMutation = useCreateUser();
  const updateUserMutation = useUpdateUser();
  const updateStatusMutation = useUpdateUserStatus();
  const resetPasswordMutation = useResetUserPassword();

  // React Hook Form for Create User
  const createForm = useForm<AdminCreateUserFormValues>({
    resolver: zodResolver(adminCreateUserSchema) as any,
    defaultValues: {
      username: '',
      email: '',
      password: '',
      role: 'mahasiswa',
      full_name: '',
      status: 'ACTIVE',
      nim: '',
      prodi: '',
      angkatan: new Date().getFullYear(),
      nidn: '',
      nip: '',
      gelar_depan: '',
      gelar_belakang: '',
    },
  });

  const selectedCreateRole = createForm.watch('role');

  // React Hook Form for Edit User
  const editForm = useForm<AdminUpdateUserFormValues>({
    resolver: zodResolver(adminUpdateUserSchema) as any,
    defaultValues: {
      email: '',
      role: 'mahasiswa',
    },
  });

  // React Hook Form for Reset Password
  const resetForm = useForm<AdminResetPasswordFormValues>({
    resolver: zodResolver(adminResetPasswordSchema) as any,
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
  });

  const watchResetPassword = resetForm.watch('newPassword') || '';
  const resetStrength = passwordStrength(watchResetPassword);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearch('');
    setSearchInput('');
    setRoleFilter('');
    setStatusFilter('');
    setPage(1);
  };

  // Open Create Modal
  const openCreateModal = () => {
    setActionError(null);
    createForm.reset({
      username: '',
      email: '',
      password: '',
      role: 'mahasiswa',
      full_name: '',
      status: 'ACTIVE',
      nim: '',
      prodi: '',
      angkatan: new Date().getFullYear(),
      nidn: '',
      nip: '',
      gelar_depan: '',
      gelar_belakang: '',
    });
    setIsAddOpen(true);
  };

  const handleCreateSubmit = createForm.handleSubmit(async (values) => {
    setActionError(null);
    try {
      const payload: any = {
        username: values.username.trim(),
        email: values.email.trim(),
        password: values.password,
        role: values.role,
        full_name: values.full_name?.trim() || undefined,
        status: values.status,
      };

      if (values.role === 'mahasiswa') {
        payload.nim = values.nim?.trim();
        payload.prodi = values.prodi?.trim();
        payload.angkatan = Number(values.angkatan);
      } else if (values.role === 'dosen') {
        payload.nidn = values.nidn?.trim() || undefined;
        payload.nip = values.nip?.trim() || undefined;
        payload.gelar_depan = values.gelar_depan?.trim() || undefined;
        payload.gelar_belakang = values.gelar_belakang?.trim() || undefined;
      }

      await createUserMutation.mutateAsync(payload);
      setIsAddOpen(false);
      showToast(`Akun pengguna ${values.username} berhasil dibuat.`);
    } catch (err: unknown) {
      if (err instanceof HttpApiError) {
        setActionError(err.message);
      } else if (err instanceof Error) {
        setActionError(err.message);
      } else {
        setActionError('Gagal membuat pengguna');
      }
    }
  });

  // Open Edit Modal
  const openEditModal = (user: AdminUserListItem) => {
    setActionError(null);
    setEditingUser(user);
    editForm.reset({
      email: user.email,
      role: user.role,
    });
  };

  const handleEditSubmit = editForm.handleSubmit(async (values) => {
    if (!editingUser) return;
    setActionError(null);
    try {
      await updateUserMutation.mutateAsync({
        id: editingUser.id,
        payload: {
          email: values.email?.trim() || undefined,
          role: values.role,
        },
      });
      setEditingUser(null);
      showToast(`Data akun ${editingUser.username} berhasil diperbarui.`);
    } catch (err: unknown) {
      if (err instanceof HttpApiError) {
        setActionError(err.message);
      } else if (err instanceof Error) {
        setActionError(err.message);
      } else {
        setActionError('Gagal memperbarui pengguna');
      }
    }
  });

  // Open Status Modal
  const openStatusModal = (user: AdminUserListItem) => {
    setActionError(null);
    setStatusTargetUser(user);
    setNewStatusValue(user.status);
    setStatusReason('');
  };

  const handleStatusSubmit = async () => {
    if (!statusTargetUser) return;
    setActionError(null);
    try {
      await updateStatusMutation.mutateAsync({
        id: statusTargetUser.id,
        payload: {
          status: newStatusValue,
          reason: statusReason.trim() || undefined,
        },
      });
      setStatusTargetUser(null);
      showToast(`Status akun ${statusTargetUser.username} berhasil diubah ke ${newStatusValue}.`);
    } catch (err: unknown) {
      if (err instanceof HttpApiError) {
        setActionError(err.message);
      } else if (err instanceof Error) {
        setActionError(err.message);
      } else {
        setActionError('Gagal mengubah status pengguna');
      }
    }
  };

  // Open Reset Password Modal
  const openResetPasswordModal = (user: AdminUserListItem) => {
    setActionError(null);
    setResetPasswordTarget(user);
    resetForm.reset({
      newPassword: '',
      confirmPassword: '',
    });
  };

  const handleResetPasswordSubmit = resetForm.handleSubmit(async (values) => {

    if (!resetPasswordTarget) return;
    setActionError(null);
    try {
      await resetPasswordMutation.mutateAsync({
        id: resetPasswordTarget.id,
        payload: {
          newPassword: values.newPassword,
        },
      });
      setResetPasswordTarget(null);
      showToast(`Kata sandi akun ${resetPasswordTarget.username} berhasil direset.`);
    } catch (err: unknown) {
      if (err instanceof HttpApiError) {
        setActionError(err.message);
      } else if (err instanceof Error) {
        setActionError(err.message);
      } else {
        setActionError('Gagal mereset kata sandi');
      }
    }
  });

  const getStatusBadge = (status: UserStatus) => {
    switch (status) {
      case 'ACTIVE':
        return <Badge variant="success">Aktif</Badge>;
      case 'INACTIVE':
        return <Badge variant="neutral">Nonaktif</Badge>;
      case 'SUSPENDED':
        return <Badge variant="danger">Ditangguhkan</Badge>;
      default:
        return <Badge variant="neutral">{status}</Badge>;
    }
  };

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return <Badge variant="primary">Admin</Badge>;
      case 'dosen':
        return <Badge variant="info">Dosen</Badge>;
      case 'mahasiswa':
        return <Badge variant="neutral">Mahasiswa</Badge>;
      default:
        return <Badge variant="neutral">{role}</Badge>;
    }
  };

  const users = data?.items ?? [];
  const meta = data?.meta;
  const totalPages = meta?.totalPages ?? meta?.total_pages ?? 1;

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
        <span className="text-on-surface font-semibold">Manajemen Pengguna</span>
      </nav>

      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div>
          <h1 className="font-headline-md text-headline-md font-bold text-on-surface">
            Manajemen Pengguna
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">
            Kelola akun sistem LMS: Mahasiswa, Dosen, dan Administrator Kampus.
          </p>
        </div>
        <Button onClick={openCreateModal} className="shrink-0 flex items-center gap-2">
          <span className="material-symbols-outlined text-[20px]">person_add</span>
          Tambah Pengguna
        </Button>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/30 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <Input
            placeholder="Cari nama, username, email, NIM, NIDN..."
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
              { value: '', label: 'Semua Peran' },
              { value: 'mahasiswa', label: 'Mahasiswa' },
              { value: 'dosen', label: 'Dosen' },
              { value: 'admin', label: 'Admin' },
            ]}
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="w-36 h-10"
          />

          <Select
            options={[
              { value: '', label: 'Semua Status' },
              { value: 'ACTIVE', label: 'Aktif' },
              { value: 'INACTIVE', label: 'Nonaktif' },
              { value: 'SUSPENDED', label: 'Ditangguhkan' },
            ]}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-36 h-10"
          />

          {(search || roleFilter || statusFilter) && (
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
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      )}

      {/* Error State */}
      {isError && !isLoading && (
        <Alert variant="error">
          <div className="flex items-center justify-between w-full">
            <span>{error?.message || 'Gagal memuat daftar pengguna.'}</span>
            <Button size="sm" variant="outlined" onClick={() => void refetch()}>
              Coba Lagi
            </Button>
          </div>
        </Alert>
      )}

      {/* Content Table */}
      {!isLoading && !isError && (
        <>
          {users.length === 0 ? (
            <EmptyState
              title="Pengguna Tidak Ditemukan"
              description={
                search || roleFilter || statusFilter
                  ? 'Tidak ada akun yang sesuai dengan kriteria filter saat ini.'
                  : 'Belum ada data pengguna yang terdaftar di sistem.'
              }
              action={
                search || roleFilter || statusFilter ? (
                  <Button variant="tonal" onClick={handleResetFilters}>
                    Reset Filter
                  </Button>
                ) : (
                  <Button onClick={openCreateModal}>Tambah Pengguna Pertama</Button>
                )
              }
            />
          ) : (
            <div className="space-y-4">
              {isCompact && (
                <ul className="space-y-3" aria-label="Daftar pengguna">
                  {users.map((user) => {
                    const fullName = resolveAdminUserName(user);
                    const initials = getInitials(fullName);
                    let identityText = '—';
                    if (user.role === 'mahasiswa') {
                      identityText = user.mahasiswa?.nim
                        ? `${user.mahasiswa.nim}${user.mahasiswa.prodi ? ` • ${user.mahasiswa.prodi}` : ''}`
                        : '—';
                    } else if (user.role === 'dosen') {
                      identityText = user.dosen?.nidn
                        ? `NIDN: ${user.dosen.nidn}`
                        : user.dosen?.nip
                        ? `NIP: ${user.dosen.nip}`
                        : '—';
                    }
                    return (
                      <li
                        key={user.id}
                        className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-bold text-sm shrink-0">
                            {initials}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-on-surface truncate">{fullName}</p>
                            <p className="font-body-sm text-body-sm text-on-surface-variant truncate">
                              @{user.username} • {user.email}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              {getRoleBadge(user.role)}
                              {getStatusBadge(user.status)}
                            </div>
                            <p className="mt-2 font-mono text-xs text-on-surface-variant">{identityText}</p>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-1 border-t border-outline-variant/30 pt-2">
                          <Button variant="text" size="sm" onClick={() => openEditModal(user)} title="Ubah Data Akun">
                            Edit
                          </Button>
                          <Button variant="text" size="sm" onClick={() => openStatusModal(user)} title="Ubah Status Akun">
                            Status
                          </Button>
                          <Button
                            variant="text"
                            size="sm"
                            onClick={() => openResetPasswordModal(user)}
                            title="Reset Kata Sandi"
                          >
                            Reset Sandi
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
                    <TH>Pengguna</TH>
                    <TH>Peran</TH>
                    <TH>Identitas</TH>
                    <TH>Status</TH>
                    <TH className="text-right">Aksi</TH>
                  </TR>
                </THead>
                <TBody>
                  {users.map((user) => {
                    const fullName = resolveAdminUserName(user);
                    const initials = getInitials(fullName);

                    let identityText = '—';
                    if (user.role === 'mahasiswa') {
                      identityText = user.mahasiswa?.nim
                        ? `${user.mahasiswa.nim}${user.mahasiswa.prodi ? ` • ${user.mahasiswa.prodi}` : ''}`
                        : '—';
                    } else if (user.role === 'dosen') {
                      identityText = user.dosen?.nidn
                        ? `NIDN: ${user.dosen.nidn}`
                        : user.dosen?.nip
                        ? `NIP: ${user.dosen.nip}`
                        : '—';
                    }

                    return (
                      <TR key={user.id}>
                        <TD>
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-bold text-sm shrink-0">
                              {initials}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-semibold text-on-surface truncate">
                                {fullName}
                              </span>
                              <span className="font-body-sm text-body-sm text-on-surface-variant truncate">
                                @{user.username} • {user.email}
                              </span>
                            </div>
                          </div>
                        </TD>
                        <TD>{getRoleBadge(user.role)}</TD>
                        <TD className="font-mono text-xs">{identityText}</TD>
                        <TD>{getStatusBadge(user.status)}</TD>
                        <TD className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="text"
                              size="sm"
                              onClick={() => openEditModal(user)}
                              title="Ubah Data Akun"
                            >
                              Edit
                            </Button>
                            <Button
                              variant="text"
                              size="sm"
                              onClick={() => openStatusModal(user)}
                              title="Ubah Status Akun"
                            >
                              Status
                            </Button>
                            <Button
                              variant="text"
                              size="sm"
                              onClick={() => openResetPasswordModal(user)}
                              title="Reset Kata Sandi"
                            >
                              Reset Sandi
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

      {/* Modal: Tambah Pengguna */}
      <Modal
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Tambah Pengguna Baru"
        dismissable={!createUserMutation.isPending}
        footer={
          <>
            <Button
              variant="text"
              onClick={() => setIsAddOpen(false)}
              disabled={createUserMutation.isPending}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleCreateSubmit}
              loading={createUserMutation.isPending}
            >
              Simpan Pengguna
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {actionError && <Alert variant="error">{actionError}</Alert>}

          <Select
            label="Peran Akun (Role)"
            required
            options={[
              { value: 'mahasiswa', label: 'Mahasiswa' },
              { value: 'dosen', label: 'Dosen' },
              { value: 'admin', label: 'Administrator' },
            ]}
            error={createForm.formState.errors.role?.message}
            {...createForm.register('role')}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input
              label="Username"
              required
              placeholder="contoh: dimas.arya"
              error={createForm.formState.errors.username?.message}
              {...createForm.register('username')}
            />
            <Input
              label="Email"
              type="email"
              required
              placeholder="user@kampus.ac.id"
              error={createForm.formState.errors.email?.message}
              {...createForm.register('email')}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input
              label="Nama Lengkap"
              placeholder="Nama lengkap pengguna"
              error={createForm.formState.errors.full_name?.message}
              {...createForm.register('full_name')}
            />
            <Input
              label="Kata Sandi Awal"
              type="password"
              required
              placeholder="Minimal 8 karakter"
              error={createForm.formState.errors.password?.message}
              {...createForm.register('password')}
            />
          </div>

          {/* Conditional Fields: Mahasiswa */}
          {selectedCreateRole === 'mahasiswa' && (
            <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/30 space-y-3">
              <span className="font-label-sm text-xs font-semibold uppercase text-primary">
                Data Khusus Mahasiswa
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Input
                  label="NIM"
                  required
                  placeholder="24670001"
                  error={createForm.formState.errors.nim?.message}
                  {...createForm.register('nim')}
                />
                <Input
                  label="Program Studi"
                  required
                  placeholder="Teknik Informatika"
                  error={createForm.formState.errors.prodi?.message}
                  {...createForm.register('prodi')}
                />
                <Input
                  label="Tahun Angkatan"
                  type="number"
                  required
                  placeholder="2024"
                  error={createForm.formState.errors.angkatan?.message as string | undefined}
                  {...createForm.register('angkatan', { valueAsNumber: true })}
                />
              </div>
            </div>
          )}

          {/* Conditional Fields: Dosen */}
          {selectedCreateRole === 'dosen' && (
            <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/30 space-y-3">
              <span className="font-label-sm text-xs font-semibold uppercase text-info">
                Data Khusus Dosen
              </span>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Input
                  label="NIDN"
                  placeholder="0612345601"
                  error={createForm.formState.errors.nidn?.message}
                  {...createForm.register('nidn')}
                />
                <Input
                  label="NIP"
                  placeholder="198001012005011001"
                  error={createForm.formState.errors.nip?.message}
                  {...createForm.register('nip')}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Input
                  label="Gelar Depan"
                  placeholder="Dr. / Ir."
                  {...createForm.register('gelar_depan')}
                />
                <Input
                  label="Gelar Belakang"
                  placeholder="M.Kom. / Ph.D."
                  {...createForm.register('gelar_belakang')}
                />
              </div>
            </div>
          )}
        </form>
      </Modal>

      {/* Modal: Ubah Pengguna */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={`Ubah Akun: ${editingUser?.username}`}
        dismissable={!updateUserMutation.isPending}
        footer={
          <>
            <Button
              variant="text"
              onClick={() => setEditingUser(null)}
              disabled={updateUserMutation.isPending}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleEditSubmit}
              loading={updateUserMutation.isPending}
            >
              Simpan Perubahan
            </Button>
          </>
        }
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {actionError && <Alert variant="error">{actionError}</Alert>}

          <Input
            label="Email"
            type="email"
            required
            error={editForm.formState.errors.email?.message}
            {...editForm.register('email')}
          />

          <Select
            label="Peran Akun (Role)"
            options={[
              { value: 'mahasiswa', label: 'Mahasiswa' },
              { value: 'dosen', label: 'Dosen' },
              { value: 'admin', label: 'Administrator' },
            ]}
            error={editForm.formState.errors.role?.message}
            {...editForm.register('role')}
          />
        </form>
      </Modal>

      {/* Modal: Ubah Status */}
      <Modal
        open={Boolean(statusTargetUser)}
        onClose={() => setStatusTargetUser(null)}
        title={`Ubah Status Akun: ${statusTargetUser?.username}`}
        dismissable={!updateStatusMutation.isPending}
        footer={
          <>
            <Button
              variant="text"
              onClick={() => setStatusTargetUser(null)}
              disabled={updateStatusMutation.isPending}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant={newStatusValue === 'SUSPENDED' ? 'danger' : 'filled'}
              onClick={handleStatusSubmit}
              loading={updateStatusMutation.isPending}
            >
              Perbarui Status
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {actionError && <Alert variant="error">{actionError}</Alert>}

          <Select
            label="Pilih Status Baru"
            value={newStatusValue}
            onChange={(e) => setNewStatusValue(e.target.value as UserStatus)}
            options={[
              { value: 'ACTIVE', label: 'ACTIVE — Akun Aktif' },
              { value: 'INACTIVE', label: 'INACTIVE — Akun Tidak Aktif' },
              { value: 'SUSPENDED', label: 'SUSPENDED — Ditangguhkan' },
            ]}
          />

          {newStatusValue !== 'ACTIVE' && (
            <Alert variant="warning">
              Menonaktifkan atau menangguhkan akun akan seketika mencabut seluruh sesi login (refresh token) milik pengguna ini.
            </Alert>
          )}

          <Input
            label="Alasan Perubahan Status (Opsional)"
            placeholder="Contoh: Cuti akademik, pelanggaran kode etik..."
            value={statusReason}
            onChange={(e) => setStatusReason(e.target.value)}
          />
        </div>
      </Modal>

      {/* Modal: Reset Password */}
      <Modal
        open={Boolean(resetPasswordTarget)}
        onClose={() => setResetPasswordTarget(null)}
        title={`Reset Sandi: ${resetPasswordTarget?.username}`}
        dismissable={!resetPasswordMutation.isPending}
        footer={
          <>
            <Button
              variant="text"
              onClick={() => setResetPasswordTarget(null)}
              disabled={resetPasswordMutation.isPending}
            >
              Batal
            </Button>
            <Button
              type="button"
              onClick={handleResetPasswordSubmit}
              loading={resetPasswordMutation.isPending}
            >
              Reset Sandi Sekarang
            </Button>
          </>
        }
      >
        <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
          {actionError && <Alert variant="error">{actionError}</Alert>}

          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Masukkan kata sandi baru untuk <strong>{resetPasswordTarget?.username}</strong> ({resetPasswordTarget?.email}). Kata sandi harus memenuhi aturan kompleksitas keamanan (huruf besar, huruf kecil, angka, dan simbol).
          </p>

          <Input
            id="reset-new-password" label="Kata Sandi Baru"
            type="password"
            required
            error={resetForm.formState.errors.newPassword?.message}
            {...resetForm.register('newPassword')}
          />

          {watchResetPassword && (
            <div className="flex items-center gap-2">
              <div className="flex-1 h-2 rounded-full bg-surface-container overflow-hidden">
                <div
                  className={`h-full transition-all ${resetStrength.color}`}
                  style={{ width: `${resetStrength.score}%` }}
                />
              </div>
              <span className="font-caption text-xs font-semibold text-on-surface-variant">
                {resetStrength.label}
              </span>
            </div>
          )}

          <Input
            id="reset-confirm-password" label="Konfirmasi Kata Sandi"
            type="password"
            required
            error={resetForm.formState.errors.confirmPassword?.message}
            {...resetForm.register('confirmPassword')}
          />
        </form>
      </Modal>
    </div>
  );
}
