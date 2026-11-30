/**
 * features/kuis/quizMeta.ts
 *
 * Helper murni status & format modul kuis (Fase 3 MVP 4, Bab 3.5):
 * - Status jendela kuis dihitung klien dari `open_at`/`close_at` terhadap
 *   WAKTU SERVER (`serverNow()`), bukan jam perangkat. Berbeda dengan item
 *   timeline yang statusnya dihitung backend (Bab 3.2): endpoint kuis tidak
 *   mengirim status, sehingga turunan ini hanya untuk label UI — keputusan
 *   otoritatif (mulai/submit) tetap ditegakkan server.
 * - Label & varian badge, format durasi.
 *
 * Semua fungsi murni (tanpa efek samping) agar mudah diuji unit (Bab 7).
 */
import { isValid, parseISO } from 'date-fns';

import type { BadgeVariant } from '../../components/ui';
import type { QuizListItem } from '../../types/quiz';

/** Status jendela kuis relatif terhadap waktu server. */
export type QuizWindowStatus = 'belum_dibuka' | 'berlangsung' | 'ditutup';

export interface QuizStatusMeta {
  label: string;
  variant: BadgeVariant;
}

/** Pemetaan status jendela → label & varian badge (konsisten timeline). */
export const QUIZ_WINDOW_STATUS_META: Record<QuizWindowStatus, QuizStatusMeta> = {
  belum_dibuka: { label: 'Belum dibuka', variant: 'info' },
  berlangsung: { label: 'Berlangsung', variant: 'success' },
  ditutup: { label: 'Ditutup', variant: 'neutral' },
};

/** Parse ISO 8601 dari API → Date; null bila tidak valid. */
export function parseApiDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : null;
}

/**
 * Status jendela kuis: `now < open_at` → belum dibuka; `now > close_at` →
 * ditutup; selain itu berlangsung. `now` sebaiknya `serverNow()`.
 * Tanggal invalid diperlakukan sebagai "belum dibuka" agar tombol mulai
 * gagal-aman (server tetap menegakkan jendela final).
 */
export function quizWindowStatus(
  quiz: Pick<QuizListItem, 'open_at' | 'close_at'>,
  now: Date
): QuizWindowStatus {
  const open = parseApiDate(quiz.open_at);
  const close = parseApiDate(quiz.close_at);
  if (!open || !close) return 'belum_dibuka';
  if (now.getTime() < open.getTime()) return 'belum_dibuka';
  if (now.getTime() > close.getTime()) return 'ditutup';
  return 'berlangsung';
}

/** Format durasi menit → "45 menit" / "1 jam" / "1 jam 30 menit". */
export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '—';
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours === 0) return `${minutes} menit`;
  if (remainder === 0) return `${hours} jam`;
  return `${hours} jam ${remainder} menit`;
}
