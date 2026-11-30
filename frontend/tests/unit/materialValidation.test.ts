import { describe, expect, it } from 'vitest';
import { validateMaterialFile, INVALID_FORMAT_MESSAGE, OVERSIZE_MESSAGE } from '@/features/kelas/lib/materialValidation';
import { formatFileSize, fileExtension } from '@/features/kelas/lib/formatFileSize';
import { DEFAULT_UPLOAD_POLICY } from '@/services/endpoints/config';

function fakeFile(name: string, size: number, type = 'application/pdf'): File {
  const file = new File(['x'.repeat(Math.min(size, 16))], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

describe('validateMaterialFile (validasi klien berkas materi)', () => {
  it('menerima .pdf/.docx/.xlsx/.zip di dalam batas ukuran', () => {
    for (const name of ['a.pdf', 'b.docx', 'c.xlsx', 'd.zip']) {
      expect(validateMaterialFile(fakeFile(name, 1024), DEFAULT_UPLOAD_POLICY).ok).toBe(true);
    }
  });

  it('menolak format tidak didukung dengan pesan Indonesia', () => {
    const res = validateMaterialFile(fakeFile('virus.exe', 1024, 'application/octet-stream'), DEFAULT_UPLOAD_POLICY);
    expect(res.ok).toBe(false);
    expect(res.error).toBe(INVALID_FORMAT_MESSAGE);
  });

  it('menolak ukuran melebihi batas (maks 10MB default)', () => {
    const res = validateMaterialFile(fakeFile('big.pdf', 11 * 1024 * 1024), DEFAULT_UPLOAD_POLICY);
    expect(res.ok).toBe(false);
    expect(res.error).toContain(OVERSIZE_MESSAGE);
  });

  it('menghormati kebijakan kustom dari GET /admin/config', () => {
    const policy = { allowed_extensions: ['.pdf'], max_size_mb: 5, max_size_bytes: 5 * 1024 * 1024 };
    expect(validateMaterialFile(fakeFile('a.docx', 100), policy).ok).toBe(false);
    expect(validateMaterialFile(fakeFile('a.pdf', 6 * 1024 * 1024), policy).ok).toBe(false);
    expect(validateMaterialFile(fakeFile('a.pdf', 100), policy).ok).toBe(true);
  });
});

describe('formatFileSize', () => {
  it('memformat byte → B/KB/MB', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1024)).toBe('1 KB');
    expect(formatFileSize(1_200_000)).toContain('MB');
    expect(formatFileSize(null)).toBe('—');
  });
});

describe('fileExtension', () => {
  it('mengambil ekstensi lowercase tanpa titik', () => {
    expect(fileExtension('Modul.PDF')).toBe('pdf');
    expect(fileExtension('noext')).toBe('');
  });
});
