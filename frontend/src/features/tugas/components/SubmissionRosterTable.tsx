/**
 * features/tugas/components/SubmissionRosterTable.tsx
 *
 * Tabel roster penilaian (Fase 4 MVP 3, Bab 6): NIM, nama, waktu kumpul,
 * status, skor, dan aksi (unduh berkas / nilai). Label & warna status
 * memakai `SubmissionStatusBadge` agar konsisten dengan halaman tugas lain.
 *
 * Responsif (Fase 5): pada layar < md data yang sama dirender sebagai kartu
 * bertumpuk (lebih ramah sentuh) alih-alih scroll horizontal.
 */
import { formatDateTime, formatNumber } from '../../../lib/format';
import type { SubmissionRosterEntry } from '../../../types/tugas';
import { Table, TBody, TD, TH, THead, TR } from '../../../components/ui';
import SubmissionStatusBadge from './SubmissionStatusBadge';
import { parseApiDate, rosterEntryBadgeStatus } from '../assignmentMeta';

export interface SubmissionRosterTableProps {
  entries: SubmissionRosterEntry[];
  /** Submission yang sedang dalam proses penilaian (tombol loading). */
  gradingStudentId?: string | null;
  /** Submission yang sedang diunduh (tombol loading). */
  downloadingSubmissionId?: string | null;
  onGrade: (entry: SubmissionRosterEntry) => void;
  onDownload: (entry: SubmissionRosterEntry) => void;
}

export default function SubmissionRosterTable({
  entries,
  gradingStudentId = null,
  downloadingSubmissionId = null,
  onGrade,
  onDownload,
}: SubmissionRosterTableProps) {
  return (
    <>
      {/* ------------------------------------------------- tabel (md ke atas) */}
      <div className="hidden md:block">
        <Table aria-label="Roster submission">
          <THead>
            <TR>
              <TH>NIM</TH>
              <TH>Nama</TH>
              <TH>Waktu Kumpul</TH>
              <TH>Status</TH>
              <TH>Skor</TH>
              <TH>Aksi</TH>
            </TR>
          </THead>
          <TBody>
            {entries.map((entry) => {
              const submittedAt = parseApiDate(entry.submitted_at);
              const hasSubmission = entry.submission_id !== null;
              return (
                <TR key={entry.student_id}>
                  <TD className="whitespace-nowrap font-label-md text-label-md">
                    {entry.nim}
                  </TD>
                  <TD className="font-medium">{entry.full_name ?? '—'}</TD>
                  <TD className="whitespace-nowrap">
                    {submittedAt ? formatDateTime(submittedAt) : '—'}
                  </TD>
                  <TD>
                    <SubmissionStatusBadge status={rosterEntryBadgeStatus(entry.status)} />
                  </TD>
                  <TD className="whitespace-nowrap">
                    {entry.score !== null ? formatNumber(entry.score, { maximumFractionDigits: 2 }) : '—'}
                  </TD>
                  <TD>
                    {hasSubmission ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {entry.download_url ? (
                          <button
                            type="button"
                            onClick={() => onDownload(entry)}
                            disabled={downloadingSubmissionId === entry.submission_id}
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                              download
                            </span>
                            Unduh
                          </button>
                        ) : (
                          <span className="font-body-sm text-body-sm text-on-surface-variant">
                            Berkas tidak tersedia
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onGrade(entry)}
                          disabled={gradingStudentId === entry.student_id}
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm hover:bg-primary-hover transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            grading
                          </span>
                          Nilai
                        </button>
                      </div>
                    ) : (
                      <span className="font-body-sm text-body-sm text-on-surface-variant">—</span>
                    )}
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      </div>

      {/* ------------------------------------------------- kartu (di bawah md) */}
      <ul
        aria-label="Roster submission (tampilan mobile)"
        className="flex flex-col gap-3 md:hidden"
      >
        {entries.map((entry) => {
          const submittedAt = parseApiDate(entry.submitted_at);
          const hasSubmission = entry.submission_id !== null;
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
                <SubmissionStatusBadge status={rosterEntryBadgeStatus(entry.status)} />
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-2 font-body-sm text-body-sm">
                <div>
                  <dt className="text-on-surface-variant">Waktu kumpul</dt>
                  <dd className="text-on-surface">
                    {submittedAt ? formatDateTime(submittedAt) : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-on-surface-variant">Skor</dt>
                  <dd className="text-on-surface">
                    {entry.score !== null
                      ? formatNumber(entry.score, { maximumFractionDigits: 2 })
                      : '—'}
                  </dd>
                </div>
              </dl>
              {hasSubmission && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {entry.download_url ? (
                    <button
                      type="button"
                      onClick={() => onDownload(entry)}
                      disabled={downloadingSubmissionId === entry.submission_id}
                      className="inline-flex min-h-10 items-center gap-1.5 h-10 px-3 rounded-lg border border-outline text-primary font-label-sm text-label-sm hover:bg-primary/8 transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        download
                      </span>
                      Unduh
                    </button>
                  ) : (
                    <span className="font-body-sm text-body-sm text-on-surface-variant">
                      Berkas tidak tersedia
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onGrade(entry)}
                    disabled={gradingStudentId === entry.student_id}
                    className="inline-flex min-h-10 items-center gap-1.5 h-10 px-3 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm hover:bg-primary-hover transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      grading
                    </span>
                    Nilai
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
