import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import prisma from '../src/config/prisma.js';
import { cleanupTestArtifacts } from './setup.js';
import { ACADEMIC } from '../src/constants/academic.js';

describe('Fase 1 MVP 5: Manajemen UTS/UAS', () => {
  let server;
  let baseUrl;
  let adminToken;
  let lecturerToken;
  let otherLecturerToken;
  let studentToken;
  let outsideToken;
  let testClass;
  let lecturer;
  let admin;
  let student;
  let utsExam;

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

  before(async () => {
    await cleanupTestArtifacts(prisma);
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    [adminToken, lecturerToken, otherLecturerToken, studentToken, outsideToken] =
      await Promise.all([
        login('admin'),
        login('198501152010121002'),
        login('199003202015042001'),
        login('2024001001'),
        login('2024001002'),
      ]);

    const [course, lecturerRecord, adminRecord, studentRecord] = await Promise.all([
      prisma.course.findFirst({ where: { is_active: true } }),
      prisma.dosen.findUnique({ where: { nidn: '198501152010121002' } }),
      prisma.user.findUnique({ where: { username: 'admin' } }),
      prisma.mahasiswa.findUnique({ where: { nim: '2024001001' } }),
    ]);
    lecturer = lecturerRecord;
    admin = adminRecord;
    student = studentRecord;
    assert.ok(course && lecturer && admin && student);

    testClass = await prisma.class.create({
      data: {
        course_id: course.id,
        lecturer_id: lecturer.id,
        name: `TEST-MVP5-P1-${suffix}`,
        academic_year: '2026/2027',
        semester: 'ganjil',
        meetings: { create: ACADEMIC.generate16Meetings() },
      },
      include: { meetings: { orderBy: { meeting_number: 'asc' } } },
    });
    await prisma.enrollment.create({
      data: {
        class_id: testClass.id,
        student_id: student.id,
        enrolled_by: admin.id,
      },
    });
  });

  after(async () => {
    if (testClass) {
      await prisma.quiz.deleteMany({ where: { meeting: { class_id: testClass.id } } });
      await prisma.class.delete({ where: { id: testClass.id } }).catch(() => {});
    }
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  test('CRUD, validasi meeting, duplikasi, soal, publish, RBAC, notifikasi, dan audit', async () => {
    const regularMeeting = testClass.meetings.find((meeting) => meeting.meeting_number === 3);
    const utsMeeting = testClass.meetings.find((meeting) => meeting.meeting_number === 8);
    const uasMeeting = testClass.meeting_id
      ? null
      : testClass.meetings.find((meeting) => meeting.meeting_number === 16);

    const regularPayload = {
      title: 'Ujian pada pertemuan biasa',
      duration_minutes: 90,
      open_at: new Date(Date.now() - 60000).toISOString(),
      close_at: new Date(Date.now() + 3600000).toISOString(),
    };
    const regularResponse = await request(`/api/meetings/${regularMeeting.id}/exams`, {
      method: 'POST',
      body: regularPayload,
    });
    assert.equal(regularResponse.status, 400);

    const utsPayload = {
      title: 'UTS Pemrograman Web',
      instructions: 'Kerjakan seluruh soal.',
      duration_minutes: 90,
      open_at: new Date(Date.now() - 60000).toISOString(),
      close_at: new Date(Date.now() + 3600000).toISOString(),
    };
    const utsResponse = await request(`/api/meetings/${utsMeeting.id}/exams`, {
      method: 'POST',
      body: utsPayload,
    });
    assert.equal(utsResponse.status, 201);
    utsExam = (await utsResponse.json()).data;
    assert.equal(utsExam.assessment_type, 'UTS');

    const duplicate = await request(`/api/meetings/${utsMeeting.id}/exams`, {
      method: 'POST',
      body: { ...utsPayload, title: 'UTS Duplikat' },
    });
    assert.equal(duplicate.status, 409);

    const uasPayload = { ...utsPayload, title: 'UAS Pemrograman Web' };
    const uasResponse = await request(`/api/meetings/${uasMeeting.id}/exams`, {
      method: 'POST',
      body: uasPayload,
      token: adminToken,
    });
    assert.equal(uasResponse.status, 201);
    const uasExam = (await uasResponse.json()).data;
    assert.equal(uasExam.assessment_type, 'UAS');

    const otherCreate = await request(`/api/meetings/${uasMeeting.id}/exams`, {
      method: 'POST',
      token: otherLecturerToken,
      body: { ...utsPayload, title: 'Ujian dosen lain' },
    });
    assert.equal(otherCreate.status, 403);

    const publishWithoutQuestion = await request(`/api/exams/${utsExam.id}/publish`, {
      method: 'PATCH',
      body: { is_published: true },
    });
    assert.equal(publishWithoutQuestion.status, 400);

    const addQuestion = await request(`/api/exams/${utsExam.id}/questions`, {
      method: 'POST',
      body: {
        question_text: 'Apa kepanjangan HTTP?',
        type: 'MULTIPLE_CHOICE',
        points: 20,
        options: [
          { option_text: 'HyperText Transfer Protocol', is_correct: true },
          { option_text: 'Hyperlink Text Program', is_correct: false },
          { option_text: 'High Transfer Protocol', is_correct: false },
        ],
      },
    });
    assert.equal(addQuestion.status, 201);
    const question = (await addQuestion.json()).data;

    const publish = await request(`/api/exams/${utsExam.id}/publish`, {
      method: 'PATCH',
      body: { is_published: true },
    });
    assert.equal(publish.status, 200);

    const studentDetail = await request(`/api/exams/${utsExam.id}`, { token: studentToken });
    assert.equal(studentDetail.status, 200);
    const studentExam = (await studentDetail.json()).data;
    assert.equal(studentExam.questions[0].id, question.id);
    assert.ok(!('answer_key' in studentExam.questions[0]));
    assert.ok(!('is_correct' in studentExam.questions[0].options[0]));

    const studentList = await request(`/api/classes/${testClass.id}/exams`, { token: studentToken });
    assert.equal(studentList.status, 200);
    const studentExams = (await studentList.json()).data;
    assert.ok(studentExams.some((exam) => exam.id === utsExam.id));

    const outsideDetail = await request(`/api/exams/${utsExam.id}`, { token: outsideToken });
    assert.equal(outsideDetail.status, 403);

    const update = await request(`/api/exams/${utsExam.id}`, {
      method: 'PUT',
      body: { title: 'UTS Pemrograman Web - Revisi' },
    });
    assert.equal(update.status, 200);

    const otherUpdate = await request(`/api/exams/${utsExam.id}`, {
      method: 'PUT',
      token: otherLecturerToken,
      body: { title: 'Tidak boleh' },
    });
    assert.equal(otherUpdate.status, 403);

    const notification = await prisma.notification.findFirst({
      where: { type: 'EXAM_PUBLISHED', dedupe_key: `exam:${utsExam.id}:published` },
    });
    assert.ok(notification);

    for (const action of ['CREATE_EXAM', 'PUBLISH_EXAM', 'CREATE_EXAM_QUESTION', 'UPDATE_EXAM']) {
      assert.ok(await prisma.auditLog.findFirst({
        where: { entity: 'exams', action, entity_id: utsExam.id },
      }), `Audit ${action} harus ada`);
    }

    const deleteExam = await request(`/api/exams/${utsExam.id}`, { method: 'DELETE' });
    assert.equal(deleteExam.status, 200);
    assert.ok(await prisma.auditLog.findFirst({
      where: { entity: 'exams', action: 'DELETE_EXAM', entity_id: utsExam.id },
    }));
  });
});
