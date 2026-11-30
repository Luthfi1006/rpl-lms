import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import prisma from '../src/config/prisma.js';
import { cleanupTestArtifacts } from './setup.js';
import { ACADEMIC, computeFinalGrade } from '../src/constants/academic.js';
import { ConfigService } from '../src/modules/config/config.service.js';
import { CONFIG_KEYS } from '../src/constants/config.js';

/**
 * Fase 3 MVP 5 — Rekap Nilai, Progres & Ekspor (FR-028, FR-043).
 *
 * Fokus pengujian:
 *   - T5-17 rata-rata berbobot tugas saat total bobot ≠ 100%;
 *   - T5-18 submission/esai belum dinilai tidak boleh menjadi 0 palsu;
 *   - T5-19 mahasiswa tanpa aktivitas: komponen `null`, bukan `0`;
 *   - T5-20 ekspor CSV (header, BOM, sel kosong) dan `xlsx` → 400;
 *   - T5-21 progres konsisten dengan data, `IN_PROGRESS` tidak dihitung selesai;
 *   - RBAC (mahasiswa hanya baris sendiri, ekspor hanya Dosen/Admin);
 *   - filter akademik ditolak bila tidak cocok dengan kelas.
 */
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

  let classStore = null;
  const createdClassIds = [];
  const createdFileIds = [];
  let fileCounter = 0;
  const suffix = `${Date.now()}`.slice(-6);

  const past = () => new Date(Date.now() - 3600000);
  const future = () => new Date(Date.now() + 86400000);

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

  async function createClass(label, { enrollStudent2 = true } = {}) {
    const classRecord = await prisma.class.create({
      data: {
        course_id: course.id,
        lecturer_id: lecturer.id,
        name: `TEST-MVP5-P3-${label}-${suffix}`.slice(0, 50),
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

  async function createFile() {
    fileCounter += 1;
    const file = await prisma.file.create({
      data: {
        original_name: 'jawaban.pdf',
        storage_name: `test-mvp5-p3-${suffix}-${fileCounter}.pdf`,
        file_path: `/tmp/test-mvp5-p3-${suffix}-${fileCounter}.pdf`,
        mime_type: 'application/pdf',
        size_bytes: 2048,
        uploaded_by: admin.id,
      },
    });
    createdFileIds.push(file.id);
    return file;
  }

  async function createAssignment(meeting, weight, { studentScore = null, includeStudent2 = false } = {}) {
    const assignment = await prisma.assignment.create({
      data: {
        meeting_id: meeting.id,
        title: `Tugas bobot ${weight}`,
        weight_percentage: weight,
        due_date: future(),
        is_published: true,
      },
    });

    const submissions = [];
    if (studentScore !== null) {
      const file = await createFile();
      submissions.push(
        await prisma.submission.create({
          data: {
            assignment_id: assignment.id,
            student_id: student.id,
            file_id: file.id,
            score: studentScore,
            graded_at: new Date(),
          },
        })
      );
    }
    if (includeStudent2) {
      const file2 = await createFile();
      submissions.push(
        await prisma.submission.create({
          data: {
            assignment_id: assignment.id,
            student_id: student2.id,
            file_id: file2.id,
            score: 80,
            graded_at: new Date(),
          },
        })
      );
    }
    return { assignment, submissions };
  }

  async function createQuiz(meeting, { title, assessmentType = 'QUIZ', published = true } = {}) {
    return prisma.quiz.create({
      data: {
        meeting_id: meeting.id,
        title,
        duration_minutes: 30,
        open_at: past(),
        close_at: future(),
        is_published: published,
        assessment_type: assessmentType,
      },
    });
  }

  async function createAttempt(quiz, studentId, { status = 'GRADED', score = null } = {}) {
    return prisma.quizAttempt.create({
      data: {
        quiz_id: quiz.id,
        student_id: studentId,
        deadline_at: future(),
        submitted_at: status === 'IN_PROGRESS' ? null : past(),
        status,
        score,
        graded_at: status === 'GRADED' ? new Date() : null,
      },
    });
  }

  async function seedAttendance(classRecord, { student1Hadir, student2Hadir, total }) {
    for (let number = 1; number <= total; number += 1) {
      const meeting = classRecord.meetings.find((m) => m.meeting_number === number);
      const session = await prisma.attendanceSession.create({
        data: { meeting_id: meeting.id, status: 'CLOSED', opened_at: past(), closed_at: past() },
      });
      await prisma.attendanceRecord.create({
        data: {
          session_id: session.id,
          student_id: student.id,
          status: number <= student1Hadir ? 'HADIR' : 'ALPA',
        },
      });
      if (student2Hadir !== null) {
        await prisma.attendanceRecord.create({
          data: {
            session_id: session.id,
            student_id: student2.id,
            status: number <= student2Hadir ? 'HADIR' : 'ALPA',
          },
        });
      }
    }
  }

  before(async () => {
    await cleanupTestArtifacts(prisma);

    // Ambang deterministik untuk kelas uji ini (dipulihkan pada `after`).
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
    await prisma.systemConfig
      .deleteMany({ where: { key: CONFIG_KEYS.ATTENDANCE_THRESHOLD } })
      .catch(() => {});
    ConfigService.invalidateCache();

    if (createdClassIds.length > 0) {
      await prisma.class.deleteMany({ where: { id: { in: createdClassIds } } }).catch((error) => {
        console.error('[mvp5-phase3] Gagal membersihkan kelas uji:', error.message);
      });
    }
    if (createdFileIds.length > 0) {
      await prisma.file.deleteMany({ where: { id: { in: createdFileIds } } }).catch(() => {});
    }
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  test('T5-17/T5-18: rekap menghitung bobot tugas riil, menandai komponen belum dinilai sebagai null, dan nilai akhir hanya bila lengkap', async () => {
    const classRecord = await createClass('rekap');
    const m1 = classRecord.meetings.find((m) => m.meeting_number === 1);
    const m2 = classRecord.meetings.find((m) => m.meeting_number === 2);
    const m3 = classRecord.meetings.find((m) => m.meeting_number === 3);
    const m4 = classRecord.meetings.find((m) => m.meeting_number === 4);
    const utsMeeting = classRecord.meetings.find((m) => m.meeting_number === 8);
    const uasMeeting = classRecord.meetings.find((m) => m.meeting_number === 16);

    // Total bobot 110 (bukan 100) agar terlihat bahwa pembagi memakai bobot riil.
    await createAssignment(m1, 50, { studentScore: 90, includeStudent2: true });
    await createAssignment(m2, 30, { studentScore: 50 });
    await createAssignment(m3, 20, {}); // tanpa submission → 0, bukan null
    // Submission ada tetapi belum dinilai → tidak boleh menurunkan rata-rata.
    const ungraded = await createAssignment(m4, 10, {});
    const ungradedFile = await createFile();
    await prisma.submission.create({
      data: {
        assignment_id: ungraded.assignment.id,
        student_id: student.id,
        file_id: ungradedFile.id,
        score: null,
      },
    });

    const quiz1 = await createQuiz(m1, { title: 'Kuis 1' });
    const quiz2 = await createQuiz(m2, { title: 'Kuis 2' });
    const quiz3 = await createQuiz(m3, { title: 'Kuis 3 (belum dikerjakan)' });
    await createAttempt(quiz1, student.id, { status: 'GRADED', score: 70 });
    await createAttempt(quiz2, student.id, { status: 'GRADED', score: 90 });
    await createAttempt(quiz1, student2.id, { status: 'GRADED', score: 60 });
    // Esai belum dinilai → komponen kuis `null` untuk student2.
    await createAttempt(quiz2, student2.id, { status: 'SUBMITTED', score: null });
    // Attempt IN_PROGRESS tidak boleh dihitung selesai pada progres.
    await createAttempt(quiz3, student2.id, { status: 'IN_PROGRESS', score: null });

    const uts = await createQuiz(utsMeeting, { title: 'UTS', assessmentType: 'UTS' });
    const uas = await createQuiz(uasMeeting, { title: 'UAS', assessmentType: 'UAS' });
    await createAttempt(uts, student.id, { status: 'GRADED', score: 80 });
    await createAttempt(uas, student.id, { status: 'GRADED', score: 70 });
    await createAttempt(uts, student2.id, { status: 'GRADED', score: 90 });
    // student2 tanpa attempt UAS → `uas = null`.

    await seedAttendance(classRecord, { student1Hadir: 4, student2Hadir: 3, total: 5 });

    const response = await request(`/api/classes/${classRecord.id}/grade-recap`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.data.class_id, classRecord.id);
    assert.equal(body.data.academic_year, '2026/2027');
    assert.equal(body.data.semester, 'ganjil');
    assert.deepEqual(body.data.weights, ACADEMIC.GRADE_WEIGHTS);
    assert.equal(body.meta.total_students, 2);
    assert.equal(body.data.items.length, 2);

    const row1 = body.data.items.find((item) => item.student_id === student.id);
    const row2 = body.data.items.find((item) => item.student_id === student2.id);
    assert.ok(row1 && row2);

    // Tugas: (90×50 + 50×30) / (50 + 30) = 75. Tugas tanpa submission dan
    // submission yang belum dinilai tidak menambah bobot penyebut.
    assert.equal(row1.components.assignment, 75);
    assert.equal(row1.components.quiz, 80);
    assert.equal(row1.components.attendance, 80);
    assert.equal(row1.components.uts, 80);
    assert.equal(row1.components.uas, 70);

    const expectedFinal = computeFinalGrade(row1.components).final_score;
    assert.equal(expectedFinal, 76.5);
    assert.equal(row1.final_score, expectedFinal);
    assert.equal(row1.is_complete, true);

    // Student2: tugas 80, kuis null (esai belum dinilai), presensi 60, uts 90, uas null.
    assert.equal(row2.components.assignment, 80);
    assert.equal(row2.components.quiz, null);
    assert.equal(row2.components.attendance, 60);
    assert.equal(row2.components.uts, 90);
    assert.equal(row2.components.uas, null);
    assert.equal(row2.final_score, null);
    assert.equal(row2.is_complete, false);

    // Eligibility mahasiswa sendiri hanya memuat ujian yang sudah terbit.
    const studentResponse = await request(`/api/classes/${classRecord.id}/grade-recap`, {
      token: studentToken,
    });
    assert.equal(studentResponse.status, 200);
    const studentBody = await studentResponse.json();
    assert.equal(studentBody.data.items.length, 1, 'Mahasiswa hanya boleh melihat barisnya sendiri (BR-003)');
    assert.equal(studentBody.data.items[0].student_id, student.id);

    const utsElig = studentBody.data.items[0].eligibility.uts;
    assert.equal(utsElig.exam_id, uts.id);
    assert.equal(utsElig.eligible, true);
    assert.equal(utsElig.attendance_percentage, 80);
    assert.equal(studentBody.data.items[0].eligibility.uas.exam_id, uas.id);

    const dosenResponse = await request(`/api/classes/${classRecord.id}/grade-recap`);
    const dosenBody = await dosenResponse.json();
    const dosenRow2 = dosenBody.data.items.find((item) => item.student_id === student2.id);
    assert.equal(dosenRow2.eligibility.uts.eligible, false);
    assert.equal(dosenRow2.eligibility.uts.sessions_needed, 1);

    // Cache kelas untuk test berikutnya.
    classStore = classRecord;
  });

  test('T5-19: kelas tanpa aktivitas tidak menghasilkan 0 palsu', async () => {
    const classRecord = await createClass('kosong', { enrollStudent2: false });

    const response = await request(`/api/classes/${classRecord.id}/grade-recap`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.data.items.length, 1);
    const row = body.data.items[0];
    assert.deepEqual(row.components, {
      assignment: null,
      quiz: null,
      attendance: null,
      uts: null,
      uas: null,
    });
    assert.equal(row.final_score, null);
    assert.equal(row.is_complete, false);
    assert.equal(row.eligibility.uts, null, 'Ujian yang tidak ada harus null, bukan false');
    assert.equal(row.eligibility.uas, null);

    const progressResponse = await request(`/api/classes/${classRecord.id}/progress`);
    assert.equal(progressResponse.status, 200);
    const progress = (await progressResponse.json()).data.items[0];
    assert.deepEqual(progress.progress.attendance, { completed: 0, total: 0, percentage: null });
    assert.deepEqual(progress.progress.assignments, { completed: 0, total: 0, percentage: null });
    assert.deepEqual(progress.progress.quizzes, { completed: 0, total: 0, percentage: null });
    assert.deepEqual(progress.progress.exams, { completed: 0, total: 0, percentage: null });
    assert.equal(progress.overall_percentage, null);

    const lectResponse = await request(`/api/classes/${classRecord.id}/grade-recap`, {
      token: otherLecturerToken,
    });
    assert.equal(lectResponse.status, 403);
    const outsideResponse = await request(`/api/classes/${classRecord.id}/grade-recap`, {
      token: student2Token,
    });
    assert.equal(outsideResponse.status, 403);
  });

  test('T5-20: ekspor CSV mengikuti header, memakai BOM, dan tidak menulis 0 untuk data kosong', async () => {
    assert.ok(classStore, 'Kelas utama belum dibuat');
    const response = await request(`/api/classes/${classStore.id}/grade-recap/export`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /^text\/csv/);
    assert.match(response.headers.get('content-disposition') ?? '', /attachment; filename="rekap-nilai-/);

    const buffer = Buffer.from(await response.arrayBuffer());
    assert.deepEqual([...buffer.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'CSV harus diawali BOM UTF-8');
    const csv = buffer.toString('utf8').replace(/^\uFEFF/, '');
    const lines = csv.replace(/^\uFEFF/, '').trimEnd().split('\r\n');
    assert.equal(
      lines[0],
      'NIM,Nama,Tugas,Kuis,Presensi,UTS,UAS,Nilai Akhir,Eligible UTS,Eligible UAS'
    );
    assert.equal(lines.length, 3);

    const student2Line = lines.find((line) => line.startsWith(student2.nim));
    assert.ok(student2Line, 'Baris mahasiswa kedua harus ada');
    const cells = student2Line.split(',');
    assert.equal(cells[2], '80');
    assert.equal(cells[3], '', 'Kuis yang belum dinilai harus sel kosong, bukan 0');
    assert.equal(cells[5], '90');
    assert.equal(cells[6], '', 'UAS tanpa attempt harus sel kosong');
    assert.equal(cells[7], '', 'Nilai akhir belum lengkap harus sel kosong');
    assert.equal(cells[8], 'Tidak');
    assert.equal(cells[9], 'Tidak');

    // Filter akademik cocok → 200; tidak cocok → 400.
    const matching = await request(
      `/api/classes/${classStore.id}/grade-recap?academic_year=2026/2027&semester=ganjil`
    );
    assert.equal(matching.status, 200);
    const mismatch = await request(`/api/classes/${classStore.id}/grade-recap?semester=genap`);
    assert.equal(mismatch.status, 400);

    // xlsx belum tersedia (exceljs tidak disetujui) → 400 eksplisit.
    const xlsx = await request(`/api/classes/${classStore.id}/grade-recap/export?format=xlsx`);
    assert.equal(xlsx.status, 400);
    assert.match((await xlsx.json()).message, /xlsx belum tersedia/i);

    // Format tak dikenal ditolak validasi.
    const invalid = await request(`/api/classes/${classStore.id}/grade-recap/export?format=pdf`);
    assert.equal(invalid.status, 400);

    // Mahasiswa tidak boleh mengekspor rekap kelas.
    const studentExport = await request(`/api/classes/${classStore.id}/grade-recap/export`, {
      token: studentToken,
    });
    assert.equal(studentExport.status, 403);

    // Dosen lain tidak boleh mengekspor kelas ini.
    const otherExport = await request(`/api/classes/${classStore.id}/grade-recap/export`, {
      token: otherLecturerToken,
    });
    assert.equal(otherExport.status, 403);

    // Admin boleh mengekspor.
    const adminExport = await request(`/api/classes/${classStore.id}/grade-recap/export`, {
      token: adminToken,
    });
    assert.equal(adminExport.status, 200, await adminExport.clone().text());
  });

  test('T5-21: progres konsisten dan attempt IN_PROGRESS tidak dihitung selesai', async () => {
    assert.ok(classStore, 'Kelas utama belum dibuat');
    const response = await request(`/api/classes/${classStore.id}/progress`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.data.items.length, 2);

    const row1 = body.data.items.find((item) => item.student_id === student.id);
    const row2 = body.data.items.find((item) => item.student_id === student2.id);

    assert.deepEqual(row1.progress.attendance, { completed: 4, total: 5, percentage: 80 });
    assert.deepEqual(row1.progress.assignments, { completed: 3, total: 4, percentage: 75 });
    assert.deepEqual(row1.progress.quizzes, { completed: 2, total: 3, percentage: 66.67 });
    assert.deepEqual(row1.progress.exams, { completed: 2, total: 2, percentage: 100 });
    assert.equal(row1.overall_percentage, 80.42);

    // student2: 3/5 presensi, 1/4 tugas, 2/3 kuis (IN_PROGRESS diabaikan), 1/2 ujian.
    assert.deepEqual(row2.progress.attendance, { completed: 3, total: 5, percentage: 60 });
    assert.deepEqual(row2.progress.assignments, { completed: 1, total: 4, percentage: 25 });
    assert.deepEqual(row2.progress.quizzes, { completed: 2, total: 3, percentage: 66.67 });
    assert.deepEqual(row2.progress.exams, { completed: 1, total: 2, percentage: 50 });
    assert.equal(row2.overall_percentage, 50.42);

    const studentResponse = await request(`/api/classes/${classStore.id}/progress`, {
      token: studentToken,
    });
    assert.equal(studentResponse.status, 200);
    assert.equal((await studentResponse.json()).data.items.length, 1);

    // Kelas tanpa aktivitas pada tugas terbit: 0% (bukan null) karena aktivitas ada.
    const classRecord = await createClass('tugas', { enrollStudent2: false });
    const m1 = classRecord.meetings.find((m) => m.meeting_number === 1);
    await createAssignment(m1, 100, {});
    const bare = await request(`/api/classes/${classRecord.id}/progress`);
    assert.equal(bare.status, 200);
    const bareRow = (await bare.json()).data.items[0];
    assert.deepEqual(bareRow.progress.assignments, { completed: 0, total: 1, percentage: 0 });
    assert.equal(bareRow.progress.attendance.percentage, null);
    assert.equal(bareRow.overall_percentage, 0);
  });
});
