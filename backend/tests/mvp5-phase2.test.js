import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import prisma from '../src/config/prisma.js';
import { cleanupTestArtifacts } from './setup.js';
import { ACADEMIC } from '../src/constants/academic.js';
import { ConfigService } from '../src/modules/config/config.service.js';
import { CONFIG_KEYS } from '../src/constants/config.js';

describe('Fase 2 MVP 5: Gatekeeping & Pelaksanaan Ujian', () => {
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
  let initialThresholdValue = null;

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

  async function setThresholdViaApi(value) {
    const res = await request('/api/admin/config', {
      method: 'PUT',
      token: adminToken,
      body: { attendance: { threshold_percentage: value } },
    });
    assert.equal(res.status, 200);
  }

  async function createTestClass(label, { enrollStudent2 = false } = {}) {
    const classRecord = await prisma.class.create({
      data: {
        course_id: course.id,
        lecturer_id: lecturer.id,
        name: `TEST-MVP5-P2-${label}-${suffix}`,
        academic_year: '2026/2027',
        semester: 'ganjil',
        meetings: { create: ACADEMIC.generate16Meetings() },
      },
      include: { meetings: { orderBy: { meeting_number: 'asc' } } },
    });
    await prisma.enrollment.create({
      data: { class_id: classRecord.id, student_id: student.id, enrolled_by: admin.id },
    });
    if (enrollStudent2) {
      await prisma.enrollment.create({
        data: { class_id: classRecord.id, student_id: student2.id, enrolled_by: admin.id },
      });
    }
    createdClassIds.push(classRecord.id);
    return classRecord;
  }

  async function seedSessions(meetings, meetingNumbers, presentCountsForStudent1) {
    const sessions = [];
    for (let i = 0; i < meetingNumbers.length; i++) {
      const mNum = meetingNumbers[i];
      const meeting = meetings.find((m) => m.meeting_number === mNum);
      assert.ok(meeting);
      const session = await prisma.attendanceSession.create({
        data: {
          meeting_id: meeting.id,
          status: 'CLOSED',
          opened_at: new Date(Date.now() - 7200000),
          closed_at: new Date(Date.now() - 3600000),
        },
      });
      sessions.push(session);
      const status = i < presentCountsForStudent1 ? 'HADIR' : 'ALPA';
      await prisma.attendanceRecord.create({
        data: { session_id: session.id, student_id: student.id, status },
      });
    }
    return sessions;
  }

  async function createPublishedExam(meetingId, title, questions) {
    const createRes = await request(`/api/meetings/${meetingId}/exams`, {
      method: 'POST',
      body: {
        title,
        instructions: 'Baca instruksi dengan cermat.',
        duration_minutes: 90,
        open_at: pastIso(60000),
        close_at: futureIso(3600000),
      },
    });
    assert.equal(createRes.status, 201);
    const exam = (await createRes.json()).data;

    const addedQuestions = [];
    for (const q of questions) {
      const qRes = await request(`/api/exams/${exam.id}/questions`, {
        method: 'POST',
        body: q,
      });
      assert.equal(qRes.status, 201);
      addedQuestions.push((await qRes.json()).data);
    }

    const pubRes = await request(`/api/exams/${exam.id}/publish`, {
      method: 'PATCH',
      body: { is_published: true },
    });
    assert.equal(pubRes.status, 200);
    return { exam, questions: addedQuestions };
  }

  before(async () => {
    await cleanupTestArtifacts(prisma);
    const initialRecord = await prisma.systemConfig.findUnique({
      where: { key: CONFIG_KEYS.ATTENDANCE_THRESHOLD },
    });
    initialThresholdValue = initialRecord ? initialRecord.value : null;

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

    await setThresholdViaApi(70);
  });

  after(async () => {
    if (initialThresholdValue === null) {
      await prisma.systemConfig
        .deleteMany({ where: { key: CONFIG_KEYS.ATTENDANCE_THRESHOLD } })
        .catch(() => {});
    } else {
      await prisma.systemConfig
        .upsert({
          where: { key: CONFIG_KEYS.ATTENDANCE_THRESHOLD },
          update: { value: initialThresholdValue },
          create: { key: CONFIG_KEYS.ATTENDANCE_THRESHOLD, value: initialThresholdValue },
        })
        .catch(() => {});
    }
    ConfigService.invalidateCache();

    if (createdClassIds.length > 0) {
      await prisma.class.deleteMany({ where: { id: { in: createdClassIds } } }).catch((err) => {
        console.error('[mvp5-phase2] Gagal membersihkan kelas uji:', err.message);
      });
    }
    if (server) await new Promise((resolve) => server.close(resolve));
  });
  test('Eligibility endpoint: RBAC, 0 sesi, dan batas kehadiran', async () => {
    const testClass = await createTestClass('elig');
    const utsMeeting = testClass.meetings.find((m) => m.meeting_number === 8);
    const { exam } = await createPublishedExam(utsMeeting.id, 'UTS Eligibility Test', [
      {
        question_text: 'Soal 1',
        type: 'MULTIPLE_CHOICE',
        points: 10,
        options: [
          { option_text: 'A', is_correct: true },
          { option_text: 'B', is_correct: false },
        ],
      },
    ]);

    // 1. 0 sesi -> tidak eligible
    const mhsElig0 = await request(
      `/api/classes/${testClass.id}/exams/${exam.id}/eligibility`,
      { token: studentToken }
    );
    assert.equal(mhsElig0.status, 200);
    const body0 = await mhsElig0.json();
    assert.equal(body0.data.eligible, false);
    assert.equal(body0.data.total_sessions, 0);
    assert.equal(body0.data.reason, 'Belum ada sesi presensi');

    // 2. Mahasiswa luar kelas -> 403
    const outsideElig = await request(
      `/api/classes/${testClass.id}/exams/${exam.id}/eligibility`,
      { token: student2Token }
    );
    assert.equal(outsideElig.status, 403);

    // 3. Dosen tanpa student_id -> 400
    const dosenNoParam = await request(
      `/api/classes/${testClass.id}/exams/${exam.id}/eligibility`,
      { token: lecturerToken }
    );
    assert.equal(dosenNoParam.status, 400);

    // 4. Dosen dengan student_id -> 200
    const dosenWithParam = await request(
      `/api/classes/${testClass.id}/exams/${exam.id}/eligibility?student_id=${student.id}`,
      { token: lecturerToken }
    );
    assert.equal(dosenWithParam.status, 200);
    assert.equal((await dosenWithParam.json()).data.student_id, student.id);

    // 5. Seed 7 sesi reguler (P-1..P-7) dengan 7 HADIR -> 100% eligible.
    await seedSessions(testClass.meetings, [1, 2, 3, 4, 5, 6, 7], 7);
    const fullAttendance = await request(
      `/api/classes/${testClass.id}/exams/${exam.id}/eligibility`,
      { token: studentToken }
    );
    assert.equal(fullAttendance.status, 200);
    const fullAttendanceBody = (await fullAttendance.json()).data;
    assert.equal(fullAttendanceBody.attended, 7);
    assert.equal(fullAttendanceBody.total_sessions, 7);
    assert.equal(fullAttendanceBody.attendance_percentage, 100);
    assert.equal(fullAttendanceBody.eligible, true);
    assert.equal(fullAttendanceBody.reason, null);
  });

  test('Gatekeeping 403 fail-closed (0 sesi, < 70%, >= 70%), perubahan ambang Admin, dan start paralel (P2002)', async () => {
    const testClass = await createTestClass('gate');
    const utsMeeting = testClass.meetings.find((m) => m.meeting_number === 8);
    const { exam } = await createPublishedExam(utsMeeting.id, 'UTS Gatekeeping', [
      {
        question_text: 'Apa ibukota Indonesia?',
        type: 'MULTIPLE_CHOICE',
        points: 10,
        options: [
          { option_text: 'Jakarta', is_correct: true },
          { option_text: 'Bandung', is_correct: false },
        ],
      },
    ]);

    // A. 0 sesi -> 403 fail-closed
    const lock0 = await request(`/api/exams/${exam.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(lock0.status, 403);
    const lock0Json = await lock0.json();
    assert.match(lock0Json.message, /Akses ujian terkunci.*0%.*70%/);
    assert.equal(lock0Json.data.eligible, false);
    assert.equal(lock0Json.data.total_sessions, 0);

    // B. Seed 3 sesi pada P-1..P-3 dengan 2 HADIR (66.67% < 70%) -> 403 fail-closed
    await seedSessions(testClass.meetings, [1, 2, 3], 2);
    const lock66 = await request(`/api/exams/${exam.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(lock66.status, 403);
    const lock66Json = await lock66.json();
    assert.match(lock66Json.message, /Akses ujian terkunci.*66\.67%.*70%/);
    assert.equal(lock66Json.data.eligible, false);
    assert.equal(lock66Json.data.sessions_needed, 1);
    assert.equal(lock66Json.data.shortfall_percentage, 3.33);

    // C. Tambah 4 sesi lagi (P-4..P-7) dengan 3 HADIR -> total 5/7 = 71.43% >= 70%
    // Atau ubah presensi P-3 ke HADIR -> 3/3 = 100% -> mari gunakan P-4..P-7 untuk tepat 5/7 (71.43%)
    // Untuk menguji tepat 70.00%, kita buat pertemuan 1..7 + 9.. tidak, P<8 maksimal 7 pertemuan reguler.
    // Jadi kita uji: pada 3 sesi, 2/3 = 66.67%, lalu P-4..P-7 ditambah: P-4,P-5,P-6 HADIR, P-7 ALPA -> 5/7 = 71.43%.
    // Tepat batas 70%: set threshold via Admin ke 70, atau tambah P-4..P-7 dengan total 5/7 lalu set threshold ke 71?
    // Lebih rapi: set record P-3 menjadi HADIR pada test terpisah, dan di sini uji:
    // 1. Admin ubah ambang ke 66 -> 66.67% eligible!
    // 2. Uji start paralel (2 request bersamaan) -> 1 attempt & 1 audit log.
    // 3. Admin naikkan ambang ke 80 -> attempt IN_PROGRESS terkunci 403 saat akses/autosave!
    await setThresholdViaApi(66);

    const [p1, p2] = await Promise.all([
      request(`/api/exams/${exam.id}/attempts`, { method: 'POST', token: studentToken }),
      request(`/api/exams/${exam.id}/attempts`, { method: 'POST', token: studentToken }),
    ]);
    const statuses = [p1.status, p2.status].sort((a, b) => a - b);
    assert.ok(
      (statuses[0] === 200 && statuses[1] === 201) || (statuses[0] === 201 && statuses[1] === 201),
      `Ekspektasi 201+200 pada start paralel, didapat ${statuses.join(', ')}`
    );
    const attemptBody = await p1.json();
    const attemptId = attemptBody.data.attempt.id;

    // Verifikasi hanya 1 attempt & 1 audit log START_EXAM_ATTEMPT
    const attemptCount = await prisma.quizAttempt.count({
      where: { quiz_id: exam.id, student_id: student.id },
    });
    assert.equal(attemptCount, 1);
    const startAudits = await prisma.auditLog.count({
      where: { entity: 'exams', action: 'START_EXAM_ATTEMPT', entity_id: exam.id },
    });
    assert.equal(startAudits, 1, 'Start paralel tidak boleh menggandakan audit log');

    // Verifikasi kunci jawaban tidak dikirim saat IN_PROGRESS
    assert.equal(attemptBody.data.questions[0].options[0].is_correct, undefined);

    // Admin menaikkan ambang menjadi 80% -> mahasiswa 66.67% langsung terkunci saat melanjutkan IN_PROGRESS
    await setThresholdViaApi(80);
    const blockedGet = await request(`/api/exam-attempts/${attemptId}`, { token: studentToken });
    assert.equal(blockedGet.status, 403);
    const blockedStart = await request(`/api/exams/${exam.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(blockedStart.status, 403);

    // Kembalikan ambang ke 66% lalu lanjutkan attempt -> 200 OK
    await setThresholdViaApi(66);
    const resumed = await request(`/api/exams/${exam.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(resumed.status, 200);
    await setThresholdViaApi(70);
  });

  test('Tepat batas 70.00% vs 69.99% lewat ambang dinamis dan end-to-end autosave, submit, grading esai (R-01), roster, CSV, dan audit', async () => {
    const testClass = await createTestClass('e2e', { enrollStudent2: true });
    const utsMeeting = testClass.meetings.find((m) => m.meeting_number === 8);

    // Buat ujian dengan 1 PG (40 poin) + 2 Esai (30 poin + 30 poin) = 100 poin total
    const { exam, questions } = await createPublishedExam(utsMeeting.id, 'UTS Full End-to-End', [
      {
        question_text: '2 + 2 = ?',
        type: 'MULTIPLE_CHOICE',
        points: 40,
        options: [
          { option_text: '4', is_correct: true },
          { option_text: '5', is_correct: false },
        ],
      },
      {
        question_text: 'Jelaskan konsep REST API.',
        type: 'ESSAY',
        points: 30,
        answer_key: 'Representational State Transfer',
      },
      {
        question_text: 'Jelaskan peran HTTP status 403.',
        type: 'ESSAY',
        points: 30,
        answer_key: 'Forbidden',
      },
    ]);

    const mcQ = questions[0];
    const essayQ1 = questions[1];
    const essayQ2 = questions[2];
    const correctOption = mcQ.options.find((o) => o.is_correct);

    // Uji 7/10 = 70.00% tepat pada UAS dengan ambang default 70 (memakai 10 pertemuan reguler sebelum P-16)
    const uasClass = await createTestClass('exact70');
    const uasMeeting = uasClass.meetings.find((m) => m.meeting_number === 16);
    const { exam: uasExact } = await createPublishedExam(uasMeeting.id, 'UAS Tepat 70 Persen', [
      {
        question_text: 'Soal batas 70%',
        type: 'MULTIPLE_CHOICE',
        points: 10,
        options: [
          { option_text: 'Ya', is_correct: true },
          { option_text: 'Tidak', is_correct: false },
        ],
      },
    ]);
    await seedSessions(uasClass.meetings, [1, 2, 3, 4, 5, 6, 7, 9, 10, 11], 7);
    const exact70Res = await request(`/api/exams/${uasExact.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(exact70Res.status, 201, 'Kehadiran tepat 70.00% pada ambang 70 wajib diizinkan');

    // Seed 5 sesi (P-1..P-5) dengan 3 HADIR -> 60.00%
    await seedSessions(testClass.meetings, [1, 2, 3, 4, 5], 3);
    // Uji batas tepat inklusif (60% pada threshold 60 -> eligible, threshold 61 -> ditolak)
    await setThresholdViaApi(61);
    const blockedAt61 = await request(`/api/exams/${exam.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(blockedAt61.status, 403);

    await setThresholdViaApi(60);
    const startRes = await request(`/api/exams/${exam.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(startRes.status, 201);
    const attemptData = (await startRes.json()).data;
    const attemptId = attemptData.attempt.id;
    assert.ok(attemptData.attempt.remaining_seconds > 0);

    // Autosave hanya PG dan Esai 1 (Esai 2 sengaja dikosongkan -> R-01)
    const saveRes = await request(`/api/exam-attempts/${attemptId}/answers`, {
      method: 'PUT',
      token: studentToken,
      body: {
        answers: [
          { question_id: mcQ.id, selected_option_id: correctOption.id },
          { question_id: essayQ1.id, answer_text: 'Arsitektur komunikasi stateless.' },
        ],
      },
    });
    assert.equal(saveRes.status, 200);

    // Mahasiswa lain mencoba akses attempt ini -> 403
    const hijackRes = await request(`/api/exam-attempts/${attemptId}`, {
      token: student2Token,
    });
    assert.equal(hijackRes.status, 403);

    // Submit ujian
    const submitRes = await request(`/api/exam-attempts/${attemptId}/submit`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(submitRes.status, 200);
    const submitted = (await submitRes.json()).data;
    assert.equal(submitted.attempt.status, 'SUBMITTED');
    assert.equal(submitted.attempt.score, 40); // 40/100 PG benar
    assert.equal(submitted.questions[0].options[0].is_correct, undefined, 'Kunci jawaban tidak boleh dikirim ke mahasiswa');
    assert.equal('answer_key' in submitted.questions[0], false, 'answer_key tidak boleh dikirim ke mahasiswa');
    assert.equal(submitted.attempt.graded_at, null, 'Status SUBMITTED (ada esai) belum memiliki graded_at');

    // Submit ulang -> 409
    const resubmit = await request(`/api/exam-attempts/${attemptId}/submit`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(resubmit.status, 409);

    // Dosen lihat detail untuk grading
    const graderDetail = await request(`/api/exam-attempts/${attemptId}`, {
      token: lecturerToken,
    });
    assert.equal(graderDetail.status, 200);
    const graderBody = (await graderDetail.json()).data;
    const ansEssay1 = graderBody.answers.find((a) => a.question_id === essayQ1.id);
    const ansEssay2 = graderBody.answers.find((a) => a.question_id === essayQ2.id);
    assert.ok(ansEssay1?.id && ansEssay2?.id, 'Esai kosong tetap punya baris answer untuk dinilai');

    // Dosen menilai Esai 1 (25/30) saja -> status masih SUBMITTED, fully_graded: false
    const gradePartial = await request(`/api/exam-attempts/${attemptId}/grade`, {
      method: 'PUT',
      token: lecturerToken,
      body: {
        answers: [{ answer_id: ansEssay1.id, points_awarded: 25, feedback: 'Cukup baik' }],
      },
    });
    assert.equal(gradePartial.status, 200);
    const gradePartialBody = (await gradePartial.json()).data;
    assert.equal(gradePartialBody.status, 'SUBMITTED');
    assert.equal(gradePartialBody.fully_graded, false);
    assert.equal(gradePartialBody.score, 65); // 40 + 25 = 65

    // Menilai soal PG harus ditolak 400
    const ansMc = graderBody.answers.find((a) => a.question_id === mcQ.id);
    const gradeMcErr = await request(`/api/exam-attempts/${attemptId}/grade`, {
      method: 'PUT',
      token: lecturerToken,
      body: { answers: [{ answer_id: ansMc.id, points_awarded: 10 }] },
    });
    assert.equal(gradeMcErr.status, 400);

    // Dosen menilai Esai 2 kosong dengan poin 0 (R-01) -> status menjadi GRADED
    const gradeFinal = await request(`/api/exam-attempts/${attemptId}/grade`, {
      method: 'PUT',
      token: lecturerToken,
      body: {
        answers: [{ answer_id: ansEssay2.id, points_awarded: 0, feedback: 'Tidak dijawab' }],
      },
    });
    assert.equal(gradeFinal.status, 200);
    const gradeFinalBody = (await gradeFinal.json()).data;
    assert.equal(gradeFinalBody.status, 'GRADED');
    assert.equal(gradeFinalBody.fully_graded, true);
    assert.equal(gradeFinalBody.score, 65);

    // graded_at terisi pada attempt GRADED dan muncul di roster.
    const gradedAttempt = await prisma.quizAttempt.findUnique({ where: { id: attemptId } });
    assert.ok(gradedAttempt.graded_at, 'graded_at wajib terisi saat status GRADED');

    // Roster & Monitoring memuat student (GRADED, eligible: true) dan student2 (NOT_STARTED, eligible: false)
    const rosterRes = await request(`/api/exams/${exam.id}/attempts`, { token: lecturerToken });
    assert.equal(rosterRes.status, 200);
    const rosterData = (await rosterRes.json()).data;
    assert.equal(rosterData.total_enrolled, 2);
    assert.equal(rosterData.total_started, 1);
    const row1 = rosterData.roster.find((r) => r.student_id === student.id);
    const row2 = rosterData.roster.find((r) => r.student_id === student2.id);
    assert.equal(row1.status, 'GRADED');
    assert.equal(row1.eligible, true);
    assert.equal(row2.status, 'NOT_STARTED');
    assert.equal(row2.eligible, false);

    // Mahasiswa tidak boleh akses roster -> 403
    const mhsRoster = await request(`/api/exams/${exam.id}/attempts`, { token: studentToken });
    assert.equal(mhsRoster.status, 403);

    // Export CSV
    const csvRes = await request(`/api/exams/${exam.id}/attempts/export`, {
      token: lecturerToken,
    });
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers.get('content-type') || '', /text\/csv/);
    assert.match(csvRes.headers.get('content-disposition') || '', /hasil-ujian-/);
    const csvText = await csvRes.text();
    assert.match(csvText, /nim,nama,eligible,kehadiran_persen,status,skor/);
    assert.match(csvText, /2024001001.*YA.*GRADED.*65/);
    assert.match(csvText, /2024001002.*TIDAK.*NOT_STARTED/);

    // Verifikasi audit log
    for (const action of ['START_EXAM_ATTEMPT', 'SUBMIT_EXAM_ATTEMPT', 'GRADE_EXAM_ATTEMPT']) {
      const log = await prisma.auditLog.findFirst({
        where: { entity: 'exams', action, entity_id: exam.id },
      });
      assert.ok(log, `Audit ${action} wajib tercatat`);
    }

    await setThresholdViaApi(70);
  });

  test('P1/P2: proteksi RBAC, finalisasi lazy oleh dosen, graded_at, audit auto-submit idempoten, dan BOM CSV', async () => {
    const testClass = await createTestClass('rev', { enrollStudent2: true });
    const utsMeeting = testClass.meetings.find((m) => m.meeting_number === 8);
    const uasMeeting = testClass.meetings.find((m) => m.meeting_number === 16);

    // Kehadiran 100% (5/5) agar fokus pada perilaku attempt, bukan gatekeeping.
    await seedSessions(testClass.meetings, [1, 2, 3, 4, 5], 5);

    const { exam: mcExam, questions: mcQuestions } = await createPublishedExam(
      utsMeeting.id,
      'UTS PG Otomatis',
      [
        {
          question_text: '1 + 1 = ?',
          type: 'MULTIPLE_CHOICE',
          points: 100,
          options: [
            { option_text: '2', is_correct: true },
            { option_text: '3', is_correct: false },
          ],
        },
      ]
    );

    // Mahasiswa di luar kelas tidak boleh memulai ujian (403).
    const outsideStart = await request(`/api/exams/${mcExam.id}/attempts`, {
      method: 'POST',
      token: student2Token,
    });
    assert.equal(outsideStart.status, 403);

    // Mulai attempt valid dan pastikan kunci jawaban tidak dikirim.
    const startRes = await request(`/api/exams/${mcExam.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(startRes.status, 201);
    const startBody = (await startRes.json()).data;
    const attemptId = startBody.attempt.id;
    assert.equal(startBody.questions[0].options[0].is_correct, undefined);
    assert.equal('answer_key' in startBody.questions[0], false);

    // Simulasi mahasiswa menutup browser: deadline lewat tanpa submit manual.
    const pastDeadline = new Date(Date.now() - 5000);
    await prisma.quizAttempt.update({
      where: { id: attemptId },
      data: { deadline_at: pastDeadline },
    });

    // Dosen membuka roster -> attempt kedaluwarsa difinalisasi lazy menjadi GRADED.
    const rosterRes = await request(`/api/exams/${mcExam.id}/attempts`, {
      token: lecturerToken,
    });
    assert.equal(rosterRes.status, 200);
    const rosterData = (await rosterRes.json()).data;
    const gradedRow = rosterData.roster.find((row) => row.student_id === student.id);
    assert.equal(gradedRow.status, 'GRADED');
    assert.ok(gradedRow.graded_at, 'graded_at wajib terisi pada ujian PG otomatis');
    assert.equal(gradedRow.remaining_seconds, 0);

    // Audit auto-submit lazy tercatat tepat sekali (idempoten).
    const autoAuditCount = await prisma.auditLog.count({
      where: {
        entity: 'exams',
        action: 'AUTO_SUBMIT_EXAM_ATTEMPT',
        entity_id: mcExam.id,
      },
    });
    assert.equal(autoAuditCount, 1, 'Audit auto-submit lazy harus tepat satu');

    // Membuka attempt lagi tidak menggandakan audit.
    const reopen = await request(`/api/exam-attempts/${attemptId}`, { token: studentToken });
    assert.equal(reopen.status, 200);
    const reopenBody = (await reopen.json()).data;
    assert.equal(reopenBody.attempt.status, 'GRADED');
    assert.ok(reopenBody.attempt.graded_at, 'graded_at wajib ada di respons mahasiswa');
    assert.equal(reopenBody.questions[0].options[0].is_correct, undefined);
    assert.equal('answer_key' in reopenBody.questions[0], false);

    const autoAuditCountAfter = await prisma.auditLog.count({
      where: {
        entity: 'exams',
        action: 'AUTO_SUBMIT_EXAM_ATTEMPT',
        entity_id: mcExam.id,
      },
    });
    assert.equal(autoAuditCountAfter, 1, 'Auto-submit lazy harus idempoten');

    // CSV memuat BOM UTF-8 dan kolom "dinilai" terisi.
    const csvRes = await request(`/api/exams/${mcExam.id}/attempts/export`, {
      token: lecturerToken,
    });
    assert.equal(csvRes.status, 200);
    const csvBytes = Buffer.from(await csvRes.arrayBuffer());
    assert.deepEqual(
      [...csvBytes.subarray(0, 3)],
      [0xef, 0xbb, 0xbf],
      'CSV wajib diawali BOM UTF-8'
    );
    const csvText = csvBytes.subarray(3).toString('utf8');
    assert.match(csvText, /2024001001.*YA.*GRADED/);
    assert.match(csvText, /\d{4}-\d{2}-\d{2}T/, 'Kolom dinilai harus berisi timestamp graded_at');

    // Dosen non-pengampu ditolak pada roster, detail attempt, dan grading.
    const otherRoster = await request(`/api/exams/${mcExam.id}/attempts`, {
      token: otherLecturerToken,
    });
    assert.equal(otherRoster.status, 403);
    const otherDetail = await request(`/api/exam-attempts/${attemptId}`, {
      token: otherLecturerToken,
    });
    assert.equal(otherDetail.status, 403);
    const otherGrade = await request(`/api/exam-attempts/${attemptId}/grade`, {
      method: 'PUT',
      token: otherLecturerToken,
      body: { answers: [{ answer_id: attemptId, points_awarded: 0 }] },
    });
    assert.equal(otherGrade.status, 403);

    // --- UAS esai: dosen dapat memfinalisasi attempt kedaluwarsa lalu menilai ---
    const { exam: essayExam, questions: essayQuestions } = await createPublishedExam(
      uasMeeting.id,
      'UAS Esai Kedaluwarsa',
      [
        {
          question_text: 'Jelaskan HTTP 403.',
          type: 'ESSAY',
          points: 100,
          answer_key: 'Forbidden',
        },
      ]
    );

    const essayStart = await request(`/api/exams/${essayExam.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(essayStart.status, 201);
    const essayStartBody = (await essayStart.json()).data;
    const essayAttemptId = essayStartBody.attempt.id;
    assert.equal('answer_key' in essayStartBody.questions[0], false);

    await prisma.quizAttempt.update({
      where: { id: essayAttemptId },
      data: { deadline_at: new Date(Date.now() - 5000) },
    });

    // Dosen menilai langsung: attempt IN_PROGRESS kedaluwarsa difinalisasi lazy -> SUBMITTED.
    const essayRoster = await request(`/api/exams/${essayExam.id}/attempts`, {
      token: lecturerToken,
    });
    assert.equal(essayRoster.status, 200);
    const essayRow = (await essayRoster.json()).data.roster.find(
      (row) => row.student_id === student.id
    );
    assert.equal(essayRow.status, 'SUBMITTED');
    assert.equal(essayRow.graded_at, null);

    const essayDetail = await request(`/api/exam-attempts/${essayAttemptId}`, {
      token: lecturerToken,
    });
    assert.equal(essayDetail.status, 200);
    const essayAnswer = (await essayDetail.json()).data.answers.find(
      (answer) => answer.question_id === essayQuestions[0].id
    );
    assert.ok(essayAnswer?.id, 'Esai kosong harus punya baris jawaban setelah finalisasi lazy');

    const essayGrade = await request(`/api/exam-attempts/${essayAttemptId}/grade`, {
      method: 'PUT',
      token: lecturerToken,
      body: { answers: [{ answer_id: essayAnswer.id, points_awarded: 70, feedback: 'Baik' }] },
    });
    assert.equal(essayGrade.status, 200);
    const essayGradeBody = (await essayGrade.json()).data;
    assert.equal(essayGradeBody.status, 'GRADED');
    assert.equal(essayGradeBody.score, 70);

    // --- Autosave setelah ambang dinaikkan Admin -> 403 fail-closed ---
    await setThresholdViaApi(60);
    const autosaveClass = await createTestClass('rev-autosave');
    const autosaveMeeting = autosaveClass.meetings.find((m) => m.meeting_number === 8);
    await seedSessions(autosaveClass.meetings, [1, 2, 3], 2); // 66.67%
    const { exam: autosaveExam, questions: autosaveQuestions } = await createPublishedExam(
      autosaveMeeting.id,
      'UTS Autosave Lock',
      [
        {
          question_text: 'Soal autosave',
          type: 'MULTIPLE_CHOICE',
          points: 10,
          options: [
            { option_text: 'A', is_correct: true },
            { option_text: 'B', is_correct: false },
          ],
        },
      ]
    );

    const autosaveStart = await request(`/api/exams/${autosaveExam.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(autosaveStart.status, 201);
    const autosaveAttemptId = (await autosaveStart.json()).data.attempt.id;

    // Selama ambang 60%, attempt IN_PROGRESS tampil di roster dengan sisa waktu.
    const inProgressRoster = await request(`/api/exams/${autosaveExam.id}/attempts`, {
      token: lecturerToken,
    });
    assert.equal(inProgressRoster.status, 200);
    const inProgressRow = (await inProgressRoster.json()).data.roster.find(
      (row) => row.student_id === student.id
    );
    assert.equal(inProgressRow.status, 'IN_PROGRESS');
    assert.ok(inProgressRow.remaining_seconds > 0, 'remaining_seconds wajib > 0 saat IN_PROGRESS');

    await setThresholdViaApi(80);
    const lockedAutosave = await request(`/api/exam-attempts/${autosaveAttemptId}/answers`, {
      method: 'PUT',
      token: studentToken,
      body: {
        answers: [
          {
            question_id: autosaveQuestions[0].id,
            selected_option_id: autosaveQuestions[0].options[0].id,
          },
        ],
      },
    });
    assert.equal(lockedAutosave.status, 403);
    const lockedAutosaveBody = await lockedAutosave.json();
    assert.match(lockedAutosaveBody.message, /Akses ujian terkunci/);
    assert.equal(lockedAutosaveBody.data.eligible, false);
    assert.equal(lockedAutosaveBody.data.threshold_percentage, 80);

    await setThresholdViaApi(70);
  });

  test('Auto-submit lazy saat deadline terlewat dan isolasi antar-resource kuis vs ujian', async () => {
    const testClass = await createTestClass('lazy');
    const regularMeeting = testClass.meetings.find((m) => m.meeting_number === 2);
    const uasMeeting = testClass.meetings.find((m) => m.meeting_number === 16);

    // Seed 1 sesi (100% hadir) sebelum UAS
    await seedSessions(testClass.meetings, [1], 1);

    // Buat UAS (hanya PG agar auto-submit langsung GRADED)
    const { exam: uasExam, questions } = await createPublishedExam(uasMeeting.id, 'UAS Lazy Auto-Submit', [
      {
        question_text: 'Soal PG UAS',
        type: 'MULTIPLE_CHOICE',
        points: 50,
        options: [
          { option_text: 'Benar', is_correct: true },
          { option_text: 'Salah', is_correct: false },
        ],
      },
    ]);

    // Buat Kuis Reguler di pertemuan 2
    const quizRes = await request(`/api/meetings/${regularMeeting.id}/quizzes`, {
      method: 'POST',
      body: {
        title: 'Kuis Isolasi Fase 2',
        duration_minutes: 30,
        open_at: pastIso(60000),
        close_at: futureIso(3600000),
      },
    });
    assert.equal(quizRes.status, 201);
    const quiz = (await quizRes.json()).data;

    await request(`/api/quizzes/${quiz.id}/questions`, {
      method: 'POST',
      body: {
        question_text: 'Soal Kuis',
        type: 'MULTIPLE_CHOICE',
        points: 10,
        options: [
          { option_text: 'A', is_correct: true },
          { option_text: 'B', is_correct: false },
        ],
      },
    });
    await request(`/api/quizzes/${quiz.id}/publish`, {
      method: 'PATCH',
      body: { is_published: true },
    });

    // 1. Isolasi: Kuis ID ditolak di /exams/:id/attempts (404), Exam ID ditolak di /quizzes/:id/attempts (404)
    const quizViaExam = await request(`/api/exams/${quiz.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(quizViaExam.status, 404);

    const examViaQuiz = await request(`/api/quizzes/${uasExam.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(examViaQuiz.status, 404);

    // 2. Mulai UAS dan kuis masing-masing
    const startExam = await request(`/api/exams/${uasExam.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(startExam.status, 201);
    const examAttemptId = (await startExam.json()).data.attempt.id;

    const startQuiz = await request(`/api/quizzes/${quiz.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(startQuiz.status, 201);
    const quizAttemptId = (await startQuiz.json()).data.attempt.id;

    // 3. Isolasi attempt ID silang -> 404
    const examAttemptViaQuiz = await request(`/api/quiz-attempts/${examAttemptId}`, {
      token: studentToken,
    });
    assert.equal(examAttemptViaQuiz.status, 404);

    const quizAttemptViaExam = await request(`/api/exam-attempts/${quizAttemptId}`, {
      token: studentToken,
    });
    assert.equal(quizAttemptViaExam.status, 404);

    // 4. Simpan jawaban PG UAS lalu simulasikan deadline terlewat
    const correctOpt = questions[0].options.find((o) => o.is_correct);
    await request(`/api/exam-attempts/${examAttemptId}/answers`, {
      method: 'PUT',
      token: studentToken,
      body: { answers: [{ question_id: questions[0].id, selected_option_id: correctOpt.id }] },
    });

    const pastDeadline = new Date(Date.now() - 5000);
    await prisma.quizAttempt.update({
      where: { id: examAttemptId },
      data: { deadline_at: pastDeadline },
    });

    // Akses detail attempt -> lazy auto-submit memfinalisasi ke GRADED dengan submitted_at == deadline_at
    const afterDeadline = await request(`/api/exam-attempts/${examAttemptId}`, {
      token: studentToken,
    });
    assert.equal(afterDeadline.status, 200);
    const afterBody = (await afterDeadline.json()).data;
    assert.equal(afterBody.attempt.status, 'GRADED');
    assert.equal(afterBody.attempt.score, 100);
    assert.equal(
      new Date(afterBody.attempt.submitted_at).getTime(),
      pastDeadline.getTime()
    );
  });

  test('Submit ujian pilihan ganda langsung memberi graded_at tanpa membocorkan kunci jawaban', async () => {
    const testClass = await createTestClass('pg-submit');
    const utsMeeting = testClass.meetings.find((m) => m.meeting_number === 8);
    await seedSessions(testClass.meetings, [1, 2, 3, 4, 5], 5);

    const { exam, questions } = await createPublishedExam(utsMeeting.id, 'UTS PG Submit', [
      {
        question_text: 'Ibu kota Indonesia?',
        type: 'MULTIPLE_CHOICE',
        points: 100,
        options: [
          { option_text: 'Jakarta', is_correct: true },
          { option_text: 'Bandung', is_correct: false },
        ],
      },
    ]);

    const start = await request(`/api/exams/${exam.id}/attempts`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(start.status, 201);
    const startBody = (await start.json()).data;
    const attemptId = startBody.attempt.id;
    assert.equal(startBody.attempt.graded_at, null);
    assert.equal('answer_key' in startBody.questions[0], false);
    assert.equal(startBody.questions[0].options[0].is_correct, undefined);

    const correctOption = questions[0].options.find((option) => option.is_correct);
    const save = await request(`/api/exam-attempts/${attemptId}/answers`, {
      method: 'PUT',
      token: studentToken,
      body: {
        answers: [{ question_id: questions[0].id, selected_option_id: correctOption.id }],
      },
    });
    assert.equal(save.status, 200);

    const submit = await request(`/api/exam-attempts/${attemptId}/submit`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(submit.status, 200);
    const submitted = (await submit.json()).data;
    assert.equal(submitted.attempt.status, 'GRADED');
    assert.equal(submitted.attempt.score, 100);
    assert.ok(submitted.attempt.graded_at, 'Submit PG harus langsung mengisi graded_at');
    assert.equal('answer_key' in submitted.questions[0], false);
    assert.equal(submitted.questions[0].options[0].is_correct, undefined);

    const row = await prisma.quizAttempt.findUnique({ where: { id: attemptId } });
    assert.ok(row.graded_at, 'graded_at harus tersimpan di database');
  });
});