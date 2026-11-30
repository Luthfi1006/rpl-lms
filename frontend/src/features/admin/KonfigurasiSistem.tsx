/**
 * features/admin/KonfigurasiSistem.tsx
 *
 * Konfigurasi Sistem Master Data Admin (Fase 4, FR-049 & FR-050, BR-007, BR-008):
 * - Membaca konfigurasi efektif sistem via GET /admin/config.
 * - Memperbarui kebijakan berkas: daftar ekstensi diizinkan (subset aman .pdf, .docx, .xlsx, .zip) dan batas ukuran berkas (5-10 MB).
 * - Ambang kehadiran perkuliahan untuk syarat ujian (0-100%).
 * - Menyimpan pembaruan via PUT /admin/config.
 * - Menampilkan peringatan dampak konfigurasi pada sistem secara keseluruhan.
 * - Zero fixture: seluruh data tersimpan dan terbaca dari database backend.
 */

import { useState, useEffect } from 'react';
import { useAdminConfig, useUpdateAdminConfig } from '../../hooks/queries/useAdmin';
import {
  Button,
  Alert,
  Skeleton,
} from '../../components/ui';
import { systemConfigSchema } from '../../lib/validation';
import { useToast } from '../hooks/useToast';
import Toast from '../components/Toast';
import { HttpApiError } from '../../types/api';

const ALL_SAFE_EXTENSIONS = ['.pdf', '.docx', '.xlsx', '.zip'];

interface KonfigurasiSistemProps {
  onNavigate?: (path: string) => void;
  onRoleChange?: (role: string) => void;
}

export default function KonfigurasiSistem({ onNavigate }: KonfigurasiSistemProps) {
  const [toastMessage, showToast] = useToast(3500) as [string | null, (msg: string | null) => void];

  const { data: config, isLoading, isError, error, refetch } = useAdminConfig();
  const updateMutation = useUpdateAdminConfig();

  // Form State
  const [allowedExtensions, setAllowedExtensions] = useState<string[]>([...ALL_SAFE_EXTENSIONS]);
  const [maxSizeMb, setMaxSizeMb] = useState<number>(10);
  const [attendanceThreshold, setAttendanceThreshold] = useState<number>(70);
  const [actionError, setActionError] = useState<string | null>(null);

  // Sync state when config loads
  useEffect(() => {
    if (config) {
      if (config.file?.allowed_extensions) {
        setAllowedExtensions(config.file.allowed_extensions);
      }
      if (typeof config.file?.max_size_mb === 'number') {
        setMaxSizeMb(config.file.max_size_mb);
      }
      if (typeof config.attendance?.threshold_percentage === 'number') {
        setAttendanceThreshold(config.attendance.threshold_percentage);
      }
    }
  }, [config]);

  const toggleExtension = (ext: string) => {
    if (allowedExtensions.includes(ext)) {
      if (allowedExtensions.length === 1) {
        showToast('Minimal satu ekstensi berkas harus tetap diizinkan.');
        return;
      }
      setAllowedExtensions(allowedExtensions.filter((e) => e !== ext));
    } else {
      setAllowedExtensions([...allowedExtensions, ext]);
    }
  };

  const handleResetDefaults = () => {
    setAllowedExtensions([...ALL_SAFE_EXTENSIONS]);
    setMaxSizeMb(10);
    setAttendanceThreshold(70);
    showToast('Parameter dikembalikan ke nilai standar rekomendasi kampus (belum disimpan ke server).');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);

    // Guard non-finite: nilai selain angka valid (mis. NaN dari state yang
    // diisi programatik) ditolak sebelum skema; input kosong menghasilkan
    // Number('') = 0 dan ditangkap oleh rentang skema di bawah.
    if (!Number.isFinite(maxSizeMb) || !Number.isFinite(attendanceThreshold)) {
      setActionError('Nilai konfigurasi wajib berupa angka yang valid.');
      return;
    }

    const parsed = systemConfigSchema.safeParse({
      allowed_extensions: allowedExtensions,
      max_size_mb: maxSizeMb,
      threshold_percentage: attendanceThreshold,
    });

    if (!parsed.success) {
      setActionError(parsed.error.issues[0]?.message ?? 'Konfigurasi sistem tidak valid.');
      return;
    }

    try {
      await updateMutation.mutateAsync({
        file: {
          allowed_extensions: allowedExtensions,
          max_size_mb: maxSizeMb,
        },
        attendance: {
          threshold_percentage: attendanceThreshold,
        },
      });
      showToast('Konfigurasi sistem berhasil diperbarui dan diterapkan ke seluruh server.');
    } catch (err: unknown) {
      if (err instanceof HttpApiError) {
        setActionError(err.message);
      } else if (err instanceof Error) {
        setActionError(err.message);
      } else {
        setActionError('Gagal menyimpan konfigurasi sistem');
      }
    }
  };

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
        <span className="text-on-surface font-semibold">Konfigurasi Sistem</span>
      </nav>

      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-surface-container-high via-surface-container to-surface-container-low p-6 shadow-sm border border-outline-variant/30">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label-sm text-xs font-bold">
                E-Learning Core System
              </span>
              <span className="font-caption text-xs text-on-surface-variant">
                Pengaturan Global LMS
              </span>
            </div>
            <h1 className="font-headline-md text-headline-md font-bold text-on-surface">
              Konfigurasi Sistem &amp; Kebijakan Berkas
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant mt-1">
              Kelola batas ukuran berkas (BR-008), ekstensi dokumen yang sah (BR-007), dan ambang batas presensi (FR-050).
            </p>
          </div>

          <Button
            type="button"
            variant="outlined"
            onClick={handleResetDefaults}
            className="shrink-0 flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[20px]">restart_alt</span>
            Reset Default
          </Button>
        </div>

        {config?.updated_at && (
          <div className="mt-4 pt-3 border-t border-outline-variant/20 flex items-center gap-2 text-xs text-on-surface-variant">
            <span className="material-symbols-outlined text-[16px]">history</span>
            <span>
              Terakhir diperbarui:{' '}
              <strong>{new Date(config.updated_at).toLocaleString('id-ID')}</strong>
              {config.updated_by ? ` oleh @${config.updated_by.username}` : ''}
            </span>
          </div>
        )}
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      )}

      {/* Error State */}
      {isError && !isLoading && (
        <Alert variant="error">
          <div className="flex items-center justify-between w-full">
            <span>{error?.message || 'Gagal memuat konfigurasi sistem.'}</span>
            <Button size="sm" variant="outlined" onClick={() => void refetch()}>
              Coba Lagi
            </Button>
          </div>
        </Alert>
      )}

      {/* Form Content */}
      {!isLoading && !isError && (
        <form onSubmit={handleSave} noValidate className="space-y-6">
          {actionError && <Alert variant="error">{actionError}</Alert>}

          {/* Section 1: Kebijakan Unggah Berkas */}
          <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-outline-variant/20">
              <div className="w-10 h-10 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center">
                <span className="material-symbols-outlined text-[24px]">cloud_upload</span>
              </div>
              <div>
                <h2 className="font-title-lg text-title-lg font-bold text-on-surface">
                  1. Kebijakan Unggahan Berkas (FR-019, BR-007, BR-008)
                </h2>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Pembatasan ekstensi dan ukuran berkas untuk pengumpulan tugas dan materi pembelajaran.
                </p>
              </div>
            </div>

            {/* Ekstensi yang diizinkan */}
            <div className="space-y-3">
              <label className="block font-label-md text-label-md font-semibold text-on-surface">
                Ekstensi Dokumen Diizinkan (Hard Ceiling Keamanan)
              </label>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Demi keamanan server, hanya ekstensi dokumen aman berikut yang dapat diaktifkan. Ekstensi file executable, script, atau kode dinamis diblokir mutlak oleh sistem.
              </p>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {ALL_SAFE_EXTENSIONS.map((ext) => {
                  const isChecked = allowedExtensions.includes(ext);
                  return (
                    <label
                      key={ext}
                      className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                        isChecked
                          ? 'bg-primary-container/20 border-primary text-on-surface font-semibold shadow-sm'
                          : 'bg-surface-container border-outline-variant text-on-surface-variant hover:bg-surface-container-high'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleExtension(ext)}
                        className="w-4 h-4 accent-primary rounded"
                      />
                      <span className="font-mono text-sm uppercase">{ext}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Ukuran Berkas Maksimum */}
            <div className="space-y-3">
              <label htmlFor="max-upload-size" className="block font-label-md text-label-md font-semibold text-on-surface">
                Ukuran Maksimum Berkas (5 – 10 MB)
              </label>
              <div className="flex flex-col md:flex-row md:items-center gap-4">
                <div className="relative w-48">
                  <input
                    id="max-upload-size"
                    type="number"
                    min="5"
                    max="10"
                    value={maxSizeMb}
                    onChange={(e) => setMaxSizeMb(Number(e.target.value))}
                    className="w-full h-11 px-3.5 pr-12 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface font-semibold focus:outline-2 focus:outline-primary"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant font-semibold text-sm">
                    MB
                  </span>
                </div>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Batas maksimum kapasitas file unggahan mahasiswa &amp; dosen. Standar arsitektur: <strong>10 MB</strong>.
                </p>
              </div>
            </div>
          </div>

          {/* Section 2: Ambang Kehadiran Perkuliahan */}
          <div className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-outline-variant/20">
              <div className="w-10 h-10 rounded-xl bg-info-container text-on-info-container flex items-center justify-center">
                <span className="material-symbols-outlined text-[24px]">fact_check</span>
              </div>
              <div>
                <h2 className="font-title-lg text-title-lg font-bold text-on-surface">
                  2. Ambang Batas Kehadiran Ujian (FR-050)
                </h2>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Persentase minimal kehadiran mahasiswa dari total 16 sesi untuk berhak mengikuti UTS / UAS.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <label htmlFor="attendance-threshold" className="block font-label-md text-label-md font-semibold text-on-surface">
                Ambang Batas Kelayakan Ujian (0% – 100%)
              </label>
              <div className="flex flex-col md:flex-row md:items-center gap-4">
                <div className="relative w-48">
                  <input
                    id="attendance-threshold"
                    type="number"
                    min="0"
                    max="100"
                    value={attendanceThreshold}
                    onChange={(e) => setAttendanceThreshold(Number(e.target.value))}
                    className="w-full h-11 px-3.5 pr-10 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface font-semibold focus:outline-2 focus:outline-primary"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant font-semibold text-sm">
                    %
                  </span>
                </div>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Standar akademik kampus: <strong>70%</strong> kehadiran (minimal 11–12 pertemuan dari 16 pertemuan).
                </p>
              </div>
            </div>
          </div>

          {/* Warning Impact Banner */}
          <Alert variant="warning">
            <div className="flex flex-col gap-1">
              <span className="font-semibold text-on-warning-container">
                Peringatan Dampak Konfigurasi Sistem:
              </span>
              <span className="text-sm">
                Perubahan kebijakan berkas dan ambang batas presensi akan langsung dieksekusi di tingkat middleware server tanpa perlu restart klaster. Berkas yang tidak lagi memenuhi kebijakan baru akan ditolak seketika saat diunggah.
              </span>
            </div>
          </Alert>

          {/* Action Footer */}
          <div className="flex items-center justify-end gap-3 pt-3">
            <Button
              type="submit"
              loading={updateMutation.isPending}
              className="px-6 py-2.5 flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[20px]">save</span>
              Simpan Konfigurasi Sistem
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
