/**
 * tests/unit/examMeta.test.ts
 *
 * FASE 3 MVP 5 — Helper murni modul ujian (Bab 7 "unit"):
 * format persentase, teks kelayakan, ekstraksi eligibility dari error 403,
 * pemetaan error mulai ujian, ringkasan roster, dan kelayakan penilaian.
 */
import { describe, expect, it } from 'vitest';

import {
  canGradeExamEntry,
  describeEligibility,
  describeExamGradeError,
  describeExamStartError,
  formatPercentage,
  isExamEligibility,
  readEligibilityFromError,
  summarizeExamRoster,
} from '@/features/ujian/examMeta';
import type { ExamEligibility, ExamRosterEntry } from '@/types/ujian';

function eligibility(overrides: Partial<ExamEligibility> = {}): ExamEligibility {
  return {
    exam_id: 'exam-1',
    assessment_type: 'UTS',
    student_id: 'mhs-1',
    attended: 9,
    total_sessions: 13,
    attendance_percentage: 69.23,
    threshold_percentage: 70,
    eligible: false,
    reason: 'Belum memenuhi ambang.',
    sessions_needed: 1,
    shortfall_percentage: 0.77,
    ...overrides,
  };
}

function rosterEntry(overrides: Partial<ExamRosterEntry> = {}): ExamRosterEntry {
  return {
    attempt_id: 'att-1',
    student_id: 'mhs-1',
    nim: '22670014',
    full_name: 'Dimas Arya Pratama',
    status: 'SUBMITTED',
    score: 40,
    started_at: null,
    deadline_at: null,
    submitted_at: null,
    graded_at: null,
    remaining_seconds: 0,
    eligible: true,
    attendance_percentage: 85,
    ...overrides,
  };
}

describe('formatPercentage', () => {
  it('memformat angka dengan locale id-ID dan maksimal 2 desimal', () => {
    expect(formatPercentage(70)).toBe('70%');
    expect(formatPercentage(69.23)).toBe('69,23%');
    expect(formatPercentage(69.2345)).toBe('69,23%');
  });

  it('mengembalikan em dash untuk nilai tidak valid', () => {
    expect(formatPercentage(Number.NaN)).toBe('—');
    expect(formatPercentage(Number.POSITIVE_INFINITY)).toBe('—');
  });
});

describe('describeEligibility', () => {
  it('menyatakan memenuhi syarat dengan border inklusif dari backend', () => {
    const text = describeEligibility(
      eligibility({
        eligible: true,
        attendance_percentage: 70,
        threshold_percentage: 70,
        reason: null,
        sessions_needed: 0,
        shortfall_percentage: 0,
      })
    );
    expect(text.summary).toMatch(/70% memenuhi ambang minimal 70%/);
    expect(text.detail).toMatch(/hadir 9 dari 13 sesi/i);
  });

  it('menjelaskan kekurangan persentase dan sesi yang perlu dihadiri', () => {
    const text = describeEligibility(eligibility());
    expect(text.summary).toMatch(/69,23% belum memenuhi ambang minimal 70%/);
    expect(text.summary).toMatch(/kurang 0,77%/);
    expect(text.detail).toMatch(/hadir minimal 1 sesi lagi/i);
  });

  it('menangani belum ada sesi presensi sebelum ujian', () => {
    const text = describeEligibility(
      eligibility({
        attended: 0,
        total_sessions: 0,
        attendance_percentage: 0,
        sessions_needed: 0,
        shortfall_percentage: 70,
      })
    );
    expect(text.summary).toMatch(/belum ada sesi presensi/i);
  });
});

describe('readEligibilityFromError', () => {
  it('mengambil objek eligibility dari HttpApiError.data', () => {
    const error = { status: 403, message: 'terkunci', data: eligibility() };
    expect(readEligibilityFromError(error)).toMatchObject({
      eligible: false,
      attendance_percentage: 69.23,
    });
  });

  it('mengembalikan null bila data bukan eligibility (fail-closed)', () => {
    expect(readEligibilityFromError({ status: 403, data: { foo: 'bar' } })).toBeNull();
    expect(readEligibilityFromError(null)).toBeNull();
    expect(readEligibilityFromError(new Error('x'))).toBeNull();
  });

  it('type guard menolak objek tanpa field angka wajib', () => {
    expect(isExamEligibility({ eligible: false })).toBe(false);
    expect(isExamEligibility(eligibility())).toBe(true);
  });
});

describe('describeExamStartError', () => {
  it('403 memakai eligibility dari error.data dan menjelaskan cara memenuhi', () => {
    const text = describeExamStartError({
      status: 403,
      message: 'Tidak memenuhi syarat',
      data: eligibility(),
    });
    expect(text.title).toBe('Ujian terkunci');
    expect(text.message).toMatch(/69,23% belum memenuhi ambang minimal 70%/);
    expect(text.guidance).toMatch(/hadir 9 dari 13 sesi/i);
  });

  it('403 tanpa eligibility tetap menampilkan pesan server + arahan dosen', () => {
    const text = describeExamStartError({ status: 403, message: 'Akses ditolak' });
    expect(text.title).toBe('Akses ditolak');
    expect(text.guidance).toMatch(/hubungi dosen pengampu/i);
  });

  it('memetakan 400, 404, 409, dan kegagalan koneksi', () => {
    const apiError = (status: number, message: string) =>
      Object.assign(new Error(message), { status });

    expect(describeExamStartError(apiError(400, 'Di luar jendela'))).toMatchObject({
      title: 'Ujian belum dapat dimulai',
      message: 'Di luar jendela',
    });
    expect(describeExamStartError(apiError(404, 'Tidak ditemukan')).title).toBe(
      'Ujian tidak ditemukan'
    );
    expect(describeExamStartError(apiError(409, 'Selesai')).title).toBe(
      'Ujian telah selesai'
    );
    expect(describeExamStartError(apiError(0, 'Network Error')).title).toBe(
      'Koneksi gagal'
    );
  });
});

describe('summarizeExamRoster & canGradeExamEntry', () => {
  it('menghitung status dan eligibility dari baris backend', () => {
    const summary = summarizeExamRoster(
      [
        rosterEntry({ status: 'GRADED', attempt_id: 'a1' }),
        rosterEntry({ status: 'SUBMITTED', attempt_id: 'a2' }),
        rosterEntry({ status: 'IN_PROGRESS', attempt_id: 'a3' }),
        rosterEntry({ status: 'NOT_STARTED', attempt_id: null, eligible: false }),
      ],
      { total_enrolled: 4, total_started: 3 }
    );
    expect(summary).toMatchObject({
      enrolled: 4,
      started: 3,
      graded: 1,
      waitingGrading: 1,
      notStarted: 1,
      eligible: 3,
      ineligible: 1,
    });
  });

  it('hanya percobaan SUBMITTED/GRADED yang dapat dinilai', () => {
    expect(canGradeExamEntry(rosterEntry({ status: 'SUBMITTED' }))).toBe(true);
    expect(canGradeExamEntry(rosterEntry({ status: 'GRADED' }))).toBe(true);
    expect(canGradeExamEntry(rosterEntry({ status: 'IN_PROGRESS' }))).toBe(false);
    expect(
      canGradeExamEntry(rosterEntry({ status: 'NOT_STARTED', attempt_id: null }))
    ).toBe(false);
    expect(canGradeExamEntry(null)).toBe(false);
  });
});

describe('describeExamGradeError', () => {
  it('memetakan 400/403/404/koneksi ke pesan ujian yang jelas', () => {
    const apiError = (status: number, message: string) =>
      Object.assign(new Error(message), { status });

    expect(describeExamGradeError(apiError(400, 'Poin tidak valid'))).toMatch(
      /penilaian ditolak server: poin tidak valid/i
    );
    expect(describeExamGradeError(apiError(403, 'Bukan pengampu'))).toMatch(
      /tidak berwenang menilai/i
    );
    expect(describeExamGradeError(apiError(404, 'Hilang'))).toMatch(
      /percobaan ujian tidak ditemukan/i
    );
    expect(describeExamGradeError(apiError(0, 'x'))).toMatch(/koneksi gagal/i);
  });
});
