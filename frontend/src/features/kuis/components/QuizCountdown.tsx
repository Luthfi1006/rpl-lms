/**
 * features/kuis/components/QuizCountdown.tsx
 *
 * Hitung mundur pengerjaan kuis berbasis server (Bab 3.5 & 3.7 rencana
 * MVP 4). Titik nol diambil dari `remaining_seconds` + `server_time`
 * respons API, lalu berdetak dengan jam monoton (`performance.now()`)
 * sehingga perubahan jam perangkat tidak memengaruhi sisa waktu. Setiap
 * respons server baru (resinkronisasi 60 detik / tab kembali aktif)
 * menambatkan ulang countdown. Mencapai nol → memanggil `onExpire` sekali
 * agar halaman memicu submit otomatis.
 */
import { useEffect, useRef, useState } from 'react';

import { cn } from '../../../utils/cn';
import { formatClock } from '../lib/quizAttempt';

export interface QuizCountdownProps {
  /** Sisa waktu (detik) menurut server; klien hanya merender. */
  remainingSeconds: number;
  /** ISO `server_time` respons; berubah → countdown ditambatkan ulang. */
  serverTime?: string | null;
  /** Dipanggil sekali saat sisa waktu mencapai nol. */
  onExpire?: () => void;
  className?: string;
}

function monotonicNow(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export default function QuizCountdown({
  remainingSeconds,
  serverTime = null,
  onExpire,
  className,
}: QuizCountdownProps) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.floor(remainingSeconds))
  );
  const onExpireRef = useRef(onExpire);
  const firedRef = useRef(false);

  onExpireRef.current = onExpire;

  useEffect(() => {
    const startRemainingMs = Math.max(0, remainingSeconds) * 1000;
    const startPerf = monotonicNow();

    setRemaining(Math.floor(startRemainingMs / 1000));
    // Reset penanda hanya bila server memberi waktu tersisa > 0.
    if (startRemainingMs > 0) firedRef.current = false;

    let timer: number | undefined;

    const tick = () => {
      const leftMs = Math.max(0, startRemainingMs - (monotonicNow() - startPerf));
      setRemaining(Math.ceil(leftMs / 1000));

      if (leftMs <= 0) {
        if (timer !== undefined) window.clearInterval(timer);
        if (!firedRef.current) {
          firedRef.current = true;
          onExpireRef.current?.();
        }
      }
    };

    tick();
    if (startRemainingMs > 0) {
      timer = window.setInterval(tick, 500);
    }

    return () => {
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [remainingSeconds, serverTime]);

  const urgent = remaining > 0 && remaining <= 300;
  const expired = remaining <= 0;

  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 rounded-xl border px-3 py-2 font-label-md text-label-md tabular-nums',
        expired
          ? 'border-danger-border bg-danger-soft text-danger-ink'
          : urgent
            ? 'border-warning-border bg-warning-soft text-warning-ink'
            : 'border-outline-variant/50 bg-surface-container-low text-on-surface',
        className
      )}
    >
      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
        {expired ? 'hourglass_disabled' : 'timer'}
      </span>
      <span className="font-caption text-caption uppercase tracking-wide opacity-80">
        Sisa waktu
      </span>
      {/* aria-live polite: pembaca layar diingatkan saat waktu kritis/habis. */}
      <span role="timer" aria-live="polite" aria-atomic="true">
        {formatClock(remaining)}
      </span>
    </div>
  );
}
