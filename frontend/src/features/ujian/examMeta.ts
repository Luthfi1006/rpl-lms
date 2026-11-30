/**
 * features/ujian/examMeta.ts
 *
 * Helper murni modul Ujian UTS/UAS (Fase 3 MVP 5, Bab 3.2 & 3.5):
 * - Label jenis evaluasi (UTS pertemuan 8 / UAS pertemuan 16).
 * - Status jendela ujian memakai WAKTU SERVER (`serverNow()`), sama seperti
 *   kuis — keputusan otoritatif tetap ditegakkan backend.
 * - Teks kelayakan dari objek `eligibility` backend (persentase, ambang,
 *   kekurangan, sesi yang perlu dihadiri). Klien tidak menghitung eligibility.
 * - Ekstraksi objek eligibility dari error 403 gatekeeping dan pemetaan
 *   error mulai-ujian menjadi pesan yang dapat ditindaklanjuti.
 * - Ringkasan roster monitoring (termasuk jumlah tidak eligible).
 *
 * Semua fungsi murni (tanpa efek samping) agar mudah diuji unit (Bab 7).
 */
import type { BadgeVariant } from '../../components/ui';
import { formatNumber } from '../../lib/format';
import type { QuizRosterEntry } from '../../types/quiz';
import type {
  ExamAssessmentType,
  ExamEligibility,
  ExamRosterEntry,
} from '../../types/ujian';

/** Metadata label jenis evaluasi. */
export interface ExamAssessmentMeta {
  /** Label ringkas pada badge. */
  label: string;
  /** Label lengkap dengan pertemuan (P-8 / P-16). */
  description: string;
  variant: BadgeVariant;
}

export const EXAM_ASSESSMENT_META: Record<ExamAssessmentType, ExamAssessmentMeta> = {
  UTS: { label: 'UTS', description: 'UTS — Pertemuan 8', variant: 'info' },
  UAS: { label: 'UAS', description: 'UAS — Pertemuan 16', variant: 'warning' },
};

/** Format persentase 0–100 dengan locale id-ID, mis. 69,5%. */
export function formatPercentage(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return `${formatNumber(value, { maximumFractionDigits: 2 })}%`;
}

/**
 * Type guard objek eligibility dari respons/error backend. Dipakai agar
 * `error.data` 403 hanya dirender bila benar-benar berbentuk eligibility
 * (fail-closed bila tidak dikenali).
 */
export function isExamEligibility(value: unknown): value is ExamEligibility {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.eligible === 'boolean' &&
    typeof candidate.attendance_percentage === 'number' &&
    typeof candidate.threshold_percentage === 'number' &&
    typeof candidate.total_sessions === 'number'
  );
}

/** Ambil objek eligibility dari `HttpApiError.data` (403 gatekeeping). */
export function readEligibilityFromError(error: unknown): ExamEligibility | null {
  if (!error || typeof error !== 'object') return null;
  const data = (error as { data?: unknown }).data;
  return isExamEligibility(data) ? data : null;
}

export interface EligibilityText {
  /** Ringkasan satu baris (dipakai `aria-live`). */
  summary: string;
  /** Penjelasan tambahan: sesi hadir, ambang, kekurangan. */
  detail: string;
}

/**
 * Susun teks kelayakan dari data backend. `eligible` dan seluruh angka
 * berasal dari server; fungsi ini hanya memformat.
 */
export function describeEligibility(eligibility: ExamEligibility): EligibilityText {
  const attendance = formatPercentage(eligibility.attendance_percentage);
  const threshold = formatPercentage(eligibility.threshold_percentage);

  if (eligibility.eligible) {
    return {
      summary: `Kehadiran Anda ${attendance} memenuhi ambang minimal ${threshold}. Anda dapat mengikuti ujian ini.`,
      detail:
        eligibility.total_sessions > 0
          ? `Hadir ${formatNumber(eligibility.attended)} dari ${formatNumber(
              eligibility.total_sessions
            )} sesi presensi sebelum ujian.`
          : 'Kelayakan telah diverifikasi oleh server.',
    };
  }

  if (eligibility.total_sessions === 0) {
    return {
      summary:
        'Belum ada sesi presensi sebelum ujian ini, sehingga kelayakan belum dapat dipenuhi.',
      detail:
        'Kelayakan dihitung dari presensi pertemuan non-ujian sebelum pertemuan ujian dibuka.',
    };
  }

  const shortfall = formatPercentage(eligibility.shortfall_percentage);
  const sessionsText =
    eligibility.sessions_needed > 0
      ? ` Hadir minimal ${formatNumber(eligibility.sessions_needed)} sesi lagi untuk mencapai ambang.`
      : '';

  return {
    summary: `Kehadiran Anda ${attendance} belum memenuhi ambang minimal ${threshold} (kurang ${shortfall}).`,
    detail: `Hadir ${formatNumber(eligibility.attended)} dari ${formatNumber(
      eligibility.total_sessions
    )} sesi presensi sebelum ujian.${sessionsText}`,
  };
}

export interface ExamStartErrorText {
  title: string;
  message: string;
  /** Pesan tambahan cara memenuhi syarat (403 gatekeeping). */
  guidance: string | null;
}

/**
 * Petakan error `POST /exams/:id/attempts` (Bab 3.2):
 * - 403 gatekeeping → jelaskan persentase, ambang, dan cara memenuhi syarat;
 * - 400 jendela waktu; 409 sudah selesai; 404 tidak ditemukan; 0 koneksi.
 */
export function describeExamStartError(
  error: unknown,
  fallbackEligibility: ExamEligibility | null = null
): ExamStartErrorText {
  const status = (error as { status?: number } | null)?.status;
  const serverMessage =
    error instanceof Error && error.message ? error.message : 'Terjadi kesalahan tak terduga.';
  const eligibility = readEligibilityFromError(error) ?? fallbackEligibility;

  if (status === 0) {
    return {
      title: 'Koneksi gagal',
      message: 'Tidak dapat menghubungi server. Periksa koneksi Anda lalu coba lagi.',
      guidance: null,
    };
  }

  if (status === 403) {
    if (eligibility) {
      const text = describeEligibility(eligibility);
      return {
        title: 'Ujian terkunci',
        message: text.summary,
        guidance: text.detail,
      };
    }
    return {
      title: 'Akses ditolak',
      message: serverMessage,
      guidance: 'Hubungi dosen pengampu bila Anda merasa memenuhi syarat kehadiran.',
    };
  }

  switch (status) {
    case 400:
      return { title: 'Ujian belum dapat dimulai', message: serverMessage, guidance: null };
    case 404:
      return { title: 'Ujian tidak ditemukan', message: serverMessage, guidance: null };
    case 409:
      return { title: 'Ujian telah selesai', message: serverMessage, guidance: null };
    default:
      return { title: 'Ujian gagal dimulai', message: serverMessage, guidance: null };
  }
}

export interface ExamRosterSummary {
  enrolled: number;
  started: number;
  waitingGrading: number;
  graded: number;
  notStarted: number;
  /** Mahasiswa yang dinyatakan eligible oleh backend. */
  eligible: number;
  /** Mahasiswa yang tidak eligible (tidak akan dapat memulai ujian). */
  ineligible: number;
}

/**
 * Ringkasan monitoring ujian. Status dihitung dari baris roster; jumlah
 * eligible/ineligible memakai flag backend apa adanya.
 */
export function summarizeExamRoster(
  roster: Pick<ExamRosterEntry, 'status' | 'eligible'>[],
  totals: { total_enrolled: number; total_started: number }
): ExamRosterSummary {
  let waitingGrading = 0;
  let graded = 0;
  let notStarted = 0;
  let eligible = 0;
  let ineligible = 0;

  for (const entry of roster) {
    if (entry.status === 'SUBMITTED') waitingGrading += 1;
    else if (entry.status === 'GRADED') graded += 1;
    else if (entry.status === 'NOT_STARTED') notStarted += 1;
    if (entry.eligible) eligible += 1;
    else ineligible += 1;
  }

  return {
    enrolled: totals.total_enrolled,
    started: totals.total_started,
    waitingGrading,
    graded,
    notStarted,
    eligible,
    ineligible,
  };
}

/**
 * Petakan error penilaian esai ujian menjadi pesan yang dapat ditindaklanjuti.
 * 400 = poin/percobaan tidak valid, 403 = bukan pengampu, 404 = percobaan hilang.
 */
export function describeExamGradeError(error: unknown): string {
  const status = (error as { status?: number } | null)?.status;
  const serverMessage =
    error instanceof Error && error.message ? error.message : 'Terjadi kesalahan tak terduga.';

  if (status === 0) {
    return 'Koneksi gagal. Periksa jaringan Anda dan coba lagi.';
  }

  switch (status) {
    case 400:
      return `Penilaian ditolak server: ${serverMessage}`;
    case 403:
      return `Anda tidak berwenang menilai percobaan ujian ini: ${serverMessage}`;
    case 404:
      return `Percobaan ujian tidak ditemukan: ${serverMessage}`;
    default:
      return serverMessage;
  }
}

/** Baris roster ujian dapat dinilai bila percobaan sudah terkumpul. */
export function canGradeExamEntry(entry: ExamRosterEntry | null): boolean {
  return (
    !!entry &&
    entry.attempt_id !== null &&
    (entry.status === 'SUBMITTED' || entry.status === 'GRADED')
  );
}

/** Kompatibilitas struktur dengan helper roster kuis (filter/pencarian). */
export type ExamRosterEntryAsQuiz = QuizRosterEntry;
