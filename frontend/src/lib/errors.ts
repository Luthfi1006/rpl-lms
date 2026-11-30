/**
 * lib/errors.ts
 *
 * Peta error status HTTP → pesan yang ramah pengguna (Fase 6,
 * IMPLEMENTATION_PLAN_MVP1_FRONTEND Bab 6):
 *
 * - 400 field   → pesan validasi per field (`getFieldErrors`)
 * - 401 sesi    → sesi berakhir, arahkan masuk kembali
 * - 403 akses   → akses ditolak
 * - 404         → data/halaman tidak ditemukan
 * - 409 konflik → data sudah ada / kapasitas penuh
 * - 413         → berkas melebihi batas
 * - 429 limit   → terlalu banyak permintaan
 * - 5xx/0       → kesalahan server/koneksi (dapat dicoba lagi)
 *
 * Satu sumber kebenaran agar setiap halaman menampilkan pesan konsisten dan
 * tidak menebak-nebak arti status dari backend.
 */

import { HttpApiError, type ApiErrorField } from '../types/api';

export type ErrorTone = 'error' | 'warning' | 'info';

export interface ApiErrorDescriptor {
  /** Status HTTP (0 = tanpa respons/jaringan). */
  status: number;
  /** Judul singkat untuk `<Alert title=...>` / `<ErrorState>` . */
  title: string;
  /** Pesan yang dapat ditampilkan ke pengguna. */
  message: string;
  tone: ErrorTone;
  /** Apakah aksi "Coba lagi" masuk akal. */
  retryable: boolean;
  /** Kode error backend (bila ada), mis. `CLASS_CAPACITY_FULL`. */
  code?: string;
}

const DEFAULT_TITLE = 'Terjadi kesalahan';
const DEFAULT_MESSAGE = 'Permintaan tidak dapat diproses. Silakan coba lagi.';

/** Ambil status + message dari error apa pun tanpa melempar. */
export function readApiError(error: unknown): { status: number; message: string; code?: string; errors?: ApiErrorField[] } {
  if (error instanceof HttpApiError) {
    return { status: error.status, message: error.message, code: error.code, errors: error.errors };
  }
  if (typeof error === 'object' && error !== null) {
    const candidate = error as { status?: unknown; message?: unknown; code?: unknown; errors?: unknown };
    const status = typeof candidate.status === 'number' ? candidate.status : 0;
    const message = typeof candidate.message === 'string' ? candidate.message : '';
    return {
      status,
      message,
      code: typeof candidate.code === 'string' ? candidate.code : undefined,
      errors: Array.isArray(candidate.errors) ? (candidate.errors as ApiErrorField[]) : undefined,
    };
  }
  if (typeof error === 'string') {
    return { status: 0, message: error };
  }
  return { status: 0, message: '' };
}

/**
 * Terjemahkan error menjadi descriptor siap-render. Pesan backend tetap
 * dipakai untuk 400/409/413/429 bila tersedia karena lebih spesifik
 * (mis. "Kapasitas kelas sudah penuh"); status lain memakai pesan standar.
 */
export function describeApiError(error: unknown, fallbackMessage = DEFAULT_MESSAGE): ApiErrorDescriptor {
  const { status, message, code } = readApiError(error);
  const detail = message.trim();

  // Tidak ada error sama sekali → gunakan fallback pemanggil, bukan pesan
  // "koneksi gagal" yang menyesatkan.
  if (error == null) {
    return {
      status: 0,
      title: DEFAULT_TITLE,
      message: fallbackMessage,
      tone: 'error',
      retryable: true,
    };
  }

  switch (status) {
    case 400:
      return {
        status,
        title: 'Data tidak valid',
        message: detail || 'Periksa kembali isian formulir Anda.',
        tone: 'warning',
        retryable: false,
        code,
      };
    case 401:
      return {
        status,
        title: 'Sesi berakhir',
        message: 'Sesi Anda telah berakhir. Silakan masuk kembali untuk melanjutkan.',
        tone: 'warning',
        retryable: false,
        code,
      };
    case 403:
      return {
        status,
        title: 'Akses ditolak',
        message: 'Anda tidak memiliki izin untuk melakukan tindakan ini.',
        tone: 'error',
        retryable: false,
        code,
      };
    case 404:
      return {
        status,
        title: 'Data tidak ditemukan',
        message: detail || 'Data yang Anda cari tidak tersedia atau telah dihapus.',
        tone: 'warning',
        retryable: false,
        code,
      };
    case 409:
      return {
        status,
        title: 'Konflik data',
        message: detail || 'Data sudah ada atau bertentangan dengan data saat ini.',
        tone: 'warning',
        retryable: false,
        code,
      };
    case 413:
      return {
        status,
        title: 'Berkas terlalu besar',
        message: detail || 'Ukuran berkas melebihi batas yang diizinkan.',
        tone: 'warning',
        retryable: false,
        code,
      };
    case 429:
      return {
        status,
        title: 'Terlalu banyak permintaan',
        message: detail || 'Anda mengirim permintaan terlalu sering. Tunggu sebentar lalu coba lagi.',
        tone: 'warning',
        retryable: true,
        code,
      };
    default:
      if (status >= 500) {
        return {
          status,
          title: 'Kesalahan server',
          message: detail || 'Server sedang bermasalah. Silakan coba lagi beberapa saat lagi.',
          tone: 'error',
          retryable: true,
          code,
        };
      }
      if (status === 0) {
        return {
          status,
          title: 'Koneksi gagal',
          message: detail || 'Tidak dapat menghubungi server. Periksa koneksi Anda lalu coba lagi.',
          tone: 'error',
          retryable: true,
          code,
        };
      }
      return {
        status,
        title: DEFAULT_TITLE,
        message: detail || fallbackMessage,
        tone: 'error',
        retryable: true,
        code,
      };
  }
}

/** Pesan ringkas untuk placeholder teks; selalu non-kosong. */
export function getErrorMessage(error: unknown, fallback = DEFAULT_MESSAGE): string {
  return describeApiError(error, fallback).message;
}

/**
 * Petakan `errors[]` backend ke `{ [field]: message }`. Backend mengirim
 * `field` atau `path` (array, mis. `['body','email']`); nama field terakhir
 * dipakai agar cocok dengan `react-hook-form`.
 */
export function getFieldErrors(error: unknown): Record<string, string> {
  const { errors } = readApiError(error);
  const result: Record<string, string> = {};
  for (const item of errors ?? []) {
    const key =
      (item.field && item.field.trim()) ||
      (Array.isArray(item.path) ? item.path[item.path.length - 1] : '') ||
      '';
    if (key && item.message) {
      result[key] = item.message;
    }
  }
  return result;
}
