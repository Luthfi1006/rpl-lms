import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import prisma from '../src/config/prisma.js';
import { cleanupTestArtifacts } from './setup.js';
import { ACADEMIC } from '../src/constants/academic.js';
import { GradeRecapService, MAX_GRADE_RECAP_EXPORT_ROWS } from '../src/modules/classes/gradeRecap.service.js';

describe('Fase 3 MVP 5: Rekap Nilai, Progres & Ekspor', () => {
  let server;
  let baseUrl;
  let adminToken;
  let lecturerToken;
  let otherLecturerToken;
  let studentToken;
  let student2Token;

  let course;
  let lecturer;
  let admin;
  let student;
  let student2;

  const createdClassIds = [];
  const suffix = `${Date.now()}`.slice(-6);

  const request = (path, { method = 'GET', token = lecturerToken, body } = {}) =>
    fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

  async function login(identifier) {
    const response = await request('/api/auth/login', {
      method: 'POST',
      token: null,
      body: { identifier, password: 'password123' },
    });
    const payload = await response.json();
    assert.equal(response.status, 200, `Login ${identifier} gagal: ${payload.message}`);
    return payload.data.accessToken;
  }

  async function createTestClass(label, students = [student]) {
    const classRecord = await prisma.class.create({
      data: {
        course_id: course.id,
        lecturer_id: lecturer.id,
        name: `TEST-MVP5-P3-${label}-${suffix}`,
        academic_year: '2026/2027',
        semester: 'ganjil',
        meetings: { create: ACADEMIC.generate16Meetings() },
      },
      include: { meetings: { orderBy: { meeting_number: 'asc' } } },
    });

    for (const record of students) {
      await prisma.enrollment.create({
        data: { class_id: classRecord.id, student_id: record.id, enrolled_by: admin.id },
      });
    }

    createdClassIds.push(classRecord.id);
    return classRecord;
  }

  async function createFile(label) {
    return prisma.file.create({
      data: {
        original_name: `test-${label}.pdf`,
        storage_name: `test-${label}-${suffix}.pdf`,
        file_path: `/tmp/test-${label}-${suffix}.pdf`,
        mime_type: 'application/pdf',
        size_bytes: 1024,
        uploaded_by: admin.id,
      },
    });
  }

  async function createAssignment(meetingId, title, weightPercentage) {
    return prisma.assignment.create({
      data: {
        meeting_id: meetingId,
        title,
        weight_percentage: weightPercentage,
        due_date: new Date(Date.now() + 86400000),
        is_published: true,
      },
    });
  }

  async function createSubmission({ assignmentId, studentId, fileId, score }) {
    return prisma.submission.create({
      data: {
        assignment_id: assignmentId,
        student_id: studentId,
        file_id: fileId,
        score,
        graded_at: score === null ? null : new Date(),
      },
    });
  }

  async function createQuiz(meetingId, title, assessmentType) {
    return prisma.quiz.create({
      data: {
        meeting_id: meetingId,
        title,
        duration_minutes: 60,
        open_at: new Date(Date.now() - 3600000),
        close_at: new Date(Date.now() + 3600000),
        is_published: true,
        assessment_type: assessmentType,
      },
    });
  }

  async function createAttempt(quizId, studentId, { status, score }) {
    return prisma.quizAttempt.create({
      data: {
        quiz_id: quizId,
        student_id: studentId,
        deadline_at: new Date(Date.now() + 3600000),
        submitted_at: status === 'IN_PROGRESS' ? null : new Date(),
        status,
        score,
        graded_at: status === 'GRADED' ? new Date() : null,
      },
    });
  }

  async function createSession(meetingId, records) {
    const session = await prisma.attendanceSession.create({
      data: {
        meeting_id: meetingId,
        status: 'CLOSED',
        opened_at: new Date(Date.now() - 7200000),
        closed_at: new Date(Date.now() - 3600000),
      },
    });
    await prisma.attendanceRecord.createMany({
      data: records.map(({ studentId, status }) => ({
        session_id: session.id,
        student_id: studentId,
        status,
      })),
    });
    return session;
  }
  before(async () => {
    await cleanupTestArtifacts(prisma);
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    [adminToken, lecturerToken, otherLecturerToken, studentToken, student2Token] =
      await Promise.all([
        login('admin'),
        login('198501152010121002'),
        login('199003202015042001'),
        login('2024001001'),
        login('2024001002'),
      ]);

    const [courseRecord, lecturerRecord, adminRecord, studentRecord, student2Record] =
      await Promise.all([
        prisma.course.findFirst({ where: { is_active: true } }),
        prisma.dosen.findUnique({ where: { nidn: '198501152010121002' } }),
        prisma.user.findUnique({ where: { username: 'admin' } }),
        prisma.mahasiswa.findUnique({ where: { nim: '2024001001' } }),
        prisma.mahasiswa.findUnique({ where: { nim: '2024001002' } }),
      ]);
    course = courseRecord;
    lecturer = lecturerRecord;
    admin = adminRecord;
    student = studentRecord;
    student2 = student2Record;
    assert.ok(course && lecturer && admin && student && student2);
  });

  after(async () => {
    if (createdClassIds.length > 0) {
      await prisma.class.deleteMany({ where: { id: { in: createdClassIds } } }).catch(() => {});
    }
    await prisma.file.deleteMany({ where: { storage_name: { endsWith: `-${suffix}.pdf` } } }).catch(() => {});
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  test('Rekap nilai lengkap dengan bobot tugas tidak 100%, komponen lengkap, dan nilai akhir', async () => {
    const testClass = await createTestClass('full', [student, student2]);
    const file = await createFile('full');

    const m1 = testClass.meetings.find((m) => m.meeting_number === 1);
    const m2 = testClass.meetings.find((m) => m.meeting_number === 2);
    const m3 = testClass.meetings.find((m) => m.meeting_number === 3);
    const m8 = testClass.meetings.find((m) => m.meeting_number === 8);
    const m16 = testClass.meetings.find((m) => m.meeting_number === 16);

    // 2 tugas dengan total bobot 80 (bukan 100): (80*30 + 100*50) / 80 = 92.5
    const a1 = await createAssignment(m1.id, 'Tugas 1', 30);
    const a2 = await createAssignment(m2.id, 'Tugas 2', 50);
    await createSubmission({ assignmentId: a1.id, studentId: student.id, fileId: file.id, score: 80 });
    await createSubmission({ assignmentId: a2.id, studentId: student.id, fileId: file.id, score: 100 });
    // student2 tidak mengumpulkan sama sekali -> 0

    // 2 kuis: rata-rata (80 + 90) / 2 = 85
    const q1 = await createQuiz(m1.id, 'Kuis 1', 'QUIZ');
    const q2 = await createQuiz(m2.id, 'Kuis 2', 'QUIZ');
    await createAttempt(q1.id, student.id, { status: 'GRADED', score: 80 });
    await createAttempt(q2.id, student.id, { status: 'GRADED', score: 90 });

    // Presensi: 2 dari 2 HADIR -> 100% untuk student1, 0% untuk student2
    await createSession(m1.id, [
      { studentId: student.id, status: 'HADIR' },
      { studentId: student2.id, status: 'ALPA' },
    ]);
    await createSession(m3.id, [
      { studentId: student.id, status: 'HADIR' },
      { studentId: student2.id, status: 'SAKIT' },
    ]);

    // UTS = 80, UAS = 90
    const uts = await createQuiz(m8.id, 'UTS', 'UTS');
    const uas = await createQuiz(m16.id, 'UAS', 'UAS');
    await createAttempt(uts.id, student.id, { status: 'GRADED', score: 80 });
    await createAttempt(uas.id, student.id, { status: 'GRADED', score: 90 });

    const res = await request(`/api/classes/${testClass.id}/grade-recap`, { token: lecturerToken });
    assert.equal(res.status, 200);
    const { data } = await res.json();

    assert.equal(data.class_id, testClass.id);
    assert.equal(data.academic_year, '2026/2027');
    assert.equal(data.semester, 'ganjil');
    assert.deepEqual(data.weights, ACADEMIC.GRADE_WEIGHTS);
    assert.equal(data.items.length, 2);

    const row1 = data.items.find((i) => i.student_id === student.id);
    assert.equal(row1.components.assignment, 92.5);
    assert.equal(row1.components.quiz, 85);
    assert.equal(row1.components.attendance, 100);
    assert.equal(row1.components.uts, 80);
    assert.equal(row1.components.uas, 90);
    // 92.5*0.3 + 85*0.2 + 100*0.1 + 80*0.2 + 90*0.2 = 27.75 + 17 + 10 + 16 + 18 = 88.75
    assert.equal(row1.final_score, 88.75);
    assert.equal(row1.is_complete, true);
    assert.equal(row1.eligibility.uts.eligible, true);
    assert.equal(row1.eligibility.uas.eligible, true);

    const row2 = data.items.find((i) => i.student_id === student2.id);
    assert.equal(row2.components.assignment, 0);
    assert.equal(row2.components.quiz, 0);
    assert.equal(row2.components.attendance, 0);
    assert.equal(row2.components.uts, null);
    assert.equal(row2.components.uas, null);
    assert.equal(row2.final_score, null);
    assert.equal(row2.is_complete, false);
    assert.equal(row2.eligibility.uts.eligible, false);

    // Ekspor CSV oleh dosen
    const csvRes = await request(`/api/classes/${testClass.id}/grade-recap/export?format=csv`, {
      token: lecturerToken,
    });
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers.get('content-disposition') || '', /rekap-nilai-.*2026_2027-ganjil\.csv/);
    const csvBytes = Buffer.from(await csvRes.arrayBuffer());
    assert.deepEqual([...csvBytes.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
    const csvText = csvBytes.subarray(3).toString('utf8');
    assert.match(csvText, /^NIM,Nama,Tugas,Kuis,Presensi,UTS,UAS,Nilai Akhir,Eligible UTS,Eligible UAS/);
    assert.match(csvText, /2024001001,.*,92\.5,85,100,80,90,88\.75,YA,YA/);
    assert.match(csvText, /2024001002,.*,0,0,0,—,—,—,TIDAK,TIDAK/);

    // Format xlsx belum tersedia -> 400
    const xlsxRes = await request(`/api/classes/${testClass.id}/grade-recap/export?format=xlsx`, {
      token: lecturerToken,
    });
    assert.equal(xlsxRes.status, 400);
  });

  test('Submission belum dinilai, esai belum dinilai, kelas kosong, filter akademik, dan RBAC', async () => {
    const testClass = await createTestClass('edge', [student]);
    const file = await createFile('edge');
    const m1 = testClass.meetings.find((m) => m.meeting_number === 1);

    // 1. Kelas tanpa aktivitas -> komponen null, final_score null, overall_percentage null
    const emptyRecap = await request(`/api/classes/${testClass.id}/grade-recap`, { token: adminToken });
    assert.equal(emptyRecap.status, 200);
    const emptyRow = (await emptyRecap.json()).data.items[0];
    assert.deepEqual(emptyRow.components, {
      assignment: null,
      quiz: null,
      attendance: null,
      uts: null,
      uas: null,
    });
    assert.equal(emptyRow.final_score, null);
    assert.equal(emptyRow.is_complete, false);

    const emptyProgress = await request(`/api/classes/${testClass.id}/progress`, { token: studentToken });
    assert.equal(emptyProgress.status, 200);
    const emptyProgData = (await emptyProgress.json()).data;
    assert.equal(emptyProgData.items.length, 1);
    assert.equal(emptyProgData.items[0].progress.materials, null);
    assert.equal(emptyProgData.items[0].overall_percentage, null);

    // 2. Submission belum dinilai & esai kuis SUBMITTED -> assignment null, quiz null
    const a1 = await createAssignment(m1.id, 'Tugas Pending', 100);
    await createSubmission({ assignmentId: a1.id, studentId: student.id, fileId: file.id, score: null });

    const q1 = await createQuiz(m1.id, 'Kuis Esai', 'QUIZ');
    await createAttempt(q1.id, student.id, { status: 'SUBMITTED', score: 40 });

    const pendingRecap = await request(`/api/classes/${testClass.id}/grade-recap`, { token: studentToken });
    assert.equal(pendingRecap.status, 200);
    const pendingData = (await pendingRecap.json()).data;
    assert.equal(pendingData.items.length, 1);
    assert.equal(pendingData.items[0].components.assignment, null);
    assert.equal(pendingData.items[0].components.quiz, null);
    assert.equal(pendingData.items[0].final_score, null);

    // Progres mencatat aktivitas yang sudah dikumpulkan/dikerjakan
    const progRes = await request(`/api/classes/${testClass.id}/progress`, { token: lecturerToken });
    assert.equal(progRes.status, 200);
    const progItem = (await progRes.json()).data.items[0];
    assert.equal(progItem.progress.assignments.completed, 1);
    assert.equal(progItem.progress.assignments.total, 1);
    assert.equal(progItem.progress.quizzes.completed, 1);
    assert.equal(progItem.progress.quizzes.total, 1);
    assert.equal(progItem.progress.materials, null);
    assert.equal(progItem.overall_percentage, 100);

    // 3. Filter akademik cocok -> 200; tidak cocok -> 404
    const matchFilter = await request(
      `/api/classes/${testClass.id}/grade-recap?academic_year=2026/2027&semester=ganjil`,
      { token: lecturerToken }
    );
    assert.equal(matchFilter.status, 200);

    const mismatchFilter = await request(
      `/api/classes/${testClass.id}/grade-recap?academic_year=2025/2026&semester=genap`,
      { token: lecturerToken }
    );
    assert.equal(mismatchFilter.status, 404);

    // 4. RBAC: mahasiswa luar kelas 403, dosen non-pengampu 403, mahasiswa export 403
    const outsideRecap = await request(`/api/classes/${testClass.id}/grade-recap`, { token: student2Token });
    assert.equal(outsideRecap.status, 403);

    const outsideProg = await request(`/api/classes/${testClass.id}/progress`, { token: student2Token });
    assert.equal(outsideProg.status, 403);

    const otherLectRecap = await request(`/api/classes/${testClass.id}/grade-recap`, { token: otherLecturerToken });
    assert.equal(otherLectRecap.status, 403);

    const studentExport = await request(`/api/classes/${testClass.id}/grade-recap/export`, { token: studentToken });
    assert.equal(studentExport.status, 403);

    const otherLectExport = await request(`/api/classes/${testClass.id}/grade-recap/export`, { token: otherLecturerToken });
    assert.equal(otherLectExport.status, 403);

    const adminExport = await request(`/api/classes/${testClass.id}/grade-recap/export`, { token: adminToken });
    assert.equal(adminExport.status, 200);
  });

  test('Guard batas baris ekspor CSV, escaping RFC 4180, dan attempt IN_PROGRESS pada progres', async () => {
    const testClass = await createTestClass('guard', [student]);
    const m8 = testClass.meetings.find((m) => m.meeting_number === 8);
    const uts = await createQuiz(m8.id, 'UTS Progress', 'UTS');
    await createAttempt(uts.id, student.id, { status: 'IN_PROGRESS', score: null });

    const progRes = await request(`/api/classes/${testClass.id}/progress`, { token: studentToken });
    assert.equal(progRes.status, 200);
    const progItem = (await progRes.json()).data.items[0];
    assert.equal(progItem.progress.exams.completed, 0);
    assert.equal(progItem.progress.exams.total, 1);
    assert.equal(progItem.progress.materials, null);
    assert.equal(progItem.overall_percentage, 0);

    const recapRes = await request(`/api/classes/${testClass.id}/grade-recap`, { token: studentToken });
    assert.equal(recapRes.status, 200);
    assert.equal((await recapRes.json()).data.items[0].components.uts, null);

    // Escaping RFC 4180 untuk nama yang mengandung koma dan tanda kutip ganda
    const csv = GradeRecapService.formatRecapCsvRows([
      {
        nim: '2024001001',
        full_name: 'Budi, "Santoso"',
        components: { assignment: 80, quiz: null, attendance: 100, uts: 85, uas: null },
        final_score: null,
        eligibility: { uts: { eligible: true }, uas: { eligible: false } },
      },
    ]);
    assert.match(csv, /2024001001,"Budi, ""Santoso""",80,—,100,85,—,—,YA,TIDAK/);

    // Guard batas maksimal 10.000 baris ekspor (Keputusan 8)
    assert.equal(MAX_GRADE_RECAP_EXPORT_ROWS, 10000);
    assert.throws(
      () => GradeRecapService.formatRecapCsvRows(new Array(2), { maxRows: 1 }),
      (err) => err.statusCode === 400
    );
  });
});
