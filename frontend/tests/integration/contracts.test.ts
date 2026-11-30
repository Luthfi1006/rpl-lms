/**
 * tests/integration/contracts.test.ts
 *
 * Kontrak runtime Zod (Fase 6 — IMPLEMENTATION_PLAN_MVP2_FRONTEND Bab 7):
 * - Fixture MSW (`tests/mocks/kelas.ts`, `tests/mocks/classFixtures.ts`)
 *   harus memenuhi skema `types/kelas.schema.ts`.
 * - Bentuk legacy `toLegacyMeetingShape` (meetings pada `GET /classes/:id`)
 *   memenuhi `legacyMeetingShapeSchema` tetapi BUKAN `meetingSchema` penuh —
 *   dokumentasi eksekusi atas catatan ketidaksesuaian §10.3.
 * - `parseContract` melempar `HttpApiError` berkode `E_CONTRACT` pada payload
 *   yang melanggar kontrak.
 */
import { describe, expect, it } from 'vitest';
import {
  attendanceRecapSchema,
  attendanceRecordSchema,
  attendanceRecordsResultSchema,
  classDetailSchema,
  classListItemSchema,
  classListResultSchema,
  legacyMeetingShapeSchema,
  materialSchema,
  meetingAttendanceSessionSchema,
  meetingListSchema,
  meetingSchema,
  parseContract,
} from '@/types/kelas.schema';
import { HttpApiError, type ApiEnvelope } from '@/types/api';
import type { ClassListItem } from '@/types/kelas';
import {
  examAttemptDetailSchema,
  examDetailSchema,
  examEligibilitySchema,
  examGradeResultSchema,
  examRosterSchema,
  examSummarySchema,
} from '@/types/ujian.schema';
import {
  gradeRecapItemSchema,
  gradeRecapResultSchema,
  gradeRecapSchema,
} from '@/types/nilai.schema';
import {
  adminMonitoringMetaSchema,
  adminMonitoringResultSchema,
  adminMonitoringSchema,
} from '@/types/monitoring.schema';
import {
  eligibilityPayload,
  examAttemptPayload,
  examDetailPayload,
  examGraderAttemptPayload,
  examListPayload,
  examRosterPayload,
  examSummaryRow,
} from '../mocks/examFixtures';
import {
  completeStudentRow,
  gradeRecapEnvelope,
  gradeRecapPayload,
  gradeRecapStudentPayload,
  partialStudentRow,
} from '../mocks/gradeRecapFixtures';
import {
  envelope,
  makeAttendanceSession,
  makeAttendanceRecord,
  makeClass,
  makeMeeting,
  makeMeetings,
  makeRecap,
  mockMaterial,
} from '../mocks/kelas';
import {
  idleClassRow,
  monitoringData,
  monitoringEnvelope,
} from '../mocks/monitoringFixtures';
import { adminClassRow, buildMeetings, classDetailPayload } from '../mocks/classFixtures';

/** Normalisasi admin yang sama dengan services/endpoints/classes.ts. */
function normalizeAdminRow(row: typeof adminClassRow): ClassListItem {
  return {
    id: row.id,
    name: row.name,
    academic_year: row.academic_year,
    semester: row.semester,
    capacity: row.capacity,
    enrolled_count: row._count.enrollments,
    total_meetings: 16,
    course: row.course,
    lecturer: {
      id: row.lecturer.id,
      nidn: row.lecturer.nidn,
      nip: row.lecturer.nip,
      full_name: row.lecturer.user?.profile?.full_name ?? null,
      formatted_name: 'Dr. Bayu Pratama, M.Kom.',
    },
  };
}

describe('Kontrak kelas (Fase 1–2)', () => {
  it('baris kelas mahasiswa/dosen & hasil normalisasi admin memenuhi classListItemSchema', () => {
    expect(classListItemSchema.safeParse(makeClass()).success).toBe(true);
    expect(classListItemSchema.safeParse(normalizeAdminRow(adminClassRow)).success).toBe(true);
  });

  it('classListResultSchema menerima envelope GET /classes (items + meta)', () => {
    const payload: ApiEnvelope<unknown> = {
      success: true,
      message: 'ok',
      data: [makeClass()],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    };
    expect(
      classListResultSchema.safeParse({ items: payload.data, meta: payload.meta }).success,
    ).toBe(true);
  });

  it('classDetailPayload (GET /classes/:id) memenuhi classDetailSchema', () => {
    expect(classDetailSchema.safeParse(classDetailPayload).success).toBe(true);
  });

  it('detail tanpa meetings tetap valid (jalur admin dinormalisasi)', () => {
    const { meetings: _meetings, ...withoutMeetings } = classDetailPayload;
    expect(classDetailSchema.safeParse(withoutMeetings).success).toBe(true);
  });
});

describe('Kontrak pertemuan (Fase 2)', () => {
  it('baris Prisma meetings (buildMeetings, makeMeeting) memenuhi meetingSchema setelah normalisasi', () => {
    for (const raw of buildMeetings()) {
      const { _count, ...rest } = raw as typeof raw & { _count?: { materials?: number } };
      const normalized = { ...rest, materials: [], material_count: _count?.materials ?? 0 };
      expect(meetingSchema.safeParse(normalized).success).toBe(true);
    }
    expect(meetingListSchema.safeParse(makeMeetings(16)).success).toBe(true);
  });

  it('bentuk legacy GET /classes/:id memenuhi legacyMeetingShapeSchema namun bukan meetingSchema', () => {
    const legacy = {
      id: 'mtg-1',
      meeting_number: 1,
      title: 'Topik 1',
      description: null,
      type: 'REGULAR',
      is_exam: false,
      exam_type: 'NONE',
      is_published: true,
      attendance_required_percentage: null,
      material_count: 0,
      has_attendance_session: false,
    };
    expect(legacyMeetingShapeSchema.safeParse(legacy).success).toBe(true);
    // Tanpa class_id + attendance_session → melanggar skema pertemuan penuh.
    expect(meetingSchema.safeParse(legacy).success).toBe(false);
  });

  it('meetingSchema menolak exam_type di luar enum', () => {
    const raw = makeMeeting(1, { exam_type: 'QUIZ' });
    const { _count, ...rest } = raw;
    expect(meetingSchema.safeParse({ ...rest, material_count: 0 }).success).toBe(false);
  });
});

describe('Kontrak materi (Fase 3)', () => {
  it('mockMaterial memenuhi materialSchema', () => {
    expect(materialSchema.safeParse(mockMaterial).success).toBe(true);
  });

  it('materi tanpa file (dari meeting detail) ditolak', () => {
    const { file: _file, ...withoutFile } = mockMaterial;
    expect(materialSchema.safeParse(withoutFile).success).toBe(false);
  });
});

describe('Kontrak presensi (Fase 4–5)', () => {
  it('sesi, rekaman, dan hasil records memenuhi skema', () => {
    expect(meetingAttendanceSessionSchema.safeParse(makeAttendanceSession()).success).toBe(true);
    expect(attendanceRecordSchema.safeParse(makeAttendanceRecord()).success).toBe(true);
    expect(
      attendanceRecordsResultSchema.safeParse({
        session: makeAttendanceSession(),
        summary: { total_students: 1, recorded_count: 1, hadir: 1, sakit: 0, izin: 0, alpa: 0, not_recorded: 0 },
        records: [makeAttendanceRecord()],
      }).success,
    ).toBe(true);
  });

  it('rekaman dengan status di luar HADIR/SAKIT/IZIN/ALPA ditolak', () => {
    expect(attendanceRecordSchema.safeParse(makeAttendanceRecord({ status: 'TERLAMBAT' })).success).toBe(false);
  });

  it('makeRecap memenuhi attendanceRecapSchema', () => {
    expect(attendanceRecapSchema.safeParse(makeRecap()).success).toBe(true);
  });
});

describe('Kontrak ujian UTS/UAS (Fase 3 MVP 5)', () => {
  it('daftar ujian mahasiswa & dosen memenuhi examSummarySchema', () => {
    for (const row of examListPayload({ role: 'mahasiswa' })) {
      expect(examSummarySchema.safeParse(row).success).toBe(true);
    }
    for (const row of examListPayload({ role: 'dosen' })) {
      expect(examSummarySchema.safeParse(row).success).toBe(true);
    }
    // Backend boleh mengirim eligibility null (UI wajib fail-closed).
    expect(
      examSummarySchema.safeParse(examSummaryRow({ eligibility: null })).success
    ).toBe(true);
  });

  it('detail ujian mahasiswa (soal tersanitasi) & dosen (dengan kunci) memenuhi examDetailSchema', () => {
    expect(
      examDetailSchema.safeParse(examDetailPayload({ role: 'mahasiswa' })).success
    ).toBe(true);
    expect(
      examDetailSchema.safeParse(examDetailPayload({ role: 'dosen' })).success
    ).toBe(true);
  });

  it('eligibility backend memenuhi examEligibilitySchema pada batas inklusif', () => {
    expect(
      examEligibilitySchema.safeParse(
        eligibilityPayload({
          attended: 7,
          totalSessions: 10,
          attendancePercentage: 70,
          thresholdPercentage: 70,
          eligible: true,
        })
      ).success
    ).toBe(true);
  });

  it('percobaan ujian mahasiswa & dosen memenuhi examAttemptDetailSchema', () => {
    expect(examAttemptDetailSchema.safeParse(examAttemptPayload()).success).toBe(true);
    expect(
      examAttemptDetailSchema.safeParse(
        examAttemptPayload({
          status: 'SUBMITTED',
          answers: [{ question_id: 'eq-1', selected_option_id: 'eq-opt-1' }],
        })
      ).success
    ).toBe(true);
    expect(examAttemptDetailSchema.safeParse(examGraderAttemptPayload()).success).toBe(true);
  });

  it('roster monitoring memenuhi examRosterSchema dan menolak status di luar enum', () => {
    expect(examRosterSchema.safeParse(examRosterPayload()).success).toBe(true);
    const invalid = examRosterPayload();
    expect(
      examRosterSchema.safeParse({
        ...invalid,
        roster: [{ ...invalid.roster[0], status: 'TERLAMBAT' }],
      }).success
    ).toBe(false);
  });

  it('hasil penilaian esai memenuhi examGradeResultSchema', () => {
    expect(
      examGradeResultSchema.safeParse({
        attempt_id: 'exam-att-2',
        status: 'GRADED',
        score: 90,
        fully_graded: true,
      }).success
    ).toBe(true);
    expect(
      examGradeResultSchema.safeParse({
        attempt_id: 'exam-att-2',
        status: 'GRADED',
        score: 90,
      }).success
    ).toBe(false);
  });
});

describe('Kontrak rekap nilai (Fase 4 MVP 5)', () => {
  it('payload rekap dosen/Admin memenuhi gradeRecapResultSchema', () => {
    const payload = gradeRecapEnvelope();
    expect(gradeRecapResultSchema.safeParse({ recap: payload.data, meta: payload.meta }).success).toBe(true);
  });

  it('payload rekap mahasiswa (satu baris, BR-003) memenuhi gradeRecapResultSchema', () => {
    expect(gradeRecapSchema.safeParse(gradeRecapStudentPayload).success).toBe(true);
  });

  it('komponen null, final_score null, dan eligibility null diterima (data belum tersedia)', () => {
    expect(gradeRecapItemSchema.safeParse(partialStudentRow).success).toBe(true);
    expect(gradeRecapItemSchema.safeParse(completeStudentRow).success).toBe(true);
  });

  it('semester di luar enum ganjil/genap ditolak', () => {
    expect(
      gradeRecapSchema.safeParse({ ...gradeRecapPayload, semester: 'antara' }).success
    ).toBe(false);
  });

  it('baris tanpa komponen ditolak', () => {
    const { components: _components, ...withoutComponents } = completeStudentRow;
    expect(gradeRecapItemSchema.safeParse(withoutComponents).success).toBe(false);
  });
});

describe('Kontrak monitoring admin (Fase 5 MVP 5)', () => {
  it('envelope monitoring memenuhi adminMonitoringResultSchema', () => {
    const payload = monitoringEnvelope();
    expect(adminMonitoringResultSchema.safeParse(payload).success).toBe(true);
  });

  it('rasio null (belum ada aktivitas penyebut) diterima kontrak', () => {
    expect(adminMonitoringSchema.safeParse(monitoringData).success).toBe(true);
    expect(monitoringData.summary.exam_completion_rate).toBeNull();
    expect(idleClassRow.submission_rate).toBeNull();
  });

  it('semester di luar enum ganjil/genap ditolak', () => {
    const invalid = monitoringEnvelope({
      data: {
        ...monitoringData,
        classes: monitoringData.classes.map((row, index) =>
          index === 0 ? { ...row, semester: 'antara' as unknown as 'ganjil' | 'genap' } : row
        ),
      },
    });
    expect(adminMonitoringResultSchema.safeParse(invalid).success).toBe(false);
  });

  it('summary dengan metrik non-numerik ditolak', () => {
    const invalid = monitoringEnvelope({
      data: {
        ...monitoringData,
        summary: { ...monitoringData.summary, at_risk_students: 'dua' as unknown as number },
      },
    });
    expect(adminMonitoringResultSchema.safeParse(invalid).success).toBe(false);
  });

  it('meta paginasi tanpa threshold_percentage ditolak', () => {
    const payload = monitoringEnvelope();
    const { threshold_percentage: _threshold, ...metaWithoutThreshold } = payload.meta;
    expect(adminMonitoringMetaSchema.safeParse(metaWithoutThreshold).success).toBe(false);
  });
});

describe('parseContract', () => {
  it('melempar HttpApiError E_CONTRACT saat payload melanggar kontrak', () => {
    try {
      parseContract(materialSchema, { id: 'x' }, 'POST /meetings/:meetingId/materials');
      expect.unreachable('parseContract seharusnya melempar');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpApiError);
      expect((error as HttpApiError).code).toBe('E_CONTRACT');
      expect((error as HttpApiError).message).toContain('POST /meetings/:meetingId/materials');
    }
  });

  it('mengembalikan data hasil parse saat valid', () => {
    const parsed = parseContract(materialSchema, mockMaterial, 'PUT /materials/:id');
    expect(parsed.title).toBe(mockMaterial.title);
  });
});
