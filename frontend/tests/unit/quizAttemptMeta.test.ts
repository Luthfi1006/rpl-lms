/**
 * tests/unit/quizAttemptMeta.test.ts
 *
 * Unit test helper pengerjaan kuis (Fase 5 MVP 4, Bab 7): format countdown,
 * status terjawab, hitung belum dijawab, dan penyusunan payload autosave
 * (PG tanpa pilihan dilewati; esai kosong tetap dikirim).
 */

import { describe, expect, it } from 'vitest';

import {
  ATTEMPT_STATUS_META,
  buildSavePayload,
  countUnanswered,
  formatClock,
  isAnswerAnswered,
  isAttemptSubmitted,
  toLocalAnswers,
  type LocalQuizAnswer,
} from '../../src/features/kuis/lib/quizAttempt';
import type { QuizQuestion } from '../../src/types/quiz';

const MULTIPLE_CHOICE: QuizQuestion = {
  id: 'q-1',
  question_text: 'Ibu kota Jawa Barat?',
  type: 'MULTIPLE_CHOICE',
  points: 10,
  order_index: 1,
  options: [
    { id: 'opt-1', option_text: 'Bandung', order_index: 1 },
    { id: 'opt-2', option_text: 'Semarang', order_index: 2 },
  ],
};

const ESSAY: QuizQuestion = {
  id: 'q-2',
  question_text: 'Jelaskan verifikasi vs validasi.',
  type: 'ESSAY',
  points: 15,
  order_index: 2,
  options: [],
};

const QUESTIONS = [MULTIPLE_CHOICE, ESSAY];

describe('formatClock', () => {
  it('menampilkan mm:ss di bawah satu jam', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(65)).toBe('01:05');
    expect(formatClock(3599)).toBe('59:59');
  });

  it('menampilkan h:mm:ss saat satu jam atau lebih', () => {
    expect(formatClock(3600)).toBe('1:00:00');
    expect(formatClock(5430)).toBe('1:30:30');
  });

  it('negatif/NaN aman menjadi 00:00', () => {
    expect(formatClock(-10)).toBe('00:00');
    expect(formatClock(Number.NaN)).toBe('00:00');
  });
});

describe('isAnswerAnswered & countUnanswered', () => {
  it('PG terjawab hanya bila ada opsi terpilih', () => {
    expect(isAnswerAnswered(MULTIPLE_CHOICE, { selected_option_id: 'opt-1', answer_text: null })).toBe(true);
    expect(isAnswerAnswered(MULTIPLE_CHOICE, { selected_option_id: null, answer_text: 'x' })).toBe(false);
    expect(isAnswerAnswered(MULTIPLE_CHOICE, undefined)).toBe(false);
  });

  it('esai terjawab bila teks non-kosong (spasi diabaikan)', () => {
    expect(isAnswerAnswered(ESSAY, { selected_option_id: null, answer_text: 'Jawaban' })).toBe(true);
    expect(isAnswerAnswered(ESSAY, { selected_option_id: null, answer_text: '   ' })).toBe(false);
    expect(isAnswerAnswered(ESSAY, { selected_option_id: null, answer_text: null })).toBe(false);
  });

  it('menghitung jumlah soal belum dijawab', () => {
    const answers: Record<string, LocalQuizAnswer> = {
      'q-1': { selected_option_id: 'opt-1', answer_text: null },
    };
    expect(countUnanswered(QUESTIONS, answers)).toBe(1);
    expect(countUnanswered(QUESTIONS, {})).toBe(2);
  });
});

describe('buildSavePayload', () => {
  it('hanya mengirim soal yang berubah dan menjawab', () => {
    const answers: Record<string, LocalQuizAnswer> = {
      'q-1': { selected_option_id: 'opt-2', answer_text: null },
      'q-2': { selected_option_id: null, answer_text: 'Verifikasi = benar, validasi = tepat.' },
    };
    expect(buildSavePayload(QUESTIONS, answers, ['q-1', 'q-2'])).toEqual([
      { question_id: 'q-1', selected_option_id: 'opt-2' },
      { question_id: 'q-2', answer_text: 'Verifikasi = benar, validasi = tepat.' },
    ]);
  });

  it('melewati PG tanpa pilihan (backend menolak 400) dan soal tak dikenal', () => {
    const answers: Record<string, LocalQuizAnswer> = {};
    expect(buildSavePayload(QUESTIONS, answers, ['q-1', 'q-tidak-ada'])).toEqual([]);
  });

  it('tetap mengirim esai kosong agar jawaban dapat dikosongkan', () => {
    expect(buildSavePayload([ESSAY], {}, ['q-2'])).toEqual([
      { question_id: 'q-2', answer_text: '' },
    ]);
  });
});

describe('toLocalAnswers', () => {
  it('memetakan answers[] API ke state lokal', () => {
    expect(
      toLocalAnswers([
        { question_id: 'q-1', selected_option_id: 'opt-1', answer_text: null },
        { question_id: 'q-2', selected_option_id: null, answer_text: 'Teks' },
      ])
    ).toEqual({
      'q-1': { selected_option_id: 'opt-1', answer_text: null },
      'q-2': { selected_option_id: null, answer_text: 'Teks' },
    });
  });

  it('array kosong menghasilkan peta kosong', () => {
    expect(toLocalAnswers([])).toEqual({});
  });
});

describe('status percobaan', () => {
  it('menyediakan label untuk setiap status', () => {
    expect(ATTEMPT_STATUS_META.IN_PROGRESS.label).toBe('Sedang dikerjakan');
    expect(ATTEMPT_STATUS_META.SUBMITTED.label).toBe('Menunggu penilaian');
    expect(ATTEMPT_STATUS_META.GRADED.label).toBe('Sudah dinilai');
  });

  it('isAttemptSubmitted benar untuk SUBMITTED & GRADED saja', () => {
    expect(isAttemptSubmitted('IN_PROGRESS')).toBe(false);
    expect(isAttemptSubmitted('SUBMITTED')).toBe(true);
    expect(isAttemptSubmitted('GRADED')).toBe(true);
    expect(isAttemptSubmitted(undefined)).toBe(false);
  });
});
