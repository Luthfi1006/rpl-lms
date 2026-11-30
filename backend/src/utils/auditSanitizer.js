/**
 * Penyaring field sensitif pada nilai audit (`old_values`/`new_values`).
 *
 * Audit trail menyimpan snapshot mutasi apa adanya agar dapat diaudit ulang,
 * tetapi snapshot tersebut dapat memuat hash kata sandi, token sesi, atau
 * metadata penyimpanan berkas. Saat data dikirim ke klien (feed monitoring
 * maupun ekspor CSV), nilai sensitif **wajib** disamarkan agar tidak bocor
 * melewati jalur baca yang tidak membutuhkannya.
 *
 * Penyaringan dilakukan secara rekursif pada objek dan array; kunci yang
 * cocok diganti dengan `[REDACTED]` tanpa mengubah struktur data.
 */

/** Penanda nilai yang disamarkan. */
export const REDACTED_VALUE = '[REDACTED]';

/**
 * Pola kunci yang dianggap sensitif (tidak peka huruf besar/kecil).
 *
 * Mencakup antara lain: `password`, `password_hash`, `token`, `access_token`,
 * `refresh_token`, `secret`, `hash`, `salt`, `storage_name`, `file_path`,
 * `authorization`, dan `api_key`.
 */
export const SENSITIVE_KEY_PATTERN =
  /(password|passwd|token|secret|hash|salt|storage_name|file_path|authorization|api[_-]?key)/i;

/**
 * Apakah sebuah kunci objek tergolong sensitif.
 *
 * @param {string} key nama properti
 * @returns {boolean}
 */
export function isSensitiveAuditKey(key) {
  return SENSITIVE_KEY_PATTERN.test(String(key ?? ''));
}

/**
 * Samarkan nilai sensitif secara rekursif.
 *
 * @param {unknown} value nilai mentah dari audit log
 * @returns {unknown} salinan yang sudah disamarkan
 */
export function sanitizeAuditPayload(value) {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditPayload(item));
  }

  if (value && typeof value === 'object') {
    const result = {};
    for (const [key, nested] of Object.entries(value)) {
      result[key] = isSensitiveAuditKey(key) ? REDACTED_VALUE : sanitizeAuditPayload(nested);
    }
    return result;
  }

  return value;
}
