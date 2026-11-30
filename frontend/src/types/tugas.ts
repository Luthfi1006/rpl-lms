/**
 * types/tugas.ts
 *
 * Kontrak data modul Tugas & Submission MVP 3 (OpenAPI v1.4.1, Bab 4
 * IMPLEMENTATION_PLAN_MVP3_FRONTEND). Bentuk disamakan dengan respons
 * `GET /classes/:classId/assignments` & `GET /assignments/:id`
 * (backend assignment.service.js — `serializeAssignment`).
 */

export type SubmissionStatus = 'SUBMITTED' | 'LATE' | 'GRADED';

/** Metadata berkas soal (`soal` pada respons assignment). */
export interface AssignmentSoal {
  id: string;
  original_name: string;
  size_bytes: number;
  mime_type: string;
}

/** Bidang dasar tugas (assignment.service.js — serializeAssignment). */
export interface Assignment {
  id: string;
  meeting_id: string;
  meeting_number: number;
  title: string;
  instructions: string | null;
  /** Bobot penilaian 0–100. */
  weight_percentage: number;
  /** Deadline ISO 8601 berbasis waktu server. */
  due_date: string;
  allow_late: boolean;
  is_published: boolean;
  soal: AssignmentSoal | null;
}

/**
 * Submission lengkap (schema `Submission` OpenAPI v1.4.1): respons
 * `POST /assignments/:id/submissions`, `GET /assignments/:id/submission`
 * und `PUT /submissions/:id/grade`.
 */
export interface Submission {
  id: string;
  assignment_id: string;
  student_id: string;
  status: SubmissionStatus;
  /** Stempel waktu server saat berkas jawaban diterima. */
  submitted_at: string;
  is_late: boolean;
  score: number | null;
  feedback: string | null;
  graded_at: string | null;
}

/**
 * `my_submission` ringkas pada DAFTAR tugas: backend hanya mengirim
 * `id`, `status`, dan `score` (assignment.service.js listAssignments).
 */
export interface MySubmissionSummary {
  id: string;
  status: SubmissionStatus;
  score: number | null;
}

/** `my_submission` lengkap pada DETAIL tugas. */
export interface MySubmissionDetail extends MySubmissionSummary {
  submitted_at: string;
  is_late: boolean;
  feedback: string | null;
}

/**
 * Baris daftar tugas: mahasiswa menerima `my_submission`,
 * dosen pengampu/Admin menerima `_count.submissions`.
 */
export interface AssignmentListEntry extends Assignment {
  my_submission?: MySubmissionSummary | null;
  _count?: { submissions: number };
}

/** Ringkasan roster pada detail tugas (dosen pengampu/Admin). */
export interface RosterSummary {
  total_students: number;
  submitted: number;
  late: number;
  graded: number;
  not_submitted: number;
}

/** Detail tugas: mahasiswa menerima `my_submission`, dosen/admin `roster_summary`. */
export interface AssignmentDetail extends Assignment {
  my_submission?: MySubmissionDetail | null;
  roster_summary?: RosterSummary;
}

/**
 * Hasil `GET /classes/:classId/assignments`. `serverTime` berasal dari
 * header `Date` respons API (dinormalisasi services/endpoints/assignments.ts)
 * sebagai acuan status keterlambatan — bukan jam perangkat (G3-02).
 */
export interface AssignmentListResult {
  items: AssignmentListEntry[];
  /** ISO waktu server; null bila header tidak tersedia (fallback jam perangkat). */
  serverTime: string | null;
}

/** Hasil `GET /assignments/:id` + waktu server (header `Date` respons). */
export interface AssignmentDetailResult {
  assignment: AssignmentDetail;
  serverTime: string | null;
}

/**
 * Status baris roster penilaian (schema `SubmissionRosterEntry` OpenAPI
 * v1.4.1): backend menurunkan `NOT_SUBMITTED` untuk mahasiswa yang belum
 * mengumpulkan, `SUBMITTED`/`LATE` dari `is_late`, dan `GRADED` saat skor
 * tersimpan.
 */
export type RosterEntryStatus = 'NOT_SUBMITTED' | 'SUBMITTED' | 'LATE' | 'GRADED';

/**
 * Baris roster penilaian (`GET /assignments/:id/submissions`, dosen
 * pengampu/Admin): identitas mahasiswa + submission (null bila belum
 * mengumpulkan) + `download_url` (null bila tidak ada berkas).
 */
export interface SubmissionRosterEntry {
  student_id: string;
  nim: string;
  full_name: string | null;
  submission_id: string | null;
  submitted_at: string | null;
  is_late: boolean;
  score: number | null;
  feedback: string | null;
  status: RosterEntryStatus;
  download_url: string | null;
}

/** Respons roster penilaian: ringkasan + seluruh baris mahasiswa terdaftar. */
export interface SubmissionRoster {
  total_students: number;
  submitted: number;
  late: number;
  graded: number;
  not_submitted: number;
  roster: SubmissionRosterEntry[];
}

/** Payload `PUT /submissions/:id/grade` (skor 0–100, maks 2 desimal). */
export interface GradeSubmissionPayload {
  score: number;
  /** `null` eksplisit mengosongkan feedback; dihilangkan = dipertahankan. */
  feedback?: string | null;
}

export interface AssignmentPayload {
  title?: string;
  instructions?: string | null;
  weight_percentage?: number;
  due_date?: string;
  allow_late?: boolean;
  is_published?: boolean;
  file?: File;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}
