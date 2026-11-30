/**
 * tests/unit/quizGrading.test.ts
 *
 * Unit test helper roster & penilaian esai (Fase 6 MVP 4, Bab 7):
 * pemetaan status, filter/pencarian, validasi poin 0..poin soal, penyusunan
 * payload `PUT /quiz-attempts/:attemptId/grade`, prefill baris penilaian,
 * dan pemetaan error server.
 */

import { describe, expect, it } from 'vitest';
import {
  QUIZ_ROSTER_STATUS_META,
  buildEssayGradeRows,
  canGradeRosterEntry,
  describeQuizGradeError,
  essayPointsValidationError,
  formatPoints,
  matchesQuizRosterFilter,
  matchesQuizRosterSearch,
  parseEssayPointsInput,
  summarizeQuizRoster,
  validateEssayGrading,
  type EssayGradeRow,
} from '../../src/features/kuis/lib/quizGrading';
import type { QuizGraderAttemptDetail, QuizRosterEntry } from '../../src/types/quiz';

function rosterEntry(overrides: Partial<QuizRosterEntry> = {}): QuizRosterEntry {
  return {
    attempt_id: 'att-1',
    student_id: 'mhs-1',
    nim: '22670014',
    full_name: 'Dimas Arya Pratama',
    status: 'SUBMITTED',
    score: null,
    started_at: '2026-11-30T08:00:00.000Z',
    submitted_at: '2026-11-30T09:00:00.000Z',
    graded_at: null,
    ...overrides,
  };
}

function gradeRow(overrides: Partial<EssayGradeRow> = {}): EssayGradeRow {
  return {
    questionId: 'q-2',
    answerId: 'ans-2',
    maxPoints: 10,
    pointsRaw: '8',
    feedback: '',
    ...overrides,
  };
}

describe('QUIZ_ROSTER_STATUS_META & filter', () => {
  it('memetakan keempat status roster ke label manusiawi', () => {
    expect(QUIZ_ROSTER_STATUS_META.NOT_STARTED.label).toBe('Belum mengerjakan');
    expect(QUIZ_ROSTER_STATUS_META.IN_PROGRESS.label).toBe('Sedang mengerjakan');
    expect(QUIZ_ROSTER_STATUS_META.SUBMITTED.label).toBe('Menunggu penilaian');
    expect(QUIZ_ROSTER_STATUS_META.GRADED.label).toBe('Dinilai');
  });

  it('filter status mencakup gabungan "belum dinilai"', () => {
    expect(matchesQuizRosterFilter('NOT_STARTED', 'all')).toBe(true);
    expect(matchesQuizRosterFilter('NOT_STARTED', 'not_started')).toBe(true);
    expect(matchesQuizRosterFilter('SUBMITTED', 'not_started')).toBe(false);
    expect(matchesQuizRosterFilter('SUBMITTED', 'ungraded')).toBe(true);
    expect(matchesQuizRosterFilter('IN_PROGRESS', 'ungraded')).toBe(true);
    expect(matchesQuizRosterFilter('GRADED', 'ungraded')).toBe(false);
    expect(matchesQuizRosterFilter('GRADED', 'graded')).toBe(true);
  });

  it('pencarian mencocokkan NIM atau nama tanpa peduli kapitalisasi', () => {
    const entry = rosterEntry();
    expect(matchesQuizRosterSearch(entry, '2267')).toBe(true);
    expect(matchesQuizRosterSearch(entry, 'dimas')).toBe(true);
    expect(matchesQuizRosterSearch(entry, '  fuad  ')).toBe(false);
    expect(matchesQuizRosterSearch(entry, '   ')).toBe(true);
  });

  it('hanya baris SUBMITTED/GRADED dengan attempt yang dapat dinilai', () => {
    expect(canGradeRosterEntry(rosterEntry({ status: 'SUBMITTED' }))).toBe(true);
    expect(canGradeRosterEntry(rosterEntry({ status: 'GRADED' }))).toBe(true);
    expect(canGradeRosterEntry(rosterEntry({ status: 'IN_PROGRESS' }))).toBe(false);
    expect(
      canGradeRosterEntry(rosterEntry({ status: 'NOT_STARTED', attempt_id: null }))
    ).toBe(false);
  });
});

describe('essayPointsValidationError', () => {
  it('menolak kosong & non-numerik', () => {
    expect(essayPointsValidationError('', 10)).toBe('Poin wajib diisi.');
    expect(essayPointsValidationError('abc', 10)).toMatch(/harus berupa angka/);
  });

  it('menolak di luar rentang 0..poin soal', () => {
    expect(essayPointsValidationError('-1', 10)).toMatch(/harus berupa angka/);
    expect(essayPointsValidationError('11', 10)).toMatch(/0–10/);
  });

  it('menerima desimal koma/titik hingga 2 digit', () => {
    expect(essayPointsValidationError('0', 10)).toBeNull();
    expect(essayPointsValidationError('10', 10)).toBeNull();
    expect(essayPointsValidationError('8,5', 10)).toBeNull();
    expect(essayPointsValidationError('8.25', 10)).toBeNull();
    expect(essayPointsValidationError('8.255', 10)).toMatch(/2 digit desimal/);
  });

  it('parseEssayPointsInput menormalkan koma desimal', () => {
    expect(parseEssayPointsInput('8,5')).toBe(8.5);
    expect(parseEssayPointsInput(' 7 ')).toBe(7);
  });

  it('formatPoints memakai locale id-ID', () => {
    expect(formatPoints(10)).toBe('10');
    expect(formatPoints(8.5)).toBe('8,5');
  });
});

describe('validateEssayGrading', () => {
  it('valid: menyusun payload dengan poin number dan feedback null bila kosong', () => {
    const result = validateEssayGrading([gradeRow({ pointsRaw: '8,5' })]);
    expect(result.valid).toBe(true);
    expect(result.payload).toEqual({
      answers: [{ answer_id: 'ans-2', points_awarded: 8.5, feedback: null }],
    });
  });

  it('invalid: poin kosong menghasilkan error per soal & payload kosong', () => {
    const result = validateEssayGrading([gradeRow({ pointsRaw: '' })]);
    expect(result.valid).toBe(false);
    expect(result.errors['q-2']).toBe('Poin wajib diisi.');
    expect(result.payload.answers).toHaveLength(0);
  });

  it('invalid: jawaban tanpa id tidak dapat dinilai', () => {
    const result = validateEssayGrading([gradeRow({ answerId: null })]);
    expect(result.valid).toBe(false);
    expect(result.errors['q-2']).toMatch(/belum tersedia/);
  });

  it('invalid: feedback melebihi 2000 karakter', () => {
    const result = validateEssayGrading([gradeRow({ feedback: 'x'.repeat(2001) })]);
    expect(result.valid).toBe(false);
    expect(result.errors['q-2']).toMatch(/2000 karakter/);
  });
});

describe('buildEssayGradeRows', () => {
  it('hanya soal esai, diprefill nilai tersimpan & penanda maks poin', () => {
    const detail: QuizGraderAttemptDetail = {
      attempt: {
        id: 'att-2',
        quiz_id: 'quiz-1',
        student: { id: 'mhs-2', nim: '22670015', full_name: 'Ahmad Fauzi' },
        status: 'SUBMITTED',
        started_at: '2026-11-30T08:00:00.000Z',
        deadline_at: '2026-11-30T09:30:00.000Z',
        submitted_at: '2026-11-30T09:00:00.000Z',
        score: 50,
      },
      questions: [
        {
          id: 'q-1',
          question_text: 'Soal PG',
          type: 'MULTIPLE_CHOICE',
          points: 10,
          order_index: 1,
          options: [],
        },
        {
          id: 'q-2',
          question_text: 'Soal esai',
          type: 'ESSAY',
          points: 12,
          answer_key: 'Pedoman',
          order_index: 2,
          options: [],
        },
      ],
      answers: [
        {
          id: 'ans-1',
          question_id: 'q-1',
          selected_option_id: 'opt-1',
          answer_text: null,
          points_awarded: 10,
          feedback: null,
        },
        {
          id: 'ans-2',
          question_id: 'q-2',
          selected_option_id: null,
          answer_text: 'Jawaban',
          points_awarded: 9,
          feedback: 'Baik.',
        },
      ],
    };

    expect(buildEssayGradeRows(detail)).toEqual([
      {
        questionId: 'q-2',
        answerId: 'ans-2',
        maxPoints: 12,
        pointsRaw: '9',
        feedback: 'Baik.',
      },
    ]);
  });

  it('esai tanpa nilai tersimpan dimulai kosong', () => {
    const detail: QuizGraderAttemptDetail = {
      attempt: {
        id: 'att-2',
        quiz_id: 'quiz-1',
        student: { id: 'mhs-2', nim: '22670015', full_name: 'Ahmad Fauzi' },
        status: 'SUBMITTED',
        started_at: '2026-11-30T08:00:00.000Z',
        deadline_at: '2026-11-30T09:30:00.000Z',
        submitted_at: '2026-11-30T09:00:00.000Z',
        score: 50,
      },
      questions: [
        {
          id: 'q-2',
          question_text: 'Soal esai',
          type: 'ESSAY',
          points: 10,
          order_index: 1,
          options: [],
        },
      ],
      answers: [
        {
          id: 'ans-2',
          question_id: 'q-2',
          selected_option_id: null,
          answer_text: 'Jawaban',
          points_awarded: null,
          feedback: null,
        },
      ],
    };

    expect(buildEssayGradeRows(detail)[0]).toMatchObject({
      pointsRaw: '',
      feedback: '',
    });
  });
});

describe('summarizeQuizRoster', () => {
  it('menghitung menunggu penilaian, dinilai, dan belum mengerjakan', () => {
    const summary = summarizeQuizRoster(
      [
        rosterEntry({ status: 'GRADED' }),
        rosterEntry({ status: 'SUBMITTED' }),
        rosterEntry({ status: 'IN_PROGRESS' }),
        rosterEntry({ status: 'NOT_STARTED', attempt_id: null }),
      ],
      { total_enrolled: 4, total_started: 3 }
    );

    expect(summary).toEqual({
      enrolled: 4,
      started: 3,
      waitingGrading: 1,
      graded: 1,
      notStarted: 1,
    });
  });
});

describe('describeQuizGradeError', () => {
  it('memetakan 400/403/404 dan kegagalan koneksi', () => {
    expect(describeQuizGradeError({ status: 400, message: 'Poin di luar rentang' })).toMatch(
      /ditolak server/
    );
    expect(describeQuizGradeError({ status: 403, message: 'Bukan pengampu' })).toMatch(
      /tidak berwenang/
    );
    expect(describeQuizGradeError({ status: 404, message: 'Hilang' })).toMatch(
      /tidak ditemukan/
    );
    expect(describeQuizGradeError({ status: 0 })).toMatch(/Koneksi gagal/);
  });
});
