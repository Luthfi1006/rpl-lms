/**
 * features/tugas/assignmentMeta.ts
 *
 * Helper murni status & format modul tugas (Bab 3.3
 * IMPLEMENTATION_PLAN_MVP3_FRONTEND):
 * - Turunan status pengumpulan mahasiswa — `status` submission bersumber dari
 *   backend (GRADED/LATE/SUBMITTED); perbandingan deadline memakai waktu
 *   server dari API, bukan jam perangkat (G3-02).
 * - Label & varian badge, filter & urutan daftar, format countdown & ukuran.
 *
 * Semua fungsi murni (tanpa efek samping) agar mudah diuji unit (Bab 7).
 */
import { isValid, parseISO } from 'date-fns';
import type { BadgeVariant } from '../../components/ui';
import type { AssignmentListEntry, MySubmissionSummary } from '../../types/tugas';

/** Status turunan kartu tugas mahasiswa (tabel Bab 3.3). */
export type StudentSubmissionStatus =
  | 'not_submitted'
  | 'submitted'
  | 'submitted_late'
  | 'graded'
  | 'late_no_submission';

export interface StatusMeta {
  label: string;
  variant: BadgeVariant;
}

export const STUDENT_STATUS_META: Record<StudentSubmissionStatus, StatusMeta> = {
  not_submitted: { label: 'Belum dikumpulkan', variant: 'neutral' },
  submitted: { label: 'Terkumpul', variant: 'success' },
  submitted_late: { label: 'Terkumpul (terlambat)', variant: 'warning' },
  graded: { label: 'Dinilai', variant: 'info' },
  late_no_submission: { label: 'Terlambat / Tidak dikumpulkan', variant: 'danger' },
};

/** Parse ISO 8601 dari API → Date; null bila tidak valid. */
export function parseApiDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : null;
}

/**
 * Turunkan status pengumpulan mahasiswa (Bab 3.3):
 * - `score != null` → Dinilai (backend menandai status `GRADED`).
 * - Submission ada → Terkumpul / Terkumpul (terlambat) sesuai `status`.
 * - Tanpa submission, `now >= due_date` → Terlambat / Tidak dikumpulkan.
 * `now` sebaiknya waktu server (header `Date` API).
 */
export function studentSubmissionStatus(
  entry: Pick<AssignmentListEntry, 'due_date' | 'my_submission'>,
  now: Date
): StudentSubmissionStatus {
  const submission: MySubmissionSummary | null | undefined = entry.my_submission;
  if (submission?.status === 'GRADED') return 'graded';
  if (submission) {
    return submission.status === 'LATE' ? 'submitted_late' : 'submitted';
  }
  const due = parseApiDate(entry.due_date);
  if (due && now.getTime() >= due.getTime()) return 'late_no_submission';
  return 'not_submitted';
}

/** Filter status daftar tugas mahasiswa. */
export type AssignmentStatusFilter = 'all' | 'not_submitted' | 'submitted' | 'graded';

export const STATUS_FILTER_OPTIONS: { value: AssignmentStatusFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'not_submitted', label: 'Belum dikumpulkan' },
  { value: 'submitted', label: 'Terkumpul' },
  { value: 'graded', label: 'Dinilai' },
];

/** "Belum dikumpulkan" mencakup yang sudah melewati deadline (merah). */
export function matchesStatusFilter(
  status: StudentSubmissionStatus,
  filter: AssignmentStatusFilter
): boolean {
  if (filter === 'all') return true;
  if (filter === 'not_submitted') {
    return status === 'not_submitted' || status === 'late_no_submission';
  }
  if (filter === 'submitted') {
    return status === 'submitted' || status === 'submitted_late';
  }
  return status === 'graded';
}

/**
 * Urutkan berdasarkan deadline. Backend sudah mengirim `due_date` asc;
 * opsi `desc` disediakan untuk kebutuhan UI.
 */
export function sortByDueDate<T extends { due_date: string }>(
  items: T[],
  direction: 'asc' | 'desc'
): T[] {
  return [...items].sort((a, b) => {
    const left = parseApiDate(a.due_date)?.getTime() ?? 0;
    const right = parseApiDate(b.due_date)?.getTime() ?? 0;
    return direction === 'asc' ? left - right : right - left;
  });
}

/**
 * Sisa waktu → teks ringkas berbahasa Indonesia; lewat deadline →
 * "Deadline berakhir". Murni fungsi dari selisih milidetik agar mudah diuji.
 */
export function formatCountdown(remainingMs: number): string {
  if (remainingMs <= 0) return 'Deadline berakhir';
  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `Sisa ${days} hari ${hours} jam`;
  if (hours > 0) return `Sisa ${hours} jam ${minutes} menit`;
  if (minutes > 0) return `Sisa ${minutes} menit ${seconds} detik`;
  return `Sisa ${seconds} detik`;
}

/** Ukuran berkas manusiawi locale id-ID, mis. 204800 → "200 KB". */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(kb)} KB`;
  }
  const mb = kb / 1024;
  return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(mb)} MB`;
}

/**
 * Petakan error unggah submission (Bab 6 Fase 3) menjadi pesan yang dapat
 * ditindaklanjuti: 400 format/signature, 403 bukan peserta/deadline,
 * 409 sudah dinilai, 413 ukuran. Pesan server dipertahankan sebagai detail.
 */
export function describeSubmissionError(error: unknown): string {
  const status = (error as { status?: number } | null)?.status;
  const serverMessage =
    error instanceof Error && error.message ? error.message : 'Terjadi kesalahan tak terduga.';

  if (status === 0) {
    return 'Koneksi gagal. Periksa jaringan Anda dan coba lagi.';
  }

  switch (status) {
    case 400:
      return `Berkas ditolak server (format atau isi tidak valid): ${serverMessage}`;
    case 413:
      return `Berkas terlalu besar: ${serverMessage}`;
    default:
      return serverMessage;
  }
}

// ---------------------------------------------------------------------------
// Fase 4 — Roster penilaian & validasi skor (dosen/Admin)
// ---------------------------------------------------------------------------

/** Status baris roster dari backend (`SubmissionRosterEntry.status`). */
export type RosterEntryStatus =
  | 'NOT_SUBMITTED'
  | 'SUBMITTED'
  | 'LATE'
  | 'GRADED';

/**
 * Petakan status roster backend → status badge mahasiswa (tabel Bab 3.3)
 * agar label & warna konsisten dengan halaman daftar/detail tugas.
 */
export function rosterEntryBadgeStatus(
  status: RosterEntryStatus
): StudentSubmissionStatus {
  switch (status) {
    case 'GRADED':
      return 'graded';
    case 'LATE':
      return 'submitted_late';
    case 'SUBMITTED':
      return 'submitted';
    default:
      return 'not_submitted';
  }
}

/** Filter status roster penilaian (Bab 6 Fase 4). */
export type RosterStatusFilter =
  | 'all'
  | 'submitted'
  | 'not_submitted'
  | 'graded'
  | 'ungraded';

export const ROSTER_STATUS_FILTER_OPTIONS: { value: RosterStatusFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'submitted', label: 'Sudah mengumpulkan' },
  { value: 'not_submitted', label: 'Belum mengumpulkan' },
  { value: 'graded', label: 'Sudah dinilai' },
  { value: 'ungraded', label: 'Belum dinilai' },
];

/** Cocokkan baris roster dengan filter status yang dipilih dosen. */
export function matchesRosterFilter(
  status: RosterEntryStatus,
  filter: RosterStatusFilter
): boolean {
  switch (filter) {
    case 'submitted':
      return status !== 'NOT_SUBMITTED';
    case 'not_submitted':
      return status === 'NOT_SUBMITTED';
    case 'graded':
      return status === 'GRADED';
    case 'ungraded':
      return status !== 'GRADED';
    default:
      return true;
  }
}

/** Pencarian roster: NIM atau nama (case-insensitive, trim). */
export function matchesRosterSearch(
  entry: { nim: string; full_name: string | null },
  query: string
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    entry.nim.toLowerCase().includes(q) ||
    (entry.full_name ?? '').toLowerCase().includes(q)
  );
}

/**
 * Validasi input skor penilaian (Bab 3.6): wajib diisi, numerik, 0–100,
 * maksimal 2 desimal. Mengembalikan pesan error atau null bila valid —
 * murni fungsi agar mudah diuji unit (Bab 7).
 */
export function scoreValidationError(raw: string): string | null {
  const value = raw.trim();
  if (!value) return 'Skor wajib diisi.';
  if (!/^-?\d+([.,]\d+)?$/.test(value)) {
    return 'Skor harus berupa angka, mis. 87.5.';
  }
  const normalized = Number(value.replace(',', '.'));
  if (!Number.isFinite(normalized)) return 'Skor harus berupa angka, mis. 87.5.';
  if (normalized < 0 || normalized > 100) {
    return 'Skor harus berada pada rentang 0–100.';
  }
  const decimals = value.includes(',') || value.includes('.')
    ? (value.split(/[.,]/)[1] ?? '').length
    : 0;
  if (decimals > 2) {
    return 'Skor maksimal 2 digit desimal.';
  }
  return null;
}

/** Normalisasi input skor valid → number untuk payload API. */
export function parseScoreInput(raw: string): number {
  return Number(raw.trim().replace(',', '.'));
}

/**
 * Petakan error penilaian (Bab 6 Fase 4) menjadi pesan yang dapat
 * ditindaklanjuti: 400 skor/desimal/feedback, 403 bukan pengampu,
 * 404 submission hilang. Pesan server dipertahankan sebagai detail.
 */
export function describeGradeError(error: unknown): string {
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
      return `Anda tidak berwenang menilai submission ini: ${serverMessage}`;
    default:
      return serverMessage;
  }
}
