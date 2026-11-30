import { z } from 'zod';
import { EXAM_DURATION_LIMITS, QUIZ_POINTS_LIMITS, QUIZ_OPTION_LIMITS, QUIZ_QUESTION_TYPES } from '../../constants/quiz.js';

const uuid = (label) => z.string().uuid({ message: `Format ${label} harus UUID valid` });
const isoDateTime = (label) =>
  z.string({ message: `${label} wajib diisi` })
    .datetime({ offset: true, message: `${label} harus tanggal-waktu ISO 8601 dengan offset zona waktu` });

export const examMeetingIdParamSchema = { params: z.object({ meetingId: uuid('ID pertemuan') }) };
export const examClassIdParamSchema = { params: z.object({ classId: uuid('ID kelas') }) };
export const examIdParamSchema = { params: z.object({ id: uuid('ID ujian') }) };
export const examQuestionParamSchema = {
  params: z.object({
    id: uuid('ID ujian'),
    questionId: uuid('ID soal'),
  }),
};

export const createExamSchema = {
  body: z.object({
    title: z.string({ message: 'Judul ujian wajib diisi' }).trim().min(1, 'Judul ujian tidak boleh kosong').max(150),
    instructions: z.string().trim().max(2000).nullable().optional(),
    duration_minutes: z.number().int().min(EXAM_DURATION_LIMITS.MIN_MINUTES).max(EXAM_DURATION_LIMITS.MAX_MINUTES),
    open_at: isoDateTime('Waktu buka ujian'),
    close_at: isoDateTime('Waktu tutup ujian'),
  }).strict().refine((data) => new Date(data.open_at) < new Date(data.close_at), {
    message: 'Waktu buka ujian harus lebih awal daripada waktu tutup ujian',
  }),
};

export const updateExamSchema = {
  params: examIdParamSchema.params,
  body: z.object({
    title: z.string().trim().min(1).max(150).optional(),
    instructions: z.string().trim().max(2000).nullable().optional(),
    duration_minutes: z.number().int().min(EXAM_DURATION_LIMITS.MIN_MINUTES).max(EXAM_DURATION_LIMITS.MAX_MINUTES).optional(),
    open_at: isoDateTime('Waktu buka ujian').optional(),
    close_at: isoDateTime('Waktu tutup ujian').optional(),
  }).strict()
    .refine((data) => Object.keys(data).length > 0, { message: 'Tidak ada data yang diperbarui' })
    .refine((data) => !data.open_at || !data.close_at || new Date(data.open_at) < new Date(data.close_at), {
      message: 'Waktu buka ujian harus lebih awal daripada waktu tutup ujian',
    }),
};

export const publishExamSchema = {
  body: z.object({ is_published: z.boolean({ message: 'Status publikasi harus boolean' }) }).strict(),
};

const optionSchema = z.object({
  option_text: z.string().trim().min(1).max(500),
  is_correct: z.boolean(),
  order_index: z.number().int().min(1).optional(),
});

export const createExamQuestionSchema = {
  body: z.object({
    question_text: z.string().trim().min(1).max(5000),
    type: z.enum([QUIZ_QUESTION_TYPES.MULTIPLE_CHOICE, QUIZ_QUESTION_TYPES.ESSAY]),
    points: z.number().min(QUIZ_POINTS_LIMITS.MIN).max(QUIZ_POINTS_LIMITS.MAX).optional(),
    answer_key: z.string().trim().max(5000).nullable().optional(),
    order_index: z.number().int().min(1).optional(),
    options: z.array(optionSchema).max(QUIZ_OPTION_LIMITS.MAX).optional(),
  }).strict().refine((data) => {
    if (data.type === QUIZ_QUESTION_TYPES.MULTIPLE_CHOICE) {
      const options = data.options ?? [];
      return options.length >= QUIZ_OPTION_LIMITS.MIN &&
        options.length <= QUIZ_OPTION_LIMITS.MAX &&
        options.filter((option) => option.is_correct).length === 1;
    }
    return !data.options || data.options.length === 0;
  }, { message: `Pilihan ganda wajib memiliki ${QUIZ_OPTION_LIMITS.MIN}–${QUIZ_OPTION_LIMITS.MAX} opsi dengan tepat satu kunci jawaban; esai tidak boleh memiliki opsi` }),
};

export const updateExamQuestionSchema = {
  params: examQuestionParamSchema.params,
  body: z.object({
    question_text: z.string().trim().min(1).max(5000).optional(),
    points: z.number().min(QUIZ_POINTS_LIMITS.MIN).max(QUIZ_POINTS_LIMITS.MAX).optional(),
    answer_key: z.string().trim().max(5000).nullable().optional(),
    order_index: z.number().int().min(1).optional(),
    options: z.array(optionSchema).max(QUIZ_OPTION_LIMITS.MAX).optional(),
  }).strict()
    .refine((data) => Object.keys(data).length > 0, { message: 'Tidak ada data yang diperbarui' })
    .refine((data) => {
      if (data.options !== undefined) {
        return (
          data.options.length >= QUIZ_OPTION_LIMITS.MIN &&
          data.options.length <= QUIZ_OPTION_LIMITS.MAX &&
          data.options.filter((option) => option.is_correct).length === 1
        );
      }
      return true;
    }, {
      message: `Pilihan ganda wajib memiliki ${QUIZ_OPTION_LIMITS.MIN}–${QUIZ_OPTION_LIMITS.MAX} opsi dengan tepat satu kunci jawaban`,
    }),
};
