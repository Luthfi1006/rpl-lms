/**
 * features/admin/config/AttendanceThresholdCard.tsx
 *
 * MVP 5 Fase 1 — Kartu konfigurasi ambang kehadiran untuk gatekeeping UTS/UAS
 * (FR-050, BR-003):
 * - Menampilkan nilai efektif dari `GET /admin/config` (bukan asumsi default).
 * - Validasi klien 0–100 (bilangan bulat) sebelum mengirim apa pun.
 * - Konfirmasi perubahan dengan ringkasan sebelum/sesudah.
 * - Menyimpan parsial lewat `PUT /admin/config` (`attendance.threshold_percentage`)
 *   lalu hook menginvalidasi cache `['admin','config']` agar UI lain — termasuk
 *   rekap kehadiran dan halaman kelayakan — memuat ambang terbaru.
 * - Pemetaan error 400 (validasi server) dan 403 (RBAC) yang jelas.
 *
 * Catatan: kartu ini tidak menghitung status kelayakan mahasiswa. Persentase
 * kelayakan selalu berasal dari backend; kartu hanya mengelola kebijakan ambang.
 */

import { useEffect, useRef, useState } from 'react';
import { useAdminConfig, useUpdateAdminConfig } from '../../../hooks/queries/useAdmin';
import { Alert, Button, Input, Modal, Skeleton } from '../../../components/ui';
import { attendanceThresholdSchema } from '../../../lib/validation';
import { HttpApiError } from '../../../types/api';
import { cn } from '../../../utils/cn';

/** Jumlah pertemuan acuan kurikulum (P-1 … P-16) untuk ilustrasi dampak. */
const TOTAL_SESSIONS = 16;

function sessionsNeeded(threshold: number): number {
  return Math.ceil((TOTAL_SESSIONS * threshold) / 100);
}

/** Terjemahkan error simpan menjadi pesan yang dapat ditindaklanjuti. */
function describeSaveError(error: unknown): string {
  if (error instanceof HttpApiError) {
    if (error.status === 403) {
      return 'Akses ditolak: hanya admin yang dapat mengubah ambang kehadiran.';
    }
    if (error.status === 400) {
      const fieldError = error.errors?.find((issue) => issue.field?.includes('threshold'));
      return `Permintaan ditolak server: ${fieldError?.message ?? error.message}`;
    }
    return error.message || 'Gagal menyimpan ambang kehadiran.';
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Gagal menyimpan ambang kehadiran.';
}

export interface AttendanceThresholdCardProps {
  className?: string;
  /** Dipanggil setelah ambang berhasil disimpan (mis. untuk refetch daftar lain). */
  onSaved?: (threshold: number) => void;
}

export default function AttendanceThresholdCard({ className, onSaved }: AttendanceThresholdCardProps) {
  const { data: config, isLoading, isError, error, refetch } = useAdminConfig();
  const updateMutation = useUpdateAdminConfig();

  const effectiveThreshold =
    typeof config?.attendance?.threshold_percentage === 'number'
      ? config.attendance.threshold_percentage
      : null;

  const [input, setInput] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [savedInfo, setSavedInfo] = useState<{ from: number; to: number } | null>(null);
  const [pendingValue, setPendingValue] = useState<number | null>(null);

  const isConfirming = pendingValue !== null;

  // Inisialisasi input sekali dari nilai efektif server. Setelah itu kartu
  // memegang kendali nilai yang disunting agar refetch latar (mis. setelah
  // menyimpan kebijakan berkas) tidak menimpa ketikan yang belum disimpan.
  const initializedRef = useRef(false);
  useEffect(() => {
    if (initializedRef.current) return;
    if (typeof effectiveThreshold === 'number' && !isConfirming) {
      setInput(String(effectiveThreshold));
      initializedRef.current = true;
    }
  }, [effectiveThreshold, isConfirming]);

  const handleInputChange = (value: string) => {
    setInput(value);
    setFieldError(null);
    setActionError(null);
    setSavedInfo(null);
  };

  const handleReview = (event: React.FormEvent) => {
    event.preventDefault();
    setFieldError(null);
    setActionError(null);
    setSavedInfo(null);

    const raw = input.trim();
    if (raw.length === 0) {
      setFieldError('Ambang kehadiran wajib diisi');
      return;
    }
    if (!/^-?\d+$/.test(raw)) {
      setFieldError('Ambang kehadiran harus berupa bilangan bulat');
      return;
    }

    const parsed = attendanceThresholdSchema.safeParse({ threshold_percentage: Number(raw) });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Ambang kehadiran tidak valid');
      return;
    }

    if (effectiveThreshold !== null && parsed.data.threshold_percentage === effectiveThreshold) {
      setFieldError('Nilai ambang belum berubah');
      return;
    }

    setPendingValue(parsed.data.threshold_percentage);
  };

  const handleConfirm = async () => {
    if (pendingValue === null) return;
    const target = pendingValue;
    setActionError(null);

    try {
      await updateMutation.mutateAsync({
        attendance: { threshold_percentage: target },
      });
      setSavedInfo({ from: effectiveThreshold ?? target, to: target });
      setPendingValue(null);
      onSaved?.(target);
    } catch (err: unknown) {
      setPendingValue(null);
      setActionError(describeSaveError(err));
    }
  };

  // Ilustrasi dampak memakai nilai yang sedang diketik bila valid,
  // agar admin melihat konsekuensinya sebelum menyimpan.
  const previewThreshold = (() => {
    const raw = input.trim();
    if (/^-?\d+$/.test(raw)) {
      const value = Number(raw);
      if (value >= 0 && value <= 100) return value;
    }
    return effectiveThreshold;
  })();

  return (
    <section
      aria-labelledby="attendance-threshold-heading"
      className={cn(
        'p-6 rounded-2xl bg-surface-container-low border border-outline-variant/30 space-y-5',
        className
      )}
    >
      <div className="flex items-center gap-3 pb-3 border-b border-outline-variant/20">
        <div className="w-10 h-10 rounded-xl bg-info-container text-on-info-container flex items-center justify-center">
          <span className="material-symbols-outlined text-[24px]" aria-hidden="true">fact_check</span>
        </div>
        <div>
          <h2
            id="attendance-threshold-heading"
            className="font-title-lg text-title-lg font-bold text-on-surface"
          >
            2. Ambang Batas Kehadiran Ujian (FR-050)
          </h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Persentase minimal kehadiran sebagai syarat membuka UTS (P-8) dan UAS (P-16).
          </p>
        </div>
      </div>

      {isLoading && (
        <div role="status" aria-label="Memuat ambang kehadiran" className="space-y-3">
          <Skeleton className="h-11 w-48 rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      )}

      {isError && !isLoading && (
        <Alert variant="error">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
            <span>{error?.message || 'Gagal memuat ambang kehadiran.'}</span>
            <Button size="sm" variant="outlined" onClick={() => void refetch()}>
              Coba Lagi
            </Button>
          </div>
        </Alert>
      )}

      {!isLoading && !isError && (
        <form onSubmit={handleReview} noValidate className="space-y-5">
          <p className="font-body-sm text-body-sm text-on-surface-variant" aria-live="polite">
            Ambang aktif:{' '}
            <strong className="text-on-surface text-body-md" data-testid="attendance-threshold-effective">
              {effectiveThreshold === null ? '—' : `${effectiveThreshold}%`}
            </strong>{' '}
            — dibaca dari konfigurasi sistem, bukan nilai bawaan antarmuka.
          </p>

          {savedInfo && (
            <Alert variant="success" title="Ambang kehadiran tersimpan">
              Perubahan dari <strong>{savedInfo.from}%</strong> menjadi{' '}
              <strong>{savedInfo.to}%</strong> langsung berlaku untuk pengecekan kelayakan
              berikutnya.
            </Alert>
          )}

          {actionError && <Alert variant="error">{actionError}</Alert>}

          <div className="flex flex-col md:flex-row md:items-start gap-5">
            <div className="md:w-56 shrink-0">
              <Input
                id="attendance-threshold"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                value={input}
                onChange={(event) => handleInputChange(event.target.value)}
                label="Ambang Batas Kelayakan Ujian (0% – 100%)"
                error={fieldError ?? undefined}
                trailing={<span className="text-on-surface-variant font-semibold text-sm">%</span>}
              />
            </div>

            <div className="flex-1 rounded-xl border border-info-border/60 bg-info-soft/40 p-4 space-y-2">
              <p className="font-label-md text-label-md font-semibold text-on-surface">
                Dampak pada akses UTS/UAS
              </p>
              <ul className="list-disc pl-5 space-y-1 font-body-sm text-body-sm text-on-surface-variant">
                <li>
                  Mahasiswa dengan kehadiran di bawah ambang terkunci dari UTS (P-8) dan UAS (P-16);
                  tombol mulai ujian dinonaktifkan dengan alasan yang jelas.
                </li>
                <li>
                  Status kelayakan dihitung backend. Antarmuka hanya menampilkan hasilnya dan tidak
                  menghitung sendiri.
                </li>
                <li>
                  {previewThreshold === null
                    ? 'Nilai efektif belum tersedia dari server.'
                    : previewThreshold === 0
                      ? 'Pada ambang 0%, seluruh mahasiswa terdaftar memenuhi syarat kehadiran.'
                      : `Pada ambang ${previewThreshold}%, dibutuhkan sekitar ${sessionsNeeded(previewThreshold)} dari ${TOTAL_SESSIONS} pertemuan dihadiri.`}
                </li>
              </ul>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Standar akademik kampus: <strong>70%</strong> (minimal 12 dari 16 pertemuan).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button type="submit" className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">rule</span>
              Tinjau &amp; Simpan Ambang
            </Button>
          </div>
        </form>
      )}

      <Modal
        open={isConfirming}
        onClose={() => {
          if (!updateMutation.isPending) setPendingValue(null);
        }}
        dismissable={!updateMutation.isPending}
        title="Konfirmasi Perubahan Ambang Kehadiran"
        className="max-w-md"
        footer={
          <>
            <Button
              variant="text"
              onClick={() => setPendingValue(null)}
              disabled={updateMutation.isPending}
            >
              Batal
            </Button>
            <Button
              onClick={() => void handleConfirm()}
              loading={updateMutation.isPending}
              disabled={pendingValue === null}
            >
              Simpan Ambang
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p>
            Ambang kehadiran akan diubah dan langsung dipakai pada pengecekan kelayakan UTS/UAS
            berikutnya.
          </p>
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-outline-variant/40 bg-surface-container px-3 py-2">
              <dt className="font-label-sm text-label-sm text-on-surface-variant">Sebelum</dt>
              <dd className="font-title-lg text-title-lg font-bold text-on-surface">
                {effectiveThreshold === null ? '—' : `${effectiveThreshold}%`}
              </dd>
            </div>
            <div className="rounded-xl border border-primary/40 bg-primary-container/30 px-3 py-2">
              <dt className="font-label-sm text-label-sm text-on-surface-variant">Sesudah</dt>
              <dd className="font-title-lg text-title-lg font-bold text-on-surface">
                {pendingValue === null ? '—' : `${pendingValue}%`}
              </dd>
            </div>
          </dl>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            {pendingValue === null
              ? ''
              : pendingValue === 0
                ? 'Dengan ambang 0%, tidak ada mahasiswa yang terkunci karena kehadiran.'
                : `Mahasiswa dengan kehadiran di bawah ${pendingValue}% akan terkunci dari UTS/UAS setelah data kelayakan dimuat ulang.`}
          </p>
        </div>
      </Modal>
    </section>
  );
}
