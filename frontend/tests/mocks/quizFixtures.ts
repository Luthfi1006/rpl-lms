/**
 * tests/mocks/quizFixtures.ts
 *
 * Fixture payload endpoint kuis MVP 4 untuk test integrasi Fase 3.
 * Bentuk mencerminkan backend (quiz.service.js — listClassQuizzes &
 * serializeQuiz): daftar mahasiswa tanpa `attempt_count` dan hanya kuis
 * terbit; daftar dosen/admin memuat `attempt_count` + draft; detail
 * mahasiswa memuat soal tersanitasi (tanpa `answer_key`/`is_correct`).
 * Waktu jendela relatif terhadap waktu test agar status jendela dapat
 * diprediksi. HANYA untuk test (MSW); kode produksi tidak memakai mock.
 */

export const MEETING_ID = 'mtg-5';
export const QUIZ_ID = 'quiz-1';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** ISO waktu relatif terhadap waktu test (offset ms dari sekarang). */
function iso(offsetMs: number): string {
  return new Date(Date.now() + offsetMs).toISOString();
}

/** Jendela bawaan: berlangsung (dibuka 1 jam lalu, ditutup 2 jam lagi). */
export const OPEN_OFFSET_MS = -1 * HOUR;
export const CLOSE_OFFSET_MS = 2 * HOUR;

/** Soal versi dosen/Admin — memuat kunci jawaban (tidak untuk mahasiswa). */
const DOSEN_QUESTIONS = [
  {
    id: 'q-1',
    question_text: 'Ibu kota Provinsi Jawa Barat adalah ...',
    type: 'MULTIPLE_CHOICE' as const,
    points: 10,
    answer_key: 'Bandung',
    order_index: 1,
    options: [
      { id: 'opt-1', option_text: 'Bandung', is_correct: true, order_index: 1 },
      { id: 'opt-2', option_text: 'Semarang', is_correct: false, order_index: 2 },
      { id: 'opt-3', option_text: 'Surabaya', is_correct: false, order_index: 3 },
      { id: 'opt-4', option_text: 'Serang', is_correct: false, order_index: 4 },
    ],
  },
  {
    id: 'q-2',
    question_text: 'Jelaskan perbedaan verifikasi dan validasi!',
    type: 'ESSAY' as const,
    points: 10,
    answer_key: 'Verifikasi membangun produk dengan benar; validasi membangun produk yang benar.',
    order_index: 2,
    options: [],
  },
];

/** Sanitasi soal untuk mahasiswa: tanpa `answer_key` dan `is_correct`. */
function sanitizeQuestions(questions: typeof DOSEN_QUESTIONS) {
  return questions.map((question) => ({
    id: question.id,
    question_text: question.question_text,
    type: question.type,
    points: question.points,
    order_index: question.order_index,
    options: question.options.map((option) => ({
      id: option.id,
      option_text: option.option_text,
      order_index: option.order_index,
    })),
  }));
}

interface QuizDetailOptions {
  id?: string;
  title?: string;
  role?: 'mahasiswa' | 'dosen' | 'admin';
  openOffsetMs?: number;
  closeOffsetMs?: number;
  isPublished?: boolean;
  /** Override daftar soal (versi dosen — memuat kunci jawaban). */
  questions?: typeof DOSEN_QUESTIONS;
  attemptCount?: number;
}

/** Detail kuis (`GET /quizzes/:id`) sesuai peran. */
export function quizDetailPayload({
  id = QUIZ_ID,
  title = 'Kuis 1 — Domain Modeling',
  role = 'mahasiswa',
  openOffsetMs = OPEN_OFFSET_MS,
  closeOffsetMs = CLOSE_OFFSET_MS,
  isPublished = true,
  questions = DOSEN_QUESTIONS,
  attemptCount = 12,
}: QuizDetailOptions = {}) {
  const totalPoints = questions.reduce((sum, question) => sum + question.points, 0);
  return {
    id,
    meeting_id: MEETING_ID,
    meeting_number: 5,
    class_id: 'cls-1',
    class_name: 'Kelas 3A',
    course_code: 'IF301',
    course_name: 'Rekayasa Perangkat Lunak',
    title,
    instructions: 'Kerjakan seluruh soal berdasarkan studi kasus sistem perpustakaan.',
    duration_minutes: 90,
    open_at: iso(openOffsetMs),
    close_at: iso(closeOffsetMs),
    is_published: isPublished,
    total_points: Math.round(totalPoints * 100) / 100,
    question_count: questions.length,
    ...(role !== 'mahasiswa' ? { attempt_count: attemptCount } : {}),
    questions: role === 'mahasiswa' ? sanitizeQuestions(questions) : questions,
  };
}

/**
 * Baris mentah hasil mutasi kuis (`POST /meetings/:meetingId/quizzes`,
 * `PUT /quizzes/:id`, `PATCH /quizzes/:id/publish`) — bentuk baris Prisma
 * tanpa soal/total poin, sesuai quiz.controller.js.
 */
export function quizMutationPayload({
  id = QUIZ_ID,
  title = 'Kuis Baru — Uji Coba',
  isPublished = false,
  openOffsetMs = DAY,
  closeOffsetMs = 2 * DAY,
} = {}) {
  return {
    id,
    meeting_id: MEETING_ID,
    title,
    instructions: null,
    duration_minutes: 60,
    open_at: iso(openOffsetMs),
    close_at: iso(closeOffsetMs),
    is_published: isPublished,
    created_at: iso(0),
    updated_at: iso(0),
  };
}

/** Butir soal hasil `POST|PUT /quizzes/:id/questions` (versi dosen). */
export function questionPayload({
  id = 'q-baru',
  questionText = 'Soal baru',
  type = 'MULTIPLE_CHOICE' as const,
  points = 10,
  orderIndex = 3,
} = {}) {
  return {
    id,
    question_text: questionText,
    type,
    points,
    answer_key: null,
    order_index: orderIndex,
    options:
      type === 'MULTIPLE_CHOICE'
        ? [
            { id: `${id}-opt-1`, option_text: 'Opsi A', is_correct: true, order_index: 1 },
            { id: `${id}-opt-2`, option_text: 'Opsi B', is_correct: false, order_index: 2 },
          ]
        : [],
  };
}

/** Baris daftar kuis versi mahasiswa (hanya terbit, tanpa attempt_count). */
export function mahasiswaQuizRows() {
  return [
    {
      id: 'quiz-1',
      meeting_id: MEETING_ID,
      meeting_number: 5,
      title: 'Kuis 1 — Domain Modeling',
      duration_minutes: 90,
      open_at: iso(OPEN_OFFSET_MS),
      close_at: iso(CLOSE_OFFSET_MS),
      is_published: true,
      question_count: 2,
    },
    {
      id: 'quiz-2',
      meeting_id: MEETING_ID,
      meeting_number: 6,
      title: 'Kuis 2 — Diagram Kelas',
      duration_minutes: 60,
      open_at: iso(3 * DAY),
      close_at: iso(5 * DAY),
      is_published: true,
      question_count: 5,
    },
    {
      id: 'quiz-3',
      meeting_id: MEETING_ID,
      meeting_number: 4,
      title: 'Kuis 3 — Requirement Elicitation',
      duration_minutes: 45,
      open_at: iso(-10 * DAY),
      close_at: iso(-7 * DAY),
      is_published: true,
      question_count: 4,
    },
  ];
}

/** Baris daftar kuis versi dosen/admin (attempt_count + draft). */
export function dosenQuizRows() {
  return [
    ...mahasiswaQuizRows().map((row, index) => ({ ...row, attempt_count: index * 6 })),
    {
      id: 'quiz-4',
      meeting_id: MEETING_ID,
      meeting_number: 7,
      title: 'Kuis 4 — Draft Arsitektur',
      duration_minutes: 30,
      open_at: iso(1 * DAY),
      close_at: iso(2 * DAY),
      is_published: false,
      question_count: 0,
      attempt_count: 0,
    },
  ];
}

/** Respons `POST /quizzes/:id/attempts` (percobaan baru). */
export function startAttemptPayload({ quizId = QUIZ_ID, id = 'att-1' } = {}) {
  return {
    attempt: {
      id,
      quiz_id: quizId,
      status: 'IN_PROGRESS' as const,
      started_at: iso(0),
      deadline_at: iso(90 * MINUTE),
      submitted_at: null,
      score: null,
      remaining_seconds: 90 * 60,
      server_time: iso(0),
    },
    created: true,
  };
}

// ---------------------------------------------------------------------------
// Fase 5 — pengerjaan kuis
// ---------------------------------------------------------------------------

export const ATTEMPT_ID = 'att-1';

/** Soal versi mahasiswa setelah submit: opsi memuat `is_correct`. */
function revealedQuestions() {
  return DOSEN_QUESTIONS.map(({ answer_key: _answerKey, ...question }) => ({
    ...question,
    options: question.options.map((option) => ({ ...option })),
  }));
}

interface AttemptAnswerInput {
  question_id: string;
  selected_option_id?: string | null;
  answer_text?: string | null;
  points_awarded?: number | null;
  feedback?: string | null;
}

interface AttemptFixtureOptions {
  attemptId?: string;
  quizId?: string;
  status?: 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED';
  remainingSeconds?: number;
  score?: number | null;
  submittedAt?: string | null;
  deadlineOffsetMs?: number;
  answers?: AttemptAnswerInput[];
}

/**
 * Detail percobaan (`GET /quiz-attempts/:attemptId` & respons simpan/submit)
 * sesuai `quizAttempt.service.js`:
 * - `IN_PROGRESS`: soal tersanitasi, jawaban tanpa nilai.
 * - `SUBMITTED`/`GRADED`: kunci opsi PG dibuka, poin & feedback tersedia.
 */
export function attemptDetailPayload({
  attemptId = ATTEMPT_ID,
  quizId = QUIZ_ID,
  status = 'IN_PROGRESS',
  remainingSeconds = 90 * 60,
  score = null,
  submittedAt = null,
  deadlineOffsetMs = 90 * MINUTE,
  answers = [],
}: AttemptFixtureOptions = {}) {
  const submitted = status !== 'IN_PROGRESS';
  const answersByQuestion = new Map(answers.map((answer) => [answer.question_id, answer]));

  return {
    attempt: {
      id: attemptId,
      quiz_id: quizId,
      status,
      started_at: iso(-5 * MINUTE),
      deadline_at: iso(deadlineOffsetMs),
      submitted_at: submitted ? (submittedAt ?? iso(0)) : null,
      score,
      remaining_seconds: submitted ? 0 : remainingSeconds,
      server_time: iso(0),
    },
    questions: submitted ? revealedQuestions() : sanitizeQuestions(DOSEN_QUESTIONS),
    answers: DOSEN_QUESTIONS.map((question) => {
      const answer = answersByQuestion.get(question.id);
      const base = {
        question_id: question.id,
        selected_option_id: answer?.selected_option_id ?? null,
        answer_text: answer?.answer_text ?? null,
      };

      if (!submitted) return base;

      if (question.type === 'MULTIPLE_CHOICE') {
        const selected = question.options.find(
          (option) => option.id === base.selected_option_id
        );
        return {
          ...base,
          is_correct: Boolean(selected?.is_correct),
          points_awarded:
            answer?.points_awarded ?? (selected?.is_correct ? question.points : 0),
        };
      }

      return {
        ...base,
        points_awarded: answer?.points_awarded ?? null,
        feedback: answer?.feedback ?? null,
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// Fase 6 — roster & penilaian esai
// ---------------------------------------------------------------------------

/** Baris roster hasil kuis (`GET /quizzes/:id/attempts`) — R-10. */
export function quizRosterPayload({ quizId = QUIZ_ID, title = 'Kuis 1 — Domain Modeling' } = {}) {
  return {
    quiz: {
      id: quizId,
      title,
      total_points: 20,
      question_count: DOSEN_QUESTIONS.length,
      is_published: true,
    },
    total_enrolled: 4,
    total_started: 3,
    total_students: 3,
    roster: [
      {
        attempt_id: 'att-1',
        student_id: 'mhs-1',
        nim: '22670014',
        full_name: 'Dimas Arya Pratama',
        status: 'GRADED' as const,
        score: 85,
        started_at: iso(-3 * HOUR),
        submitted_at: iso(-2 * HOUR),
        graded_at: iso(-1 * HOUR),
      },
      {
        attempt_id: 'att-2',
        student_id: 'mhs-2',
        nim: '22670015',
        full_name: 'Ahmad Fauzi',
        status: 'SUBMITTED' as const,
        score: 50,
        started_at: iso(-2 * HOUR),
        submitted_at: iso(-1 * HOUR),
        graded_at: null,
      },
      {
        attempt_id: 'att-3',
        student_id: 'mhs-3',
        nim: '22670016',
        full_name: 'Putri Ayu Lestari',
        status: 'IN_PROGRESS' as const,
        score: null,
        started_at: iso(-30 * MINUTE),
        submitted_at: null,
        graded_at: null,
      },
      {
        attempt_id: null,
        student_id: 'mhs-4',
        nim: '22670017',
        full_name: 'Rizky Pratama',
        status: 'NOT_STARTED' as const,
        score: null,
        started_at: null,
        submitted_at: null,
        graded_at: null,
      },
    ],
  };
}

interface GraderAttemptOptions {
  attemptId?: string;
  quizId?: string;
  status?: 'SUBMITTED' | 'GRADED';
  score?: number | null;
  nim?: string;
  fullName?: string;
  /** Poin & feedback esai yang sudah tersimpan (q-2). */
  essayPoints?: number | null;
  essayFeedback?: string | null;
}

/**
 * Detail percobaan versi dosen (`GET /quiz-attempts/:attemptId`),
 * `serializeAttemptForGrader` quizAttempt.service.js: soal memuat kunci
 * jawaban, jawaban memuat `id` untuk payload penilaian.
 */
export function graderAttemptPayload({
  attemptId = 'att-2',
  quizId = QUIZ_ID,
  status = 'SUBMITTED',
  score = 50,
  nim = '22670015',
  fullName = 'Ahmad Fauzi',
  essayPoints = null,
  essayFeedback = null,
}: GraderAttemptOptions = {}) {
  return {
    attempt: {
      id: attemptId,
      quiz_id: quizId,
      student: { id: 'mhs-2', nim, full_name: fullName },
      status,
      started_at: iso(-2 * HOUR),
      deadline_at: iso(-30 * MINUTE),
      submitted_at: iso(-1 * HOUR),
      score,
    },
    questions: DOSEN_QUESTIONS,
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
        answer_text: 'Validasi memastikan produk yang dibangun benar-benar dibutuhkan.',
        points_awarded: essayPoints,
        feedback: essayFeedback,
      },
    ],
  };
}
