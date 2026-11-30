/**
 * tests/unit/quizValidation.test.ts
 *
 * FASE 4 MVP 4 — validasi editor kuis & bank soal (Vitest murni, tanpa DOM).
 * Mencakup (Bab 6 Fase 4 IMPLEMENTATION_PLAN_MVP4_FRONTEND):
 * - validateQuizForm: judul wajib ≤150, instruksi ≤2000, durasi 1–180 bulat,
 *   open_at < close_at.
 * - validateQuestionForm: teks wajib ≤5000, poin 0.01–100, PG 2–10 opsi
 *   dengan tepat satu kunci & teks opsi terisi, esai tanpa opsi.
 * - computeTotalPoints (pembulatan 2 desimal).
 * - buildReorderSteps: langkah urut aman unique constraint (quiz_id,
 *   order_index) backend — slot sementara + urutan penulisan.
 * - Konversi datetime-local ↔ ISO ber-offset.
 */

import { describe, expect, it } from 'vitest';

import {
  buildReorderSteps,
  computeTotalPoints,
  isoToLocalInput,
  localInputToIso,
  toCreateQuestionPayload,
  toUpdateQuestionPayload,
  validateQuizForm,
  validateQuestionForm,
} from '@/features/kuis/lib/quizValidation';

const validQuizForm = {
  title: 'Kuis 1 — Domain Modeling',
  instructions: '',
  duration: '90',
  openAt: '2026-12-01T09:00',
  closeAt: '2026-12-01T17:00',
};

const validQuestionForm = {
  question_text: 'Ibu kota Provinsi Jawa Barat adalah ...',
  type: 'MULTIPLE_CHOICE' as const,
  points: '10',
  answer_key: '',
  options: [
    { text: 'Bandung', isCorrect: true },
    { text: 'Semarang', isCorrect: false },
  ],
};

// ---------------------------------------------------------------------------
// validateQuizForm
// ---------------------------------------------------------------------------

describe('validateQuizForm', () => {
  it('menerima form kuis yang valid tanpa error', () => {
    expect(validateQuizForm(validQuizForm)).toEqual({});
  });

  it('menolak judul kosong dan lebih dari 150 karakter', () => {
    expect(validateQuizForm({ ...validQuizForm, title: '   ' }).title).toMatch(/tidak boleh kosong/i);
    expect(
      validateQuizForm({ ...validQuizForm, title: 'a'.repeat(151) }).title
    ).toMatch(/maksimal 150/i);
  });

  it('menolak instruksi lebih dari 2000 karakter', () => {
    expect(
      validateQuizForm({ ...validQuizForm, instructions: 'a'.repeat(2001) }).instructions
    ).toMatch(/maksimal 2000/i);
  });

  it('menolak durasi di luar 1–180 dan non-bulat', () => {
    expect(validateQuizForm({ ...validQuizForm, duration: '0' }).duration).toMatch(/1–180/i);
    expect(validateQuizForm({ ...validQuizForm, duration: '181' }).duration).toMatch(/1–180/i);
    expect(validateQuizForm({ ...validQuizForm, duration: '90.5' }).duration).toMatch(/bilangan bulat/i);
    expect(validateQuizForm({ ...validQuizForm, duration: '' }).duration).toMatch(/angka/i);
  });

  it('menolak open_at ≥ close_at dengan pesan backend', () => {
    const errors = validateQuizForm({ ...validQuizForm, closeAt: '2026-12-01T09:00' });
    expect(errors.openAt).toMatch(/lebih awal daripada waktu tutup/i);
  });

  it('menolak waktu kosong/invalid', () => {
    const errors = validateQuizForm({ ...validQuizForm, openAt: '', closeAt: 'bukan-tanggal' });
    expect(errors.openAt).toMatch(/wajib diisi/i);
    expect(errors.closeAt).toMatch(/wajib diisi/i);
  });
});

// ---------------------------------------------------------------------------
// validateQuestionForm
// ---------------------------------------------------------------------------

describe('validateQuestionForm', () => {
  it('menerima soal pilihan ganda valid', () => {
    expect(validateQuestionForm(validQuestionForm)).toEqual({});
  });

  it('menerima soal esai tanpa opsi', () => {
    expect(
      validateQuestionForm({
        ...validQuestionForm,
        type: 'ESSAY',
        options: [],
      })
    ).toEqual({});
  });

  it('menolak teks soal kosong dan lebih dari 5000 karakter', () => {
    expect(validateQuestionForm({ ...validQuestionForm, question_text: '  ' }).question_text).toMatch(
      /tidak boleh kosong/i
    );
    expect(
      validateQuestionForm({ ...validQuestionForm, question_text: 'a'.repeat(5001) }).question_text
    ).toMatch(/maksimal 5000/i);
  });

  it('menolak poin di luar 0.01–100', () => {
    expect(validateQuestionForm({ ...validQuestionForm, points: '0' }).points).toMatch(/0\.01–100/i);
    expect(validateQuestionForm({ ...validQuestionForm, points: '100.01' }).points).toMatch(/0\.01–100/i);
    expect(validateQuestionForm({ ...validQuestionForm, points: '' }).points).toMatch(/angka/i);
  });

  it('menolak PG dengan jumlah opsi di luar 2–10', () => {
    const oneOption = validateQuestionForm({
      ...validQuestionForm,
      options: [{ text: 'Bandung', isCorrect: true }],
    });
    expect(oneOption.options).toMatch(/2–10 opsi/i);

    const elevenOptions = validateQuestionForm({
      ...validQuestionForm,
      options: Array.from({ length: 11 }, (_, index) => ({
        text: `Opsi ${index + 1}`,
        isCorrect: index === 0,
      })),
    });
    expect(elevenOptions.options).toMatch(/2–10 opsi/i);
  });

  it('menolak PG tanpa kunci atau lebih dari satu kunci', () => {
    const noKey = validateQuestionForm({
      ...validQuestionForm,
      options: [
        { text: 'Bandung', isCorrect: false },
        { text: 'Semarang', isCorrect: false },
      ],
    });
    expect(noKey.options).toMatch(/tepat satu opsi/i);

    const twoKeys = validateQuestionForm({
      ...validQuestionForm,
      options: [
        { text: 'Bandung', isCorrect: true },
        { text: 'Semarang', isCorrect: true },
      ],
    });
    expect(twoKeys.options).toMatch(/tepat satu opsi/i);
  });

  it('menolak opsi dengan teks kosong atau melebihi 500 karakter', () => {
    const empty = validateQuestionForm({
      ...validQuestionForm,
      options: [
        { text: 'Bandung', isCorrect: true },
        { text: '   ', isCorrect: false },
      ],
    });
    expect(empty.options).toMatch(/tidak boleh kosong/i);

    const tooLong = validateQuestionForm({
      ...validQuestionForm,
      options: [
        { text: 'Bandung', isCorrect: true },
        { text: 'a'.repeat(501), isCorrect: false },
      ],
    });
    expect(tooLong.options).toMatch(/maksimal 500/i);
  });

  it('menolak kunci jawaban lebih dari 5000 karakter', () => {
    expect(
      validateQuestionForm({ ...validQuestionForm, answer_key: 'a'.repeat(5001) }).answer_key
    ).toMatch(/maksimal 5000/i);
  });
});

// ---------------------------------------------------------------------------
// Normalisasi payload
// ---------------------------------------------------------------------------

describe('toCreateQuestionPayload / toUpdateQuestionPayload', () => {
  it('PG: mengirim opsi terurut dengan tepat satu kunci', () => {
    const payload = toCreateQuestionPayload(validQuestionForm);
    expect(payload).toEqual({
      question_text: 'Ibu kota Provinsi Jawa Barat adalah ...',
      type: 'MULTIPLE_CHOICE',
      points: 10,
      answer_key: null,
      options: [
        { option_text: 'Bandung', is_correct: true, order_index: 1 },
        { option_text: 'Semarang', is_correct: false, order_index: 2 },
      ],
    });
  });

  it('esai: tidak mengirim options (DTO strict backend menolak opsi esai)', () => {
    const payload = toUpdateQuestionPayload({
      question_text: 'Jelaskan perbedaan verifikasi dan validasi!',
      type: 'ESSAY',
      points: '20',
      answer_key: 'Pedoman',
      options: [],
    });
    expect(payload).not.toHaveProperty('options');
    expect(payload).not.toHaveProperty('type');
    expect(payload.answer_key).toBe('Pedoman');
  });

  it('kunci kosong dinormalisasi menjadi null', () => {
    const payload = toCreateQuestionPayload({ ...validQuestionForm, answer_key: '   ' });
    expect(payload.answer_key).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Total poin & urutan soal
// ---------------------------------------------------------------------------

describe('computeTotalPoints', () => {
  it('menjumlahkan poin dan membulatkan 2 desimal', () => {
    expect(computeTotalPoints([10, 0.01, 5.555])).toBe(15.57);
    expect(computeTotalPoints([])).toBe(0);
  });
});

describe('buildReorderSteps', () => {
  const questions = [
    { id: 'a', order_index: 1 },
    { id: 'b', order_index: 2 },
    { id: 'c', order_index: 3 },
  ];

  it('naikkan soal terakhir: slot sementara, tetangga bergeser, posisi final', () => {
    // C (3) naik satu posisi ke 2: C→4, B→3, C→2 (A tetap 1).
    expect(buildReorderSteps(questions, 2, 'up')).toEqual([
      { questionId: 'c', order_index: 4 },
      { questionId: 'b', order_index: 3 },
      { questionId: 'c', order_index: 2 },
    ]);
  });

  it('turunkan soal pertama: B→1 lalu A→2', () => {
    expect(buildReorderSteps(questions, 0, 'down')).toEqual([
      { questionId: 'a', order_index: 4 },
      { questionId: 'b', order_index: 1 },
      { questionId: 'a', order_index: 2 },
    ]);
  });

  it('mengembalikan kosong bila tidak dapat bergeser', () => {
    expect(buildReorderSteps(questions, 0, 'up')).toEqual([]);
    expect(buildReorderSteps(questions, 2, 'down')).toEqual([]);
  });

  it('setiap langkah tidak pernah menimpa order_index yang masih terpakai', () => {
    // Simulasi unique constraint: slot yang dipakai saat langkah dieksekusi.
    const slots = new Map(questions.map((question) => [question.id, question.order_index]));
    const occupied = () => new Set(slots.values());
    for (const step of buildReorderSteps(questions, 1, 'up')) {
      expect(occupied().has(step.order_index)).toBe(false);
      slots.set(step.questionId, step.order_index);
    }
    // B (2) naik ke 1: A tetap 1? Tidak — A bergeser ke 2.
    expect(slots.get('b')).toBe(1);
    expect(slots.get('a')).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Konversi datetime-local ↔ ISO ber-offset
// ---------------------------------------------------------------------------

describe('isoToLocalInput / localInputToIso', () => {
  it('meround-trip ISO ↔ datetime-local pada zona perangkat', () => {
    const iso = '2026-12-01T02:00:00+07:00';
    const local = isoToLocalInput(iso);
    expect(local).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    const back = localInputToIso(local);
    expect(back).not.toBeNull();
    expect(new Date(back!).getTime()).toBe(new Date(iso).getTime());
  });

  it('mengembalikan string kosong/null untuk nilai invalid', () => {
    expect(isoToLocalInput('bukan-iso')).toBe('');
    expect(isoToLocalInput(null)).toBe('');
    expect(localInputToIso('')).toBeNull();
    expect(localInputToIso('bukan-tanggal')).toBeNull();
  });

  it('menghasilkan ISO ber-offset (bukan Z)', () => {
    const iso = localInputToIso('2026-12-01T09:00');
    expect(iso).toMatch(/[+-]\d{2}:\d{2}$/);
  });
});
