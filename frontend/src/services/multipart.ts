/**
 * services/multipart.ts
 *
 * Pembangun multipart/form-data manual (deterministik lintas runtime; MVP 1
 * mencatat serialisasi `FormData` bawaan axios tidak dikenali di jsdom).
 * Dipakai bersama oleh unggahan materi (MVP 2), tugas, dan submission (MVP 3).
 */

function encodePart(boundary: string, name: string, value: string): Uint8Array {
  return new TextEncoder().encode(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`);
}

function encodeFilePart(boundary: string, name: string, file: File, fileBytes: Uint8Array): Uint8Array {
  const safeName = (file.name || 'berkas').replace(/["\r\n]/g, '_');
  const header = `--${boundary}\r\nContent-Disposition: form-data; name="${name}"; filename="${safeName}"\r\nContent-Type: ${file.type || 'application/octet-stream'}\r\n\r\n`;
  const headerBytes = new TextEncoder().encode(header);
  const out = new Uint8Array(headerBytes.length + fileBytes.length + 2);
  out.set(headerBytes, 0);
  out.set(fileBytes, headerBytes.length);
  out.set([13, 10], headerBytes.length + fileBytes.length); // CRLF
  return out;
}

export function newMultipartBoundary(): string {
  return `----elearningBoundary${Date.now()}${Math.random().toString(16).slice(2)}`;
}

export async function buildMultipartBody(
  boundary: string,
  fields: Array<{ name: string; value: string }>,
  fileField?: string,
  file?: File
): Promise<ArrayBuffer> {
  if (Boolean(fileField) !== Boolean(file)) {
    throw new Error('Nama field dan berkas multipart harus diberikan bersama.');
  }

  const chunks: Uint8Array[] = [];
  for (const field of fields) {
    chunks.push(encodePart(boundary, field.name, field.value));
  }
  if (file && fileField) {
    const fileBytes = new Uint8Array(await file.arrayBuffer());
    chunks.push(encodeFilePart(boundary, fileField, file, fileBytes));
  }
  const closing = new TextEncoder().encode(`--${boundary}--\r\n`);
  chunks.push(closing);

  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.length;
  }
  return body.buffer;
}
