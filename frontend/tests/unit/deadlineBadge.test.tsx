/**
 * tests/unit/deadlineBadge.test.tsx
 *
 * Unit test helper `getDeadlineBadgeInfo` di `lib/format.ts`, komponen
 * `DeadlineBadge`, serta integrasinya di `AssignmentCard` dan `ExamCard`.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import DeadlineBadge from '@/components/DeadlineBadge';
import AssignmentCard from '@/features/tugas/components/AssignmentCard';
import ExamCard from '@/features/ujian/components/ExamCard';
import { getDeadlineBadgeInfo } from '@/lib/format';
import type { AssignmentListEntry } from '@/types/tugas';
import type { ExamSummary } from '@/types/ujian';

// Waktu acuan lokal yang deterministik untuk menguji selisih hari kalender.
const NOW = new Date(2026, 11, 4, 9, 0, 0); // 4 Des 2026 09:00 lokal

function localIsoOffset(year: number, monthIndex: number, day: number, hour: number, minute = 0): string {
  const date = new Date(year, monthIndex, day, hour, minute, 0);
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const hh = String(Math.floor(Math.abs(offsetMinutes) / 60)).padStart(2, '0');
  const mm = String(Math.abs(offsetMinutes) % 60).padStart(2, '0');
  const local = new Date(date.getTime() + offsetMinutes * 60_000);
  return `${local.toISOString().slice(0, 19)}${sign}${hh}:${mm}`;
}

describe('getDeadlineBadgeInfo (lib/format.ts)', () => {
  it('mengembalikan null untuk target atau now yang null/undefined/invalid', () => {
    expect(getDeadlineBadgeInfo(null, NOW)).toBeNull();
    expect(getDeadlineBadgeInfo(undefined, NOW)).toBeNull();
    expect(getDeadlineBadgeInfo('not-a-date', NOW)).toBeNull();
    expect(getDeadlineBadgeInfo(new Date('invalid'), NOW)).toBeNull();
    expect(getDeadlineBadgeInfo(NOW, new Date('invalid'))).toBeNull();
    expect(getDeadlineBadgeInfo(0, 1_000)).toEqual({
      status: 'overdue',
      label: 'Terlambat',
      tone: 'danger',
      daysRemaining: 0,
    });
  });

  it('menandai "Terlambat" (danger) saat target <= now', () => {
    expect(getDeadlineBadgeInfo(new Date(2026, 11, 4, 9, 0, 0), NOW)).toEqual({
      status: 'overdue',
      label: 'Terlambat',
      tone: 'danger',
      daysRemaining: 0,
    });
    expect(getDeadlineBadgeInfo(new Date(2026, 11, 3, 23, 59, 0), NOW)).toEqual({
      status: 'overdue',
      label: 'Terlambat',
      tone: 'danger',
      daysRemaining: 0,
    });
  });

  it('menandai "Hari ini" (warning) saat target di hari yang sama dan belum lewat', () => {
    expect(getDeadlineBadgeInfo(new Date(2026, 11, 4, 23, 59, 0), NOW)).toEqual({
      status: 'today',
      label: 'Hari ini',
      tone: 'warning',
      daysRemaining: 0,
    });
  });

  it('menandai "N hari lagi" (warning) untuk 1 s/d 3 hari lagi', () => {
    expect(getDeadlineBadgeInfo(new Date(2026, 11, 5, 10, 0, 0), NOW)).toEqual({
      status: 'upcoming',
      label: '1 hari lagi',
      tone: 'warning',
      daysRemaining: 1,
    });
    expect(getDeadlineBadgeInfo(new Date(2026, 11, 7, 23, 59, 0), NOW)).toEqual({
      status: 'upcoming',
      label: '3 hari lagi',
      tone: 'warning',
      daysRemaining: 3,
    });
  });

  it('menandai "N hari lagi" (info) untuk > 3 hari lagi', () => {
    expect(getDeadlineBadgeInfo(new Date(2026, 11, 9, 12, 0, 0), NOW)).toEqual({
      status: 'upcoming',
      label: '5 hari lagi',
      tone: 'info',
      daysRemaining: 5,
    });
  });
});

describe('DeadlineBadge', () => {
  it('merender chip dengan teks dan tooltip yang sesuai', () => {
    const target = localIsoOffset(2026, 11, 7, 23, 59);
    render(<DeadlineBadge target={target} now={NOW} contextLabel="Deadline" />);

    const label = screen.getByText('3 hari lagi');
    expect(label).toBeInTheDocument();
    expect(label.closest('span[title]')).toHaveAttribute('title', expect.stringContaining('Deadline:'));
  });

  it('tidak merender apa pun bila target invalid', () => {
    const { container } = render(<DeadlineBadge target="invalid" now={NOW} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('Integrasi DeadlineBadge di AssignmentCard & ExamCard', () => {
  it('AssignmentCard menampilkan chip countdown saat relevan dan menyembunyikannya bila sudah dikumpulkan', () => {
    const serverTime = NOW.toISOString();
    const baseAssignment: AssignmentListEntry = {
      id: 'asg-1',
      meeting_id: 'mtg-1',
      meeting_number: 4,
      title: 'Tugas Normalisasi',
      instructions: null,
      due_date: localIsoOffset(2026, 11, 7, 23, 59),
      weight_percentage: 15,
      allow_late: true,
      is_published: true,
      soal: null,
      my_submission: null,
    };

    const { rerender } = render(
      <MemoryRouter>
        <AssignmentCard
          assignment={baseAssignment}
          classId="cls-1"
          role="mahasiswa"
          now={NOW}
          serverTime={serverTime}
        />
      </MemoryRouter>
    );
    expect(screen.getByText('3 hari lagi')).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <AssignmentCard
          assignment={{
            ...baseAssignment,
            due_date: localIsoOffset(2026, 11, 4, 23, 59),
          }}
          classId="cls-1"
          role="mahasiswa"
          now={NOW}
          serverTime={serverTime}
        />
      </MemoryRouter>
    );
    expect(screen.getByText('Hari ini')).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <AssignmentCard
          assignment={{
            ...baseAssignment,
            due_date: localIsoOffset(2026, 11, 3, 20, 0),
          }}
          classId="cls-1"
          role="mahasiswa"
          now={NOW}
          serverTime={serverTime}
        />
      </MemoryRouter>
    );
    expect(screen.getByText('Terlambat')).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <AssignmentCard
          assignment={{
            ...baseAssignment,
            my_submission: { id: 'sub-1', status: 'SUBMITTED', score: null },
          }}
          classId="cls-1"
          role="mahasiswa"
          now={NOW}
          serverTime={serverTime}
        />
      </MemoryRouter>
    );
    expect(screen.queryByText('3 hari lagi')).not.toBeInTheDocument();
  });

  it('ExamCard menampilkan chip countdown saat belum dibuka / berlangsung dan menyembunyikannya saat ditutup', () => {
    const baseExam: ExamSummary = {
      id: 'exam-1',
      meeting_id: 'mtg-8',
      meeting_number: 8,
      assessment_type: 'UTS',
      title: 'UTS Basis Data',
      instructions: null,
      duration_minutes: 90,
      open_at: localIsoOffset(2026, 11, 7, 8, 0),
      close_at: localIsoOffset(2026, 11, 7, 10, 0),
      is_published: true,
      question_count: 25,
      eligibility: null,
    };

    const { rerender } = render(
      <MemoryRouter>
        <ExamCard exam={baseExam} classId="cls-1" role="mahasiswa" now={NOW} />
      </MemoryRouter>
    );
    expect(screen.getByText('3 hari lagi')).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <ExamCard
          exam={{
            ...baseExam,
            open_at: localIsoOffset(2026, 11, 4, 8, 0),
            close_at: localIsoOffset(2026, 11, 4, 18, 0),
          }}
          classId="cls-1"
          role="mahasiswa"
          now={NOW}
        />
      </MemoryRouter>
    );
    expect(screen.getByText('Hari ini')).toBeInTheDocument();

    // Batas tepat now === close_at tetap berstatus berlangsung ("Hari ini"), bukan "Terlambat".
    rerender(
      <MemoryRouter>
        <ExamCard
          exam={{
            ...baseExam,
            open_at: localIsoOffset(2026, 11, 4, 8, 0),
            close_at: localIsoOffset(2026, 11, 4, 9, 0),
          }}
          classId="cls-1"
          role="mahasiswa"
          now={NOW}
        />
      </MemoryRouter>
    );
    expect(screen.getByText('Hari ini')).toBeInTheDocument();
    expect(screen.queryByText('Terlambat')).not.toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <ExamCard
          exam={{
            ...baseExam,
            open_at: localIsoOffset(2026, 11, 2, 8, 0),
            close_at: localIsoOffset(2026, 11, 3, 10, 0),
          }}
          classId="cls-1"
          role="mahasiswa"
          now={NOW}
        />
      </MemoryRouter>
    );
    expect(screen.getByText('Ditutup')).toBeInTheDocument();
    expect(screen.queryByText('Terlambat')).not.toBeInTheDocument();
  });
});
