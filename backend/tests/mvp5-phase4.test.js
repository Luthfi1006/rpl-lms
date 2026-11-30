import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import prisma from '../src/config/prisma.js';
import { cleanupTestArtifacts } from './setup.js';
import { ACADEMIC } from '../src/constants/academic.js';
import { ConfigService } from '../src/modules/config/config.service.js';
import { CONFIG_KEYS } from '../src/constants/config.js';
import { AuditLogService } from '../src/modules/audit-log/audit-log.service.js';

/**
 * Fase 4 MVP 5 — Monitoring Admin & Audit Lanjutan (FR-051, FR-052, FR-058).
 *
 * Fokus pengujian:
 *   - T5-22 RBAC: hanya Admin yang boleh mengakses monitoring & ekspor audit;
 *   - T5-23 metrik monitoring konsisten dengan data uji dan filter akademik;
 *   - paginasi tabel kelas;
 *   - ekspor audit CSV (BOM, header, filter, batas format) tanpa field sensitif;
 *   - feed aktivitas terbaru tersedia pada respons monitoring.
 */
describe('Fase 4 MVP 5: Monitoring Admin & Audit Lanjutan', () => {
  let server;
  let baseUrl;
  let adminToken;
  let lecturerToken;
  let studentToken;

  let course;
  let lecturer;
  let admin;
  let student;
  let student2;

  const createdClassIds = [];
  const createdAuditActions = [];
  const suffix = `${Date.now()}`.slice(-6);
  const academicYear = '2099/2100';

  const request = (path, { method = 'GET', token = adminToken, body } = {}) =>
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

  async function createClass(label, semester, studentIds) {
    const classRecord = await prisma.class.create({
      data: {
        course_id: course.id,
        lecturer_id: lecturer.id,
        name: `TEST-MVP5-P4-${label}-${suffix}`.slice(0, 50),
        academic_year: academicYear,
        semester,
        meetings: { create: ACADEMIC.generate16Meetings() },
      },
      include: { meetings: { orderBy: { meeting_number: 'asc' } } },
    });
    for (const studentId of studentIds) {
      await prisma.enrollment.create({
        data: { class_id: classRecord.id, student_id: studentId, enrolled_by: admin.id },
      });
    }
    createdClassIds.push(classRecord.id);
    return classRecord;
  }

  async function createFile() {
    return prisma.file.create({
      data: {
        original_name: 'jawaban.pdf',
        storage_name: `test-mvp5-p4-${suffix}-${Math.random().toString(36).slice(2)}.pdf`,
        file_path: `/tmp/test-mvp5-p4-${suffix}.pdf`,
        mime_type: 'application/pdf',
        size_bytes: 1024,
        uploaded_by: admin.id,
      },
    });
  }

  async function createAssignmentWithSubmission(meeting, studentId) {
    const assignment = await prisma.assignment.create({
      data: {
        meeting_id: meeting.id,
        title: 'Tugas monitoring',
        weight_percentage: 100,
        due_date: new Date(Date.now() + 86400000),
        is_published: true,
      },
    });
    const file = await createFile();
    await prisma.submission.create({
      data: {
        assignment_id: assignment.id,
        student_id: studentId,
        file_id: file.id,
        score: 80,
        graded_at: new Date(),
      },
    });
    return assignment;
  }

  async function createQuiz(meeting, { assessmentType = 'QUIZ', published = true } = {}) {
    return prisma.quiz.create({
      data: {
        meeting_id: meeting.id,
        title: `Asesmen ${assessmentType}`,
        duration_minutes: 30,
        open_at: new Date(Date.now() - 3600000),
        close_at: new Date(Date.now() + 86400000),
        is_published: published,
        assessment_type: assessmentType,
      },
    });
  }

  async function createAttempt(quiz, studentId, { status = 'GRADED', score = 80 } = {}) {
    return prisma.quizAttempt.create({
      data: {
        quiz_id: quiz.id,
        student_id: studentId,
        deadline_at: new Date(Date.now() + 3600000),
        submitted_at: new Date(Date.now() - 60000),
        status,
        score,
        graded_at: new Date(),
      },
    });
  }

  async function seedAttendance(classRecord, total, presenceByStudent) {
    for (let number = 1; number <= total; number += 1) {
      const meeting = classRecord.meetings.find((m) => m.meeting_number === number);
      const session = await prisma.attendanceSession.create({
        data: {
          meeting_id: meeting.id,
          status: 'CLOSED',
          opened_at: new Date(Date.now() - 3600000),
          closed_at: new Date(Date.now() - 1800000),
        },
      });
      for (const [studentId, hadirCount] of presenceByStudent.entries()) {
        await prisma.attendanceRecord.create({
          data: {
            session_id: session.id,
            student_id: studentId,
            status: number <= hadirCount ? 'HADIR' : 'ALPA',
          },
        });
      }
    }
  }

  let classA;
  let classB;
  let utsExam;

  before(async () => {
    await cleanupTestArtifacts(prisma);

    await prisma.systemConfig.upsert({
      where: { key: CONFIG_KEYS.ATTENDANCE_THRESHOLD },
      update: { value: 70 },
      create: { key: CONFIG_KEYS.ATTENDANCE_THRESHOLD, value: 70 },
    });
    ConfigService.invalidateCache();

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    [adminToken, lecturerToken, studentToken] = await Promise.all([
      login('admin'),
      login('198501152010121002'),
      login('2024001001'),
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

    // Kelas A (ganjil): 2 mahasiswa, 1 tugas+submission, 1 kuis selesai,
    // 1 UTS selesai, 2 sesi presensi (100% dan 50%) → 1 mahasiswa at-risk.
    classA = await createClass('A', 'ganjil', [student.id, student2.id]);
    const a1 = classA.meetings.find((m) => m.meeting_number === 1);
    const a2 = classA.meetings.find((m) => m.meeting_number === 2);
    const utsMeeting = classA.meetings.find((m) => m.meeting_number === 8);

    await createAssignmentWithSubmission(a1, student.id);
    const quiz = await createQuiz(a2, { assessmentType: 'QUIZ' });
    await createAttempt(quiz, student.id, { status: 'GRADED', score: 80 });
    utsExam = await createQuiz(utsMeeting, { assessmentType: 'UTS' });
    await createAttempt(utsExam, student.id, { status: 'GRADED', score: 90 });
    await seedAttendance(classA, 2, new Map([[student.id, 2], [student2.id, 1]]));

    // Kelas B (genap): 1 mahasiswa, 1 tugas+submission, 1 kuis tanpa attempt,
    // 1 sesi presensi penuh → tidak ada at-risk.
    classB = await createClass('B', 'genap', [student2.id]);
    const b1 = classB.meetings.find((m) => m.meeting_number === 1);
    const b2 = classB.meetings.find((m) => m.meeting_number === 2);
    await createAssignmentWithSubmission(b1, student2.id);
    await createQuiz(b2, { assessmentType: 'QUIZ' });
    await seedAttendance(classB, 1, new Map([[student2.id, 1]]));
  });

  after(async () => {
    await prisma.systemConfig
      .deleteMany({ where: { key: CONFIG_KEYS.ATTENDANCE_THRESHOLD } })
      .catch(() => {});
    ConfigService.invalidateCache();

    if (createdClassIds.length > 0) {
      await prisma.class.deleteMany({ where: { id: { in: createdClassIds } } }).catch(() => {});
    }
    if (createdAuditActions.length > 0) {
      await prisma.auditLog.deleteMany({ where: { action: { in: createdAuditActions } } }).catch(() => {});
    }
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  test('T5-22: monitoring dan ekspor audit hanya dapat diakses Admin', async () => {
    for (const token of [lecturerToken, studentToken]) {
      const monitoring = await request(`/api/admin/monitoring`, { token });
      assert.equal(monitoring.status, 403);

      const exportResponse = await request(`/api/admin/audit-logs/export?format=csv`, { token });
      assert.equal(exportResponse.status, 403);
    }

    const anonymous = await request(`/api/admin/monitoring`, { token: null });
    assert.equal(anonymous.status, 401);
  });

  test('T5-23: metrik monitoring konsisten dan filter akademik mempersempit kelas', async () => {
    const response = await request(
      `/api/admin/monitoring?academic_year=${encodeURIComponent(academicYear)}`
    );
    assert.equal(response.status, 200);
    const body = await response.json();

    assert.equal(body.data.summary.total_classes, 2);
    assert.equal(body.data.summary.total_students, 2);
    assert.equal(body.data.summary.total_lecturers, 1);
    assert.equal(body.data.summary.active_assignments, 2);
    assert.equal(body.data.summary.published_quizzes, 2);
    assert.equal(body.data.summary.published_exams, 1);
    // 2 submission dari 3 slot (1 tugas × 2 mahasiswa + 1 tugas × 1 mahasiswa).
    assert.equal(body.data.summary.submission_rate, 66.67);
    assert.equal(body.data.summary.quiz_completion_rate, 33.33);
    assert.equal(body.data.summary.exam_completion_rate, 50);
    // (100 + 50 + 100) / 3 = 83.33.
    assert.equal(body.data.summary.average_attendance_percentage, 83.33);
    assert.equal(body.data.summary.at_risk_students, 1);
    assert.equal(body.meta.total, 2);
    assert.equal(body.meta.threshold_percentage, 70);

    const rowA = body.data.classes.find((row) => row.class_id === classA.id);
    assert.ok(rowA, 'Kelas A harus muncul pada tabel monitoring');
    assert.equal(rowA.enrolled, 2);
    assert.equal(rowA.submission_rate, 50);
    assert.equal(rowA.quiz_completion_rate, 50);
    assert.equal(rowA.exam_completion_rate, 50);
    assert.equal(rowA.average_attendance, 75);
    assert.equal(rowA.at_risk, 1);
    assert.equal(rowA.course, course.code);

    const filtered = await request(
      `/api/admin/monitoring?academic_year=${encodeURIComponent(academicYear)}&semester=ganjil`
    );
    assert.equal(filtered.status, 200);
    const filteredBody = await filtered.json();
    assert.equal(filteredBody.data.summary.total_classes, 1);
    assert.deepEqual(
      filteredBody.data.classes.map((row) => row.class_id),
      [classA.id]
    );

    const wrongSemester = await request(
      `/api/admin/monitoring?academic_year=${encodeURIComponent(academicYear)}&semester=genap`
    );
    const wrongBody = await wrongSemester.json();
    assert.deepEqual(
      wrongBody.data.classes.map((row) => row.class_id),
      [classB.id]
    );
  });

  test('T5-23b: tabel kelas terpaginasi tanpa mengubah ringkasan', async () => {
    const firstPage = await request(
      `/api/admin/monitoring?academic_year=${encodeURIComponent(academicYear)}&page=1&limit=1`
    );
    assert.equal(firstPage.status, 200);
    const firstBody = await firstPage.json();
    assert.equal(firstBody.data.classes.length, 1);
    assert.equal(firstBody.meta.total, 2);
    assert.equal(firstBody.meta.total_pages, 2);
    assert.equal(firstBody.meta.has_next_page, true);
    assert.equal(firstBody.data.summary.total_classes, 2);

    const secondPage = await request(
      `/api/admin/monitoring?academic_year=${encodeURIComponent(academicYear)}&page=2&limit=1`
    );
    const secondBody = await secondPage.json();
    assert.equal(secondBody.data.classes.length, 1);
    assert.notEqual(
      secondBody.data.classes[0].class_id,
      firstBody.data.classes[0].class_id
    );
    assert.equal(secondBody.meta.has_prev_page, true);
  });

  test('T5-23c: feed aktivitas memuat audit terbaru tanpa nilai mentah', async () => {
    const action = `TEST_PHASE4_ACTIVITY_${suffix}`;
    createdAuditActions.push(action);
    await AuditLogService.record({
      userId: admin.id,
      action,
      entity: 'users',
      entityId: student.id,
      newValues: { password_hash: 'feed-secret-hash', note: 'terlihat' },
    });

    const response = await request(`/api/admin/monitoring?limit=5`);
    assert.equal(response.status, 200);
    const body = await response.json();

    assert.ok(Array.isArray(body.data.recent_activity));
    const entry = body.data.recent_activity.find((row) => row.action === action);
    assert.ok(entry, 'Aksi audit terbaru harus muncul pada feed aktivitas');
    assert.equal(entry.entity, 'users');
    assert.equal(entry.entity_id, student.id);
    assert.ok(entry.user && entry.user.username);
    // Feed tidak mengirim snapshot mentah yang dapat memuat hash/token.
    assert.equal(Object.prototype.hasOwnProperty.call(entry, 'new_values'), false);
    assert.equal(JSON.stringify(entry).includes('feed-secret-hash'), false);
  });

  test('T5-23d: ekspor audit CSV menghormati filter dan menyamarkan field sensitif', async () => {
    const action = `TEST_PHASE4_EXPORT_${suffix}`;
    createdAuditActions.push(action);
    await AuditLogService.record({
      userId: admin.id,
      action,
      entity: 'users',
      entityId: student.id,
      oldValues: { password_hash: 'old-secret-hash', safe_field: 'lama-terlihat' },
      newValues: {
        access_token: 'tok-rahasia-123',
        refresh_token: 'refresh-rahasia-456',
        storage_name: 'rahasia.pdf',
        file_path: '/secret/path.pdf',
        nested: { password: 'nested-secret' },
        safe_field: 'baru-terlihat',
      },
    });

    const response = await request(
      `/api/admin/audit-logs/export?action=${action}&format=csv`
    );
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /text\/csv/);
    assert.match(
      response.headers.get('content-disposition') ?? '',
      /attachment; filename="audit-log-.*\.csv"/
    );

    const buffer = Buffer.from(await response.arrayBuffer());
    assert.deepEqual(
      [...buffer.subarray(0, 3)],
      [0xef, 0xbb, 0xbf],
      'CSV audit wajib memakai BOM UTF-8'
    );
    const csv = buffer.toString('utf8');
    assert.ok(csv.startsWith('\uFEFF'), 'CSV audit wajib memakai BOM UTF-8');
    assert.match(csv, /ID,Waktu,Aksi,Entitas,Entity ID,Pengguna,Nama Lengkap,Peran,IP Address,Nilai Lama,Nilai Baru/);
    assert.ok(csv.includes(action));
    assert.ok(csv.includes('lama-terlihat'));
    assert.ok(csv.includes('baru-terlihat'));
    assert.ok(csv.includes('[REDACTED]'));

    for (const secret of [
      'old-secret-hash',
      'tok-rahasia-123',
      'refresh-rahasia-456',
      'rahasia.pdf',
      '/secret/path.pdf',
      'nested-secret',
    ]) {
      assert.equal(csv.includes(secret), false, `Field sensitif bocor: ${secret}`);
    }
  });

  test('T5-23e: ekspor audit menolak format selain CSV dan menghormati filter entity', async () => {
    const invalid = await request('/api/admin/audit-logs/export?format=xlsx');
    assert.equal(invalid.status, 400);

    const action = `TEST_PHASE4_FILTER_${suffix}`;
    createdAuditActions.push(action);
    await AuditLogService.record({
      userId: admin.id,
      action,
      entity: 'classes',
      entityId: classA.id,
    });
    await AuditLogService.record({
      userId: admin.id,
      action: `TEST_PHASE4_OTHER_${suffix}`,
      entity: 'users',
      entityId: student.id,
    });
    createdAuditActions.push(`TEST_PHASE4_OTHER_${suffix}`);

    const response = await request(
      `/api/admin/audit-logs/export?action=${action}&entity=classes`
    );
    assert.equal(response.status, 200);
    const csv = await response.text();
    assert.ok(csv.includes(action));
    assert.equal(csv.includes(`TEST_PHASE4_OTHER_${suffix}`), false);
  });
});
