/**
 * features/ujian/components/ExamCard.tsx
 *
 * Kartu UTS/UAS pada daftar ujian kelas (Fase 3 MVP 5). Menampilkan jenis
 * evaluasi (UTS P-8 / UAS P-16), judul, durasi, jendela buka/tutup, jumlah
 * soal, dan status jendela dari waktu server.
 *
 * Mahasiswa juga melihat ringkasan kelayakan dari backend (`eligibility`
 * pada daftar ujian). Bila backend tidak mengirimkannya, kartu menampilkan
 * status "belum diverifikasi" — UI tidak pernah mengasumsikan eligible.
 */
import { Link } from 'react-router-dom';

import DeadlineBadge from '../../../components/DeadlineBadge';
import { Badge } from '../../../components/ui';
import { formatDateTimeWithZone, formatNumber } from '../../../lib/format';
import type { ExamSummary } from '../../../types/ujian';
import { formatDuration, parseApiDate, quizWindowStatus } from '../../kuis/quizMeta';
import QuizWindowBadge from '../../kuis/components/QuizWindowBadge';
import { EXAM_ASSESSMENT_META, formatPercentage } from '../examMeta';

export interface ExamCardProps {
  exam: ExamSummary;
  classId: string;
  role: 'mahasiswa' | 'dosen' | 'admin';
  /** Waktu acuan (server bila tersedia) untuk status jendela. */
  now: Date;
}

export default function ExamCard({ exam, classId, role, now }: ExamCardProps) {
  const isStudent = role === 'mahasiswa';
  const status = quizWindowStatus(exam, now);
  const open = parseApiDate(exam.open_at);
  const close = parseApiDate(exam.close_at);
  const deadlineTarget =
    status === 'belum_dibuka' ? open : status === 'berlangsung' ? close : null;
  const deadlineContext = status === 'belum_dibuka' ? 'Dibuka' : 'Ditutup';
  // quizWindowStatus memakai `now > close`, sehingga saat `now === close` ujian masih berlangsung.
  const deadlineNow =
    status === 'berlangsung' && close && close.getTime() === now.getTime()
      ? new Date(now.getTime() - 1)
      : now;
  const assessment = EXAM_ASSESSMENT_META[exam.assessment_type];
  const eligibility = exam.eligibility;

  return (
    <Link
      to={`/classes/${classId}/exams/${exam.id}`}
      className="block rounded-2xl border border-outline-variant/40 bg-surface-container p-space-md shadow-[0px_1px_3px_rgba(15,23,42,0.08)] transition-colors hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-space-xs">
          <Badge variant={assessment.variant}>{assessment.label}</Badge>
          <span className="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-bold">
            Pertemuan {exam.meeting_number}
          </span>
          <QuizWindowBadge status={status} />
          {deadlineTarget && (
            <DeadlineBadge
              target={deadlineTarget}
              now={deadlineNow}
              contextLabel={deadlineContext}
            />
          )}
          {!exam.is_published && !isStudent && <Badge variant="neutral">Draf</Badge>}
        </div>

        <h3 className="font-title-lg text-title-lg text-on-surface font-semibold">
          {exam.title}
        </h3>

        <div className="flex flex-wrap items-center gap-x-space-md gap-y-1 font-body-sm text-body-sm text-on-surface-variant">
          <span className="inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
              timer
            </span>
            Durasi {formatDuration(exam.duration_minutes)}
          </span>
          {open && (
            <span className="inline-flex items-center gap-1">
              <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
                lock_open
              </span>
              Buka: {formatDateTimeWithZone(open)}
            </span>
          )}
          {close && (
            <span className="inline-flex items-center gap-1">
              <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
                lock_clock
              </span>
              Tutup: {formatDateTimeWithZone(close)}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
              help
            </span>
            {formatNumber(exam.question_count)} soal
          </span>
          {!isStudent && (
            <span className="inline-flex items-center gap-1">
              <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
                group
              </span>
              {formatNumber(exam.attempt_count ?? 0)} percobaan
            </span>
          )}
        </div>

        {isStudent && (
          <div className="mt-1 flex flex-wrap items-center gap-2 font-body-sm text-body-sm">
            {eligibility ? (
              <>
                <Badge variant={eligibility.eligible ? 'success' : 'warning'}>
                  {eligibility.eligible ? 'Memenuhi syarat' : 'Belum memenuhi'}
                </Badge>
                <span className="text-on-surface-variant">
                  Kehadiran {formatPercentage(eligibility.attendance_percentage)} • ambang{' '}
                  {formatPercentage(eligibility.threshold_percentage)}
                </span>
              </>
            ) : (
              <Badge variant="neutral">Kelayakan belum diverifikasi</Badge>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
