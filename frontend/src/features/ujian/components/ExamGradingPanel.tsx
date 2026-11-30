/**
 * features/ujian/components/ExamGradingPanel.tsx
 *
 * Panel penilaian esai ujian (Fase 3 MVP 5) — pembungkus tipis
 * `EssayGradingPanel` kuis MVP 4. Panel hanya menyesuaikan bentuk data
 * percobaan ujian (`ExamGraderAttemptDetail`) ke kontrak panel kuis;
 * validasi poin, prefilling, dan payload tetap satu implementasi.
 */
import EssayGradingPanel from '../../kuis/components/EssayGradingPanel';
import type { QuizGraderAttemptDetail } from '../../../types/quiz';
import type {
  ExamGradePayload,
  ExamGraderAttemptDetail,
  ExamRosterEntry,
} from '../../../types/ujian';

export interface ExamGradingPanelProps {
  open: boolean;
  /** Baris roster ujian yang sedang dinilai. */
  entry: ExamRosterEntry | null;
  detail: ExamGraderAttemptDetail | undefined;
  loading: boolean;
  loadError: string | null;
  onRetry: () => void;
  submitting: boolean;
  error: string | null;
  onSubmit: (payload: ExamGradePayload) => void;
  onClose: () => void;
}

export default function ExamGradingPanel({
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
}: ExamGradingPanelProps) {
  // Adaptasi bentuk respons dosen ujian → kontrak panel penilaian kuis.
  // `student` selalu dikirim backend untuk peran dosen/Admin; fallback ke
  // baris roster hanya untuk keamanan tipe.
  const graderDetail: QuizGraderAttemptDetail | undefined = detail
    ? {
        attempt: {
          id: detail.attempt.id,
          quiz_id: detail.attempt.quiz_id,
          student: detail.attempt.student ?? {
            id: entry?.student_id ?? '',
            nim: entry?.nim ?? '',
            full_name: entry?.full_name ?? '',
          },
          status: detail.attempt.status,
          started_at: detail.attempt.started_at,
          deadline_at: detail.attempt.deadline_at,
          submitted_at: detail.attempt.submitted_at,
          score: detail.attempt.score,
        },
        questions: detail.questions,
        answers: detail.answers.map((answer) => ({
          id: answer.id ?? null,
          question_id: answer.question_id,
          selected_option_id: answer.selected_option_id,
          answer_text: answer.answer_text,
          points_awarded: answer.points_awarded ?? null,
          feedback: answer.feedback ?? null,
        })),
      }
    : undefined;

  return (
    <EssayGradingPanel
      open={open}
      entry={entry}
      detail={graderDetail}
      loading={loading}
      loadError={loadError}
      onRetry={onRetry}
      submitting={submitting}
      error={error}
      onSubmit={onSubmit}
      onClose={onClose}
    />
  );
}
