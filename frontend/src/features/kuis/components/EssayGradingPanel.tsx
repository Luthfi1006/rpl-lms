/**
 * features/kuis/components/EssayGradingPanel.tsx
 *
 * Panel penilaian esai (Fase 6 MVP 4, Bab 3.4) — dialog dosen pengampu:
 * - Memuat detail percobaan versi dosen (`GET /quiz-attempts/:attemptId`)
 *   lewat hook pemanggil; panel hanya merender.
 * - Setiap soal esai menampilkan jawaban mahasiswa, kunci/pedoman dosen,
 *   input poin (0..poin soal, maks 2 desimal) dan feedback (≤ 2000 karakter).
 * - Validasi klien sebelum kirim (`validateEssayGrading`); error server
 *   (400/403/404) ditampilkan apa adanya.
 * - Pilihan ganda sudah dinilai otomatis — panel menampilkan ringkasan
 *   poinnya sebagai konteks skor akhir.
 */
import { useEffect, useMemo, useState } from 'react';

import { Alert, Badge, Button, Modal, Skeleton } from '../../../components/ui';
import { formatNumber } from '../../../lib/format';
import type {
  QuizGradePayload,
  QuizGraderAttemptDetail,
  QuizRosterEntry,
} from '../../../types/quiz';
import { QUIZ_ROSTER_STATUS_META } from '../lib/quizGrading';
import {
  QUIZ_GRADE_FEEDBACK_MAX,
  buildEssayGradeRows,
  formatPoints,
  validateEssayGrading,
  type EssayGradeRow,
  type EssayGradeValidation,
} from '../lib/quizGrading';

export interface EssayGradingPanelProps {
  open: boolean;
  /** Baris roster yang sedang dinilai. */
  entry: QuizRosterEntry | null;
  /** Detail percobaan versi dosen (undefined selama memuat). */
  detail: QuizGraderAttemptDetail | undefined;
  loading: boolean;
  /** Pesan error pemuatan detail (sudah dipetakan pemanggil). */
  loadError: string | null;
  /** Muat ulang detail percobaan. */
  onRetry: () => void;
  submitting: boolean;
  /** Pesan error penyimpanan penilaian (sudah dipetakan pemanggil). */
  error: string | null;
  onSubmit: (payload: QuizGradePayload) => void;
  onClose: () => void;
}

const EMPTY_VALIDATION: EssayGradeValidation = {
  errors: {},
  payload: { answers: [] },
  valid: false,
};

export default function EssayGradingPanel({
  open,
  entry,
  detail,
  loading,
  loadError,
  onRetry,
  submitting,
  error,
  onSubmit,
  onClose,
}: EssayGradingPanelProps) {
  const [rows, setRows] = useState<EssayGradeRow[]>([]);
  const [validation, setValidation] = useState<EssayGradeValidation>(EMPTY_VALIDATION);

  // Prefill dari detail terbaru (dinilai ulang) setiap percobaan berganti.
  useEffect(() => {
    if (!open || !detail) return;
    setRows(buildEssayGradeRows(detail));
    setValidation(EMPTY_VALIDATION);
  }, [open, detail]);

  const questionsById = useMemo(() => {
    const map = new Map<string, QuizGraderAttemptDetail['questions'][number]>();
    for (const question of detail?.questions ?? []) map.set(question.id, question);
    return map;
  }, [detail]);

  const answersByQuestionId = useMemo(() => {
    const map = new Map<string, QuizGraderAttemptDetail['answers'][number]>();
    for (const answer of detail?.answers ?? []) map.set(answer.question_id, answer);
    return map;
  }, [detail]);

  const multipleChoicePoints = useMemo(() => {
    let total = 0;
    for (const answer of detail?.answers ?? []) {
      const question = questionsById.get(answer.question_id);
      if (question?.type !== 'MULTIPLE_CHOICE') continue;
      total += answer.points_awarded ?? 0;
    }
    return total;
  }, [detail, questionsById]);

  if (!entry) return null;

  const statusMeta = QUIZ_ROSTER_STATUS_META[entry.status];

  const updateRow = (questionId: string, patch: Partial<EssayGradeRow>) => {
    setRows((prev) =>
      prev.map((row) => (row.questionId === questionId ? { ...row, ...patch } : row))
    );
    setValidation((prev) => {
      if (!prev.errors[questionId]) return prev;
      const errors = { ...prev.errors };
      delete errors[questionId];
      return { ...prev, errors };
    });
  };

  const handleSubmit = () => {
    const result = validateEssayGrading(rows);
    setValidation(result);
    if (!result.valid) return;
    onSubmit(result.payload);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nilai Jawaban Esai"
      dismissable={!submitting}
      className="max-w-3xl"
      footer={
        <>
          <Button variant="text" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button
            variant="filled"
            onClick={handleSubmit}
            loading={submitting}
            disabled={loading || Boolean(loadError) || rows.length === 0}
          >
            Simpan Penilaian
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <p className="font-title-md text-title-md text-on-surface font-semibold">
            {entry.full_name ?? entry.nim}
          </p>
          <p className="flex flex-wrap items-center gap-2 font-body-sm text-body-sm text-on-surface-variant">
            NIM {entry.nim}
            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
            {entry.score !== null && (
              <span>
                Skor saat ini {formatNumber(entry.score, { maximumFractionDigits: 2 })}
              </span>
            )}
          </p>
        </div>

        {error && (
          <Alert variant="error">
            <p>{error}</p>
          </Alert>
        )}

        {loading ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Memuat jawaban esai">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : loadError ? (
          <Alert variant="error" title="Jawaban tidak dapat dimuat">
            <p>{loadError}</p>
            <div className="mt-space-sm">
              <Button variant="outlined" size="sm" onClick={onRetry}>
                Coba Lagi
              </Button>
            </div>
          </Alert>
        ) : rows.length === 0 ? (
          <Alert variant="info" title="Tidak ada soal esai">
            <p>
              Seluruh soal kuis ini dinilai otomatis (pilihan ganda), sehingga tidak ada
              jawaban yang perlu dinilai manual.
            </p>
          </Alert>
        ) : (
          <>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Pilihan ganda dinilai otomatis:{' '}
              <span className="font-semibold text-on-surface">
                {formatNumber(multipleChoicePoints, { maximumFractionDigits: 2 })} poin
              </span>
              . Nilai seluruh esai untuk menghitung skor akhir dan menetapkan status
              &quot;Dinilai&quot;.
            </p>

            <ol className="flex flex-col gap-4">
              {rows.map((row, index) => {
                const question = questionsById.get(row.questionId);
                const answer = answersByQuestionId.get(row.questionId);
                const rowError = validation.errors[row.questionId];
                const inputId = `essay-points-${row.questionId}`;
                const feedbackId = `essay-feedback-${row.questionId}`;
                const messageId = `essay-message-${row.questionId}`;

                return (
                  <li
                    key={row.questionId}
                    className="rounded-xl border border-outline-variant/40 bg-surface-container-low p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-caption text-caption uppercase tracking-wider font-bold text-on-surface-variant">
                        Esai {index + 1}
                      </span>
                      <span className="font-label-sm text-label-sm text-on-surface-variant">
                        Maks. {formatPoints(row.maxPoints)} poin
                      </span>
                    </div>
                    <p className="font-body-md text-body-md text-on-surface whitespace-pre-line mb-2">
                      {question?.question_text ?? 'Soal tidak ditemukan.'}
                    </p>

                    <div className="rounded-lg bg-surface-container px-3 py-2 mb-3">
                      <p className="font-label-sm text-label-sm text-on-surface-variant mb-1">
                        Jawaban mahasiswa
                      </p>
                      {answer?.answer_text?.trim() ? (
                        <p className="font-body-sm text-body-sm text-on-surface whitespace-pre-line">
                          {answer.answer_text}
                        </p>
                      ) : (
                        <p className="font-body-sm text-body-sm text-on-surface-variant italic">
                          Tidak dijawab.
                        </p>
                      )}
                    </div>

                    {question?.answer_key && (
                      <div className="rounded-lg border border-outline-variant/40 px-3 py-2 mb-3">
                        <p className="font-label-sm text-label-sm text-on-surface-variant mb-1">
                          Kunci / pedoman penilaian
                        </p>
                        <p className="font-body-sm text-body-sm text-on-surface whitespace-pre-line">
                          {question.answer_key}
                        </p>
                      </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
                      <div>
                        <label
                          htmlFor={inputId}
                          className="font-label-md text-label-md text-on-surface-variant"
                        >
                          Poin
                        </label>
                        <input
                          id={inputId}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={row.maxPoints}
                          step={0.01}
                          value={row.pointsRaw}
                          disabled={submitting || !row.answerId}
                          onChange={(event) =>
                            updateRow(row.questionId, { pointsRaw: event.target.value })
                          }
                          aria-invalid={rowError ? true : undefined}
                          aria-describedby={rowError ? messageId : undefined}
                          className={
                            'mt-1.5 w-full h-11 rounded-xl bg-surface-container-low border px-3.5 font-body-md text-body-md text-on-surface transition-colors focus:outline-2 focus:outline-offset-0 focus:outline-primary ' +
                            (rowError
                              ? 'border-error'
                              : 'border-outline-variant hover:border-on-surface-variant')
                          }
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={feedbackId}
                          className="font-label-md text-label-md text-on-surface-variant"
                        >
                          Feedback
                          <span className="font-body-sm text-body-sm text-on-surface-variant">
                            {' '}
                            (opsional)
                          </span>
                        </label>
                        <textarea
                          id={feedbackId}
                          value={row.feedback}
                          rows={3}
                          maxLength={QUIZ_GRADE_FEEDBACK_MAX}
                          disabled={submitting || !row.answerId}
                          onChange={(event) =>
                            updateRow(row.questionId, { feedback: event.target.value })
                          }
                          placeholder="Masukan untuk mahasiswa (maks. 2000 karakter)…"
                          className="mt-1.5 w-full rounded-xl bg-surface-container-low border border-outline-variant hover:border-on-surface-variant px-3.5 py-2.5 font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/60 transition-colors focus:outline-2 focus:outline-offset-0 focus:outline-primary"
                        />
                      </div>
                    </div>

                    <p
                      id={messageId}
                      role={rowError ? 'alert' : undefined}
                      className={
                        'mt-1.5 font-body-sm text-body-sm ' +
                        (rowError ? 'text-error' : 'text-on-surface-variant')
                      }
                    >
                      {rowError ?? `Rentang 0–${formatPoints(row.maxPoints)} poin.`}
                    </p>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
    </Modal>
  );
}
