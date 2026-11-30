/**
 * tests/unit/assignmentMeta.test.ts
 *
 * Unit test helper murni modul tugas (Bab 7 Level Unit
 * IMPLEMENTATION_PLAN_MVP3_FRONTEND): turunan status tugas mahasiswa,
 * filter status, urutan deadline, format countdown, dan format ukuran berkas.
 */

import { describe, expect, it } from 'vitest';
import {
  describeGradeError,
  describeSubmissionError,
  formatCountdown,
  formatFileSize,
  matchesRosterFilter,
  matchesRosterSearch,
  matchesStatusFilter,
  parseScoreInput,
  rosterEntryBadgeStatus,
  scoreValidationError,
  sortByDueDate,
  studentSubmissionStatus,
} from '@/features/tugas/assignmentMeta';
import { toIsoOffset } from '@/lib/format';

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

  describe('toIsoOffset', () => {
    it('menghasilkan ISO 8601 ber-offset dari komponen waktu lokal', () => {
      const value = toIsoOffset(new Date(2026, 11, 31, 10, 30, 45));
      expect(value).toMatch(/^2026-12-31T10:30:45[+-]\d{2}:\d{2}$/);
    });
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

// ---------------------------------------------------------------------------
// Fase 4 — Roster penilaian & validasi skor
// ---------------------------------------------------------------------------

describe('rosterEntryBadgeStatus (Fase 4 — pemetaan status roster)', () => {
  it.each([
    ['NOT_SUBMITTED', 'not_submitted'],
    ['SUBMITTED', 'submitted'],
    ['LATE', 'submitted_late'],
    ['GRADED', 'graded'],
  ] as const)('status %s → badge %s', (status, expected) => {
    expect(rosterEntryBadgeStatus(status)).toBe(expected);
  });
});

describe('matchesRosterFilter (Fase 4)', () => {
  it('"Sudah mengumpulkan" mencakup SUBMITTED, LATE, dan GRADED', () => {
    expect(matchesRosterFilter('SUBMITTED', 'submitted')).toBe(true);
    expect(matchesRosterFilter('LATE', 'submitted')).toBe(true);
    expect(matchesRosterFilter('GRADED', 'submitted')).toBe(true);
    expect(matchesRosterFilter('NOT_SUBMITTED', 'submitted')).toBe(false);
  });

  it('"Belum mengumpulkan" hanya NOT_SUBMITTED', () => {
    expect(matchesRosterFilter('NOT_SUBMITTED', 'not_submitted')).toBe(true);
    expect(matchesRosterFilter('SUBMITTED', 'not_submitted')).toBe(false);
  });

  it('"Sudah/Belum dinilai" berdasarkan GRADED', () => {
    expect(matchesRosterFilter('GRADED', 'graded')).toBe(true);
    expect(matchesRosterFilter('SUBMITTED', 'graded')).toBe(false);
    expect(matchesRosterFilter('NOT_SUBMITTED', 'ungraded')).toBe(true);
    expect(matchesRosterFilter('GRADED', 'ungraded')).toBe(false);
  });

  it('"Semua" selalu lolos', () => {
    expect(matchesRosterFilter('NOT_SUBMITTED', 'all')).toBe(true);
    expect(matchesRosterFilter('GRADED', 'all')).toBe(true);
  });
});

describe('matchesRosterSearch (Fase 4)', () => {
  const entry = { nim: '22670001', full_name: 'Dimas Arya' };

  it('kosong/whitespace → semua lolos', () => {
    expect(matchesRosterSearch(entry, '')).toBe(true);
    expect(matchesRosterSearch(entry, '   ')).toBe(true);
  });

  it('cocok NIM atau nama, tidak peka huruf besar/kecil', () => {
    expect(matchesRosterSearch(entry, '2267')).toBe(true);
    expect(matchesRosterSearch(entry, 'dimas')).toBe(true);
    expect(matchesRosterSearch(entry, 'ARYA')).toBe(true);
    expect(matchesRosterSearch(entry, 'budi')).toBe(false);
  });

  it('nama null tidak menyebabkan error', () => {
    expect(matchesRosterSearch({ nim: '22670001', full_name: null }, 'dimas')).toBe(false);
  });
});

describe('scoreValidationError (Fase 4 — skor 0–100, maks 2 desimal)', () => {
  it('wajib diisi', () => {
    expect(scoreValidationError('')).toMatch(/wajib diisi/i);
    expect(scoreValidationError('   ')).toMatch(/wajib diisi/i);
  });

  it('harus numerik', () => {
    expect(scoreValidationError('abc')).toMatch(/harus berupa angka/i);
    expect(scoreValidationError('8a')).toMatch(/harus berupa angka/i);
  });

  it('rentang 0–100', () => {
    expect(scoreValidationError('-1')).toMatch(/rentang 0–100/i);
    expect(scoreValidationError('100.01')).toMatch(/rentang 0–100/i);
    expect(scoreValidationError('150')).toMatch(/rentang 0–100/i);
    expect(scoreValidationError('0')).toBeNull();
    expect(scoreValidationError('100')).toBeNull();
  });

  it('maksimal 2 digit desimal (titik & koma)', () => {
    expect(scoreValidationError('87.5')).toBeNull();
    expect(scoreValidationError('87,55')).toBeNull();
    expect(scoreValidationError('87.512')).toMatch(/2 digit desimal/i);
    expect(scoreValidationError('87,519')).toMatch(/2 digit desimal/i);
  });
});

describe('parseScoreInput (Fase 4)', () => {
  it('menerima titik dan koma desimal', () => {
    expect(parseScoreInput('87.5')).toBe(87.5);
    expect(parseScoreInput('87,5')).toBe(87.5);
    expect(parseScoreInput(' 100 ')).toBe(100);
  });
});

describe('describeGradeError (Fase 4 — pemetaan error penilaian)', () => {
  it.each([
    [400, /penilaian ditolak server/i],
    [403, /tidak berwenang/i],
  ])('status %i memakai prefix khusus', (status, pattern) => {
    const error = Object.assign(new Error('detail server'), { status });
    expect(describeGradeError(error)).toMatch(pattern as RegExp);
    expect(describeGradeError(error)).toContain('detail server');
  });

  it('status 0 (jaringan) memakai pesan koneksi', () => {
    const error = Object.assign(new Error('Network Error'), { status: 0 });
    expect(describeGradeError(error)).toMatch(/koneksi gagal/i);
  });

  it('status lain memakai pesan server apa adanya', () => {
    const error = Object.assign(new Error('Submission tidak ditemukan'), { status: 404 });
    expect(describeGradeError(error)).toBe('Submission tidak ditemukan');
  });
});
