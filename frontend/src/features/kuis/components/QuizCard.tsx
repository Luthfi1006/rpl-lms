/**
 * features/kuis/components/QuizCard.tsx
 *
 * Kartu kuis pada daftar kuis kelas (Fase 3 MVP 4). Menampilkan judul,
 * pertemuan, durasi, jendela buka/tutup, jumlah soal, status jendela
 * (dihitung dari waktu server), penanda draft & jumlah percobaan
 * (dosen pengampu/Admin). Seluruh kartu adalah tautan ke detail kuis.
 *
 * Catatan kontrak: daftar kuis backend belum memuat status percobaan milik
 * mahasiswa (`my_attempt`) — tidak dirender agar tidak menampilkan data
 * palsu (pola G4-07/G4-08: jangan mengklaim yang tidak tersedia).
 */
import { Link } from 'react-router-dom';

import { Badge } from '../../../components/ui';
import { formatDateTimeWithZone, formatNumber } from '../../../lib/format';
import type { QuizListItem } from '../../../types/quiz';
import { formatDuration, parseApiDate, quizWindowStatus } from '../quizMeta';
import QuizWindowBadge from './QuizWindowBadge';

export interface QuizCardProps {
  quiz: QuizListItem;
  classId: string;
  role: 'mahasiswa' | 'dosen' | 'admin';
  /** Waktu acuan (server bila tersedia) untuk status jendela. */
  now: Date;
}

export default function QuizCard({ quiz, classId, role, now }: QuizCardProps) {
  const isStudent = role === 'mahasiswa';
  const status = quizWindowStatus(quiz, now);
  const open = parseApiDate(quiz.open_at);
  const close = parseApiDate(quiz.close_at);

  return (
    <Link
      to={`/classes/${classId}/quizzes/${quiz.id}`}
      className="block rounded-2xl border border-outline-variant/40 bg-surface-container p-space-md shadow-[0px_1px_3px_rgba(15,23,42,0.08)] transition-colors hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-space-xs">
          <span className="font-caption text-caption text-on-surface-variant uppercase tracking-wider font-bold">
            Pertemuan {quiz.meeting_number}
          </span>
          <QuizWindowBadge status={status} />
          {!quiz.is_published && !isStudent && <Badge variant="neutral">Draf</Badge>}
        </div>

        <h3 className="font-title-lg text-title-lg text-on-surface font-semibold">
          {quiz.title}
        </h3>

        <div className="flex flex-wrap items-center gap-x-space-md gap-y-1 font-body-sm text-body-sm text-on-surface-variant">
          <span className="inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
              timer
            </span>
            Durasi {formatDuration(quiz.duration_minutes)}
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
            {formatNumber(quiz.question_count)} soal
          </span>
          {!isStudent && (
            <span className="inline-flex items-center gap-1">
              <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
                group
              </span>
              {formatNumber(quiz.attempt_count ?? 0)} percobaan
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
