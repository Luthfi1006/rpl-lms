/**
 * features/tugas/components/AssignmentCard.tsx
 *
 * Kartu tugas pada daftar tugas kelas (Fase 1 MVP 3). Menampilkan judul,
 * pertemuan, bobot, deadline, countdown berbasis waktu server, status
 * pengumpulan + skor (mahasiswa), atau jumlah submission & penanda draft
 * (dosen pengampu/Admin). Seluruh kartu adalah tautan ke detail tugas.
 */
import { Link } from 'react-router-dom';
import DeadlineBadge from '../../../components/DeadlineBadge';
import { Badge } from '../../../components/ui';
import { formatDateTimeWithZone, formatNumber } from '../../../lib/format';
import type { AssignmentListEntry } from '../../../types/tugas';
import {
  parseApiDate,
  studentSubmissionStatus,
} from '../assignmentMeta';
import DeadlineCountdown from './DeadlineCountdown';
import SubmissionStatusBadge from './SubmissionStatusBadge';

export interface AssignmentCardProps {
  assignment: AssignmentListEntry;
  classId: string;
  role: 'mahasiswa' | 'dosen' | 'admin';
  /** Waktu acuan (server bila tersedia) untuk status & countdown. */
  now: Date;
  /** Acuan waktu server untuk countdown; null → fallback jam perangkat. */
  serverTime?: string | null;
}

export default function AssignmentCard({
  assignment,
  classId,
  role,
  now,
  serverTime = null,
}: AssignmentCardProps) {
  const isStudent = role === 'mahasiswa';
  const status = isStudent ? studentSubmissionStatus(assignment, now) : null;
  const due = parseApiDate(assignment.due_date);
  // Countdown tampil selama deadline relevan: mahasiswa yang sudah mengumpulkan
  // / dinilai tidak memerlukannya; dosen/admin selalu melihat sisa waktu.
  const showCountdown =
    due != null && (!isStudent || status === 'not_submitted' || status === 'late_no_submission');

  return (
    <Link
      to={`/classes/${classId}/assignments/${assignment.id}`}
      className="block rounded-2xl border border-outline-variant/40 bg-surface-container p-space-md shadow-[0px_1px_3px_rgba(15,23,42,0.08)] transition-colors hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-space-xs">
          <span className="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-bold">
            Pertemuan {assignment.meeting_number}
          </span>
          {!assignment.is_published && !isStudent && <Badge variant="neutral">Belum dibuka</Badge>}
          {status && <SubmissionStatusBadge status={status} />}
          {showCountdown && due && (
            <DeadlineBadge target={due} now={now} contextLabel="Deadline" />
          )}
        </div>

        <h3 className="font-title-lg text-title-lg text-on-surface font-semibold">
          {assignment.title}
        </h3>

        <div className="flex flex-wrap items-center gap-x-space-md gap-y-1 font-body-sm text-body-sm text-on-surface-variant">
          <span className="inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
              percent
            </span>
            Bobot {formatNumber(assignment.weight_percentage)}%
          </span>
          {due && (
            <span className="inline-flex items-center gap-1">
              <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
                event
              </span>
              Deadline: {formatDateTimeWithZone(due)}
            </span>
          )}
          {assignment.soal && (
            <span className="inline-flex items-center gap-1">
              <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
                attach_file
              </span>
              {assignment.soal.original_name}
            </span>
          )}
          {!isStudent && (
            <span className="inline-flex items-center gap-1">
              <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
                group
              </span>
              {formatNumber(assignment._count?.submissions ?? 0)} submission
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-space-md gap-y-1">
          {showCountdown && (
            <DeadlineCountdown dueDate={assignment.due_date} serverTime={serverTime} />
          )}
          {status === 'graded' && assignment.my_submission?.score != null && (
            <span className="inline-flex items-center gap-1 font-label-sm text-label-sm font-semibold text-info-ink">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                grade
              </span>
              Skor: {formatNumber(assignment.my_submission.score)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
