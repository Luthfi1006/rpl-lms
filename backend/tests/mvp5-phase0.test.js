import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import prisma from '../src/config/prisma.js';
import { cleanupTestArtifacts } from './setup.js';
import {
  ACADEMIC,
  computeFinalGrade,
  computeWeightedAssignmentScore,
} from '../src/constants/academic.js';
import { CONFIG_KEYS } from '../src/constants/config.js';
import { ConfigService } from '../src/modules/config/config.service.js';
import {
  computeEligibility,
  ExamEligibilityService,
} from '../src/modules/exams/examEligibility.service.js';

/**
 * Suite Fase 0 MVP 5 ? skema asesmen, konsumsi ambang kehadiran, dan eligibility.
 *
 * Cakupan wajib rencana:
 * - batas inklusif 69.99 / 70.00 / 70.01;
 * - belum ada sesi presensi;
 * - ambang 0 dan 100;
 * - respons kelas & daftar pertemuan mengikuti `system_configs`;
 * - query eligibility hanya menghitung HADIR pada pertemuan reguler sebelum ujian.
 */
describe('Fase 0 MVP 5: skema, konfigurasi, dan eligibility ujian', () => {
  let server;
  let baseUrl;
  let dosenToken;
  let mahasiswaToken;
  let mahasiswaLuarToken;

  let lecturer;
  let student;
  let studentLuar;
  let adminUser;
  let testClass;
  let meetings = [];
  let utsExam;
  let uasDraft;
  let initialThresholdValue = null;

  const suffix = `${Date.now()}`.slice(-6);
  const className = `TEST-MVP5-P0-${suffix}`;

  const request = (path, { method = 'GET', token, body } = {}) =>
    fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

  async function login(identifier) {
    const response = await request('/api/auth/login', {
      method: 'POST',
      body: { identifier, password: 'password123' },
    });
    const payload = await response.json();
    assert.equal(response.status, 200, `Login ${identifier} gagal: ${payload.message}`);
    return payload.data.accessToken;
  }

  async function setThreshold(value) {
    await prisma.systemConfig.upsert({
      where: { key: CONFIG_KEYS.ATTENDANCE_THRESHOLD },
      update: { value, updated_by: adminUser.id },
      create: { key: CONFIG_KEYS.ATTENDANCE_THRESHOLD, value, updated_by: adminUser.id },
    });
    ConfigService.invalidateCache();
  }

  async function createClosedSessionForMeeting(meetingNumber) {
    const meeting = meetings.find((row) => row.meeting_number === meetingNumber);
    assert.ok(meeting, `Pertemuan ${meetingNumber} harus tersedia`);
    return prisma.attendanceSession.create({
      data: {
        meeting_id: meeting.id,
        status: 'CLOSED',
        opened_at: new Date(Date.now() - 3600000),
        closed_at: new Date(Date.now() - 1800000),
      },
    });
  }

  before(async () => {
    const initialRecord = await prisma.systemConfig.findUnique({ where: { key: CONFIG_KEYS.ATTENDANCE_THRESHOLD } });
    initialThresholdValue = initialRecord ? initialRecord.value : null;
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    [dosenToken, mahasiswaToken, mahasiswaLuarToken] = await Promise.all([
      login('198501152010121002'),
      login('2024001001'),
      login('2024001002'),
    ]);

    lecturer = await prisma.dosen.findUnique({
      where: { nidn: '198501152010121002' },
      include: { user: true },
    });
    student = await prisma.mahasiswa.findUnique({ where: { nim: '2024001001' } });
    studentLuar = await prisma.mahasiswa.findUnique({ where: { nim: '2024001002' } });
    adminUser = await prisma.user.findFirst({ where: { role: 'admin' } });
    const course = await prisma.course.findFirst({ where: { is_active: true } });

    assert.ok(lecturer && student && studentLuar && adminUser && course);

    testClass = await prisma.class.create({
      data: {
        course_id: course.id,
        lecturer_id: lecturer.id,
        name: className,
        academic_year: '2026/2027',
        semester: 'ganjil',
        meetings: { create: ACADEMIC.generate16Meetings() },
      },
      include: { meetings: { orderBy: { meeting_number: 'asc' } } },
    });
    meetings = testClass.meetings;

    await prisma.enrollment.create({
      data: {
        class_id: testClass.id,
        student_id: student.id,
        enrolled_by: adminUser.id,
      },
    });

    const utsMeeting = meetings.find((row) => row.meeting_number === 8);
    const uasMeeting = meetings.find((row) => row.meeting_number === 16);

    utsExam = await prisma.quiz.create({
      data: {
        meeting_id: utsMeeting.id,
        title: 'UTS Pemrograman Web',
        duration_minutes: 90,
        open_at: new Date(Date.now() - 3600000),
        close_at: new Date(Date.now() + 3600000),
        is_published: true,
        assessment_type: 'UTS',
      },
    });

    uasDraft = await prisma.quiz.create({
      data: {
        meeting_id: uasMeeting.id,
        title: 'UAS Pemrograman Web (draft)',
        duration_minutes: 90,
        open_at: new Date(Date.now() - 3600000),
        close_at: new Date(Date.now() + 3600000),
        is_published: false,
        assessment_type: 'UAS',
      },
    });
  });

  after(async () => {
    await prisma.systemConfig.deleteMany({
      where: { key: CONFIG_KEYS.ATTENDANCE_THRESHOLD },
    });
    ConfigService.invalidateCache();
    await cleanupTestArtifacts(prisma);
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  test('computeEligibility: batas 69.99 / 70.00 / 70.01 bersifat inklusif', () => {
    const below = computeEligibility({
      attended: 6999,
      totalSessions: 10000,
      thresholdPercentage: 70,
    });
    assert.equal(below.attendance_percentage, 69.99);
    assert.equal(below.eligible, false);
    assert.equal(below.sessions_needed, 1);
    assert.equal(below.shortfall_percentage, 0.01);
    assert.equal(below.reason, 'Persentase kehadiran di bawah ambang batas');

    const exact = computeEligibility({
      attended: 7000,
      totalSessions: 10000,
      thresholdPercentage: 70,
    });
    assert.equal(exact.attendance_percentage, 70);
    assert.equal(exact.eligible, true);
    assert.equal(exact.sessions_needed, 0);
    assert.equal(exact.shortfall_percentage, 0);
    assert.equal(exact.reason, null);

    const above = computeEligibility({
      attended: 7001,
      totalSessions: 10000,
      thresholdPercentage: 70,
    });
    assert.equal(above.attendance_percentage, 70.01);
    assert.equal(above.eligible, true);
    assert.equal(above.reason, null);
  });

  test('computeEligibility: tanpa sesi presensi selalu tidak eligible (termasuk ambang 0)', () => {
    const result = computeEligibility({
      attended: 0,
      totalSessions: 0,
      thresholdPercentage: 70,
    });

    assert.equal(result.attendance_percentage, 0);
    assert.equal(result.eligible, false);
    assert.equal(result.reason, 'Belum ada sesi presensi');
    assert.equal(result.sessions_needed, 0);
    assert.equal(result.shortfall_percentage, 70);

    const resultZero = computeEligibility({
      attended: 0,
      totalSessions: 0,
      thresholdPercentage: 0,
    });
    assert.equal(resultZero.attendance_percentage, 0);
    assert.equal(resultZero.eligible, false);
    assert.equal(resultZero.reason, 'Belum ada sesi presensi');
    assert.equal(resultZero.threshold_percentage, 0);
    assert.equal(resultZero.sessions_needed, 0);
    assert.equal(resultZero.shortfall_percentage, 0);
  });

  test('computeEligibility: ambang 0 dan 100 ditangani tepat', () => {
    const zeroThreshold = computeEligibility({
      attended: 0,
      totalSessions: 5,
      thresholdPercentage: 0,
    });
    assert.equal(zeroThreshold.attendance_percentage, 0);
    assert.equal(zeroThreshold.eligible, true);
    assert.equal(zeroThreshold.reason, null);

    const fullThresholdMet = computeEligibility({
      attended: 5,
      totalSessions: 5,
      thresholdPercentage: 100,
    });
    assert.equal(fullThresholdMet.attendance_percentage, 100);
    assert.equal(fullThresholdMet.eligible, true);

    const fullThresholdMissed = computeEligibility({
      attended: 4,
      totalSessions: 5,
      thresholdPercentage: 100,
    });
    assert.equal(fullThresholdMissed.attendance_percentage, 80);
    assert.equal(fullThresholdMissed.eligible, false);
    assert.equal(fullThresholdMissed.sessions_needed, 1);
    assert.equal(fullThresholdMissed.shortfall_percentage, 20);
  });

  test('computeEligibility: ambang tidak valid jatuh ke default 70 (fail-closed)', () => {
    for (const bad of [undefined, null, NaN, '', false, true, {}]) {
      const result = computeEligibility({ attended: 1, totalSessions: 5, thresholdPercentage: bad });
      assert.equal(result.threshold_percentage, ACADEMIC.DEFAULT_ATTENDANCE_THRESHOLD);
      assert.equal(result.eligible, false);
      assert.equal(result.reason, 'Persentase kehadiran di bawah ambang batas');
    }
    // 0 sesi + ambang tidak valid: tetap tidak eligible (0 sesi always ineligible)
    const resultZero = computeEligibility({ attended: 0, totalSessions: 0, thresholdPercentage: null });
    assert.equal(resultZero.threshold_percentage, ACADEMIC.DEFAULT_ATTENDANCE_THRESHOLD);
    assert.equal(resultZero.eligible, false);
    assert.equal(resultZero.reason, 'Belum ada sesi presensi');
  });

  test('GRADE_WEIGHTS berjumlah 100', () => {
    const total = Object.values(ACADEMIC.GRADE_WEIGHTS).reduce((a, b) => a + b, 0);
    assert.equal(total, 100);
  });

  test('helper komponen nilai menghormati bobot dan nilai null eksplisit', () => {
    assert.equal(
      computeWeightedAssignmentScore([
        { score: 80, weight_percentage: 50 },
        { score: 90, weight_percentage: 50 },
      ]),
      85
    );
    assert.equal(
      computeWeightedAssignmentScore([
        { score: 80, weight_percentage: 60 },
        { score: 90, weight_percentage: 40 },
      ]),
      84
    );
    assert.equal(computeWeightedAssignmentScore([]), null);
    assert.equal(computeWeightedAssignmentScore([{ score: null, weight_percentage: 100 }]), null);

    const complete = computeFinalGrade({
      assignment: 80,
      quiz: 90,
      attendance: 70,
      uts: 85,
      uas: 75,
    });
    assert.deepEqual(complete, { final_score: 81, is_complete: true });

    const incomplete = computeFinalGrade({
      assignment: 80,
      quiz: 90,
      attendance: 70,
      uts: 85,
      uas: null,
    });
    assert.deepEqual(incomplete, { final_score: null, is_complete: false });
  });

  test('respons GET /classes/:id mengikuti ambang dari system_configs', async () => {
    await setThreshold(65);

    const res = await request(`/api/classes/${testClass.id}`, { token: dosenToken });
    assert.equal(res.status, 200);
    const json = await res.json();
    const meeting8 = json.data.meetings.find((row) => row.meeting_number === 8);
    const meeting16 = json.data.meetings.find((row) => row.meeting_number === 16);
    const meeting1 = json.data.meetings.find((row) => row.meeting_number === 1);

    assert.equal(meeting8.attendance_required_percentage, 65);
    assert.equal(meeting16.attendance_required_percentage, 65);
    assert.equal(meeting1.attendance_required_percentage, null);

    await setThreshold(70);
  });

  test('respons GET /classes/:classId/meetings mengikuti ambang dari system_configs', async () => {
    await setThreshold(60);

    const res = await request(`/api/classes/${testClass.id}/meetings`, { token: dosenToken });
    assert.equal(res.status, 200);
    const json = await res.json();
    const meeting8 = json.data.find((row) => row.meeting_number === 8);
    const meeting16 = json.data.find((row) => row.meeting_number === 16);
    const meeting1 = json.data.find((row) => row.meeting_number === 1);

    assert.equal(meeting8.attendance_required_percentage, 60);
    assert.equal(meeting16.attendance_required_percentage, 60);
    assert.equal(meeting1.attendance_required_percentage, null);

    await setThreshold(70);
  });

  test('query eligibility hanya menghitung HADIR pada pertemuan reguler sebelum ujian', async () => {
    const session1 = await createClosedSessionForMeeting(1);
    const session2 = await createClosedSessionForMeeting(2);
    const session3 = await createClosedSessionForMeeting(3);
    const examSession = await createClosedSessionForMeeting(8);
    const afterExamSession = await createClosedSessionForMeeting(9);

    await prisma.attendanceRecord.createMany({
      data: [
        { session_id: session1.id, student_id: student.id, status: 'HADIR' },
        { session_id: session2.id, student_id: student.id, status: 'SAKIT' },
        { session_id: session3.id, student_id: student.id, status: 'HADIR' },
        { session_id: examSession.id, student_id: student.id, status: 'HADIR' },
        { session_id: afterExamSession.id, student_id: student.id, status: 'HADIR' },
      ],
    });

    const result = await ExamEligibilityService.getStudentEligibilityForExam({
      classId: testClass.id,
      studentId: student.id,
      examMeetingNumber: 8,
    });

    assert.equal(result.total_sessions, 3, 'sesi ujian dan sesi setelahnya tidak dihitung');
    assert.equal(result.attended, 2, 'SAKIT tidak menambah kehadiran');
    assert.equal(result.attendance_percentage, 66.67);
    assert.equal(result.eligible, false);
    assert.equal(result.threshold_percentage, 70);
    assert.equal(result.sessions_needed, 1);
    assert.equal(result.shortfall_percentage, 3.33);
    assert.equal(result.reason, 'Persentase kehadiran di bawah ambang batas');
  });

  test('perubahan ambang Admin langsung memengaruhi eligibility (tanpa cache lintas request)', async () => {
    await setThreshold(60);

    const result = await ExamEligibilityService.getStudentEligibilityForExam({
      classId: testClass.id,
      studentId: student.id,
      examMeetingNumber: 8,
    });

    assert.equal(result.threshold_percentage, 60);
    assert.equal(result.attendance_percentage, 66.67);
    assert.equal(result.eligible, true);
    assert.equal(result.reason, null);

    await setThreshold(70);
  });

  test('getExamEligibility: mahasiswa own, dosen dengan student_id, dan draft disembunyikan', async () => {
    const asStudent = await ExamEligibilityService.getExamEligibility({
      user: { id: student.user_id, role: 'mahasiswa' },
      classId: testClass.id,
      examId: utsExam.id,
    });
    assert.equal(asStudent.student_id, student.id);
    assert.equal(asStudent.assessment_type, 'UTS');
    assert.equal(asStudent.eligible, false);

    const asLecturer = await ExamEligibilityService.getExamEligibility({
      user: { id: lecturer.user_id, role: 'dosen' },
      classId: testClass.id,
      examId: utsExam.id,
      studentId: student.id,
    });
    assert.equal(asLecturer.student_id, student.id);
    assert.equal(asLecturer.eligible, false);

    await assert.rejects(
      () =>
        ExamEligibilityService.getExamEligibility({
          user: { id: lecturer.user_id, role: 'dosen' },
          classId: testClass.id,
          examId: utsExam.id,
        }),
      (error) => error.statusCode === 400
    );

    await assert.rejects(
      () =>
        ExamEligibilityService.getExamEligibility({
          user: { id: student.user_id, role: 'mahasiswa' },
          classId: testClass.id,
          examId: uasDraft.id,
        }),
      (error) => error.statusCode === 404
    );
  });

  test('getExamEligibility: mahasiswa luar kelas ditolak 403', async () => {
    await assert.rejects(
      () =>
        ExamEligibilityService.getExamEligibility({
          user: { id: studentLuar.user_id, role: 'mahasiswa' },
          classId: testClass.id,
          examId: utsExam.id,
        }),
      (error) => error.statusCode === 403
    );
  });
});
