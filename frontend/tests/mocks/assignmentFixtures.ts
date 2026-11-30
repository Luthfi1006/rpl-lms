/**
 * tests/mocks/assignmentFixtures.ts
 *
 * Fixture payload endpoint tugas MVP 3 untuk test integrasi Fase 1.
 * Bentuk mencerminkan backend (assignment.service.js — serializeAssignment):
 * daftar mahasiswa memuat `my_submission` ringkas {id, status, score};
 * daftar dosen/admin memuat `_count.submissions`; detail mahasiswa memuat
 * `my_submission` lengkap; detail dosen memuat `roster_summary`.
 * HANYA untuk test (MSW); kode produksi tidak memakai mock/fixture.
 */

import type { SubmissionRoster, SubmissionRosterEntry } from '../../src/types/tugas';

export const MEETING_ID = 'mtg-3';

const DAY = 24 * 60 * 60 * 1000;

/** ISO deadline relatif terhadap waktu test agar countdown dapat diprediksi. */
function iso(offsetMs: number): string {
  return new Date(Date.now() + offsetMs).toISOString();
}

/** Soal berkas pada tugas 1 (detail & daftar). */
export const soalTugas1 = {
  id: 'file-1',
  original_name: 'soal-tugas-1.pdf',
  size_bytes: 204_800,
  mime_type: 'application/pdf',
};

/** Baris daftar tugas versi mahasiswa (my_submission ringkas). */
export function mahasiswaAssignmentRows() {
  return [
    {
      id: 'asg-1',
      meeting_id: MEETING_ID,
      meeting_number: 3,
      title: 'Tugas 1 — Use Case Diagram',
      instructions: 'Buat diagram use case untuk studi kasus perpustakaan.',
      weight_percentage: 20,
      due_date: iso(3 * DAY),
      allow_late: true,
      is_published: true,
      soal: soalTugas1,
      my_submission: null,
    },
    {
      id: 'asg-2',
      meeting_id: MEETING_ID,
      meeting_number: 4,
      title: 'Tugas 2 — Diagram ERD',
      instructions: 'Rancang ERD sistem akademik.',
      weight_percentage: 30,
      due_date: iso(-2 * DAY),
      allow_late: true,
      is_published: true,
      soal: null,
      my_submission: { id: 'sub-2', status: 'SUBMITTED', score: null },
    },
    {
      id: 'asg-3',
      meeting_id: MEETING_ID,
      meeting_number: 5,
      title: 'Tugas 3 — Sprint 1',
      instructions: 'Lakukan sprint pertama kelompok Anda.',
      weight_percentage: 25,
      due_date: iso(-5 * DAY),
      allow_late: true,
      is_published: true,
      soal: null,
      my_submission: { id: 'sub-3', status: 'LATE', score: null },
    },
    {
      id: 'asg-4',
      meeting_id: MEETING_ID,
      meeting_number: 6,
      title: 'Tugas 4 — Refactoring',
      instructions: 'Refactor modul transaksi.',
      weight_percentage: 25,
      due_date: iso(7 * DAY),
      allow_late: false,
      is_published: true,
      soal: null,
      my_submission: { id: 'sub-4', status: 'GRADED', score: 87.5 },
    },
    {
      id: 'asg-6',
      meeting_id: MEETING_ID,
      meeting_number: 7,
      title: 'Tugas 6 — Laporan Pengujian',
      instructions: 'Susun laporan pengujian unit.',
      weight_percentage: 10,
      due_date: iso(-1 * DAY),
      allow_late: true,
      is_published: true,
      soal: null,
      my_submission: null,
    },
  ];
}

/** Baris daftar tugas versi dosen/admin (_count.submissions, termasuk draft). */
export function dosenAssignmentRows() {
  const base = mahasiswaAssignmentRows().map(({ my_submission: _my, ...row }) => row);
  return [
    ...base.map((row, index) => ({ ...row, _count: { submissions: index * 3 } })),
    {
      id: 'asg-5',
      meeting_id: MEETING_ID,
      meeting_number: 8,
      title: 'Tugas 5 — Draft UTS',
      instructions: 'Draf soal tugas pendamping UTS.',
      weight_percentage: 0,
      due_date: iso(10 * DAY),
      allow_late: false,
      is_published: false,
      soal: null,
      _count: { submissions: 0 },
    },
  ];
}

/** Detail tugas 1 versi mahasiswa — sudah mengumpulkan tepat waktu. */
export function mahasiswaAssignmentDetail({ id = 'asg-1' } = {}) {
  if (id === 'asg-4') {
    return {
      ...mahasiswaAssignmentRows().find((row) => row.id === 'asg-4'),
      my_submission: {
        id: 'sub-4',
        status: 'GRADED',
        submitted_at: iso(-2 * DAY),
        is_late: false,
        score: 87.5,
        feedback: 'Refactoring sudah rapi, perhatikan penamaan variabel.',
      },
    };
  }
  if (id === 'asg-6') {
    return {
      ...mahasiswaAssignmentRows().find((row) => row.id === 'asg-6'),
      my_submission: null,
    };
  }
  return {
    ...mahasiswaAssignmentRows().find((row) => row.id === id),
    my_submission: {
      id: 'sub-1',
      status: 'SUBMITTED',
      submitted_at: iso(-1 * DAY),
      is_late: false,
      score: null,
      feedback: null,
    },
  };
}

/** Detail tugas 1 versi dosen/admin — ringkasan roster. */
export function dosenAssignmentDetail() {
  const { my_submission: _my, ...row } = mahasiswaAssignmentRows()[0];
  return {
    ...row,
    roster_summary: {
      total_students: 35,
      submitted: 20,
      late: 3,
      graded: 10,
      not_submitted: 15,
    },
  };
}

// ---------------------------------------------------------------------------
// Fase 4 — Roster penilaian (GET /assignments/:id/submissions)
// ---------------------------------------------------------------------------

/** Baris roster penilaian (schema SubmissionRosterEntry OpenAPI v1.4.1). */
export function rosterEntry(
  index: number,
  overrides: Partial<SubmissionRosterEntry> = {}
): SubmissionRosterEntry {
  const nim = String(22_670_000 + index).padStart(8, '0');
  return {
    student_id: `stu-${index}`,
    nim,
    full_name: `Mahasiswa ${index}`,
    submission_id: `sub-r${index}`,
    submitted_at: iso(-index * 60 * 60 * 1000),
    is_late: false,
    score: null,
    feedback: null,
    status: 'SUBMITTED',
    download_url: `/api/submissions/sub-r${index}/download`,
    ...overrides,
  };
}

/**
 * Roster 12 mahasiswa (2 halaman @ 10 baris): 6 SUBMITTED, 1 LATE,
 * 2 GRADED, 3 NOT_SUBMITTED — mencakup baris tanpa berkas (`download_url`
 * null) untuk indikator "berkas tidak tersedia".
 */
export function dosenSubmissionRoster(): SubmissionRoster {
  const roster = [
    rosterEntry(1),
    rosterEntry(2),
    rosterEntry(3),
    rosterEntry(4, {
      status: 'LATE',
      is_late: true,
      submitted_at: iso(-30 * 60 * 60 * 1000),
    }),
    rosterEntry(5, {
      status: 'GRADED',
      score: 88.5,
      feedback: 'Struktur kode sudah baik.',
      graded_at: iso(-2 * 60 * 60 * 1000),
    }),
    rosterEntry(6, { status: 'GRADED', score: 72, download_url: null }),
    rosterEntry(7, {
      status: 'NOT_SUBMITTED',
      submission_id: null,
      submitted_at: null,
      download_url: null,
    }),
    rosterEntry(8, {
      status: 'NOT_SUBMITTED',
      submission_id: null,
      submitted_at: null,
      download_url: null,
    }),
    rosterEntry(9),
    rosterEntry(10),
    rosterEntry(11),
    rosterEntry(12, {
      status: 'NOT_SUBMITTED',
      submission_id: null,
      submitted_at: null,
      download_url: null,
    }),
  ];
  return {
    total_students: roster.length,
    submitted: 9,
    late: 1,
    graded: 2,
    not_submitted: 3,
    roster,
  };
}
