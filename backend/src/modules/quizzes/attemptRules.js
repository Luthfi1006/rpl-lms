import { QUIZ_QUESTION_TYPES, QUIZ_ATTEMPT_STATUS, roundQuizScore } from '../../constants/quiz.js';

/**
 * Aturan inti pengerjaan asesmen (kuis MVP 4 dan ujian UTS/UAS MVP 5).
 *
 * Modul ini adalah satu sumber kebenaran untuk aturan yang dulu disalin ke
 * masing-masing service: bobot poin pilihan ganda, skor 0-100, status akhir,
 * batas waktu (deadline), dan stempel waktu pengumpulan. Dengan berbagi modul
 * ini, mesin kuis dan mesin ujian tidak dapat menyimpang (temuan review PR #99
 * P1-5).
 */

/**
 * Hitung poin pilihan ganda yang diperoleh dan total poin seluruh soal.
 *
 * Soal yang tidak dijawab tetap masuk `total` (R-01), sehingga mengosongkan
 * jawaban tidak menginflasi skor.
 *
 * @param {{questions: object[], answers: object[]}} attempt
 * @returns {{awarded: number, total: number}} poin mentah
 */
export function computeMultipleChoicePoints({ questions = [], answers = [] } = {}) {
  const answersByQuestionId = new Map((answers ?? []).map((answer) => [answer.question_id, answer]));

  let awarded = 0;
  let total = 0;

  for (const question of questions) {
    total += Number(question.points);
    if (question.type !== QUIZ_QUESTION_TYPES.MULTIPLE_CHOICE) continue;

    const answer = answersByQuestionId.get(question.id);
    if (!answer?.selected_option_id) continue;

    const selected = question.options.find((option) => option.id === answer.selected_option_id);
    if (selected?.is_correct) {
      awarded += Number(question.points);
    }
  }

  return { awarded, total };
}

/** Apakah himpunan soal memuat esai (menentukan status SUBMITTED vs GRADED). */
export function hasEssayQuestion(questions = []) {
  return questions.some((question) => question.type === QUIZ_QUESTION_TYPES.ESSAY);
}

/**
 * Hitung skor akhir (0-100, 2 desimal) dan status percobaan.
 *
 * @param {{questions: object[], awarded: number, total: number}} params
 * @returns {{score: number, status: string}}
 */
export function computeAttemptOutcome({ questions = [], awarded = 0, total = 0 }) {
  const score = total > 0 ? roundQuizScore((awarded / total) * 100) : 0;
  const status = hasEssayQuestion(questions)
    ? QUIZ_ATTEMPT_STATUS.SUBMITTED
    : QUIZ_ATTEMPT_STATUS.GRADED;
  return { score, status };
}

/**
 * Deadline percobaan = min(sekarang + durasi, waktu tutup asesmen).
 * Seluruhnya dihitung server sehingga timer tidak dapat dimanipulasi klien.
 *
 * @param {{now: Date, durationMinutes: number, closeAt: Date|string}} params
 * @returns {Date}
 */
export function computeAttemptDeadline({ now, durationMinutes, closeAt }) {
  return new Date(
    Math.min(
      new Date(now).getTime() + Number(durationMinutes) * 60 * 1000,
      new Date(closeAt).getTime()
    )
  );
}

/**
 * Stempel waktu pengumpulan efektif: `now` bila masih dalam waktu, atau
 * `deadline_at` bila sudah lewat (auto-submit terlambat).
 *
 * @param {{now: Date, deadlineAt: Date|string}} params
 * @returns {{submittedAt: Date, isLate: boolean}}
 */
export function resolveSubmissionTimestamp({ now, deadlineAt }) {
  const deadline = new Date(deadlineAt);
  const isLate = new Date(now) > deadline;
  return { submittedAt: isLate ? deadline : new Date(now), isLate };
}