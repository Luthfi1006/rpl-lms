/**
 * types/nilai.ts
 *
 * Tipe statis Rekap Nilai & Kehadiran MVP 5 Fase 4 (OpenAPI v1.5.0,
 * `GradeRecap*`; implementasi backend `gradeRecap.service.js`).
 *
 * Aturan penting (Bab 3.3 IMPLEMENTATION_PLAN_MVP5_FRONTEND):
 * - Komponen nilai `null` berarti data belum tersedia (BUKAN nol) — UI
 *   menampilkan `—`, dan frontend TIDAK menghitung nilai akhir sendiri.
 * - `final_score` hanya terisi bila seluruh komponen non-null (`is_complete`).
 * - `eligibility.uts/uas` `null` berarti ujian belum dibuat (atau belum terbit
 *   bagi mahasiswa) — berbeda dari `eligible: false`.
 */

/** Komponen nilai 0–100; `null` = belum ada aktivitas/penilaian. */
export interface GradeRecapComponents {
  assignment: number | null;
  quiz: number | null;
  attendance: number | null;
  uts: number | null;
  uas: number | null;
}

/** Bobot komponen nilai akhir (persen, total 100; sumber: backend). */
export interface GradeRecapWeights {
  assignment: number;
  quiz: number;
  attendance: number;
  uts: number;
  uas: number;
}

/**
 * Status kelayakan UTS/UAS satu mahasiswa pada rekap. Seluruh angka berasal
 * dari backend (`computeEligibility`); frontend hanya menampilkan.
 */
export interface GradeRecapEligibility {
  exam_id: string;
  eligible: boolean;
  attendance_percentage: number;
  threshold_percentage: number;
  attended: number;
  total_sessions: number;
  sessions_needed: number;
  shortfall_percentage: number;
  reason: string | null;
}

/** Baris rekap nilai satu mahasiswa. */
export interface GradeRecapItem {
  student_id: string;
  nim: string;
  full_name: string;
  components: GradeRecapComponents;
  final_score: number | null;
  is_complete: boolean;
  eligibility: {
    uts: GradeRecapEligibility | null;
    uas: GradeRecapEligibility | null;
  };
}

/** Isi rekap nilai kelas (`data` envelope). */
export interface GradeRecap {
  class_id: string;
  class_name: string;
  course: { id: string; code: string; name: string };
  academic_year: string;
  semester: 'ganjil' | 'genap';
  weights: GradeRecapWeights;
  items: GradeRecapItem[];
}

/** Metadata rekap (`meta` envelope). */
export interface GradeRecapMeta {
  total_students: number;
  generated_at: string;
  server_time: string;
}

/** Hasil `GET /classes/:classId/grade-recap`. */
export interface GradeRecapResult {
  recap: GradeRecap;
  meta: GradeRecapMeta;
}

/** Filter akademik opsional; harus cocok dengan kelas (backend 400 bila tidak). */
export interface GradeRecapFilters {
  academic_year?: string;
  semester?: 'ganjil' | 'genap';
}

/** Format ekspor yang didukung `GET /classes/:classId/grade-recap/export`. */
export type GradeRecapExportFormat = 'csv' | 'xlsx';
