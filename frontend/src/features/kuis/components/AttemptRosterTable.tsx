/**
 * features/kuis/components/AttemptRosterTable.tsx
 *
 * Tabel roster percobaan kuis (Fase 6 MVP 4, Bab 3.4): NIM, nama, status,
 * skor, waktu mulai/dikumpulkan, dan aksi Nilai. Status memakai label &
 * warna `QUIZ_ROSTER_STATUS_META` (termasuk "Belum mengerjakan" untuk
 * mahasiswa ter-enroll yang belum memulai — R-10).
 *
 * Responsif: pada layar < md data yang sama dirender sebagai kartu
 * bertumpuk (pola sama dengan roster submission MVP 3).
 */
import { Badge, Table, TBody, TD, TH, THead, TR } from '../../../components/ui';
import { formatDateTime, formatNumber } from '../../../lib/format';
import type { QuizRosterEntry } from '../../../types/quiz';
import { parseApiDate } from '../quizMeta';
import { QUIZ_ROSTER_STATUS_META, canGradeRosterEntry } from '../lib/quizGrading';

export interface AttemptRosterTableProps {
  entries: QuizRosterEntry[];
  /** Percobaan yang sedang dinilai (tombol loading). */
  gradingAttemptId?: string | null;
  onGrade: (entry: QuizRosterEntry) => void;
}

function scoreText(entry: QuizRosterEntry): string {
  return entry.score !== null
    ? formatNumber(entry.score, { maximumFractionDigits: 2 })
    : '—';
}

function formatMoment(value: string | null): string {
  const date = parseApiDate(value);
  return date ? formatDateTime(date) : '—';
}

export default function AttemptRosterTable({
  entries,
  gradingAttemptId = null,
  onGrade,
}: AttemptRosterTableProps) {
  const renderGradeAction = (entry: QuizRosterEntry) => {
    if (!canGradeRosterEntry(entry)) {
      return (
        <span className="font-body-sm text-body-sm text-on-surface-variant">
          {entry.status === 'IN_PROGRESS' ? 'Sedang mengerjakan' : '—'}
        </span>
      );
    }

    return (
      <button
        type="button"
        onClick={() => onGrade(entry)}
        disabled={gradingAttemptId === entry.attempt_id}
        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm hover:bg-primary-hover transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          grading
        </span>
        {entry.status === 'GRADED' ? 'Tinjau' : 'Nilai'}
      </button>
    );
  };

  return (
    <>
      {/* ------------------------------------------------- tabel (md ke atas) */}
      <div className="hidden md:block">
        <Table aria-label="Roster percobaan kuis">
          <THead>
            <TR>
              <TH>NIM</TH>
              <TH>Nama</TH>
              <TH>Status</TH>
              <TH>Skor</TH>
              <TH>Mulai</TH>
              <TH>Dikumpulkan</TH>
              <TH>Aksi</TH>
            </TR>
          </THead>
          <TBody>
            {entries.map((entry) => {
              const meta = QUIZ_ROSTER_STATUS_META[entry.status];
              return (
                <TR key={entry.student_id}>
                  <TD className="whitespace-nowrap font-label-md text-label-md">{entry.nim}</TD>
                  <TD className="font-medium">{entry.full_name ?? '—'}</TD>
                  <TD>
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                  </TD>
                  <TD className="whitespace-nowrap">{scoreText(entry)}</TD>
                  <TD className="whitespace-nowrap">{formatMoment(entry.started_at)}</TD>
                  <TD className="whitespace-nowrap">{formatMoment(entry.submitted_at)}</TD>
                  <TD>{renderGradeAction(entry)}</TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      </div>

      {/* ------------------------------------------------- kartu (di bawah md) */}
      <ul
        aria-label="Roster percobaan kuis (tampilan mobile)"
        className="flex flex-col gap-3 md:hidden"
      >
        {entries.map((entry) => {
          const meta = QUIZ_ROSTER_STATUS_META[entry.status];
          return (
            <li
              key={entry.student_id}
              className="rounded-xl border border-outline-variant/40 bg-surface-container p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-label-lg text-label-lg text-on-surface font-medium truncate">
                    {entry.full_name ?? '—'}
                  </p>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    NIM {entry.nim}
                  </p>
                </div>
                <Badge variant={meta.variant}>{meta.label}</Badge>
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-2 font-body-sm text-body-sm">
                <div>
                  <dt className="text-on-surface-variant">Skor</dt>
                  <dd className="text-on-surface">{scoreText(entry)}</dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Dikumpulkan</dt>
                  <dd className="text-on-surface">{formatMoment(entry.submitted_at)}</dd>
                </div>
              </dl>
              <div className="mt-3">{renderGradeAction(entry)}</div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
