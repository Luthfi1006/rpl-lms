/**
 * review C — services/download.ts: blob + Content-Disposition + fallback nama + 403.
 */
import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server';
import { downloadFile, fetchFileBlob } from '@/services/download';

const API = '/api';

describe('downloadFile / fetchFileBlob (C)', () => {
  it('mengambil blob + nama dari Content-Disposition', async () => {
    server.use(http.get(`${API}/materials/:id/download`, () =>
      new HttpResponse(new Uint8Array([1, 2, 3]), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="Modul-3.pdf"' } })
    ));
    const { blob, filename } = await fetchFileBlob(`/materials/x/download`, 'fallback.pdf');
    expect(filename).toBe('Modul-3.pdf');
    expect(blob.size).toBe(3);
    // downloadFile (memicu anchor; noop di jsdom) tetap mengembalikan nama
    const res = await downloadFile(`/materials/x/download`, 'fallback.pdf');
    expect(res.filename).toBe('Modul-3.pdf');
  });

  it('fallback nama berkas bila Content-Disposition tidak terbaca', async () => {
    server.use(http.get(`${API}/materials/:id/download`, () => new HttpResponse(new Uint8Array([9]), { headers: { 'Content-Type': 'application/zip' } })));
    const { filename } = await fetchFileBlob(`/materials/x/download`, 'berkas.zip');
    expect(filename).toBe('berkas.zip');
  });

  it('403 dinormalisasi', async () => {
    server.use(http.get(`${API}/materials/:id/download`, () => HttpResponse.json({ success: false, message: 'Anda tidak terdaftar' }, { status: 403 })));
    await expect(fetchFileBlob(`/materials/x/download`, 'x')).rejects.toMatchObject({ status: 403 });
  });
});
