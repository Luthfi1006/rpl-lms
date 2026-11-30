/**
 * Konstanta akademik E-Learning Kampus
 * Sumber kebenaran tunggal untuk konfigurasi akademik
 * FR-050: Admin dapat mengonfigurasi ambang kehadiran (default 70%)
 */

export const ACADEMIC = {
  // Struktur perkuliahan (BR-004)
  TOTAL_MEETINGS: 16,
  EXAM_MEETINGS: {
    8: 'UTS',   // Pertemuan 8: Ujian Tengah Semester
    16: 'UAS',  // Pertemuan 16: Ujian Akhir Semester
  },

  // Kebijakan kehadiran (FR-050)
  DEFAULT_ATTENDANCE_THRESHOLD: 70, // Persentase kehadiran minimal (%)

  // Pertemuan yang menjadi sumber asesmen UTS/UAS (MVP 5).
  EXAM_MEETING_NUMBERS: Object.freeze({ UTS: 8, UAS: 16 }),

  // Bobot nilai akhir MVP 5; total harus tetap 100.
  GRADE_WEIGHTS: Object.freeze({
    assignment: 30,
    quiz: 20,
    attendance: 10,
    uts: 20,
    uas: 20,
  }),

    // Generator untuk struktur 16 pertemuan
  generate16Meetings() {
    const meetings = [];
    for (let i = 1; i <= this.TOTAL_MEETINGS; i++) {
      const isExam = !!this.EXAM_MEETINGS[i];
      const examType = this.EXAM_MEETINGS[i] || 'NONE';
      const title = isExam
        ? `Pertemuan ${i}: ${examType === 'UTS' ? 'Evaluasi Tengah Semester (UTS)' : 'Evaluasi Akhir Semester (UAS)'}`
        : `Pertemuan ${i}`;

      meetings.push({
        meeting_number: i,
        title,
        description: isExam
          ? `Ujian ${examType === 'UTS' ? 'Tengah' : 'Akhir'} Semester`
          : `Sesi pembelajaran perkuliahan pertemuan ke-${i}`,
        is_exam: isExam,
        exam_type: examType,
        is_published: true,
      });
    }
    return meetings;
  },
};

export function roundAcademicValue(value) {
  return Number(Number(value).toFixed(2));
}

export function computeWeightedAssignmentScore(gradedItems) {
  if (!Array.isArray(gradedItems) || gradedItems.length === 0) {
    return null;
  }

  let weightedSum = 0;
  let totalWeight = 0;

  for (const item of gradedItems) {
    if (item?.score === null || item?.score === undefined) continue;
    const weight = Number(item.weight_percentage ?? 0);
    if (weight <= 0) continue;
    weightedSum += Number(item.score) * weight;
    totalWeight += weight;
  }

  if (totalWeight === 0) return null;
  return roundAcademicValue(weightedSum / totalWeight);
}

export function computeFinalGrade(components, weights = ACADEMIC.GRADE_WEIGHTS) {
  const keys = ['assignment', 'quiz', 'attendance', 'uts', 'uas'];
  const isComplete = keys.every(
    (key) => components?.[key] !== null && components?.[key] !== undefined
  );

  if (!isComplete) {
    return { final_score: null, is_complete: false };
  }

  const totalWeight = keys.reduce((sum, key) => sum + Number(weights[key] ?? 0), 0);
  if (totalWeight <= 0) {
    return { final_score: null, is_complete: false };
  }

  const weightedTotal = keys.reduce(
    (sum, key) => sum + Number(components[key]) * Number(weights[key] ?? 0),
    0
  );

  return {
    final_score: roundAcademicValue(weightedTotal / totalWeight),
    is_complete: true,
  };
}
