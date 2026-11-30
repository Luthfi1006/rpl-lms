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
  let course;
  let lecturer;
  let admin;
  let student;

  const createdClassIds = [];
  const suffix = `${Date.now()}`.slice(-6);

  const pastIso = (ms) => new Date(Date.now() - ms).toISOString();
  const futureIso = (ms) => new Date(Date.now() + ms).toISOString();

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

  function examPayload(title, overrides = {}) {
    return {
      title,
      instructions: 'Kerjakan seluruh soal.',
      duration_minutes: 90,
      open_at: pastIso(60000),
      close_at: futureIso(3600000),
      ...overrides,
    };
  }

  function quizPayload(title, overrides = {}) {
    return {
      title,
      duration_minutes: 30,
      open_at: pastIso(60000),
      close_at: futureIso(3600000),
      ...overrides,
    };
  }

  function mcOptions(correctIndex = 0) {
    return ['A', 'B', 'C'].map((label, index) => ({
      option_text: `Opsi ${label}`,
      is_correct: index === correctIndex,
    }));
  }

  async function createTestClass(label) {
    const classRecord = await prisma.class.create({
      data: {
        course_id: course.id,
        lecturer_id: lecturer.id,
        name: `TEST-MVP5-P1-${label}-${suffix}`,
        academic_year: '2026/2027',
        semester: 'ganjil',
        meetings: { create: ACADEMIC.generate16Meetings() },
      },
      include: { meetings: { orderBy: { meeting_number: 'asc' } } },
    });
    await prisma.enrollment.create({
      data: { class_id: classRecord.id, student_id: student.id, enrolled_by: admin.id },
    });
    createdClassIds.push(classRecord.id);
    return classRecord;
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

    const [courseRecord, lecturerRecord, adminRecord, studentRecord] = await Promise.all([
      prisma.course.findFirst({ where: { is_active: true } }),
      prisma.dosen.findUnique({ where: { nidn: '198501152010121002' } }),
      prisma.user.findUnique({ where: { username: 'admin' } }),
      prisma.mahasiswa.findUnique({ where: { nim: '2024001001' } }),
    ]);
    course = courseRecord;
    lecturer = lecturerRecord;
    admin = adminRecord;
    student = studentRecord;
    assert.ok(course && lecturer && admin && student);
  });

  after(async () => {
    if (createdClassIds.length > 0) {
      await prisma.class.deleteMany({ where: { id: { in: createdClassIds } } }).catch((error) => {
        console.error('[mvp5-phase1] Gagal membersihkan kelas uji:', error.message);
      });
    }
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  test('CRUD, validasi meeting, duplikasi, soal, publish, RBAC, notifikasi, dan audit', async () => {
    const testClass = await createTestClass('life');
    const regularMeeting = testClass.meetings.find((meeting) => meeting.meeting_number === 3);
    const utsMeeting = testClass.meetings.find((meeting) => meeting.meeting_number === 8);
    const uasMeeting = testClass.meetings.find((meeting) => meeting.meeting_number === 16);

    const regularResponse = await request(`/api/meetings/${regularMeeting.id}/exams`, {
      method: 'POST',
      body: examPayload('Ujian pada pertemuan biasa'),
    });
    assert.equal(regularResponse.status, 400, 'Ujian pada pertemuan reguler harus ditolak');

    const invalidDuration = await request(`/api/meetings/${utsMeeting.id}/exams`, {
      method: 'POST',
      body: examPayload('UTS Durasi Tidak Valid', { duration_minutes: 301 }),
    });
    assert.equal(invalidDuration.status, 400, 'Durasi ujian di atas 300 menit harus ditolak');

    const utsResponse = await request(`/api/meetings/${utsMeeting.id}/exams`, {
      method: 'POST',
      body: examPayload('UTS Pemrograman Web'),
    });
    assert.equal(utsResponse.status, 201);
    const utsExam = (await utsResponse.json()).data;
    assert.equal(utsExam.assessment_type, 'UTS');

    const duplicate = await request(`/api/meetings/${utsMeeting.id}/exams`, {
      method: 'POST',
      body: examPayload('UTS Duplikat'),
    });
    assert.equal(duplicate.status, 409);

    const uasResponse = await request(`/api/meetings/${uasMeeting.id}/exams`, {
      method: 'POST',
      body: examPayload('UAS Pemrograman Web', { duration_minutes: 300 }),
      token: adminToken,
    });
    assert.equal(uasResponse.status, 201);
    const uasExam = (await uasResponse.json()).data;
    assert.equal(uasExam.assessment_type, 'UAS');
    assert.equal(uasExam.duration_minutes, 300, 'Durasi 300 menit harus diterima sesuai kontrak');

    const otherCreate = await request(`/api/meetings/${uasMeeting.id}/exams`, {
      method: 'POST',
      token: otherLecturerToken,
      body: examPayload('Ujian dosen lain'),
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
    assert.ok(notification, 'Notifikasi EXAM_PUBLISHED wajib terkirim saat publish');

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

    // UAS yang dibuat Admin tetap dapat dihapus oleh Admin.
    const deleteUas = await request(`/api/exams/${uasExam.id}`, { method: 'DELETE', token: adminToken });
    assert.equal(deleteUas.status, 200);
  });

  test('P1: UTS/UAS terisolasi dari endpoint kuis dan timeline', async () => {
    const testClass = await createTestClass('iso');
    const regularMeeting = testClass.meetings.find((meeting) => meeting.meeting_number === 3);
    const utsMeeting = testClass.meetings.find((meeting) => meeting.meeting_number === 8);

    const utsResponse = await request(`/api/meetings/${utsMeeting.id}/exams`, {
      method: 'POST',
      body: examPayload('UTS Isolasi'),
    });
    assert.equal(utsResponse.status, 201);
    const exam = (await utsResponse.json()).data;

    const quizResponse = await request(`/api/meetings/${regularMeeting.id}/quizzes`, {
      method: 'POST',
      body: quizPayload('Kuis Reguler Isolasi'),
    });
    assert.equal(quizResponse.status, 201, 'Kuis reguler harus dapat dibuat pada pertemuan reguler');
    const quiz = (await quizResponse.json()).data;

    const quizQuestion = await request(`/api/quizzes/${quiz.id}/questions`, {
      method: 'POST',
      body: {
        question_text: 'Pilih satu jawaban benar',
        type: 'MULTIPLE_CHOICE',
        points: 1,
        options: mcOptions(0),
      },
    });
    assert.equal(quizQuestion.status, 201);

    const publishQuiz = await request(`/api/quizzes/${quiz.id}/publish`, {
      method: 'PATCH',
      body: { is_published: true },
    });
    assert.equal(publishQuiz.status, 200);

    // Ujian harus terbit + berisi soal agar menjadi kandidat kebocoran timeline.
    const examQuestion = await request(`/api/exams/${exam.id}/questions`, {
      method: 'POST',
      body: {
        question_text: 'Soal UTS isolasi',
        type: 'MULTIPLE_CHOICE',
        points: 10,
        options: mcOptions(1),
      },
    });
    assert.equal(examQuestion.status, 201);
    const publishExam = await request(`/api/exams/${exam.id}/publish`, {
      method: 'PATCH',
      body: { is_published: true },
    });
    assert.equal(publishExam.status, 200);

    for (const [label, token] of [['dosen', lecturerToken], ['mahasiswa', studentToken]]) {
      const listResponse = await request(`/api/classes/${testClass.id}/quizzes`, { token });
      assert.equal(listResponse.status, 200);
      const quizzes = (await listResponse.json()).data;
      const ids = quizzes.map((item) => item.id);
      assert.ok(ids.includes(quiz.id), `Daftar kuis (${label}) harus memuat kuis reguler`);
      assert.ok(!ids.includes(exam.id), `Daftar kuis (${label}) tidak boleh memuat UTS`);
    }

    const quizEndpointsOnExam = [
      ['GET', `/api/quizzes/${exam.id}`, lecturerToken],
      ['GET', `/api/quizzes/${exam.id}`, studentToken],
      ['POST', `/api/quizzes/${exam.id}/attempts`, studentToken],
      ['GET', `/api/quizzes/${exam.id}/attempts`, lecturerToken],
      ['GET', `/api/quizzes/${exam.id}/attempts/export`, lecturerToken],
      ['PUT', `/api/quizzes/${exam.id}`, lecturerToken],
      ['PATCH', `/api/quizzes/${exam.id}/publish`, lecturerToken],
      ['DELETE', `/api/quizzes/${exam.id}`, lecturerToken],
      ['POST', `/api/quizzes/${exam.id}/questions`, lecturerToken],
    ];
    for (const [method, path, token] of quizEndpointsOnExam) {
      let body;
      if (method === 'PUT') body = { title: 'Tidak boleh' };
      else if (path.endsWith('/publish')) body = { is_published: true };
      else if (path.endsWith('/questions')) {
        body = { question_text: 'Tidak boleh', type: 'MULTIPLE_CHOICE', options: mcOptions(0) };
      }
      const response = await request(path, { method, token, body });
      assert.equal(response.status, 404, `${method} ${path} pada ID ujian harus 404`);
    }

    for (const [method, path] of [
      ['GET', `/api/exams/${quiz.id}`],
      ['PUT', `/api/exams/${quiz.id}`],
      ['DELETE', `/api/exams/${quiz.id}`],
    ]) {
      const response = await request(path, {
        method,
        token: lecturerToken,
        body: method === 'PUT' ? { title: 'Tidak boleh' } : undefined,
      });
      assert.equal(response.status, 404, `${method} ${path} pada ID kuis harus 404`);
    }

    // Endpoint attempt kuis juga harus menolak attempt milik ujian.
    const examAttempt = await prisma.quizAttempt.create({
      data: {
        quiz_id: exam.id,
        student_id: student.id,
        deadline_at: new Date(Date.now() + 3600000),
      },
    });
    const attemptEndpointsOnExam = [
      ['GET', `/api/quiz-attempts/${examAttempt.id}`, studentToken, undefined],
      [
        'PUT',
        `/api/quiz-attempts/${examAttempt.id}/answers`,
        studentToken,
        { answers: [{ question_id: exam.id, answer_text: 'Tidak boleh' }] },
      ],
      ['POST', `/api/quiz-attempts/${examAttempt.id}/submit`, studentToken, undefined],
      [
        'PUT',
        `/api/quiz-attempts/${examAttempt.id}/grade`,
        lecturerToken,
        { answers: [{ answer_id: exam.id, points_awarded: 1 }] },
      ],
    ];
    for (const [method, path, token, body] of attemptEndpointsOnExam) {
      const response = await request(path, { method, token, body });
      assert.equal(response.status, 404, `${method} ${path} pada attempt ujian harus 404`);
    }
    await prisma.quizAttempt.delete({ where: { id: examAttempt.id } });

    const quizOnExamMeeting = await request(`/api/meetings/${utsMeeting.id}/quizzes`, {
      method: 'POST',
      body: quizPayload('Kuis di pertemuan ujian'),
    });
    assert.equal(quizOnExamMeeting.status, 400, 'Kuis reguler tidak boleh dibuat pada pertemuan ujian');

    const timelineFrom = new Date(Date.now() - 86400000).toISOString();
    const timelineResponse = await request(
      `/api/timeline?types=QUIZ&limit=100&from=${encodeURIComponent(timelineFrom)}`,
      { token: studentToken }
    );
    assert.equal(timelineResponse.status, 200);
    const timelineItems = (await timelineResponse.json()).data;
    const quizTimelineIds = timelineItems
      .filter((item) => item.type === 'QUIZ')
      .map((item) => item.id);
    assert.ok(quizTimelineIds.includes(quiz.id), 'Timeline QUIZ harus memuat kuis reguler');
    assert.ok(!quizTimelineIds.includes(exam.id), 'Timeline QUIZ tidak boleh memuat UTS');

    const cleanupQuiz = await request(`/api/quizzes/${quiz.id}`, { method: 'DELETE' });
    assert.equal(cleanupQuiz.status, 200);
    const cleanupExam = await request(`/api/exams/${exam.id}`, { method: 'DELETE' });
    assert.equal(cleanupExam.status, 200);
  });

  test('P2: mutasi ujian diblokir setelah ada attempt dan unpublish ditolak', async () => {
    const testClass = await createTestClass('mut');
    const utsMeeting = testClass.meetings.find((meeting) => meeting.meeting_number === 8);

    const createResponse = await request(`/api/meetings/${utsMeeting.id}/exams`, {
      method: 'POST',
      body: examPayload('UTS Mutasi'),
    });
    assert.equal(createResponse.status, 201);
    const exam = (await createResponse.json()).data;

    const addQuestion = await request(`/api/exams/${exam.id}/questions`, {
      method: 'POST',
      body: { question_text: 'Soal mutasi', type: 'MULTIPLE_CHOICE', points: 5, options: mcOptions(0) },
    });
    assert.equal(addQuestion.status, 201);
    const question = (await addQuestion.json()).data;

    const publish = await request(`/api/exams/${exam.id}/publish`, {
      method: 'PATCH',
      body: { is_published: true },
    });
    assert.equal(publish.status, 200);

    const attempt = await prisma.quizAttempt.create({
      data: {
        quiz_id: exam.id,
        student_id: student.id,
        deadline_at: new Date(Date.now() + 3600000),
      },
    });

    const blockedMutations = [
      ['PUT', `/api/exams/${exam.id}`, { title: 'Revisi setelah attempt' }],
      ['PATCH', `/api/exams/${exam.id}/publish`, { is_published: false }],
      ['POST', `/api/exams/${exam.id}/questions`, { question_text: 'Soal baru', type: 'MULTIPLE_CHOICE', options: mcOptions(0) }],
      ['PUT', `/api/exams/${exam.id}/questions/${question.id}`, { question_text: 'Revisi soal' }],
      ['DELETE', `/api/exams/${exam.id}/questions/${question.id}`, undefined],
      ['DELETE', `/api/exams/${exam.id}`, undefined],
    ];
    for (const [method, path, body] of blockedMutations) {
      const response = await request(path, { method, body });
      assert.equal(response.status, 409, `${method} ${path} harus 409 setelah ada attempt`);
    }

    const stillPublished = await prisma.quiz.findUnique({ where: { id: exam.id } });
    assert.equal(stillPublished.is_published, true, 'Unpublish yang ditolak tidak boleh mengubah status');

    await prisma.quizAttempt.delete({ where: { id: attempt.id } });
    const allowedAgain = await request(`/api/exams/${exam.id}`, {
      method: 'PUT',
      body: { title: 'UTS Mutasi Revisi' },
    });
    assert.equal(allowedAgain.status, 200);

    const cleanup = await request(`/api/exams/${exam.id}`, { method: 'DELETE' });
    assert.equal(cleanup.status, 200);
  });

  test('P2: update soal memvalidasi integritas opsi, termasuk ujian terbit', async () => {
    const testClass = await createTestClass('soal');
    const utsMeeting = testClass.meetings.find((meeting) => meeting.meeting_number === 8);

    const createResponse = await request(`/api/meetings/${utsMeeting.id}/exams`, {
      method: 'POST',
      body: examPayload('UTS Validasi Soal'),
    });
    assert.equal(createResponse.status, 201);
    const exam = (await createResponse.json()).data;

    const addMc = await request(`/api/exams/${exam.id}/questions`, {
      method: 'POST',
      body: { question_text: 'Soal pilihan ganda', type: 'MULTIPLE_CHOICE', points: 10, options: mcOptions(0) },
    });
    assert.equal(addMc.status, 201);
    const mcQuestion = (await addMc.json()).data;

    const addEssay = await request(`/api/exams/${exam.id}/questions`, {
      method: 'POST',
      body: { question_text: 'Soal esai', type: 'ESSAY', points: 5, answer_key: 'Kunci esai' },
    });
    assert.equal(addEssay.status, 201);
    const essayQuestion = (await addEssay.json()).data;

    const invalidOptions = [
      ['tanpa opsi', []],
      ['hanya satu opsi', [{ option_text: 'A', is_correct: true }]],
      ['dua kunci benar', [
        { option_text: 'A', is_correct: true },
        { option_text: 'B', is_correct: true },
      ]],
      ['tanpa kunci benar', [
        { option_text: 'A', is_correct: false },
        { option_text: 'B', is_correct: false },
      ]],
    ];
    for (const [label, options] of invalidOptions) {
      const response = await request(`/api/exams/${exam.id}/questions/${mcQuestion.id}`, {
        method: 'PUT',
        body: { options },
      });
      assert.equal(response.status, 400, `Update opsi (${label}) harus ditolak 400`);
    }

    const essayWithOptions = await request(`/api/exams/${exam.id}/questions/${essayQuestion.id}`, {
      method: 'PUT',
      body: {
        options: [
          { option_text: 'A', is_correct: true },
          { option_text: 'B', is_correct: false },
        ],
      },
    });
    assert.equal(essayWithOptions.status, 400, 'Soal esai tidak boleh memiliki opsi jawaban');

    const validUpdate = await request(`/api/exams/${exam.id}/questions/${mcQuestion.id}`, {
      method: 'PUT',
      body: {
        question_text: 'Soal pilihan ganda revisi',
        options: [
          { option_text: 'A', is_correct: false },
          { option_text: 'B', is_correct: true },
          { option_text: 'C', is_correct: false },
        ],
      },
    });
    assert.equal(validUpdate.status, 200);
    const updatedQuestion = (await validUpdate.json()).data;
    assert.equal(updatedQuestion.options.length, 3);
    assert.equal(updatedQuestion.options.filter((option) => option.is_correct).length, 1);

    const publish = await request(`/api/exams/${exam.id}/publish`, {
      method: 'PATCH',
      body: { is_published: true },
    });
    assert.equal(publish.status, 200);

    const publishedInvalidUpdate = await request(`/api/exams/${exam.id}/questions/${mcQuestion.id}`, {
      method: 'PUT',
      body: {
        options: [
          { option_text: 'A', is_correct: true },
          { option_text: 'B', is_correct: true },
        ],
      },
    });
    assert.equal(publishedInvalidUpdate.status, 400, 'Ujian terbit tidak boleh menjadi tidak valid');

    const detail = await request(`/api/exams/${exam.id}`);
    assert.equal(detail.status, 200);
    const reloaded = (await detail.json()).data.questions.find((item) => item.id === mcQuestion.id);
    assert.equal(
      reloaded.options.filter((option) => option.is_correct).length,
      1,
      'Penolakan update tidak boleh mengubah data soal'
    );

    const deleteQuestion = await request(`/api/exams/${exam.id}/questions/${essayQuestion.id}`, {
      method: 'DELETE',
    });
    assert.equal(deleteQuestion.status, 200);
    assert.ok(await prisma.auditLog.findFirst({
      where: { entity: 'exams', action: 'UPDATE_EXAM_QUESTION', entity_id: exam.id },
    }));
    assert.ok(await prisma.auditLog.findFirst({
      where: { entity: 'exams', action: 'DELETE_EXAM_QUESTION', entity_id: exam.id },
    }));

    const deleteExam = await request(`/api/exams/${exam.id}`, { method: 'DELETE' });
    assert.equal(deleteExam.status, 200);
  });

  test('P2: pembuatan UTS paralel tetap menghasilkan tepat satu ujian', async () => {
    const testClass = await createTestClass('par');
    const utsMeeting = testClass.meetings.find((meeting) => meeting.meeting_number === 8);

    const responses = await Promise.all([
      request(`/api/meetings/${utsMeeting.id}/exams`, {
        method: 'POST',
        body: examPayload('UTS Paralel A'),
      }),
      request(`/api/meetings/${utsMeeting.id}/exams`, {
        method: 'POST',
        body: examPayload('UTS Paralel B'),
      }),
    ]);
    const statuses = responses.map((response) => response.status).sort();
    assert.deepEqual(statuses, [201, 409], `Status paralel harus [201, 409]; didapat [${statuses.join(', ')}]`);

    const count = await prisma.quiz.count({
      where: { assessment_type: 'UTS', meeting: { class_id: testClass.id } },
    });
    assert.equal(count, 1, 'Hanya satu UTS yang boleh tersimpan');

    const sequentialDuplicate = await request(`/api/meetings/${utsMeeting.id}/exams`, {
      method: 'POST',
      body: examPayload('UTS Duplikat Sekuensial'),
    });
    assert.equal(sequentialDuplicate.status, 409);

    const created = await prisma.quiz.findFirst({
      where: { assessment_type: 'UTS', meeting: { class_id: testClass.id } },
    });
    const cleanup = await request(`/api/exams/${created.id}`, { method: 'DELETE' });
    assert.equal(cleanup.status, 200);
  });
});
