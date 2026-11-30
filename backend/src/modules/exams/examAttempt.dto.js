import { z } from 'zod';

const uuid = (label) => z.string().uuid({ message: `Format ${label} harus UUID valid` });

export const examAttemptParamSchema = {
  params: z.object({ attemptId: uuid('ID percobaan ujian') }),
};

export const examAttemptExamParamSchema = {
  params: z.object({ id: uuid('ID ujian') }),
};

export const examEligibilityParamSchema = {
  params: z.object({
    classId: uuid('ID kelas'),
    examId: uuid('ID ujian'),
  }),
  query: z.object({
    student_id: uuid('ID mahasiswa').optional(),
  }),
};

export const saveExamAnswersSchema = {
  body: z.object({
    answers: z.array(
      z.object({
        question_id: uuid('ID soal'),
        selected_option_id: uuid('ID opsi').nullable().optional(),
        answer_text: z.string().trim().max(10000, 'Jawaban maksimal 10000 karakter').nullable().optional(),
      })
    ).min(1, 'Minimal satu jawaban harus dikirim'),
  }),
};

export const gradeExamAttemptSchema = {
  body: z.object({
    answers: z.array(
      z.object({
        answer_id: uuid('ID jawaban'),
        points_awarded: z.number({ message: 'Poin yang diberikan harus berupa angka' }).min(0),
        feedback: z.string().trim().max(2000, 'Feedback maksimal 2000 karakter').nullable().optional(),
      })
    ).min(1, 'Minimal satu penilaian harus dikirim'),
  }),
};
