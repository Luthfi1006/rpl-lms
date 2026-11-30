/**
 * tests/mocks/gradeRecapFixtures.ts
 *
 * Fixture payload endpoint Rekap Nilai MVP 5 Fase 4 (OpenAPI v1.5.0
 * `GradeRecap*`) untuk test integrasi. Bentuk mencerminkan backend
 * `gradeRecap.service.js`:
 * - Komponen `null` berarti data belum tersedia (bukan 0); `final_score`
 *   hanya terisi bila seluruh komponen non-null (`is_complete: true`).
 * - `eligibility.uts/uas` `null` berarti ujian belum dibuat (atau belum
 *   terbit bagi mahasiswa) — berbeda dari `eligible: false`.
 * - Mahasiswa hanya menerima barisnya sendiri (BR-003).
 *
 * HANYA untuk test (MSW); kode produksi tidak memakai mock/fixture.
 */

export const GRADE_RECAP_CLASS_ID = 'cls-1';

export const GRADE_RECAP_WEIGHTS = {
  assignment: 30,
  quiz: 20,
  attendance: 10,
  uts: 20,
  uas: 20,
};

/** Kelayakan lolos: 71.43% ≥ ambang 70% (batas inklusif). */
export const eligibleUts = {
  exam_id: 'exam-uts-1',
  eligible: true,
  attendance_percentage: 71.43,
  threshold_percentage: 70,
  attended: 5,
  total_sessions: 7,
  sessions_needed: 0,
  shortfall_percentage: 0,
  reason: null,
};

/** Kelayakan terkunci: 57.14% < ambang 70%. */
export const lockedUts = {
  exam_id: 'exam-uts-1',
  eligible: false,
  attendance_percentage: 57.14,
  threshold_percentage: 70,
  attended: 4,
  total_sessions: 7,
  sessions_needed: 1,
  shortfall_percentage: 12.86,
  reason: 'Persentase kehadiran di bawah ambang batas',
};

/** Baris lengkap: seluruh komponen tersedia → final_score terisi. */
export const completeStudentRow = {
  student_id: 'st-1',
  nim: '22670014',
  full_name: 'Dimas Arya Pratama',
  components: { assignment: 85, quiz: 90, attendance: 100, uts: 80, uas: null },
  final_score: null,
  is_complete: false,
  eligibility: { uts: eligibleUts, uas: null },
};

/** Baris dengan komponen null (belum ada tugas terbit) → final_score null. */
export const partialStudentRow = {
  student_id: 'st-2',
  nim: '22670015',
  full_name: 'Sari Melati',
  components: { assignment: null, quiz: 75, attendance: 57.14, uts: null, uas: null },
  final_score: null,
  is_complete: false,
  eligibility: { uts: lockedUts, uas: null },
};

/** Baris lengkap: seluruh komponen non-null → final_score terisi backend. */
export const finalStudentRow = {
  student_id: 'st-3',
  nim: '22670016',
  full_name: 'Raka Pratama',
  components: { assignment: 90, quiz: 80, attendance: 85.71, uts: 78, uas: 88 },
  final_score: 85.2,
  is_complete: true,
  eligibility: { uts: eligibleUts, uas: eligibleUts },
};

/** Respons `GET /classes/:classId/grade-recap` versi dosen/Admin (3 baris). */
export const gradeRecapPayload = {
  class_id: GRADE_RECAP_CLASS_ID,
  class_name: 'TI-A',
  course: { id: 'course-1', code: 'TIF101', name: 'Rekayasa Perangkat Lunak' },
  academic_year: '2026/2027',
  semester: 'ganjil' as const,
  weights: GRADE_RECAP_WEIGHTS,
  items: [completeStudentRow, partialStudentRow, finalStudentRow],
};

/** Respons versi mahasiswa: hanya barisnya sendiri (BR-003). */
export const gradeRecapStudentPayload = {
  ...gradeRecapPayload,
  items: [completeStudentRow],
};

export const gradeRecapMeta = {
  total_students: gradeRecapPayload.items.length,
  generated_at: '2026-12-01T10:00:00.000Z',
  server_time: '2026-12-01T10:00:00.000Z',
};

export function gradeRecapEnvelope(items = gradeRecapPayload.items) {
  return {
    success: true,
    message: 'Rekap nilai kelas',
    data: { ...gradeRecapPayload, items },
    meta: { ...gradeRecapMeta, total_students: items.length },
  };
}

/** Isi berkas CSV ekspor (backend UTF-8 + BOM; header sesuai kolom rekap). */
export const gradeRecapCsvBody = [
  'NIM,Nama,Tugas,Kuis,Presensi,UTS,UAS,Nilai Akhir,Eligible UTS,Eligible UAS',
  '22670014,Dimas Arya Pratama,85,90,100,80,,Lolos,',
  '22670015,Sari Melati,,75,57.14,,,Terkunci,',
  '22670016,Raka Pratama,90,80,85.71,78,88,85.2,Lolos,Lolos',
].join('\r\n');
