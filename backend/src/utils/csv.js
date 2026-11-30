/**
 * Utilitas CSV bersama (RFC 4180) untuk ekspor read-only.
 *
 * Dipakai oleh ekspor rekap nilai (MVP 5 Fase 3) dan dapat dipakai ulang oleh
 * ekspor audit (Fase 4). Semua nilai `null`/`undefined` ditulis sebagai sel
 * kosong — bukan `0` — agar data yang belum tersedia tidak disalahartikan
 * sebagai nilai nol.
 */

/** Penanda BOM UTF-8 agar Excel membaca berkas sebagai UTF-8. */
export const CSV_UTF8_BOM = '\uFEFF';

/**
 * Escape satu nilai CSV sesuai RFC 4180.
 *
 * Nilai yang mengandung kutip, koma, titik koma, atau baris baru akan
 * dibungkus kutip ganda; kutip ganda di dalam nilai digandakan.
 *
 * @param {unknown} value nilai sel
 * @returns {string} representasi sel yang aman
 */
export function escapeCsvValue(value) {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (/[",\r\n;]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Bangun dokumen CSV dari matriks baris.
 *
 * @param {Array<Array<unknown>>} rows baris CSV (termasuk header)
 * @param {object} [options]
 * @param {boolean} [options.bom=true] sertakan BOM UTF-8
 * @param {string} [options.eol='\r\n'] pemisah baris (RFC 4180 memakai CRLF)
 * @returns {string} dokumen CSV
 */
export function buildCsv(rows, { bom = true, eol = '\r\n' } = {}) {
  const lines = rows.map((row) => row.map(escapeCsvValue).join(','));
  const body = lines.length > 0 ? `${lines.join(eol)}${eol}` : '';
  return `${bom ? CSV_UTF8_BOM : ''}${body}`;
}

/**
 * Bersihkan komponen nama berkas agar aman dipakai pada `Content-Disposition`.
 *
 * @param {unknown} value nilai mentah
 * @param {string} [fallback='export'] nilai pengganti bila kosong
 * @returns {string}
 */
export function sanitizeFilenamePart(value, fallback = 'export') {
  const text = String(value ?? '')
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return text || fallback;
}
