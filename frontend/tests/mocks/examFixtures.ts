/**
 * tests/mocks/examFixtures.ts
 *
 * Fixture payload endpoint Ujian UTS/UAS MVP 5 (OpenAPI v1.5.0) untuk test
 * integrasi Fase 3. Bentuk mencerminkan backend
 * (`exam.service.js`, `examAttempt.service.js`, `examEligibility.service.js`):
 * - Daftar mahasiswa hanya memuat ujian terbit + ringkasan `eligibility`.
 * - Daftar dosen/Admin memuat draft + `attempt_count` tanpa eligibility.
 * - Soal versi mahasiswa disanitasi (tanpa `answer_key`/`is_correct`,
 *   termasuk setelah submit).
 * - Roster monitoring menyertakan seluruh mahasiswa ter-enroll dengan
 *   status, sisa waktu, dan eligibility dari backend.
 *
 * HANYA untuk test (MSW); kode produksi tidak memakai mock/fixture.
 */

export const EXAM_ID = 'exam-uts-1';
export const EXAM_UAS_ID = 'exam-uas-1';
export const EXAM_CLASS_ID = 'cls-1';
export const EXAM_MEETING_ID = 'mtg-8';
export const EXAM_ATTEMPT_ID = 'exam-att-1';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** ISO waktu relatif terhadap waktu test (offset ms dari sekarang). */
function iso(offsetMs: number): string {
  return new Date(Date.now() + offsetMs).toISOString();
}

export const EXAM_OPEN_OFFSET_MS = -1 * HOUR;
export const EXAM_CLOSE_OFFSET_MS = 2 * HOUR;

/** Soal versi dosen/Admin — memuat kunci jawaban (tidak untuk mahasiswa). */
const DOSEN_EXAM_QUESTIONS = [
  {
    id: 'eq-1',
    question_text: 'Dokumen yang mendefinisikan kebutuhan perangkat lunak adalah ...',
    type: 'MULTIPLE_CHOICE' as const,
    points: 40,
    answer_key: 'SRS',
    order_index: 1,
    options: [
      { id: 'eq-opt-1', option_text: 'SRS', is_correct: true, order_index: 1 },
      { id: 'eq-opt-2', option_text: 'ERD', is_correct: false, order_index: 2 },
      { id: 'eq-opt-3', option_text: 'DFD', is_correct: false, order_index: 3 },
    ],
  },
  {
    id: 'eq-2',
    question_text: 'Jelaskan tujuan utama gatekeeping kehadiran pada ujian UTS/UAS!',
    type: 'ESSAY' as const,
    points: 60,
    answer_key: 'Memastikan mahasiswa memenuhi ambang kehadiran sebelum mengikuti ujian.',
    order_index: 2,
    options: [],
  },
];

/** Sanitasi soal untuk mahasiswa: tanpa `answer_key` dan `is_correct`. */
function sanitizeExamQuestions(questions: typeof DOSEN_EXAM_QUESTIONS) {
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

interface EligibilityOptions {
  examId?: string;
  assessmentType?: 'UTS' | 'UAS';
  studentId?: string;
  attended?: number;
  totalSessions?: number;
  attendancePercentage?: number;
  thresholdPercentage?: number;
  eligible?: boolean;
  reason?: string | null;
  sessionsNeeded?: number;
  shortfallPercentage?: number;
}

/**
 * Ringkasan kelayakan (`ExamEligibilitySummary`). Nilai bawaan: kehadiran
 * 69% dengan ambang 70% → TIDAK eligible (skenario wajib Bab 7).
 */
export function eligibilityPayload({
  examId = EXAM_ID,
  assessmentType = 'UTS',
  studentId = 'mhs-1',
  attended = 9,
  totalSessions = 13,
  attendancePercentage = 69.23,
  thresholdPercentage = 70,
  eligible = attendancePercentage >= thresholdPercentage,
  reason = eligible
    ? null
    : 'Persentase kehadiran belum memenuhi ambang minimum untuk mengikuti ujian.',
  sessionsNeeded = eligible
    ? 0
    : Math.max(0, Math.ceil((thresholdPercentage / 100) * totalSessions - attended)),
  shortfallPercentage = eligible
    ? 0
    : Math.round((thresholdPercentage - attendancePercentage) * 100) / 100,
}: EligibilityOptions = {}) {
  return {
    exam_id: examId,
    assessment_type: assessmentType,
    student_id: studentId,
    attended,
    total_sessions: totalSessions,
    attendance_percentage: attendancePercentage,
    threshold_percentage: thresholdPercentage,
    eligible,
    reason,
    sessions_needed: sessionsNeeded,
    shortfall_percentage: shortfallPercentage,
  };
}

interface ExamListOptions {
  role?: 'mahasiswa' | 'dosen' | 'admin';
  openOffsetMs?: number;
  closeOffsetMs?: number;
  isPublished?: boolean;
  /** Override ringkasan eligibility mahasiswa; `null` → fail-closed. */
  eligibility?: ReturnType<typeof eligibilityPayload> | null;
}

/** Satu baris daftar ujian (`GET /classes/:classId/exams`). */
export function examSummaryRow({
  role = 'mahasiswa',
  openOffsetMs = EXAM_OPEN_OFFSET_MS,
  closeOffsetMs = EXAM_CLOSE_OFFSET_MS,
  isPublished = true,
  eligibility,
}: ExamListOptions = {}) {
  const isStudent = role === 'mahasiswa';
  return {
    id: EXAM_ID,
    meeting_id: EXAM_MEETING_ID,
    meeting_number: 8,
    assessment_type: 'UTS' as const,
    title: 'UTS — Rekayasa Perangkat Lunak',
    instructions: 'Kerjakan seluruh soal secara mandiri.',
    duration_minutes: 90,
    open_at: iso(openOffsetMs),
    close_at: iso(closeOffsetMs),
    is_published: isPublished,
    question_count: DOSEN_EXAM_QUESTIONS.length,
    ...(isStudent
      ? { eligibility: eligibility === undefined ? eligibilityPayload() : eligibility }
      : { attempt_count: 3 }),
  };
}

/** Dua kartu UTS (P-8) & UAS (P-16) untuk mahasiswa/dosen. */
export function examListPayload(options: ExamListOptions = {}) {
  const role = options.role ?? 'mahasiswa';
  const uts = examSummaryRow(options);
  const uas = {
    ...examSummaryRow({ ...options, role, openOffsetMs: 7 * DAY, closeOffsetMs: 9 * DAY }),
    id: EXAM_UAS_ID,
    meeting_id: 'mtg-16',
    meeting_number: 16,
    assessment_type: 'UAS' as const,
    title: 'UAS — Rekayasa Perangkat Lunak',
  };
  return [uts, uas];
}

interface ExamDetailOptions extends ExamListOptions {
  id?: string;
  meetingNumber?: number;
  assessmentType?: 'UTS' | 'UAS';
  title?: string;
  attemptCount?: number;
}

/** Detail ujian (`GET /exams/:id`) sesuai peran. */
export function examDetailPayload({
  id = EXAM_ID,
  role = 'mahasiswa',
  meetingNumber = 8,
  assessmentType = 'UTS',
  title = 'UTS — Rekayasa Perangkat Lunak',
  openOffsetMs = EXAM_OPEN_OFFSET_MS,
  closeOffsetMs = EXAM_CLOSE_OFFSET_MS,
  isPublished = true,
  attemptCount = 3,
}: ExamDetailOptions = {}) {
  const totalPoints = DOSEN_EXAM_QUESTIONS.reduce((sum, question) => sum + question.points, 0);
  return {
    id,
    meeting_id: meetingNumber === 16 ? 'mtg-16' : EXAM_MEETING_ID,
    meeting_number: meetingNumber,
    class_id: EXAM_CLASS_ID,
    class_name: 'Kelas 3A',
    course_code: 'IF301',
    course_name: 'Rekayasa Perangkat Lunak',
    assessment_type: assessmentType,
    title,
    instructions: 'Kerjakan seluruh soal berdasarkan studi kasus sistem perpustakaan.',
    duration_minutes: 90,
    open_at: iso(openOffsetMs),
    close_at: iso(closeOffsetMs),
    is_published: isPublished,
    total_points: totalPoints,
    question_count: DOSEN_EXAM_QUESTIONS.length,
    ...(role !== 'mahasiswa' ? { attempt_count: attemptCount } : {}),
    questions:
      role === 'mahasiswa' ? sanitizeExamQuestions(DOSEN_EXAM_QUESTIONS) : DOSEN_EXAM_QUESTIONS,
  };
}

interface ExamAttemptOptions {
  attemptId?: string;
  examId?: string;
  status?: 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED';
  remainingSeconds?: number;
  score?: number | null;
  submittedAt?: string | null;
  deadlineOffsetMs?: number;
  answers?: {
    id?: string | null;
    question_id: string;
    selected_option_id?: string | null;
    answer_text?: string | null;
    points_awarded?: number | null;
    feedback?: string | null;
  }[];
}

/**
 * Detail percobaan ujian (`GET|PUT|POST /exam-attempts/...`). Soal mahasiswa
 * SELALU disanitasi — backend tidak membuka kunci walau sudah submit; hanya
 * `points_awarded`/`feedback` yang tersedia.
 */
export function examAttemptPayload({
  attemptId = EXAM_ATTEMPT_ID,
  examId = EXAM_ID,
  status = 'IN_PROGRESS',
  remainingSeconds = 90 * 60,
  score = null,
  submittedAt = null,
  deadlineOffsetMs = 90 * MINUTE,
  answers = [],
}: ExamAttemptOptions = {}) {
  const submitted = status !== 'IN_PROGRESS';
  const answersByQuestion = new Map(answers.map((answer) => [answer.question_id, answer]));

  return {
    attempt: {
      id: attemptId,
      exam_id: examId,
      quiz_id: examId,
      assessment_type: 'UTS' as const,
      status,
      started_at: iso(-5 * MINUTE),
      deadline_at: iso(deadlineOffsetMs),
      submitted_at: submitted ? (submittedAt ?? iso(0)) : null,
      graded_at: status === 'GRADED' ? iso(0) : null,
      score,
      remaining_seconds: submitted ? 0 : remainingSeconds,
      server_time: iso(0),
    },
    questions: sanitizeExamQuestions(DOSEN_EXAM_QUESTIONS),
    answers: DOSEN_EXAM_QUESTIONS.map((question) => {
      const answer = answersByQuestion.get(question.id);
      const base = {
        question_id: question.id,
        selected_option_id: answer?.selected_option_id ?? null,
        answer_text: answer?.answer_text ?? null,
      };
      if (!submitted) return base;
      return {
        ...base,
        points_awarded:
          answer?.points_awarded ??
          (question.type === 'MULTIPLE_CHOICE' ? (answer?.selected_option_id === 'eq-opt-1' ? question.points : 0) : null),
        feedback: answer?.feedback ?? null,
      };
    }),
  };
}

interface RosterOptions {
  examId?: string;
  thresholdPercentage?: number;
  /** Baris kustom (mis. memaksa status tertentu). */
  roster?: ReturnType<typeof examRosterEntry>[];
}

/** Satu baris roster monitoring (`serializeAttemptRow`). */
export function examRosterEntry(
  overrides: Partial<{
    attempt_id: string | null;
    student_id: string;
    nim: string;
    full_name: string;
    status: 'NOT_STARTED' | 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED';
    score: number | null;
    started_at: string | null;
    deadline_at: string | null;
    submitted_at: string | null;
    graded_at: string | null;
    remaining_seconds: number;
    eligible: boolean;
    attendance_percentage: number;
  }> = {}
) {
  return {
    attempt_id: 'exam-att-2',
    student_id: 'mhs-2',
    nim: '22670015',
    full_name: 'Ahmad Fauzi',
    status: 'SUBMITTED' as const,
    score: 40,
    started_at: iso(-2 * HOUR),
    deadline_at: iso(-30 * MINUTE),
    submitted_at: iso(-1 * HOUR),
    graded_at: null,
    remaining_seconds: 0,
    eligible: true,
    attendance_percentage: 85,
    ...overrides,
  };
}

/** Respons roster (`GET /exams/:id/attempts`). */
export function examRosterPayload({
  examId = EXAM_ID,
  thresholdPercentage = 70,
  roster = [
    examRosterEntry({
      attempt_id: 'exam-att-1',
      student_id: 'mhs-1',
      nim: '22670014',
      full_name: 'Dimas Arya Pratama',
      status: 'GRADED',
      score: 88,
      graded_at: iso(-1 * HOUR),
      eligible: true,
      attendance_percentage: 92.31,
    }),
    examRosterEntry(),
    examRosterEntry({
      attempt_id: 'exam-att-3',
      student_id: 'mhs-3',
      nim: '22670016',
      full_name: 'Putri Ayu Lestari',
      status: 'IN_PROGRESS',
      score: null,
      submitted_at: null,
      remaining_seconds: 1_245,
      eligible: true,
      attendance_percentage: 76.92,
    }),
    examRosterEntry({
      attempt_id: null,
      student_id: 'mhs-4',
      nim: '22670017',
      full_name: 'Rizky Pratama',
      status: 'NOT_STARTED',
      score: null,
      started_at: null,
      deadline_at: null,
      submitted_at: null,
      remaining_seconds: 0,
      eligible: false,
      attendance_percentage: 69.23,
    }),
  ],
}: RosterOptions = {}) {
  return {
    exam: {
      id: examId,
      title: 'UTS — Rekayasa Perangkat Lunak',
      assessment_type: 'UTS' as const,
      total_points: 100,
      question_count: DOSEN_EXAM_QUESTIONS.length,
      is_published: true,
    },
    threshold_percentage: thresholdPercentage,
    total_enrolled: roster.length,
    total_started: roster.filter((entry) => entry.status !== 'NOT_STARTED').length,
    total_students: roster.length,
    server_time: iso(0),
    roster,
  };
}

interface GraderAttemptOptions {
  attemptId?: string;
  examId?: string;
  status?: 'SUBMITTED' | 'GRADED';
  score?: number | null;
  nim?: string;
  fullName?: string;
  essayPoints?: number | null;
  essayFeedback?: string | null;
}

/** Detail percobaan versi dosen (`GET /exam-attempts/:attemptId`). */
export function examGraderAttemptPayload({
  attemptId = 'exam-att-2',
  examId = EXAM_ID,
  status = 'SUBMITTED',
  score = 40,
  nim = '22670015',
  fullName = 'Ahmad Fauzi',
  essayPoints = null,
  essayFeedback = null,
}: GraderAttemptOptions = {}) {
  return {
    attempt: {
      id: attemptId,
      exam_id: examId,
      quiz_id: examId,
      assessment_type: 'UTS' as const,
      student: { id: 'mhs-2', nim, full_name: fullName },
      status,
      started_at: iso(-2 * HOUR),
      deadline_at: iso(-30 * MINUTE),
      submitted_at: iso(-1 * HOUR),
      graded_at: status === 'GRADED' ? iso(-30 * MINUTE) : null,
      score,
      remaining_seconds: 0,
      server_time: iso(0),
    },
    questions: DOSEN_EXAM_QUESTIONS,
    answers: [
      {
        id: 'exam-ans-1',
        question_id: 'eq-1',
        selected_option_id: 'eq-opt-1',
        answer_text: null,
        points_awarded: 40,
        feedback: null,
      },
      {
        id: 'exam-ans-2',
        question_id: 'eq-2',
        selected_option_id: null,
        answer_text: 'Gatekeeping memastikan hanya mahasiswa yang memenuhi ambang hadir.',
        points_awarded: essayPoints,
        feedback: essayFeedback,
      },
    ],
  };
}
