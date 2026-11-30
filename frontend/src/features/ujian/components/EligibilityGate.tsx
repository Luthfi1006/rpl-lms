/**
 * features/ujian/components/EligibilityGate.tsx
 *
 * Panel kelayakan ujian (Fase 3 MVP 5, Bab 3.2): menampilkan persentase
 * kehadiran, ambang minimum, status eligible, dan alasan — SELURUHNYA dari
 * respons backend. Frontend tidak menghitung eligibility.
 *
 * Fail-closed: bila data belum ada atau gagal dimuat, panel menyatakan
 * kelayakan belum dapat diverifikasi dan halaman wajib menonaktifkan tombol
 * mulai ujian. Ringkasan status memakai `aria-live="polite"` agar perubahan
 * diumumkan pembaca layar.
 */
import { Alert, Badge, Button, Skeleton } from '../../../components/ui';
import { formatNumber } from '../../../lib/format';
import type { ExamEligibility } from '../../../types/ujian';
import { describeEligibility, formatPercentage } from '../examMeta';

export interface EligibilityGateProps {
  eligibility?: ExamEligibility | null;
  loading?: boolean;
  /** Error pemuatan eligibility (bentuk apa pun dari layanan HTTP). */
  error?: unknown;
  onRetry?: () => void;
  className?: string;
}

export default function EligibilityGate({
  eligibility,
  loading = false,
  error = null,
  onRetry,
  className,
}: EligibilityGateProps) {
  if (loading) {
    return (
      <section
        aria-label="Memuat kelayakan ujian"
        role="status"
        className="rounded-2xl border border-outline-variant/30 bg-surface-container p-space-lg space-y-3"
      >
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-16 w-full" />
      </section>
    );
  }

  if (error || !eligibility) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'Sistem tidak dapat memverifikasi kelayakan Anda saat ini.';

    return (
      <Alert
        variant="error"
        title="Kelayakan belum dapat diverifikasi"
        className={className}
      >
        <p>{message}</p>
        <p className="mt-1 font-body-sm text-body-sm">
          Demi keamanan, tombol mulai ujian dinonaktifkan sampai kelayakan
          berhasil diverifikasi oleh server.
        </p>
        {onRetry && (
          <div className="mt-space-sm">
            <Button variant="outlined" size="sm" onClick={onRetry}>
              Coba Lagi
            </Button>
          </div>
        )}
      </Alert>
    );
  }

  const text = describeEligibility(eligibility);
  const eligible = eligibility.eligible;

  return (
    <section
      aria-label="Status kelayakan ujian"
      className={
        'rounded-2xl border bg-surface-container p-space-lg ' +
        (eligible ? 'border-success-border/60' : 'border-warning-border/60') +
        (className ? ` ${className}` : '')
      }
    >
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <h2 className="font-title-md text-title-md text-on-surface font-semibold">
          Kelayakan Ujian
        </h2>
        <Badge variant={eligible ? 'success' : 'warning'}>
          {eligible ? 'Memenuhi syarat' : 'Belum memenuhi syarat'}
        </Badge>
      </div>

      <p
        aria-live="polite"
        className={
          'font-body-md text-body-md ' +
          (eligible ? 'text-on-surface' : 'text-warning-ink')
        }
      >
        {text.summary}
      </p>
      <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
        {text.detail}
      </p>

      <dl className="mt-space-md grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl bg-surface-container-low px-3 py-2">
          <dt className="font-label-sm text-label-sm text-on-surface-variant">
            Kehadiran
          </dt>
          <dd className="font-title-md text-title-md text-on-surface font-semibold">
            {formatPercentage(eligibility.attendance_percentage)}
          </dd>
        </div>
        <div className="rounded-xl bg-surface-container-low px-3 py-2">
          <dt className="font-label-sm text-label-sm text-on-surface-variant">
            Ambang minimum
          </dt>
          <dd className="font-title-md text-title-md text-on-surface font-semibold">
            {formatPercentage(eligibility.threshold_percentage)}
          </dd>
        </div>
        <div className="rounded-xl bg-surface-container-low px-3 py-2">
          <dt className="font-label-sm text-label-sm text-on-surface-variant">
            Hadir
          </dt>
          <dd className="font-title-md text-title-md text-on-surface font-semibold">
            {formatNumber(eligibility.attended)} /{' '}
            {formatNumber(eligibility.total_sessions)} sesi
          </dd>
        </div>
        <div className="rounded-xl bg-surface-container-low px-3 py-2">
          <dt className="font-label-sm text-label-sm text-on-surface-variant">
            {eligible ? 'Kekurangan' : 'Sesi lagi'}
          </dt>
          <dd className="font-title-md text-title-md text-on-surface font-semibold">
            {eligible
              ? '—'
              : `${formatNumber(eligibility.sessions_needed)} sesi`}
          </dd>
        </div>
      </dl>
    </section>
  );
}
