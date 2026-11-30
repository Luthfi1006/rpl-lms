/**
 * features/kuis/components/QuizWindowBadge.tsx
 *
 * Badge status jendela kuis (Belum dibuka / Berlangsung / Ditutup) — Fase 3
 * MVP 4. Status dihitung pemanggil dari `open_at`/`close_at` terhadap waktu
 * server (`serverNow()`, Bab 3.5 rencana MVP 4).
 */
import { Badge } from '../../../components/ui';
import { QUIZ_WINDOW_STATUS_META, type QuizWindowStatus } from '../quizMeta';

export default function QuizWindowBadge({ status }: { status: QuizWindowStatus }) {
  const meta = QUIZ_WINDOW_STATUS_META[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}
