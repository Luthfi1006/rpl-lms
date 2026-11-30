/**
 * features/tugas/components/GradeSubmissionDialog.tsx
 *
 * Dialog penilaian submission (Fase 4 MVP 3, Bab 3.6):
 * - Skor 0–100 dengan maksimal 2 desimal (validasi klien `scoreValidationError`)
 *   sebelum dikirim; error server (400/403/404) dipetakan `describeGradeError`.
 * - Feedback opsional ≤ 2000 karakter; kosong → kirim `null` eksplisit untuk
 *   mengosongkan feedback sebelumnya (semantik backend).
 * - Navigasi antar submission (sebelumnya/berikutnya) tanpa kehilangan filter
 *   roster; posisi ditampilkan agar dosen tahu progres penilaian.
 */
import { useEffect, useState } from 'react';

import { Alert, Button, Input, Modal } from '../../../components/ui';
import { formatNumber } from '../../../lib/format';
import type { SubmissionRosterEntry } from '../../../types/tugas';
import { parseScoreInput, scoreValidationError } from '../assignmentMeta';

export interface GradeSubmissionDialogProps {
  open: boolean;
  entry: SubmissionRosterEntry | null;
  submitting: boolean;
  /** Pesan error dari server (sudah dipetakan pemanggil). */
  error: string | null;
  onSubmit: (payload: { score: number; feedback: string | null }) => void;
  onClose: () => void;
  /** Navigasi antar submission pada daftar terfilter (opsional). */
  onPrev?: () => void;
  onNext?: () => void;
  canPrev?: boolean;
  canNext?: boolean;
  /** Label posisi, mis. "3 dari 20". */
  positionLabel?: string;
}

const FEEDBACK_MAX = 2000;

export default function GradeSubmissionDialog({
  open,
  entry,
  submitting,
  error,
  onSubmit,
  onClose,
  onPrev,
  onNext,
  canPrev = false,
  canNext = false,
  positionLabel,
}: GradeSubmissionDialogProps) {
  const [score, setScore] = useState('');
  const [feedback, setFeedback] = useState('');
  const [scoreError, setScoreError] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  // Prefill dari entry yang dinilai; reset error saat pindah submission.
  useEffect(() => {
    if (!open || !entry) return;
    setScore(entry.score !== null ? String(entry.score) : '');
    setFeedback(entry.feedback ?? '');
    setScoreError(null);
    setFeedbackError(null);
  }, [open, entry]);

  if (!entry) return null;

  const handleSubmit = () => {
    const scoreIssue = scoreValidationError(score);
    setScoreError(scoreIssue);

    const trimmedFeedback = feedback.trim();
    const feedbackIssue =
      trimmedFeedback.length > FEEDBACK_MAX
        ? `Feedback maksimal ${FEEDBACK_MAX} karakter.`
        : null;
    setFeedbackError(feedbackIssue);

    if (scoreIssue || feedbackIssue) return;

    onSubmit({
      score: parseScoreInput(score),
      // Kosong → null eksplisit mengosongkan feedback sebelumnya (Bab 3.6).
      feedback: trimmedFeedback ? trimmedFeedback : null,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nilai Submission"
      dismissable={!submitting}
      className="max-w-xl"
      footer={
        <>
          {(onPrev || onNext) && (
            <div className="mr-auto flex items-center gap-2">
              <Button
                variant="outlined"
                size="sm"
                onClick={onPrev}
                disabled={!canPrev || submitting}
                aria-label="Submission sebelumnya"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  chevron_left
                </span>
                Sebelumnya
              </Button>
              <Button
                variant="outlined"
                size="sm"
                onClick={onNext}
                disabled={!canNext || submitting}
                aria-label="Submission berikutnya"
              >
                Berikutnya
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  chevron_right
                </span>
              </Button>
            </div>
          )}
          <Button variant="text" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button variant="filled" onClick={handleSubmit} loading={submitting}>
            Simpan Nilai
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <p className="font-title-md text-title-md text-on-surface font-semibold">
            {entry.full_name ?? entry.nim}
          </p>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            NIM {entry.nim}
            {positionLabel ? ` • ${positionLabel}` : ''}
            {entry.score !== null
              ? ` • Skor saat ini ${formatNumber(entry.score, { maximumFractionDigits: 2 })}`
              : ' • Belum dinilai'}
          </p>
        </div>

        {error && (
          <Alert variant="error">
            <p>{error}</p>
          </Alert>
        )}

        <Input
          label="Skor (0–100)"
          required
          type="number"
          inputMode="decimal"
          min={0}
          max={100}
          step={0.01}
          value={score}
          error={scoreError ?? undefined}
          helperText={scoreError ? undefined : 'Angka 0–100, maksimal 2 digit desimal.'}
          onChange={(event) => setScore(event.target.value)}
        />

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="grade-feedback"
            className="font-label-md text-label-md text-on-surface-variant"
          >
            Feedback
            <span className="font-body-sm text-body-sm text-on-surface-variant">
              {' '}
              (opsional)
            </span>
          </label>
          <textarea
            id="grade-feedback"
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            rows={4}
            maxLength={FEEDBACK_MAX}
            aria-invalid={feedbackError ? true : undefined}
            aria-describedby={feedbackError ? 'grade-feedback-message' : undefined}
            placeholder="Masukan untuk mahasiswa (maks. 2000 karakter)…"
            className={
              'w-full rounded-xl bg-surface-container-low border px-3.5 py-2.5 font-body-md text-body-md text-on-surface ' +
              'placeholder:text-on-surface-variant/60 transition-colors ' +
              'focus:outline-2 focus:outline-offset-0 focus:outline-primary ' +
              (feedbackError ? 'border-error' : 'border-outline-variant hover:border-on-surface-variant')
            }
          />
          <p
            id="grade-feedback-message"
            role={feedbackError ? 'alert' : undefined}
            className={
              'font-body-sm text-body-sm ' +
              (feedbackError ? 'text-error' : 'text-on-surface-variant')
            }
          >
            {feedbackError ?? `${feedback.length}/${FEEDBACK_MAX} karakter`}
          </p>
        </div>
      </div>
    </Modal>
  );
}
