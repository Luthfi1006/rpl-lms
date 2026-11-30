/**
 * tests/unit/quizCountdown.test.tsx
 *
 * FASE 7 MVP 4 — Hardening countdown pengerjaan kuis.
 *
 * Countdown wajib berdetak memakai jam monoton (`performance.now`) dari
 * `remaining_seconds` server, sehingga perubahan jam perangkat tidak
 * mengubah sisa waktu. Sisa waktu juga diumumkan secara sopan ke pembaca
 * layar (`aria-live="polite"`).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';

import QuizCountdown from '../../src/features/kuis/components/QuizCountdown';

describe('QuizCountdown', () => {
  beforeEach(() => {
    // `performance` wajib difake agar jam monoton ikut maju bersama timer.
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('memakai aria-live polite agar sisa waktu terbaca pembaca layar', () => {
    render(<QuizCountdown remainingSeconds={65} />);

    const timer = screen.getByRole('timer');
    expect(timer).toHaveAttribute('aria-live', 'polite');
    expect(timer).toHaveAttribute('aria-atomic', 'true');
    expect(timer).toHaveTextContent('01:05');
  });

  it('tidak terpengaruh jam perangkat yang dimajukan satu jam', () => {
    render(<QuizCountdown remainingSeconds={10} />);
    expect(screen.getByRole('timer')).toHaveTextContent('00:10');

    // Simulasikan pengguna memajukan jam perangkat satu jam.
    const fakeNow = Date.now;
    Date.now = () => fakeNow() + 60 * 60 * 1000;

    act(() => {
      vi.advanceTimersByTime(1_000);
    });

    // Detak mengikuti performance.now: 10 detik − 1 detik, bukan habis.
    expect(screen.getByRole('timer')).toHaveTextContent('00:09');
  });

  it('memanggil onExpire sekali saat sisa waktu mencapai nol', () => {
    const onExpire = vi.fn();
    render(<QuizCountdown remainingSeconds={1} onExpire={onExpire} />);

    act(() => {
      vi.advanceTimersByTime(2_000);
    });

    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('timer')).toHaveTextContent('00:00');
  });
});
