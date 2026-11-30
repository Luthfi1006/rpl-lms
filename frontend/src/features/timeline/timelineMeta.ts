/**
 * features/timeline/timelineMeta.ts
 *
 * Logika domain Central Timeline MVP 4 (Bab 3.2 rencana):
 * - Preset rentang Hari Ini / 7 Hari / 30 Hari / Semua → parameter
 *   `from`/`to` ISO ber-offset (dihitung klien, G4-06).
 * - Pengelompokan item per tanggal ke bucket Sudah Lewat / Hari Ini /
 *   Besok / Minggu Ini / Mendatang berdasarkan tanggal lokal.
 * - Label & varian badge status dari server (TIDAK dihitung ulang).
 *
 * Semua perbandingan waktu memakai `serverNow()` (lib/serverTime.ts),
 * bukan jam perangkat langsung.
 */
import { addDays, endOfDay, isSameDay, startOfDay } from 'date-fns';

import { serverNow } from '../../lib/serverTime';
import { toIsoOffset } from '../../lib/format';
import type { TimelineItem, TimelineItemStatus, TimelineType } from '../../types/timeline';

// ---------------------------------------------------------------------------
// Preset rentang
// ---------------------------------------------------------------------------

export type TimelinePreset = 'today' | '7d' | '30d' | 'all';

export interface TimelinePresetOption {
  value: TimelinePreset;
  label: string;
}

export const TIMELINE_PRESET_OPTIONS: TimelinePresetOption[] = [
  { value: 'today', label: 'Hari Ini' },
  { value: '7d', label: '7 Hari' },
  { value: '30d', label: '30 Hari' },
  { value: 'all', label: 'Semua' },
];

export function isTimelinePreset(value: string | null): value is TimelinePreset {
  return value === 'today' || value === '7d' || value === '30d' || value === 'all';
}

/** Preset default sesuai rencana: 30 hari ke depan. */
export const TIMELINE_DEFAULT_PRESET: TimelinePreset = '30d';

/** Batas `limit` backend (timeline.dto.js): 1–100, default 50. */
export const TIMELINE_DEFAULT_LIMIT = 50;

/**
 * Konversi preset → parameter `from`/`to` ISO ber-offset.
 * - Hari Ini: awal s.d. akhir hari ini (lokal).
 * - 7/30 Hari: dari sekarang s.d. N hari ke depan.
 * - Semua: rentang 1 tahun ke depan (tetap hormati `limit` backend).
 */
export function presetRange(
  preset: TimelinePreset,
  now: Date = serverNow()
): { from: string; to: string } {
  switch (preset) {
    case 'today':
      return { from: toIsoOffset(startOfDay(now)), to: toIsoOffset(endOfDay(now)) };
    case '7d':
      return { from: toIsoOffset(now), to: toIsoOffset(addDays(now, 7)) };
    case 'all':
      return { from: toIsoOffset(now), to: toIsoOffset(addDays(now, 365)) };
    case '30d':
    default:
      return { from: toIsoOffset(now), to: toIsoOffset(addDays(now, 30)) };
  }
}

// ---------------------------------------------------------------------------
// Filter jenis item
// ---------------------------------------------------------------------------

export interface TimelineTypeOption {
  value: TimelineType;
  label: string;
  icon: string;
}

export const TIMELINE_TYPE_OPTIONS: TimelineTypeOption[] = [
  { value: 'ASSIGNMENT', label: 'Tugas', icon: 'assignment' },
  { value: 'QUIZ', label: 'Kuis', icon: 'quiz' },
  { value: 'MEETING', label: 'Pertemuan', icon: 'school' },
  { value: 'EXAM', label: 'Ujian', icon: 'grading' },
];

export function timelineTypeLabel(type: TimelineType): string {
  return TIMELINE_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type;
}

export function timelineTypeIcon(type: TimelineType): string {
  return TIMELINE_TYPE_OPTIONS.find((option) => option.value === type)?.icon ?? 'event';
}

// ---------------------------------------------------------------------------
// Status & meta item
// ---------------------------------------------------------------------------

export interface TimelineBadgeSpec {
  label: string;
  variant: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
}

/** Pemetaan status server → label & varian badge (jangan hitung ulang). */
export function timelineStatusBadge(status: TimelineItemStatus): TimelineBadgeSpec {
  switch (status) {
    case 'ONGOING':
      return { label: 'Berlangsung', variant: 'success' };
    case 'OVERDUE':
      return { label: 'Lewat Tenggat', variant: 'danger' };
    case 'PAST':
      return { label: 'Selesai', variant: 'neutral' };
    case 'UPCOMING':
    default:
      return { label: 'Akan Datang', variant: 'info' };
  }
}

/** Badge progres mahasiswa dari `meta` item (opsional; dosen tanpa meta). */
export function timelineProgressBadge(item: TimelineItem): TimelineBadgeSpec | null {
  const meta = item.meta ?? {};
  if (item.type === 'ASSIGNMENT') {
    switch (meta.submission_status) {
      case 'GRADED':
        return { label: 'Dinilai', variant: 'success' };
      case 'SUBMITTED':
        return { label: 'Terkumpul', variant: 'info' };
      case 'LATE':
        return { label: 'Terkumpul (terlambat)', variant: 'warning' };
      case 'NOT_SUBMITTED':
        return { label: 'Belum dikumpulkan', variant: 'neutral' };
      default:
        return null;
    }
  }
  if (item.type === 'QUIZ') {
    if (meta.attempt_status === 'IN_PROGRESS') {
      return { label: 'Percobaan berjalan', variant: 'warning' };
    }
    if (meta.attempt_status === 'SUBMITTED') {
      return { label: 'Menunggu penilaian', variant: 'info' };
    }
    if (meta.attempt_status === 'GRADED') {
      const score = typeof meta.score === 'number' ? meta.score : null;
      return {
        label: score != null ? `Skor ${score.toFixed(2)}` : 'Dinilai',
        variant: 'success',
      };
    }
    return null;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Pengelompokan per tanggal
// ---------------------------------------------------------------------------

export type TimelineBucket = 'past' | 'today' | 'tomorrow' | 'this_week' | 'later';

export interface TimelineDateGroup {
  /** Kunci tanggal lokal `yyyy-MM-dd`. */
  key: string;
  bucket: TimelineBucket;
  bucketLabel: string;
  /** Label tanggal lokal, mis. "Senin, 30 November 2026". */
  dateLabel: string;
  items: TimelineItem[];
}

const BUCKET_LABELS: Record<TimelineBucket, string> = {
  past: 'Sudah Lewat',
  today: 'Hari Ini',
  tomorrow: 'Besok',
  this_week: 'Minggu Ini',
  later: 'Mendatang',
};

/** Urutan tampil bucket: kronologis dari yang sudah lewat. */
const BUCKET_ORDER: TimelineBucket[] = ['past', 'today', 'tomorrow', 'this_week', 'later'];

/** Tanggal lokal → kunci `yyyy-MM-dd` (bukan UTC) untuk pengelompokan. */
export function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function resolveBucket(date: Date, now: Date): TimelineBucket {
  const today = startOfDay(now);
  if (date.getTime() < today.getTime()) return 'past';
  if (isSameDay(date, today)) return 'today';
  if (isSameDay(date, addDays(today, 1))) return 'tomorrow';
  if (date.getTime() <= addDays(today, 7).getTime()) return 'this_week';
  return 'later';
}

/**
 * Kelompokkan item per tanggal lokal (bucket kronologis), terurut
 * `starts_at` menaik. Item dengan tanggal sama digabung dalam satu grup.
 */
export function groupTimelineItems(items: TimelineItem[], now: Date = serverNow()): TimelineDateGroup[] {
  const groups = new Map<string, TimelineDateGroup>();

  for (const item of items) {
    const date = new Date(item.starts_at);
    if (Number.isNaN(date.getTime())) continue;
    const key = localDateKey(date);
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        bucket: resolveBucket(date, now),
        bucketLabel: '',
        dateLabel: '',
        items: [],
      };
      groups.set(key, group);
    }
    group.items.push(item);
  }

  const result = [...groups.values()];
  for (const group of result) {
    group.bucketLabel = BUCKET_LABELS[group.bucket];
    group.dateLabel = formatDateLabel(group.key);
    group.items.sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
  }

  // Urutkan grup: bucket sesuai urutan kronologis, lalu tanggal menaik.
  result.sort((a, b) => {
    const bucketDiff = BUCKET_ORDER.indexOf(a.bucket) - BUCKET_ORDER.indexOf(b.bucket);
    if (bucketDiff !== 0) return bucketDiff;
    return a.key.localeCompare(b.key);
  });

  return result;
}

/** Label tanggal Indonesia dari kunci `yyyy-MM-dd` tanpa efek zona UTC. */
export function formatDateLabel(key: string): string {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, (month ?? 1) - 1, day);
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}
