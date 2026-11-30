/**
 * tests/unit/timelineMeta.test.ts
 *
 * Unit test logika domain Central Timeline (Fase 1 MVP 4, Bab 6):
 * - Preset rentang → parameter `from`/`to` ISO ber-offset.
 * - Pengelompokan per tanggal ke bucket kronologis.
 * - Pemetaan status server → badge, label jenis, dan progres mahasiswa.
 */

import { describe, expect, it } from 'vitest';

import {
  TIMELINE_DEFAULT_PRESET,
  formatDateLabel,
  groupTimelineItems,
  isTimelinePreset,
  localDateKey,
  presetRange,
  timelineProgressBadge,
  timelineStatusBadge,
  timelineTypeIcon,
  timelineTypeLabel,
} from '../../src/features/timeline/timelineMeta';
import type { TimelineItem } from '../../src/types/timeline';

// Acuan deterministik: Kamis 5 Maret 2026, 14.00 waktu lokal.
const NOW = new Date(2026, 2, 5, 14, 0, 0, 0);

function at(dayOffset: number, hour = 8, minute = 0): string {
  return new Date(2026, 2, 5 + dayOffset, hour, minute).toISOString();
}

function item(overrides: Partial<TimelineItem>): TimelineItem {
  return {
    id: 'item-1',
    type: 'ASSIGNMENT',
    title: 'Tugas Contoh',
    class_id: 'cls-1',
    class_name: 'RPL A',
    course_code: 'TIF308',
    starts_at: at(0, 23, 59),
    ends_at: null,
    status: 'UPCOMING',
    link: '/classes/cls-1/assignments/item-1',
    meta: {},
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Preset rentang
// ---------------------------------------------------------------------------

describe('presetRange', () => {
  it('Hari Ini: dari awal s.d. akhir hari ini', () => {
    const { from, to } = presetRange('today', NOW);
    const fromDate = new Date(from);
    const toDate = new Date(to);
    expect(localDateKey(fromDate)).toBe('2026-03-05');
    expect(fromDate.getHours()).toBe(0);
    expect(localDateKey(toDate)).toBe('2026-03-05');
    expect(toDate.getHours()).toBe(23);
  });

  it('7 Hari: dari sekarang s.d. 7 hari ke depan', () => {
    const { from, to } = presetRange('7d', NOW);
    expect(new Date(to).getTime() - new Date(from).getTime()).toBe(7 * 86_400_000);
  });

  it('30 Hari (default): rentang 30 hari', () => {
    const { from, to } = presetRange('30d', NOW);
    expect(new Date(to).getTime() - new Date(from).getTime()).toBe(30 * 86_400_000);
    expect(TIMELINE_DEFAULT_PRESET).toBe('30d');
  });

  it('Semua: rentang 1 tahun ke depan', () => {
    const { from, to } = presetRange('all', NOW);
    expect(new Date(to).getTime() - new Date(from).getTime()).toBe(365 * 86_400_000);
  });

  it('menghasilkan ISO 8601 ber-offset (syarat Zod backend)', () => {
    const { from, to } = presetRange('30d', NOW);
    for (const value of [from, to]) {
      expect(value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
    }
  });

  it('isTimelinePreset menolak nilai tak dikenal', () => {
    expect(isTimelinePreset('7d')).toBe(true);
    expect(isTimelinePreset('besok')).toBe(false);
    expect(isTimelinePreset(null)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Pengelompokan per tanggal
// ---------------------------------------------------------------------------

describe('groupTimelineItems', () => {
  it('mengelompokkan ke bucket Sudah Lewat / Hari Ini / Besok / Minggu Ini / Mendatang', () => {
    const groups = groupTimelineItems(
      [
        item({ id: 'past', starts_at: at(-1, 9) }),
        item({ id: 'today', starts_at: at(0, 23, 59) }),
        item({ id: 'tomorrow', starts_at: at(1, 9) }),
        item({ id: 'week', starts_at: at(5, 9) }),
        item({ id: 'later', starts_at: at(10, 9) }),
      ],
      NOW
    );

    expect(groups.map((group) => group.bucket)).toEqual([
      'past',
      'today',
      'tomorrow',
      'this_week',
      'later',
    ]);
    expect(groups.map((group) => group.bucketLabel)).toEqual([
      'Sudah Lewat',
      'Hari Ini',
      'Besok',
      'Minggu Ini',
      'Mendatang',
    ]);
  });

  it('item pada tanggal sama digabung dan terurut starts_at menaik', () => {
    const groups = groupTimelineItems(
      [
        item({ id: 'b', starts_at: at(0, 20) }),
        item({ id: 'a', starts_at: at(0, 8) }),
        item({ id: 'c', type: 'QUIZ', starts_at: at(0, 12) }),
      ],
      NOW
    );

    expect(groups).toHaveLength(1);
    expect(groups[0].items.map((entry) => entry.id)).toEqual(['a', 'c', 'b']);
  });

  it('grup terurut kronologis lintas bucket', () => {
    const groups = groupTimelineItems(
      [
        item({ id: 'later', starts_at: at(10) }),
        item({ id: 'today', starts_at: at(0) }),
        item({ id: 'past', starts_at: at(-2) }),
      ],
      NOW
    );
    expect(groups.map((group) => group.bucket)).toEqual(['past', 'today', 'later']);
  });

  it('item dengan starts_at invalid dilewati', () => {
    const groups = groupTimelineItems([item({ id: 'x', starts_at: 'bukan-iso' })], NOW);
    expect(groups).toHaveLength(0);
  });

  it('label tanggal lokal memakai locale id-ID', () => {
    expect(formatDateLabel('2026-03-05')).toContain('Maret');
    expect(formatDateLabel('2026-03-05')).toContain('2026');
  });
});

// ---------------------------------------------------------------------------
// Badge status, jenis, dan progres
// ---------------------------------------------------------------------------

describe('pemetaan status & jenis', () => {
  it('status server dipetakan ke label & varian badge', () => {
    expect(timelineStatusBadge('UPCOMING')).toEqual({ label: 'Akan Datang', variant: 'info' });
    expect(timelineStatusBadge('ONGOING')).toEqual({ label: 'Berlangsung', variant: 'success' });
    expect(timelineStatusBadge('OVERDUE')).toEqual({ label: 'Lewat Tenggat', variant: 'danger' });
    expect(timelineStatusBadge('PAST')).toEqual({ label: 'Selesai', variant: 'neutral' });
  });

  it('label & ikon jenis item', () => {
    expect(timelineTypeLabel('ASSIGNMENT')).toBe('Tugas');
    expect(timelineTypeLabel('QUIZ')).toBe('Kuis');
    expect(timelineTypeLabel('MEETING')).toBe('Pertemuan');
    expect(timelineTypeLabel('EXAM')).toBe('Ujian');
    expect(timelineTypeIcon('EXAM')).toBe('grading');
  });

  it('progres mahasiswa dari meta tugas', () => {
    expect(timelineProgressBadge(item({ meta: { submission_status: 'NOT_SUBMITTED' } }))?.label).toBe(
      'Belum dikumpulkan'
    );
    expect(timelineProgressBadge(item({ meta: { submission_status: 'SUBMITTED' } }))?.variant).toBe('info');
    expect(timelineProgressBadge(item({ meta: { submission_status: 'LATE' } }))?.variant).toBe('warning');
    expect(timelineProgressBadge(item({ meta: { submission_status: 'GRADED' } }))?.variant).toBe('success');
    expect(timelineProgressBadge(item({ meta: {} }))).toBeNull();
  });

  it('progres mahasiswa dari meta kuis termasuk skor 2 desimal', () => {
    expect(
      timelineProgressBadge(item({ type: 'QUIZ', meta: { attempt_status: 'GRADED', score: 87.5 } }))?.label
    ).toBe('Skor 87.50');
    expect(
      timelineProgressBadge(item({ type: 'QUIZ', meta: { attempt_status: 'IN_PROGRESS' } }))?.label
    ).toBe('Percobaan berjalan');
    expect(timelineProgressBadge(item({ type: 'QUIZ', meta: {} }))).toBeNull();
  });
});
