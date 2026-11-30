/**
 * features/admin/JejakAudit.tsx
 *
 * Jejak Audit & Integritas Sistem (Fase 5, OpenAPI v1.4.1, Admin only).
 *
 * - Daftar: GET /admin/audit-logs dengan filter aksi, entitas, tanggal,
 *   aktor/kata kunci + pagination server-side.
 * - Detail: GET /admin/audit-logs/:id saat modal inspeksi dibuka.
 * - Ekspor CSV: GET /admin/audit-logs/export (FR-058) dengan filter aktif,
 *   diunduh sebagai blob terautentikasi.
 * - Diff old_values vs new_values dimasking di klien (`lib/audit.ts`) sebelum
 *   ditampilkan/dicopy agar kredensial tidak bocor ke layar.
 *
 * Tidak ada fixture maupun ekspor palsu; seluruh angka berasal dari `meta`.
 */

import { useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  Pagination,
  Select,
  SkeletonTable,
  Skeleton,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '../../components/ui';
import { useToast, useCopyFeedback } from '../hooks/useToast';
import Toast from '../components/Toast';
import { useCompactView } from '../../hooks/useMediaQuery';
import { getErrorMessage as describeErrorMessage } from '../../lib/errors';
import { useAuditLogDetail, useAuditLogs } from '../../hooks/queries/useAudit';
import { auditApi } from '../../services/endpoints/audit';
import { triggerBrowserDownload } from '../../services/download';
import type { AuditLogItem } from '../../types/audit';
import { resolveAuditActorName } from '../../types/audit';
import {
  auditActionTone,
  formatAuditActionLabel,
  formatAuditEntityLabel,
  formatAuditJson,
} from '../../lib/audit';
import { formatDateTimeWithZone } from '../../lib/format';

interface JejakAuditProps {
  onNavigate?: (path: string) => void;
  onRoleChange?: (role: string) => void;
}

const PAGE_SIZE = 10;

const ACTION_OPTIONS = [
  { value: '', label: 'Semua aksi' },
  { value: 'LOGIN', label: 'LOGIN' },
  { value: 'LOGOUT', label: 'LOGOUT' },
  { value: 'CREATE_USER', label: 'CREATE_USER' },
  { value: 'UPDATE_USER', label: 'UPDATE_USER' },
  { value: 'UPDATE_USER_STATUS', label: 'UPDATE_USER_STATUS' },
  { value: 'RESET_PASSWORD', label: 'RESET_PASSWORD' },
  { value: 'CREATE_COURSE', label: 'CREATE_COURSE' },
  { value: 'UPDATE_COURSE', label: 'UPDATE_COURSE' },
  { value: 'DELETE_COURSE', label: 'DELETE_COURSE' },
  { value: 'CREATE_CLASS', label: 'CREATE_CLASS' },
  { value: 'UPDATE_CLASS', label: 'UPDATE_CLASS' },
  { value: 'DELETE_CLASS', label: 'DELETE_CLASS' },
  { value: 'ENROLL_STUDENT', label: 'ENROLL_STUDENT' },
  { value: 'UNENROLL_STUDENT', label: 'UNENROLL_STUDENT' },
  { value: 'UPDATE_CONFIG', label: 'UPDATE_CONFIG' },
  { value: 'CREATE_MATERIAL', label: 'CREATE_MATERIAL' },
  { value: 'UPDATE_MATERIAL', label: 'UPDATE_MATERIAL' },
  { value: 'DELETE_MATERIAL', label: 'DELETE_MATERIAL' },
  { value: 'GRADE_SUBMISSION', label: 'GRADE_SUBMISSION' },
  { value: 'CREATE_QUIZ', label: 'CREATE_QUIZ' },
];

const ENTITY_OPTIONS = [
  { value: '', label: 'Semua entitas' },
  { value: 'users', label: 'Pengguna & Auth' },
  { value: 'courses', label: 'Mata Kuliah' },
  { value: 'classes', label: 'Kelas / Rombel' },
  { value: 'enrollments', label: 'Enrollment' },
  { value: 'system_config', label: 'Konfigurasi Sistem' },
  { value: 'materials', label: 'Materi' },
  { value: 'assignments', label: 'Tugas' },
  { value: 'submissions', label: 'Submission' },
  { value: 'quizzes', label: 'Kuis' },
  { value: 'attendance', label: 'Presensi' },
  { value: 'profile', label: 'Profil' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SYS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function JejakAudit({ onNavigate }: JejakAuditProps) {
  const [toastMessage, showToast] = useToast(3500) as [
    string | null,
    (message: string | null) => void,
  ];
  // < 768px: tabel dirender sebagai kartu.
  const isCompact = useCompactView();
  const [copyText, handleCopy] = useCopyFeedback('Salin Raw JSON') as [
    string,
    (text: string) => void,
  ];

  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [entity, setEntity] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const logsQuery = useAuditLogs({
    page,
    limit: PAGE_SIZE,
    action: action || undefined,
    entity: entity || undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    search: search || undefined,
    sortBy: 'created_at',
    sortOrder: 'desc',
  });

  const detailQuery = useAuditLogDetail(selectedId);
  const items = logsQuery.data?.items ?? [];
  const meta = logsQuery.data?.meta;
  const totalPages = meta?.totalPages ?? meta?.total_pages ?? 0;
  const total = meta?.total ?? 0;
  const hasFilters = Boolean(action || entity || startDate || endDate || search);

  const selectedFromList = items.find((item) => item.id === selectedId) ?? null;
  const detail = detailQuery.data ?? selectedFromList;

  const handleResetFilters = () => {
    setAction('');
    setEntity('');
    setStartDate('');
    setEndDate('');
    setSearch('');
    setSearchInput('');
    setPage(1);
  };

  const openDetail = (log: AuditLogItem) => {
    setSelectedId(log.id);
  };

  /** Ekspor CSV memakai filter aktif (FR-058); backend membatasi jumlah baris. */
  const handleExport = async () => {
    setExportError(null);
    setExporting(true);
    try {
      const { blob, filename } = await auditApi.fetchAuditLogsCsv({
        action: action || undefined,
        entity: entity || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        search: search || undefined,
        sortBy: 'created_at',
        sortOrder: 'desc',
      });
      triggerBrowserDownload(blob, filename);
    } catch (error) {
      setExportError(describeErrorMessage(error, 'Ekspor jejak audit gagal. Coba lagi.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col w-full pb-16">
      <Toast message={toastMessage} onClose={() => showToast(null)} />

      {/* Header */}
      <div className="flex flex-col gap-space-sm pt-space-md mb-space-lg">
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
          <span className="text-primary font-bold">Jejak Audit</span>
        </nav>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
          <div>
            <div className="flex flex-wrap items-center gap-space-sm">
              <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">
                Jejak Audit &amp; Integritas Sistem
              </h1>
              <Badge variant="neutral">Audit Trail Viewer</Badge>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant mt-1 max-w-4xl">
              Pelacakan mutasi data, histori otentikasi, dan aktivitas administratif terpusat.
              Data diambil dari <code className="font-mono text-secondary">/api/admin/audit-logs</code>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-space-sm">
            <Badge variant="success">
              <span className="material-symbols-outlined text-[14px]">verified</span>
              Admin read-only
            </Badge>
            <Badge variant="neutral">
              <span className="material-symbols-outlined text-[14px] text-secondary">database</span>
              Total: {total} entri
            </Badge>
            <Button
              variant="outlined"
              size="sm"
              loading={exporting}
              onClick={() => void handleExport()}
              aria-label="Ekspor CSV jejak audit"
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              Ekspor CSV
            </Button>
          </div>
        </div>
      </div>

      {exportError && (
        <Alert variant="error" title="Ekspor gagal" className="mb-space-lg">
          <p>{exportError}</p>
        </Alert>
      )}

      {/* Filter */}
      <section className="mb-space-lg rounded-xl border border-outline-variant/30 bg-surface-container p-space-md shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 font-title-md text-title-md font-semibold text-on-surface">
            <span className="material-symbols-outlined text-[20px] text-primary">filter_alt</span>
            Filter &amp; Penelusuran Log
          </h2>
          <span className="font-caption text-caption text-on-surface-variant">
            Waktu ditampilkan dengan zona perangkat Anda
          </span>
        </div>

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-space-sm">
          <Input
            type="date"
            label="Dari tanggal"
            value={startDate}
            max={endDate || undefined}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
          />
          <Input
            type="date"
            label="Sampai tanggal"
            value={endDate}
            min={startDate || undefined}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
          />
          <Select
            label="Tipe aksi"
            options={ACTION_OPTIONS}
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
          />
          <Select
            label="Entitas sistem"
            options={ENTITY_OPTIONS}
            value={entity}
            onChange={(e) => {
              setEntity(e.target.value);
              setPage(1);
            }}
          />

          <form
            className="flex flex-col gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(searchInput.trim());
              setPage(1);
            }}
          >
            <Input
              label="Aktor / kata kunci"
              placeholder="Username, email, aksi..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              helperText="Dicari pada username/email aktor, aksi, entitas, dan ID entitas"
            />
            <div className="flex gap-2">
              <Button type="submit" variant="tonal" size="sm" className="flex-1">
                <span className="material-symbols-outlined text-[16px]">search</span>
                Terapkan
              </Button>
              {hasFilters && (
                <Button variant="text" size="sm" onClick={handleResetFilters}>
                  Reset
                </Button>
              )}
            </div>
          </form>
        </div>
      </section>

      {/* Tabel log */}
      <section className="mb-space-lg overflow-hidden rounded-xl border border-outline-variant/30 bg-surface-container-lowest shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/20 bg-surface-container px-space-md py-space-sm">
          <h2 className="font-title-md text-title-md font-semibold text-on-surface">
            Daftar Aktivitas &amp; Mutasi State
          </h2>
          <span className="font-caption text-caption text-on-surface-variant">
            {total === 0 ? 'Tidak ada entri' : `${total} entri sesuai filter`}
          </span>
        </header>

        {logsQuery.isLoading && (
          <div className="p-space-md">
            <SkeletonTable rows={6} columns={6} />
          </div>
        )}

        {logsQuery.isError && (
          <div className="p-space-md">
            <Alert variant="error" title="Gagal memuat jejak audit">
              {describeErrorMessage(logsQuery.error, 'Terjadi kesalahan jaringan')}
              <div className="mt-2">
                <Button variant="text" size="sm" onClick={() => void logsQuery.refetch()}>
                  Coba lagi
                </Button>
              </div>
            </Alert>
          </div>
        )}

        {!logsQuery.isLoading && !logsQuery.isError && items.length === 0 && (
          <EmptyState
            icon="manage_search"
            title="Tidak ada jejak audit"
            description={
              hasFilters
                ? 'Tidak ada log yang cocok dengan filter. Longgarkan filter atau reset.'
                : 'Belum ada aktivitas yang tercatat pada sistem.'
            }
            action={
              hasFilters ? (
                <Button variant="tonal" onClick={handleResetFilters}>
                  Reset Filter
                </Button>
              ) : undefined
            }
          />
        )}

        {!logsQuery.isLoading && !logsQuery.isError && items.length > 0 && (
          <>
            {isCompact && (
              <ul className="divide-y divide-outline-variant/30" aria-label="Daftar jejak audit">
                {items.map((log) => {
                  const actorName = resolveAuditActorName(log);
                  return (
                    <li key={log.id} className="p-space-md space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-[12px] font-bold text-on-primary-container">
                            {getInitials(actorName)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-label-md text-label-md font-semibold text-on-surface truncate">
                              {actorName}
                            </p>
                            <p className="font-caption text-caption text-outline truncate">
                              {formatDateTimeWithZone(log.created_at)}
                            </p>
                          </div>
                        </div>
                        <Badge variant={auditActionTone(log.action)}>
                          {formatAuditActionLabel(log.action)}
                        </Badge>
                      </div>
                      <dl className="space-y-1 font-body-sm text-body-sm text-on-surface-variant">
                        <div className="flex gap-1">
                          <dt className="shrink-0">Entitas:</dt>
                          <dd className="text-on-surface">{formatAuditEntityLabel(log.entity)}</dd>
                        </div>
                        <div className="flex gap-1">
                          <dt className="shrink-0">Target:</dt>
                          <dd className="break-all text-secondary">{log.entity_id ?? '—'}</dd>
                        </div>
                        <div className="flex gap-1">
                          <dt className="shrink-0">IP:</dt>
                          <dd className="font-mono text-caption">{log.ip_address || '—'}</dd>
                        </div>
                      </dl>
                      <Button
                        variant="outlined"
                        size="sm"
                        onClick={() => openDetail(log)}
                        aria-label={`Lihat detail audit ${formatAuditActionLabel(log.action)}`}
                      >
                        <span className="material-symbols-outlined text-[16px]">difference</span>
                        Lihat Diff
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className={isCompact ? 'hidden' : undefined}>
            <Table>
            <THead>
              <TR className="hover:bg-transparent">
                <TH>Waktu</TH>
                <TH>Aktor</TH>
                <TH>Aksi</TH>
                <TH>Entitas &amp; Target</TH>
                <TH>IP Address</TH>
                <TH className="text-right">Detail</TH>
              </TR>
            </THead>
            <TBody>
              {items.map((log) => {
                const actorName = resolveAuditActorName(log);
                return (
                  <TR key={log.id}>
                    <TD className="whitespace-nowrap font-caption text-caption text-on-surface-variant">
                      {formatDateTimeWithZone(log.created_at)}
                    </TD>
                    <TD>
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-container text-[12px] font-bold text-on-primary-container">
                          {getInitials(actorName)}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-label-md text-label-md font-semibold text-on-surface">
                            {actorName}
                          </span>
                          <span className="font-caption text-caption text-outline">
                            {log.user?.username ?? 'sistem'}
                            {log.user?.role ? ` • ${log.user.role}` : ''}
                          </span>
                        </div>
                      </div>
                    </TD>
                    <TD>
                      <Badge variant={auditActionTone(log.action)}>
                        {formatAuditActionLabel(log.action)}
                      </Badge>
                    </TD>
                    <TD>
                      <div className="flex flex-col">
                        <span className="font-label-md text-label-md text-on-surface">
                          {formatAuditEntityLabel(log.entity)}
                        </span>
                        <span className="font-caption text-caption text-secondary break-all">
                          {log.entity_id ?? '—'}
                        </span>
                      </div>
                    </TD>
                    <TD className="whitespace-nowrap font-mono text-caption text-caption text-on-surface-variant">
                      {log.ip_address || '—'}
                    </TD>
                    <TD className="text-right">
                      <Button
                        variant="outlined"
                        size="sm"
                        onClick={() => openDetail(log)}
                        aria-label={`Lihat detail audit ${formatAuditActionLabel(log.action)}`}
                      >
                        <span className="material-symbols-outlined text-[16px]">difference</span>
                        Lihat Diff
                      </Button>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
            </div>
          </>
        )}

        <div className="border-t border-outline-variant/20 bg-surface-container px-space-md">
          <Pagination
            page={meta?.page ?? page}
            totalPages={totalPages}
            total={total}
            onChange={setPage}
          />
        </div>
      </section>

      <Alert variant="info" title="Catatan integritas">
        Nilai lama/baru disanitasi sebelum ditampilkan. Password, token, dan secret selalu
        dimasking sebagai <code>[disensor]</code>. Log tidak menyediakan operasi ubah/hapus.
      </Alert>

      {/* Modal detail diff */}
      <Modal
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title="Inspeksi Perubahan Data"
        className="max-w-5xl"
        footer={
          <Button variant="outlined" onClick={() => setSelectedId(null)}>
            Tutup Inspektor
          </Button>
        }
      >
        {detailQuery.isLoading && (
          <div className="space-y-3" role="status" aria-label="Memuat detail audit">
            <Skeleton className="h-5 w-2/3" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Skeleton className="h-40" />
              <Skeleton className="h-40" />
            </div>
          </div>
        )}

        {detailQuery.isError && (
          <Alert variant="error" title="Gagal memuat detail audit">
            {describeErrorMessage(detailQuery.error, 'Terjadi kesalahan jaringan')}
            <div className="mt-2">
              <Button variant="text" size="sm" onClick={() => void detailQuery.refetch()}>
                Coba lagi
              </Button>
            </div>
          </Alert>
        )}

        {!detailQuery.isLoading && detail && (
          <div className="flex flex-col gap-space-md">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={auditActionTone(detail.action)}>
                  {formatAuditActionLabel(detail.action)}
                </Badge>
                <span className="font-title-md text-title-md font-semibold text-on-surface">
                  {formatAuditEntityLabel(detail.entity)}
                </span>
                <span className="font-mono text-caption text-caption text-secondary break-all">
                  {detail.entity_id ?? '—'}
                </span>
              </div>
              <p className="font-caption text-caption text-on-surface-variant">
                Pelaku: <strong>{resolveAuditActorName(detail)}</strong> •{' '}
                {formatDateTimeWithZone(detail.created_at)} • IP {detail.ip_address || '—'}
              </p>
              {detail.user_agent && (
                <p className="font-caption text-caption text-outline break-all">
                  Perangkat: {detail.user_agent}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
              <div className="overflow-hidden rounded-xl border border-danger-border bg-danger-soft">
                <div className="bg-danger-solid/15 px-space-md py-2 font-label-sm text-label-sm font-bold text-danger-ink">
                  Nilai Lama (old_values)
                </div>
                <pre className="max-h-80 overflow-auto bg-surface-container-lowest p-space-md font-mono text-xs text-danger-ink">
                  <code>{formatAuditJson(detail.old_values)}</code>
                </pre>
              </div>
              <div className="overflow-hidden rounded-xl border border-success-border bg-success-soft">
                <div className="bg-success-solid/15 px-space-md py-2 font-label-sm text-label-sm font-bold text-success-ink">
                  Nilai Baru (new_values)
                </div>
                <pre className="max-h-80 overflow-auto bg-surface-container-lowest p-space-md font-mono text-xs text-success-ink">
                  <code>{formatAuditJson(detail.new_values)}</code>
                </pre>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-outline-variant/20 bg-surface-container p-space-sm">
              <span className="font-caption text-caption text-outline">
                Data sensitif dimasking. Log bersifat read-only.
              </span>
              <Button
                variant="tonal"
                size="sm"
                onClick={() =>
                  handleCopy(
                    JSON.stringify(
                      {
                        id: detail.id,
                        action: detail.action,
                        entity: detail.entity,
                        entity_id: detail.entity_id,
                        old_values: JSON.parse(formatAuditJson(detail.old_values)),
                        new_values: JSON.parse(formatAuditJson(detail.new_values)),
                        created_at: detail.created_at,
                      },
                      null,
                      2
                    )
                  )
                }
              >
                <span className="material-symbols-outlined text-[16px]">content_copy</span>
                {copyText}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
