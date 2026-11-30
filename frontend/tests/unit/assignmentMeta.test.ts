/**
 * tests/unit/assignmentMeta.test.ts
 *
 * Unit test helper murni modul tugas (Bab 7 Level Unit
 * IMPLEMENTATION_PLAN_MVP3_FRONTEND): turunan status tugas mahasiswa,
 * filter status, urutan deadline, format countdown, dan format ukuran berkas.
 */

import { describe, expect, it } from 'vitest';
import {
  describeSubmissionError,
  formatCountdown,
  formatFileSize,
  matchesStatusFilter,
  sortByDueDate,
  studentSubmissionStatus,
} from '@/features/tugas/assignmentMeta';

const NOW = new Date('2026-11-30T09:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;

function entry(dueIso: string, mySubmission?: { status: 'SUBMITTED' | 'LATE' | 'GRADED'; score?: number | null }) {
  return {
    due_date: dueIso,
    my_submission: mySubmission
      ? { id: 'sub-1', status: mySubmission.status, score: mySubmission.score ?? null }
      : null,
  };
}

describe('studentSubmissionStatus (Bab 3.3)', () => {
  it('tanpa submission & now < due_date → not_submitted', () => {
    expect(studentSubmissionStatus(entry('2026-12-03T09:00:00.000Z'), NOW)).toBe('not_submitted');
  });

  it('tanpa submission & now >= due_date → late_no_submission', () => {
    expect(studentSubmissionStatus(entry('2026-11-30T09:00:00.000Z'), NOW)).toBe('late_no_submission');
    expect(studentSubmissionStatus(entry('2026-11-28T09:00:00.000Z'), NOW)).toBe('late_no_submission');
  });

  it('submission SUBMITTED → submitted', () => {
    expect(
      studentSubmissionStatus(entry('2026-12-01T09:00:00.000Z', { status: 'SUBMITTED' }), NOW)
    ).toBe('submitted');
  });

  it('submission LATE → submitted_late', () => {
    expect(
      studentSubmissionStatus(entry('2026-11-28T09:00:00.000Z', { status: 'LATE' }), NOW)
    ).toBe('submitted_late');
  });

  it('score != null (GRADED) → graded, meski deadline sudah lewat', () => {
    expect(
      studentSubmissionStatus(entry('2026-11-01T09:00:00.000Z', { status: 'GRADED', score: 90 }), NOW)
    ).toBe('graded');
  });
});

describe('matchesStatusFilter', () => {
  it('"Belum dikumpulkan" mencakup yang terlambat tanpa submission', () => {
    expect(matchesStatusFilter('not_submitted', 'not_submitted')).toBe(true);
    expect(matchesStatusFilter('late_no_submission', 'not_submitted')).toBe(true);
    expect(matchesStatusFilter('submitted', 'not_submitted')).toBe(false);
  });

  it('"Terkumpul" mencakup tepat waktu & terlambat', () => {
    expect(matchesStatusFilter('submitted', 'submitted')).toBe(true);
    expect(matchesStatusFilter('submitted_late', 'submitted')).toBe(true);
    expect(matchesStatusFilter('graded', 'submitted')).toBe(false);
  });

  it('"Dinilai" hanya graded; "Semua" selalu lolos', () => {
    expect(matchesStatusFilter('graded', 'graded')).toBe(true);
    expect(matchesStatusFilter('submitted', 'graded')).toBe(false);
    expect(matchesStatusFilter('late_no_submission', 'all')).toBe(true);
  });
});

describe('sortByDueDate', () => {
  const rows = [
    { id: 'b', due_date: '2026-12-02T00:00:00.000Z' },
    { id: 'a', due_date: '2026-11-29T00:00:00.000Z' },
    { id: 'c', due_date: '2026-12-05T00:00:00.000Z' },
  ];

  it('asc: deadline terdekat lebih dulu; input tidak dimutasi', () => {
    const sorted = sortByDueDate(rows, 'asc');
    expect(sorted.map((row) => row.id)).toEqual(['a', 'b', 'c']);
    expect(rows.map((row) => row.id)).toEqual(['b', 'a', 'c']);
  });

  it('desc: kebalikan asc', () => {
    expect(sortByDueDate(rows, 'desc').map((row) => row.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('formatCountdown', () => {
  it('lewat deadline → "Deadline berakhir"', () => {
    expect(formatCountdown(0)).toBe('Deadline berakhir');
    expect(formatCountdown(-5_000)).toBe('Deadline berakhir');
  });

  it('hari & jam', () => {
    expect(formatCountdown(3 * DAY + 2 * 3_600_000)).toBe('Sisa 3 hari 2 jam');
  });

  it('jam & menit', () => {
    expect(formatCountdown(5 * 3_600_000 + 12 * 60_000)).toBe('Sisa 5 jam 12 menit');
  });

  it('menit & detik', () => {
    expect(formatCountdown(9 * 60_000 + 30_000)).toBe('Sisa 9 menit 30 detik');
    expect(formatCountdown(45_000)).toBe('Sisa 45 detik');
  });
});

describe('formatFileSize', () => {
  it('byte, KB, dan MB locale id-ID', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(204_800)).toBe('200 KB');
    expect(formatFileSize(1_572_864)).toBe('1,5 MB');
  });

  it('input tidak valid → "—"', () => {
    expect(formatFileSize(-1)).toBe('—');
    expect(formatFileSize(Number.NaN)).toBe('—');
  });
});

describe('describeSubmissionError (Fase 3 — pemetaan error unggah)', () => {
  it.each([
    [400, /berkas ditolak server/i],
    [413, /berkas terlalu besar/i],
  ])('status %i memakai prefix khusus', (status, pattern) => {
    const error = Object.assign(new Error('detail server'), { status });
    expect(describeSubmissionError(error)).toMatch(pattern as RegExp);
    expect(describeSubmissionError(error)).toContain('detail server');
  });

  it('status 0 (jaringan) memakai pesan koneksi', () => {
    const error = Object.assign(new Error('Network Error'), { status: 0 });
    expect(describeSubmissionError(error)).toMatch(/koneksi gagal/i);
  });

  it('403/409 menampilkan pesan server tanpa prefix tambahan', () => {
    const error = Object.assign(new Error('Anda tidak terdaftar pada kelas ini'), { status: 403 });
    expect(describeSubmissionError(error)).toBe('Anda tidak terdaftar pada kelas ini');
  });

  it('error tanpa status memakai pesan error apa adanya', () => {
    expect(describeSubmissionError(new Error('boom'))).toBe('boom');
    expect(describeSubmissionError(null)).toMatch(/kesalahan tak terduga/i);
  });
});
