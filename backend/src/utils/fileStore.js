import fs from 'node:fs';
import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import path from 'path';
import { AppError } from './errors.js';
import { STORAGE } from '../config/env.js';
import { resolveStorageRelativeDir } from './storage.js';

/**
 * Adapter penyimpanan berkas terproteksi (BR-009, NFR-005)
 *
 * Dua driver dengan API yang sama:
 *   - `disk` : direktori privat lokal (perilaku lama) — dipakai untuk
 *     development dan suite pengujian (tanpa BLOB_READ_WRITE_TOKEN).
 *   - `blob` : Vercel Blob dengan `access: 'private'` — aktif otomatis saat
 *     BLOB_READ_WRITE_TOKEN tersedia (runtime Vercel). Berkas privat hanya
 *     dapat dibaca dengan token, sehingga seluruh akses tetap melewati
 *     endpoint API yang menegakkan otorisasi.
 *
 * Key berkas bersifat relatif dan identik dengan `file_path` pada tabel
 * `files` (mis. `assignments/<uuid>.pdf`), sehingga metadata yang sudah
 * tersimpan tetap valid di kedua driver.
 */

const BLOB_TOKEN = process.env.BLOB_READ_WRITE_TOKEN || '';

/** Driver aktif: `blob` bila token tersedia, selain itu `disk`. */
export function activeStorageDriver() {
  return BLOB_TOKEN ? 'blob' : 'disk';
}

/** Modul @vercel/blob diimpor malas agar suite tanpa token tidak memuatnya. */
let blobModulePromise = null;
function loadBlobModule() {
  if (!blobModulePromise) {
    blobModulePromise = import('@vercel/blob');
  }
  return blobModulePromise;
}

/** Path absolut berkas pada driver disk dari key relatif. */
function diskPath(key) {
  const normalized = path.normalize(String(key || ''));
  if (path.isAbsolute(normalized) || normalized.startsWith('..')) {
    throw new AppError('Lokasi berkas tidak valid', 500);
  }
  return path.resolve(STORAGE.UPLOAD_DIR, normalized);
}

/**
 * Simpan buffer berkas ke driver aktif.
 *
 * @param {object} params
 * @param {'avatar'|'material'|'assignment'|'submission'} params.category
 * @param {string} params.storageName nama unik (UUID + ekstensi)
 * @param {Buffer} params.buffer
 * @param {string} [params.contentType]
 * @returns {Promise<{ destination: string, key: string }>}
 *   `destination` = path absolut (disk) atau pathname (blob) untuk cleanup,
 *   `key` = path relatif yang disimpan ke kolom `file_path`.
 */
export async function putFile({ category, storageName, buffer, contentType }) {
  const key = path.join(resolveStorageRelativeDir(category), storageName);

  if (!BLOB_TOKEN) {
    const directory = path.dirname(diskPath(key));
    await fs.promises.mkdir(directory, { recursive: true });
    const destination = diskPath(key);
    await fs.promises.writeFile(destination, buffer, { flag: 'wx' });
    return { destination, key };
  }

  const { put } = await loadBlobModule();
  await put(key, buffer, {
    access: 'private',
    addRandomSuffix: false,
    // Unduhan selalu melewati endpoint API (no-store), CDN pun minimal.
    cacheControlMaxAge: 60,
    ...(contentType ? { contentType } : {}),
  });
  return { destination: key, key };
}

/**
 * Hapus berkas pada driver aktif (idempoten — berkas yang sudah tidak ada
 * dianggap sukses agar cleanup best-effort tidak menggagalkan alasan utama).
 */
export async function removeFile(key) {
  if (!BLOB_TOKEN) {
    try {
      await fs.promises.unlink(diskPath(key));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    return;
  }

  const { del } = await loadBlobModule();
  try {
    await del(key, { token: BLOB_TOKEN });
  } catch (error) {
    if (error?.name !== 'BlobNotFoundError' && error?.status !== 404) throw error;
  }
}

/**
 * Cek keberadaan berkas pada driver aktif.
 *
 * @returns {Promise<boolean>}
 */
export async function fileExists(key) {
  if (!BLOB_TOKEN) {
    try {
      await fs.promises.access(diskPath(key));
      return true;
    } catch (error) {
      if (error.code === 'ENOENT') return false;
      throw error;
    }
  }

  const { head } = await loadBlobModule();
  try {
    await head(key, { token: BLOB_TOKEN });
    return true;
  } catch (error) {
    if (error?.name === 'BlobNotFoundError' || error?.status === 404) return false;
    throw error;
  }
}

/**
 * Buka stream baca berkas pada driver aktif.
 *
 * @returns {Promise<import('node:stream').Readable>}
 * @throws {AppError} 404 bila berkas tidak ditemukan
 */
export async function openReadStream(key) {
  if (!BLOB_TOKEN) {
    return createReadStream(diskPath(key));
  }

  const { get } = await loadBlobModule();
  const result = await get(key, { access: 'private', token: BLOB_TOKEN });
  if (!result) {
    throw new AppError('Berkas tidak ditemukan pada penyimpanan', 404);
  }
  return Readable.fromWeb(result.stream);
}
