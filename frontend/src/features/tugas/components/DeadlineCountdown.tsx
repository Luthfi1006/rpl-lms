/**
 * features/tugas/components/DeadlineCountdown.tsx
 *
 * Hitung mundur deadline berbasis waktu server (G3-02): titik nol diambil
 * dari `serverTime` (header `Date` respons API) lalu berdetak lokal 1 detik,
 * sehingga jam perangkat yang salah tidak memengaruhi sisa waktu yang
 * ditampilkan. Lewat deadline → "Deadline berakhir" berwarna bahaya.
 */
import { useEffect, useState } from 'react';
import { cn } from '../../../utils/cn';
import { formatCountdown, parseApiDate } from '../assignmentMeta';

export interface DeadlineCountdownProps {
  dueDate: string;
  /** ISO waktu server saat data diambil; null → fallback jam perangkat. */
  serverTime?: string | null;
  className?: string;
}

export default function DeadlineCountdown({
  dueDate,
  serverTime = null,
  className,
}: DeadlineCountdownProps) {
  const [now, setNow] = useState<Date>(() => parseApiDate(serverTime) ?? new Date());

  // Re-anchor saat serverTime berubah (refetch), lalu detak lokal tiap detik.
  useEffect(() => {
    setNow(parseApiDate(serverTime) ?? new Date());
    const timer = window.setInterval(() => {
      setNow((current) => new Date(current.getTime() + 1_000));
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [serverTime]);

  const due = parseApiDate(dueDate);
  if (!due) return null;

  const remaining = due.getTime() - now.getTime();
  const expired = remaining <= 0;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 font-label-sm text-label-sm',
        expired ? 'text-error' : 'text-on-surface-variant',
        className
      )}
    >
      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
        {expired ? 'hourglass_disabled' : 'timer'}
      </span>
      {/* role=timer tanpa aria-live agar detik tidak mengganggu screen reader */}
      <span role="timer">{formatCountdown(remaining)}</span>
    </span>
  );
}
