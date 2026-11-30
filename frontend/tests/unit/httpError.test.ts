/**
 * services/http.ts — normalisasi error Axios.
 *
 * Memastikan kode transport (mis. ERR_CANCELED dari AbortController) tidak
 * hilang saat tidak ada respons, sementara kode dari backend tetap diprioritaskan.
 */
import { describe, expect, it } from 'vitest';
import { normalizeApiError } from '@/services/http';

describe('normalizeApiError', () => {
  it('mempertahankan code ERR_CANCELED saat request dibatalkan', () => {
    const canceled = Object.assign(new Error('canceled'), {
      isAxiosError: true,
      code: 'ERR_CANCELED',
      toJSON: () => ({}),
    });

    const normalized = normalizeApiError(canceled);

    expect(normalized.status).toBe(0);
    expect(normalized.code).toBe('ERR_CANCELED');
  });

  it('memprioritaskan kode dari respons backend', () => {
    const failed = Object.assign(new Error('Request failed'), {
      isAxiosError: true,
      code: 'ERR_BAD_REQUEST',
      response: {
        status: 400,
        data: { code: 'VALIDATION_ERROR', message: 'Validasi gagal' },
      },
    });

    const normalized = normalizeApiError(failed);

    expect(normalized.status).toBe(400);
    expect(normalized.code).toBe('VALIDATION_ERROR');
  });
});
