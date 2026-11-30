/**
 * tests/unit/apiErrors.test.ts
 *
 * Fase 6 — peta error HTTP (Bab 6): 400 field, 401, 403, 404, 409, 413,
 * 429, 5xx, dan kegagalan jaringan harus menghasilkan pesan yang konsisten.
 */

import { describe, expect, it } from 'vitest';
import { describeApiError, getErrorMessage, getFieldErrors } from '@/lib/errors';
import { HttpApiError } from '@/types/api';

function apiError(status: number, message: string, extra: Partial<{ code: string; errors: { field: string; message: string; path?: string[] }[] }> = {}) {
  return new HttpApiError({ status, message, ...extra });
}

describe('describeApiError', () => {
  it('400 memakai pesan backend dan menandai tidak dapat diulang', () => {
    const result = describeApiError(apiError(400, 'Email sudah dipakai'));
    expect(result.title).toBe('Data tidak valid');
    expect(result.message).toBe('Email sudah dipakai');
    expect(result.retryable).toBe(false);
    expect(result.tone).toBe('warning');
  });

  it('401 selalu mengarahkan pengguna masuk kembali', () => {
    const result = describeApiError(apiError(401, 'Unauthorized'));
    expect(result.title).toBe('Sesi berakhir');
    expect(result.message).toMatch(/masuk kembali/i);
    expect(result.retryable).toBe(false);
  });

  it('403 menjelaskan akses ditolak', () => {
    const result = describeApiError(apiError(403, 'Forbidden'));
    expect(result.title).toBe('Akses ditolak');
    expect(result.tone).toBe('error');
  });

  it('404 memakai fallback bila backend tidak memberi pesan', () => {
    const result = describeApiError(apiError(404, ''));
    expect(result.title).toBe('Data tidak ditemukan');
    expect(result.message).toMatch(/tidak tersedia/i);
  });

  it('409 mempertahankan pesan konflik backend (mis. kapasitas penuh)', () => {
    const result = describeApiError(apiError(409, 'Kapasitas kelas sudah penuh', { code: 'CLASS_CAPACITY_FULL' }));
    expect(result.title).toBe('Konflik data');
    expect(result.message).toBe('Kapasitas kelas sudah penuh');
    expect(result.code).toBe('CLASS_CAPACITY_FULL');
    expect(result.retryable).toBe(false);
  });

  it('413 menandai berkas terlalu besar', () => {
    const result = describeApiError(apiError(413, 'Ukuran melebihi 2 MB'));
    expect(result.title).toBe('Berkas terlalu besar');
    expect(result.message).toBe('Ukuran melebihi 2 MB');
  });

  it('429 dapat dicoba lagi', () => {
    const result = describeApiError(apiError(429, ''));
    expect(result.title).toBe('Terlalu banyak permintaan');
    expect(result.retryable).toBe(true);
  });

  it('5xx menjadi kesalahan server yang dapat dicoba lagi', () => {
    const result = describeApiError(apiError(503, 'Service unavailable'));
    expect(result.title).toBe('Kesalahan server');
    expect(result.message).toBe('Service unavailable');
    expect(result.retryable).toBe(true);
  });

  it('status 0 (jaringan) menjadi koneksi gagal', () => {
    const result = describeApiError(new Error('Network Error'));
    expect(result.status).toBe(0);
    expect(result.title).toBe('Koneksi gagal');
    expect(result.retryable).toBe(true);
  });

  it('error tak dikenal memakai fallback', () => {
    const result = describeApiError(null, 'Fallback khusus');
    expect(result.message).toBe('Fallback khusus');
  });
});

describe('getErrorMessage', () => {
  it('mengembalikan pesan terjemahan', () => {
    expect(getErrorMessage(apiError(403, 'Forbidden'))).toBe(
      'Anda tidak memiliki izin untuk melakukan tindakan ini.'
    );
  });

  it('mengembalikan fallback saat error null', () => {
    expect(getErrorMessage(null, 'Gagal memuat data')).toBe('Gagal memuat data');
  });
});

describe('getFieldErrors', () => {
  it('memetakan error ke nama field terakhir pada path', () => {
    const error = apiError(400, 'Validasi gagal', {
      errors: [
        { field: 'email', message: 'Email sudah dipakai' },
        { field: '', message: 'Wajib diisi', path: ['body', 'password'] },
      ],
    });
    expect(getFieldErrors(error)).toEqual({
      email: 'Email sudah dipakai',
      password: 'Wajib diisi',
    });
  });

  it('mengembalikan objek kosong bila tidak ada detail', () => {
    expect(getFieldErrors(apiError(500, 'Boom'))).toEqual({});
    expect(getFieldErrors(undefined)).toEqual({});
  });
});
