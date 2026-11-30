/**
 * tests/unit/quizMeta.test.ts
 *
 * Unit test helper modul kuis (Fase 3 MVP 4, Bab 7): status jendela kuis
 * dihitung dari `open_at`/`close_at` terhadap waktu acuan (server), dan
 * format durasi menit.
 */

import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  quizWindowStatus,
} from '../../src/features/kuis/quizMeta';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

function iso(offsetMs: number): string {
  return new Date(Date.now() + offsetMs).toISOString();
}

describe('quizWindowStatus', () => {
  it('belum_dibuka saat now < open_at', () => {
    expect(
      quizWindowStatus({ open_at: iso(1 * HOUR), close_at: iso(2 * HOUR) }, new Date())
    ).toBe('belum_dibuka');
  });

  it('berlangsung saat open_at <= now <= close_at', () => {
    expect(
      quizWindowStatus({ open_at: iso(-1 * HOUR), close_at: iso(2 * HOUR) }, new Date())
    ).toBe('berlangsung');
  });

  it('ditutup saat now > close_at', () => {
    expect(
      quizWindowStatus({ open_at: iso(-10 * HOUR), close_at: iso(-1 * HOUR) }, new Date())
    ).toBe('ditutup');
  });

  it('tepat pada batas: now == open_at → berlangsung; now == close_at → berlangsung', () => {
    const open = iso(-1 * HOUR);
    const close = iso(1 * HOUR);
    expect(quizWindowStatus({ open_at: open, close_at: close }, new Date(open))).toBe('berlangsung');
    expect(quizWindowStatus({ open_at: open, close_at: close }, new Date(close))).toBe('berlangsung');
  });

  it('gagal-aman: tanggal invalid → belum_dibuka', () => {
    expect(
      quizWindowStatus({ open_at: 'bukan-iso', close_at: 'bukan-iso' }, new Date())
    ).toBe('belum_dibuka');
  });
});

describe('formatDuration', () => {
  it('menit bulat di bawah 1 jam', () => {
    expect(formatDuration(45)).toBe('45 menit');
  });

  it('jam bulat tanpa sisa menit', () => {
    expect(formatDuration(60)).toBe('1 jam');
    expect(formatDuration(120)).toBe('2 jam');
  });

  it('jam dengan sisa menit', () => {
    expect(formatDuration(90)).toBe('1 jam 30 menit');
    expect(formatDuration(135)).toBe('2 jam 15 menit');
  });

  it('nilai tidak valid → —', () => {
    expect(formatDuration(0)).toBe('—');
    expect(formatDuration(-5)).toBe('—');
    expect(formatDuration(Number.NaN)).toBe('—');
  });
});
