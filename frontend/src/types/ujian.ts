/**
 * types/ujian.ts
 *
 * Kontrak data modul Ujian UTS/UAS MVP 5 (OpenAPI v1.5.0, schema
 * `ExamSummary`, `ExamDetail`, `ExamEligibilitySummary`, `ExamAttempt`,
 * `ExamResultRosterResponse`; Bab 4 IMPLEMENTATION_PLAN_MVP5_FRONTEND).
 *
 * Ujian memakai tabel `quizzes`/`quiz_attempts` yang sama dengan kuis MVP 4,
 * sehingga tipe soal (`QuizQuestion`), jawaban (`QuizAttemptAnswer`), dan
 * payload penilaian (`QuizGradePayload`) dipakai ulang — bukan diduplikasi.
 *
 * Catatan sumber kebenaran (Bab 3.2): `eligible`, `attendance_percentage`,
 * `threshold_percentage`, dan `reason` SELALU berasal dari backend. Frontend
 * tidak menghitung eligibility sendiri.
 */
import type { QuizAttemptAnswer, QuizQuestion } from './quiz';

/** Jenis evaluasi ujian; UTS pada pertemuan 8, UAS pada pertemuan 16. */
export type ExamAssessmentType = 'UTS' | 'UAS';

/** Status percobaan ujian (schema `ExamAttempt` OpenAPI v1.5.0). */
export type ExamAttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED';

/** Status baris roster: mahasiswa ter-enroll yang belum memulai percobaan. */
export type ExamRosterStatus = 'NOT_STARTED' | ExamAttemptStatus;

/**
 * Status kelayakan mengikuti ujian (FR-050/BR-012). Dihitung backend dengan
 * batas inklusif: `eligible = totalSessions > 0 && percentage >= threshold`.
 */
export interface ExamEligibility {
  exam_id: string;
  assessment_type: ExamAssessmentType;
  student_id: string;
  /** Jumlah sesi presensi berstatus HADIR. */
  attended: number;
  /** Jumlah sesi presensi yang pernah dibuka sebelum pertemuan ujian. */
  total_sessions: number;
  /** Persentase kehadiran (0–100, 2 desimal). */
  attendance_percentage: number;
  /** Ambang efektif dari `GET /admin/config` (0–100). */
  threshold_percentage: number;
  eligible: boolean;
  /** Alasan dari backend; null bila eligible. */
  reason: string | null;
  /** Jumlah pertemuan yang masih perlu dihadiri agar memenuhi ambang. */
  sessions_needed: number;
  /** Kekurangan persentase; 0 bila eligible. */
  shortfall_percentage: number;
}

/**
 * Baris daftar ujian (`GET /classes/:classId/exams`). Mahasiswa hanya
 * menerima ujian terbit dan tidak menerima `attempt_count`. `eligibility`
 * dapat `null` bila backend gagal menghitung konteks kehadiran mahasiswa —
 * UI wajib fail-closed (Bab 3.2).
 */
export interface ExamSummary {
  id: string;
  meeting_id: string;
  meeting_number: number;
  assessment_type: ExamAssessmentType;
  title: string;
  instructions: string | null;
  duration_minutes: number;
  open_at: string;
  close_at: string;
  is_published: boolean;
  question_count: number;
  /** Hanya dosen pengampu/Admin (`undefined` untuk mahasiswa). */
  attempt_count?: number;
  /** Ringkasan eligibility; hanya diisi backend untuk mahasiswa. */
  eligibility?: ExamEligibility | null;
}

/** Detail ujian (`GET /exams/:id`); soal mahasiswa sudah tersanitasi. */
export interface ExamDetail {
  id: string;
  meeting_id: string;
  meeting_number: number;
  class_id: string;
  class_name: string;
  course_code: string;
  course_name: string;
  assessment_type: ExamAssessmentType;
  title: string;
  instructions: string | null;
  duration_minutes: number;
  open_at: string;
  close_at: string;
  is_published: boolean;
  total_points: number;
  question_count: number;
  attempt_count?: number;
  questions: QuizQuestion[];
}

/** Percobaan ujian (schema `ExamAttempt` OpenAPI v1.5.0). */
export interface ExamAttempt {
  id: string;
  /** Alias `quiz_id` (ujian disimpan pada tabel kuis). */
  exam_id: string;
  quiz_id: string;
  assessment_type: ExamAssessmentType;
  status: ExamAttemptStatus;
  started_at: string;
  /** Batas akhir pengerjaan = `started_at` + durasi (dibatasi `close_at`). */
  deadline_at: string;
  submitted_at: string | null;
  graded_at: string | null;
  /** Skor persentase 0–100; null bila belum dinilai penuh. */
  score: number | null;
  remaining_seconds: number;
  /** Stempel waktu server saat respons dibuat — acuan countdown. */
  server_time: string;
  /** Hanya pada respons dosen pengampu/Admin. */
  student?: { id: string; nim: string; full_name: string } | null;
}

/**
 * Jawaban pada detail percobaan ujian. `id` hanya ada pada respons dosen
 * pengampu/Admin (dibutuhkan payload penilaian esai).
 */
export interface ExamAttemptAnswer extends QuizAttemptAnswer {
  id?: string | null;
}

/**
 * Respons `GET|PUT|POST /exam-attempts/...`: percobaan + soal + jawaban.
 * Mahasiswa menerima soal tanpa kunci jawaban (termasuk setelah submit).
 */
export interface ExamAttemptDetail {
  attempt: ExamAttempt;
  questions: QuizQuestion[];
  answers: ExamAttemptAnswer[];
}

/**
 * Detail percobaan versi dosen/Admin — soal memuat `answer_key`/`is_correct`
 * dan setiap jawaban memuat `id` agar dapat dinilai.
 */
export interface ExamGraderAttemptDetail {
  attempt: ExamAttempt;
  questions: QuizQuestion[];
  answers: ExamAttemptAnswer[];
}

/** Hasil `GET /classes/:classId/exams` + waktu server (header `Date`). */
export interface ExamListResult {
  items: ExamSummary[];
  serverTime: string | null;
}

/** Hasil `GET /exams/:id` + waktu server (header `Date`). */
export interface ExamDetailResult {
  exam: ExamDetail;
  serverTime: string | null;
}

/** Satu baris roster pelaksanaan ujian (`GET /exams/:id/attempts`). */
export interface ExamRosterEntry {
  /** Null bila mahasiswa belum memulai percobaan. */
  attempt_id: string | null;
  student_id: string;
  nim: string;
  full_name: string;
  status: ExamRosterStatus;
  score: number | null;
  started_at: string | null;
  deadline_at: string | null;
  submitted_at: string | null;
  graded_at: string | null;
  /** Sisa waktu detik menurut server; 0 bila tidak berjalan. */
  remaining_seconds: number;
  /** Kelayakan dari backend (bukan hitungan klien). */
  eligible: boolean;
  attendance_percentage: number;
}

/** Respons roster & monitoring ujian dosen/Admin. */
export interface ExamRoster {
  exam: {
    id: string;
    title: string;
    assessment_type: ExamAssessmentType;
    total_points: number;
    question_count: number;
    is_published: boolean;
  };
  threshold_percentage: number;
  total_students: number;
  total_started: number;
  total_enrolled: number;
  server_time: string;
  roster: ExamRosterEntry[];
}

/** Re-export payload penilaian esai (bentuk identik dengan kuis). */
export type { QuizGradePayload as ExamGradePayload } from './quiz';
export type { QuizGradeResult as ExamGradeResult } from './quiz';
